const { auth, authorize, isOwner, csrfProtection, authLimiter } = require('./auth');
const { errorHandler, notFound, errorConverter } = require('./error');
const validate = require('./validation/validate');

// Create role-based middleware aliases
const isAdmin = authorize('admin');
const isTeacher = authorize('teacher');
const isStudent = authorize('student');
const isAuthenticated = authorize('admin', 'teacher', 'student');

module.exports = {
  // Authentication
  auth,
  authorize,
  isAdmin,
  isTeacher,
  isStudent,
  isAuthenticated,
  isOwner,
  csrfProtection,
  authLimiter,
  
  // Error handling
  errorHandler,
  notFound,
  errorConverter,
  
  // Validation
  validate
};