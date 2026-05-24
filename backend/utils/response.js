/**
 * Success response formatter
 * @param {Object} data - Response data
 * @param {string} message - Success message
 * @param {number} statusCode - HTTP status code
 * @returns {Object} Formatted success response
 */
const success = (data = null, message = 'Success', statusCode = 200) => ({
  success: true,
  statusCode,
  message,
  data,
});

/**
 * Error response formatter
 * @param {string} message - Error message
 * @param {number} statusCode - HTTP status code
 * @param {Object} errors - Additional error details
 * @returns {Object} Formatted error response
 */
const error = (message, statusCode = 400, errors = null) => ({
  success: false,
  statusCode,
  message,
  errors,
});

/**
 * Pagination formatter
 * @param {Array} data - Paginated data
 * @param {Object} pagination - Pagination info
 * @returns {Object} Formatted pagination response
 */
const paginate = (data, pagination) => ({
  success: true,
  statusCode: 200,
  data: data.rows || data.docs || data,
  pagination: {
    page: parseInt(pagination.page, 10) || 1,
    limit: parseInt(pagination.limit, 10) || 10,
    total: data.count || data.total || 0,
    totalPages: Math.ceil((data.count || data.total || 0) / (pagination.limit || 10)),
  },
});

module.exports = {
  success,
  error,
  paginate,
};
