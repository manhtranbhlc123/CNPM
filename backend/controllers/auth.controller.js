const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const Joi = require('joi');
const { Op } = require('sequelize');
const { sequelize } = require('../config/sequelize');
const { User, LoginAttempt, TokenBlacklist } = require('../models');
const { error, success } = require('../utils/response');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const { tokenService } = require('../services');
const emailService = require('../config/email');
const { validate } = require('../middlewares/validation');
const { schemas } = require('../middlewares/validation');

function normalizeStudentStatus(value) {
  if (value === null || typeof value === 'undefined') return null;
  const raw = String(value).trim();
  if (!raw) return null;

  if (raw === '1' || raw === '2' || raw === '3') {
    if (raw === '1') return 'Bình thường';
    if (raw === '2') return 'Bảo lưu';
    return 'Bỏ học';
  }

  const lower = raw.toLowerCase();
  const normalized = lower
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (normalized === 'binh thuong' || normalized === 'binhthuong' || normalized === 'normal') return 'Bình thường';
  if (normalized === 'bao luu' || normalized === 'baoluu' || normalized === 'reserve') return 'Bảo lưu';
  if (normalized === 'bo hoc' || normalized === 'bohoc' || normalized === 'dropout') return 'Bỏ học';

  if (raw === 'Bình thường' || raw === 'Bảo lưu' || raw === 'Bỏ học') return raw;

  return null;
}

// Rate limiting for auth routes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // limit each IP to 10 requests per windowMs
  message: 'Too many requests, please try again later.'
});

// Track login attempts
const trackLoginAttempt = async (email, ip, success) => {
  try {
    await LoginAttempt.create({
      email,
      ip_address: ip,
      success
    });
  } catch (error) {
    logger.error('Failed to track login attempt:', error);
  }
};

/**
 * Refresh access token using refresh token cookie
 * @route POST /api/auth/refresh-token
 * @access Public (cookie-based)
 */
const refreshToken = async (req, res, next) => {
  try {
    const refreshTokenCookie = req.cookies && req.cookies.refreshToken;
    if (!refreshTokenCookie) {
      return res.status(401).json(error('Missing refresh token', 401));
    }

    let decoded;
    try {
      decoded = jwt.verify(refreshTokenCookie, process.env.JWT_SECRET);
    } catch (_) {
      return res.status(401).json(error('Invalid refresh token', 401));
    }

    if (!decoded || decoded.type !== 'refresh' || !decoded.userId) {
      return res.status(401).json(error('Invalid refresh token', 401));
    }

    const savedToken = await tokenService.findValidRefreshToken(
      decoded.userId,
      refreshTokenCookie
    );
    if (!savedToken) {
      return res.status(401).json(error('Refresh token has been revoked', 401));
    }

    const user = await User.findByPk(decoded.userId);
    if (!user) {
      return res.status(401).json(error('User not found', 401));
    }

    const tokens = await tokenService.generateAuthTokens(user);

    await tokenService.removeRefreshToken(refreshTokenCookie);
    await tokenService.saveRefreshToken(decoded.userId, tokens.refreshToken);

    res.cookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    });

    return res.json(
      success(
        {
          accessToken: tokens.accessToken,
        },
        'Token refreshed'
      )
    );
  } catch (err) {
    logger.error(`Refresh token error: ${err.message}`, { err });
    next(err);
  }
};

/**
 * Register a new user
 * @route POST /api/auth/register
 * @access Public
 */
const register = [
  validate(schemas.user.create),
  async (req, res, next) => {
    const transaction = await sequelize.transaction();
    try {
      const { email, password, full_name, role } = req.body;

      // Check if user already exists
      const existingUser = await User.findOne({ where: { email } });
      if (existingUser) {
        await transaction.rollback();
        return res.status(400).json(
          error('Email already in use', 400)
        );
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 10);

      // Create user
      const user = await User.create(
        {
          email,
          password: hashedPassword,
          full_name,
          role,
        },
        { transaction }
      );

      // Generate tokens
      const tokens = await tokenService.generateAuthTokens(user);

      const canonicalUserId = user.user_id || user.id;
      await tokenService.saveRefreshToken(canonicalUserId, tokens.refreshToken);

      // Send verification email
      try {
        await emailService.sendVerificationEmail(user.email, user.full_name, tokens.verificationToken);
      } catch (emailError) {
        logger.error('Failed to send verification email:', emailError);
        // Continue even if email fails
      }

      await transaction.commit();

      // Exclude sensitive data from response
      const userResponse = user.get({ plain: true });
      delete userResponse.password;
      delete userResponse.refresh_token;

      res.status(201).json(
        success(userResponse, 'Registration successful', 201)
      );
    } catch (err) {
      await transaction.rollback();
      logger.error('Registration error:', err);
      next(err);
    }
  },
];

/**
 * User login
 * @route POST /api/auth/login
 * @access Public
 */
const login = [
  validate(
    Joi.object({
      email: Joi.string().email().required(),
      password: Joi.string().required(),
    })
  ),
  async (req, res, next) => {
    try {
      const { email, password } = req.body;

      // Find user (allow login by personal email or school email)
      const user = await User.scope('withPassword').findOne({
        where: {
          [Op.or]: [{ email }, { email_school: email }],
        },
      });
      if (!user) {
        return res.status(401).json(
          error('Invalid email or password', 401)
        );
      }

      const normalizedRole = String(user.role || '').toLowerCase();
      if (normalizedRole === 'student' || normalizedRole === 'advisor') {
        const schoolEmail = user.email_school ? String(user.email_school).trim().toLowerCase() : '';
        const inputEmail = email ? String(email).trim().toLowerCase() : '';
        if (!schoolEmail || schoolEmail !== inputEmail) {
          return res.status(401).json(
            error('Vui lòng đăng nhập bằng email trường', 401)
          );
        }
      }

      // Check if account is locked
      if (user.login_attempts >= 5) {
        const lockTime = new Date(user.last_login_attempt);
        lockTime.setMinutes(lockTime.getMinutes() + 15);
        
        if (new Date() < lockTime) {
          return res.status(429).json(
            error('Too many login attempts. Please try again later.', 429, {
              retryAfter: Math.ceil((lockTime - new Date()) / 1000)
            })
          );
        } else {
          // Reset login attempts after lock time expires
          user.login_attempts = 0;
          await user.save();
        }
      }

      // Check password
      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        // Increment login attempts
        user.login_attempts += 1;
        user.last_login_attempt = new Date();
        await user.save();
        
        return res.status(401).json(
          error('Invalid email or password', 401)
        );
      }

      // Check if account is active
      if (!user.is_active) {
        return res.status(403).json(
          error('Account is deactivated. Please contact support.', 403)
        );
      }

      // Reset login attempts on successful login
      user.login_attempts = 0;
      user.last_login = new Date();
      await user.save();

      // Generate tokens
      const tokens = await tokenService.generateAuthTokens(user);

      const canonicalUserId = user.user_id || user.id;
      await tokenService.saveRefreshToken(canonicalUserId, tokens.refreshToken);

      // Set refresh token in HTTP-only cookie
      res.cookie('refreshToken', tokens.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });

      // Exclude sensitive data from response
      const userResponse = user.get({ plain: true });
      delete userResponse.password;
      delete userResponse.refresh_token;

      const role = String((userResponse && userResponse.role) || '').toLowerCase();
      if (role === 'student') {
        userResponse.student_status = normalizeStudentStatus(userResponse.student_status);
      }

      res.json(
        success(
          {
            user: userResponse,
            accessToken: tokens.accessToken,
          },
          'Login successful'
        )
      );
    } catch (err) {
      logger.error('Login error:', err);
      next(err);
    }
  },
];

/**
 * Get current user profile
 */
/**
 * Get current user profile
 * @route GET /api/auth/me
 * @access Private
 */
const getProfile = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.id, {
      attributes: { 
        exclude: [
          'password', 
          'reset_password_token', 
          'reset_password_expires',
          'refresh_token',
          'verification_token',
          'login_attempts',
          'last_login_attempt'
        ] 
      },
      include: [
        // Include related models as needed
        // { model: Student, as: 'student' },
        // { model: Teacher, as: 'teacher' },
      ]
    });

    if (!user) {
      return res.status(404).json(
        error('User not found', 404)
      );
    }

    const role = String((user && user.role) || '').toLowerCase();
    if (role === 'student') {
      user.student_status = normalizeStudentStatus(user.student_status);
    }

    res.json(
      success(user, 'Profile retrieved successfully')
    );
  } catch (err) {
    logger.error('Error getting user profile:', err);
    next(err);
  }
};

/**
 * Update user profile
 */
const updateProfile = async (req, res, next) => {
  try {
    const updates = {};
    const allowedUpdates = ['full_name', 'year', 'major', 'avatar'];
    
    Object.keys(req.body).forEach((update) => {
      if (allowedUpdates.includes(update)) {
        updates[update] = req.body[update];
      }
    });

    const [updated] = await User.update(updates, {
      where: { id: req.user.id },
      returning: true,
      individualHooks: true,
    });

    if (!updated) {
      return next(ApiError.notFound('Không tìm thấy người dùng'));
    }

    const user = await User.findByPk(req.user.id, {
      attributes: { exclude: ['password'] },
    });

    res.json({
      success: true,
      data: user,
    });
  } catch (error) {
    logger.error('Update profile error:', error);
    next(ApiError.internal('Đã xảy ra lỗi khi cập nhật thông tin'));
  }
};


/**
 * Logout user
 */
const logout = async (req, res, next) => {
  try {
    const authorization = req.headers.authorization;
    if (authorization && authorization.startsWith('Bearer ')) {
      const accessToken = authorization.split(' ')[1];
      try {
        const decoded = jwt.verify(accessToken, process.env.JWT_SECRET);
        if (decoded && decoded.jti) {
          const expiresAt = decoded.exp ? new Date(decoded.exp * 1000) : null;
          await TokenBlacklist.findOrCreate({
            where: { token_jti: decoded.jti },
            defaults: {
              blacklisted_at: new Date(),
              expires_at: expiresAt,
            },
          });
        }
      } catch (e) {
        logger.warn(`Logout access token verify failed: ${e.message}`);
      }
    }

    const refreshTokenCookie = req.cookies && req.cookies.refreshToken;
    if (refreshTokenCookie) {
      await tokenService.removeRefreshToken(refreshTokenCookie);
    }

    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
    });
    
    res.status(200).json({
      success: true,
      message: 'Đăng xuất thành công'
    });
  } catch (error) {
    logger.error(`Logout error: ${error.message}`, { error });
    next(new ApiError(500, 'Đăng xuất không thành công'));
  }
};

/**
 * Update password
 */
const updatePassword = async (req, res, next) => {
  try {
    // 1) Get user from collection
    const user = await User.scope('withPassword').findByPk(req.user.id);

    // 2) Check if POSTed current password is correct
    if (!(await user.isPasswordMatch(req.body.currentPassword))) {
      return next(ApiError.unauthorized('Mật khẩu hiện tại không chính xác'));
    }

    // 3) If so, update password
    user.password = req.body.newPassword;
    await user.save();

    // 4) Log user in, send JWT
    const token = user.generateAuthToken();

    res.status(200).json({
      status: 'success',
      token,
    });
  } catch (error) {
    logger.error(`Update password error: ${error.message}`);
    next(new ApiError(500, 'Có lỗi xảy ra. Vui lòng thử lại sau.'));
  }
};

module.exports = {
  register,
  login,
  getProfile,
  updateProfile,
  refreshToken,
  logout,
  updatePassword,
  authLimiter
};
