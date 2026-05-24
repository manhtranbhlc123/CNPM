const jwt = require('jsonwebtoken');
const { Op } = require('sequelize');
const crypto = require('crypto');

const { UserToken } = require('../models');

const generateToken = (user, options = {}) => {
  const payload = {
    userId: user.user_id || user.id,
    email: user.email,
    role: user.role,
    type: options.type || 'access',
  };

  return jwt.sign(
    payload,
    process.env.JWT_SECRET,
    {
      expiresIn: options.expiresIn || '15m',
      jwtid: options.jwtid || crypto.randomUUID(),
    }
  );
};

const generateAuthTokens = (user) => {
  const accessToken = generateToken(user, {
    type: 'access',
    expiresIn: process.env.JWT_ACCESS_EXPIRATION_MINUTES
      ? `${process.env.JWT_ACCESS_EXPIRATION_MINUTES}m`
      : '15m',
  });

  const refreshToken = generateToken(user, {
    type: 'refresh',
    expiresIn: process.env.JWT_REFRESH_EXPIRATION_DAYS
      ? `${process.env.JWT_REFRESH_EXPIRATION_DAYS}d`
      : '30d',
  });

  return { accessToken, refreshToken };
};

const generateAuthToken = (user) => generateToken(user);

const verifyToken = (token) => jwt.verify(token, process.env.JWT_SECRET);

const getTokenExpiresAt = (token, fallbackMs) => {
  const decoded = jwt.decode(token);
  if (decoded && decoded.exp) {
    return new Date(decoded.exp * 1000);
  }
  return new Date(Date.now() + (fallbackMs || 30 * 24 * 60 * 60 * 1000));
};

const saveRefreshToken = async (userId, refreshToken, options = {}) => {
  if (!UserToken) return null;

  const expiresAt =
    options.expiresAt ||
    getTokenExpiresAt(refreshToken, 30 * 24 * 60 * 60 * 1000);

  return UserToken.create({
    user_id: userId,
    refresh_token: refreshToken,
    device_info: options.deviceInfo || null,
    expires_at: expiresAt,
  });
};

const findValidRefreshToken = async (userId, refreshToken) => {
  if (!UserToken) return null;
  return UserToken.findOne({
    where: {
      user_id: userId,
      refresh_token: refreshToken,
      expires_at: { [Op.gt]: new Date() },
    },
  });
};

const removeRefreshToken = async (refreshToken) => {
  if (!UserToken) return 0;
  return UserToken.destroy({ where: { refresh_token: refreshToken } });
};

const removeAllUserTokens = async (userId) => {
  if (!UserToken) return 0;
  return UserToken.destroy({ where: { user_id: userId } });
};

module.exports = {
  generateAuthTokens,
  generateAuthToken,
  verifyToken,
  saveRefreshToken,
  findValidRefreshToken,
  removeRefreshToken,
  removeAllUserTokens,
};