const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');

/**
 * Convert error to ApiError if needed
 * @param {Error} err - Error object
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
const errorConverter = (err, req, res, next) => {
  let error = err;

  if (!(error instanceof ApiError)) {
    const statusCode = error.statusCode || 500;
    const message = error.message || 'Lỗi máy chủ nội bộ';
    error = new ApiError(statusCode, message, err.stack);
  }

  next(error);
};

/**
 * Handle 404 Not Found errors
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
const notFound = (req, res, next) => {
  const error = new ApiError(404, `Không tìm thấy ${req.originalUrl}`);
  next(error);
};

/**
 * Error handler middleware
 * @param {Error} err - Error object
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  const { statusCode, message } = err;
  const response = {
    success: false,
    message: message || 'Đã xảy ra lỗi',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  };

  // Log error in development
  if (process.env.NODE_ENV === 'development') {
    logger.error(err);
  }

  // Log error in production, but don't expose stack trace
  if (process.env.NODE_ENV === 'production' && !err.isOperational) {
    logger.error(err);
  }

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      success: false,
      message: 'Token không hợp lệ',
    });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      message: 'Token đã hết hạn. Vui lòng đăng nhập lại',
    });
  }

  // Handle validation errors
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: 'Lỗi xác thực',
      errors,
    });
  }

  // Handle duplicate key errors
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    return res.status(400).json({
      success: false,
      message: `${field} đã tồn tại`,
    });
  }

  // Handle other errors
  res.status(statusCode || 500).json(response);
};

module.exports = {
  errorConverter,
  notFound,
  errorHandler,
};
