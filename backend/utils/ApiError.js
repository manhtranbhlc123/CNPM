class ApiError extends Error {
  constructor(statusCode, message, isOperational = true, stack = '') {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.timestamp = new Date().toISOString();

    if (stack) {
      this.stack = stack;
    } else {
      Error.captureStackTrace(this, this.constructor);
    }
  }

  static badRequest(message) {
    return new ApiError(400, message);
  }

  static unauthorized(message = 'Không được phép truy cập') {
    return new ApiError(401, message);
  }

  static forbidden(message = 'Truy cập bị từ chối') {
    return new ApiError(403, message);
  }

  static notFound(message = 'Không tìm thấy tài nguyên') {
    return new ApiError(404, message);
  }

  static conflict(message = 'Xung đột dữ liệu') {
    return new ApiError(409, message);
  }

  static validationError(message = 'Dữ liệu không hợp lệ') {
    return new ApiError(422, message);
  }

  static internal(message = 'Lỗi máy chủ nội bộ') {
    return new ApiError(500, message);
  }
}

module.exports = ApiError;
