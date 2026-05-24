const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { User, TokenBlacklist } = require('../models');

const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const config = require('../config/config');

// Cấu hình rate limiting cho xác thực
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 phút
  max: 100, // Giới hạn mỗi IP 100 request mỗi cửa sổ thời gian
  message: 'Quá nhiều yêu cầu từ địa chỉ IP này, vui lòng thử lại sau 15 phút',
  skip: (req) => {
    // Bỏ qua rate limiting cho các request từ localhost trong môi trường phát triển
    return process.env.NODE_ENV === 'development' && req.ip === '::1';
  }
});

/**
 * Middleware xác thực người dùng
 * Xác minh JWT token và gắn thông tin người dùng vào request
 */
const auth = (options = {}) => {
  return async (req, res, next) => {
    const startedAt = Date.now();
    try {
      const shouldTrace = req.originalUrl && req.originalUrl.startsWith('/api/courses');
      if (shouldTrace) {
        logger.info(`auth() start ${req.method} ${req.originalUrl}`);
      }

      // 1) Lấy token từ header, cookie hoặc query string
      let token;
      
      // Kiểm tra token trong Authorization header
      if (req.headers.authorization?.startsWith('Bearer ')) {
        token = req.headers.authorization.split(' ')[1];
      } 
      // Kiểm tra token trong cookies (cho web client)
      else if (req.cookies?.refreshToken && req.path === '/api/v1/auth/refresh-token') {
        token = req.cookies.refreshToken;
      }
      // Kiểm tra token trong query string (cho API)
      else if (req.query?.token) {
        token = req.query.token;
      }

      if (!token) {
        logger.warn('Không tìm thấy token xác thực', {
          path: req.path,
          method: req.method,
          ip: req.ip,
          url: req.originalUrl
        });
        return next(
          new ApiError(401, 'Vui lòng đăng nhập để truy cập tài nguyên này')
        );
      }

      // 2) Xác thực token
      let decoded;
      try {
        const verifyStartedAt = Date.now();
        decoded = jwt.verify(token, config.jwt.secret);
        if (shouldTrace) {
          logger.info(`auth() jwt.verify completed in ${Date.now() - verifyStartedAt}ms`);
        }
      } catch (error) {
        if (error.name === 'TokenExpiredError') {
          return next(new ApiError(401, 'Phiên đăng nhập đã hết hạn'));
        } else if (error.name === 'JsonWebTokenError') {
          return next(new ApiError(401, 'Token không hợp lệ'));
        } else if (error.name === 'NotBeforeError') {
          return next(new ApiError(401, 'Token chưa có hiệu lực'));
        }
        throw error;
      }

      // 3) Kiểm tra token có bị thu hồi (blacklist) không
      if (!decoded || !decoded.jti) {
        logger.warn('Token hợp lệ nhưng không có jti', {
          ip: req.ip,
          path: req.path,
          method: req.method,
        });
        return next(new ApiError(401, 'Token không hợp lệ'));
      }

      const blacklisted = await TokenBlacklist.findOne({
        where: { token_jti: decoded.jti },
        attributes: ['id'],
      });
      if (blacklisted) {
        logger.warn('Token đã bị thu hồi (blacklisted)', {
          ip: req.ip,
          path: req.path,
          method: req.method,
          jti: decoded.jti,
        });
        return next(new ApiError(401, 'Phiên đăng nhập đã kết thúc. Vui lòng đăng nhập lại'));
      }

      // 4) Kiểm tra người dùng tồn tại
      const userId = decoded && (decoded.id || decoded.userId);
      if (!userId) {
        logger.warn('Token hợp lệ nhưng không có user identifier', {
          ip: req.ip,
          path: req.path,
          method: req.method,
          decodedKeys: decoded ? Object.keys(decoded) : []
        });
        return next(new ApiError(401, 'Token không hợp lệ'));
      }
      const currentUser = await User.findByPk(userId, {
        attributes: { exclude: ['password', 'reset_password_token', 'refresh_token'] },
      });

      if (shouldTrace) {
        logger.info(`auth() User.findByPk completed in ${Date.now() - startedAt}ms`);
      }

      if (!currentUser) {
        logger.warn(`Người dùng không tồn tại: ${userId}`, { ip: req.ip });
        return next(new ApiError(401, 'Người dùng không tồn tại'));
      }

      // 5) Kiểm tra trạng thái tài khoản
      if (!currentUser.is_active) {
        logger.warn(`Truy cập bị từ chối: Tài khoản bị vô hiệu hóa - ${currentUser.id}`, {
          email: currentUser.email,
          ip: req.ip
        });
        return next(new ApiError(403, 'Tài khoản của bạn đã bị vô hiệu hóa'));
      }

      // 6) Gắn thông tin người dùng vào request
      req.user = currentUser;
      res.locals.user = currentUser;

      // Ghi log truy cập thành công
      if (process.env.NODE_ENV !== 'test') {
        logger.info('Xác thực thành công', {
          userId: currentUser.id,
          email: currentUser.email,
          role: currentUser.role,
          ip: req.ip,
          method: req.method,
          path: req.path,
          userAgent: req.get('user-agent')
        });
      }

      next();
    } catch (error) {
      const shouldTrace = req.originalUrl && req.originalUrl.startsWith('/api/courses');
      if (shouldTrace) {
        logger.error(`auth() failed after ${Date.now() - startedAt}ms: ${error.message}`);
      }
      logger.error('Lỗi xác thực', {
        error: error.message,
        name: error.name,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
        ip: req.ip,
        url: req.originalUrl
      });

      // Xóa token không hợp lệ khỏi cookies nếu có
      if (req.cookies?.refreshToken) {
        res.clearCookie('refreshToken', {
          path: '/api/v1/auth/refresh-token'
        });
      }

      next(new ApiError(401, 'Xác thực không thành công. Vui lòng đăng nhập lại'));
    }
  };
};

/**
 * Middleware kiểm tra quyền truy cập
 * Giới hạn quyền truy cập dựa trên vai trò người dùng
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      logger.warn('Truy cập bị từ chối: Chưa xác thực', {
        path: req.path,
        method: req.method,
        ip: req.ip
      });
      return next(new ApiError(401, 'Yêu cầu xác thực'));
    }

    if (roles.length && !roles.includes(req.user.role)) {
      logger.warn('Truy cập bị từ chối: Không đủ quyền', {
        userId: req.user.id,
        requiredRoles: roles,
        userRole: req.user.role,
        path: req.path,
        ip: req.ip
      });
      return next(
        new ApiError(403, 'Bạn không có quyền truy cập tài nguyên này', {
          requiredRoles: roles,
          currentRole: req.user.role
        })
      );
    }

    logger.info('Phân quyền thành công', {
      userId: req.user.id,
      role: req.user.role,
      path: req.path,
      method: req.method
    });

    next();
  };
};

/**
 * Middleware kiểm tra quyền sở hữu tài nguyên
 * @param {Object} model - Model Sequelize để kiểm tra quyền sở hữu
 * @param {string} paramName - Tên tham số chứa ID của tài nguyên
 * @param {string} ownerField - Trường chứa ID của chủ sở hữu (mặc định: 'userId')
 * @param {boolean} allowAdmins - Cho phép admin vượt qua kiểm tra
 */
const isOwner = (model, paramName = 'id', ownerField = 'userId', allowAdmins = true) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return next(new ApiError(401, 'Chưa xác thực'));
      }

      // Cho phép admin vượt qua kiểm tra nếu được phép
      if (allowAdmins && req.user.role === 'admin') {
        return next();
      }

      // Lấy tài nguyên
      const resource = await model.findByPk(req.params[paramName]);
      
      if (!resource) {
        return next(new ApiError(404, 'Không tìm thấy tài nguyên'));
      }

      // Kiểm tra quyền sở hữu
      const ownerId = resource[ownerField] || resource.userId;
      
      if (ownerId.toString() !== req.user.id.toString()) {
        logger.warn('Truy cập trái phép vào tài nguyên', {
          userId: req.user.id,
          resourceId: resource.id,
          resourceType: model.name,
          path: req.path,
          method: req.method,
          ip: req.ip
        });
        
        return next(
          new ApiError(403, 'Bạn không có quyền truy cập tài nguyên này')
        );
      }

      // Gắn tài nguyên vào request để sử dụng trong controller
      req.resource = resource;
      next();
    } catch (error) {
      logger.error('Lỗi kiểm tra quyền sở hữu', {
        error: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
        userId: req.user?.id,
        path: req.path
      });
      next(error);
    }
  };
};

/**
 * Middleware bảo vệ CSRF
 * Bỏ qua nếu request có token trong header Authorization
 */
const csrfProtection = (req, res, next) => {
  // Bỏ qua nếu có token trong header Authorization
  if (req.headers.authorization?.startsWith('Bearer ')) {
    return next();
  }
  
  // Kiểm tra CSRF token cho các request không phải GET/HEAD/OPTIONS
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
    const csrfToken = req.headers['x-csrf-token'] || req.body._csrf;
    
    if (!csrfToken || !req.session.csrfToken === csrfToken) {
      return next(new ApiError(403, 'Yêu cầu không hợp lệ'));
    }
  }
  
  next();
};

module.exports = {
  auth,
  authorize,
  isOwner,
  csrfProtection,
  authLimiter
};