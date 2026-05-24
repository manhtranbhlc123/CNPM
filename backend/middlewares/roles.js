const ApiError = require('../utils/ApiError');
const httpStatus = require('http-status');

const ROLES = {
  ADMIN: 'admin',
  LECTURER: 'lecturer',
  STUDENT: 'student'
};

const roleRights = new Map();

// Define permissions for each role
roleRights.set(ROLES.ADMIN, ['getUsers', 'manageUsers', 'manageCourses', 'manageGrades']);
roleRights.set(ROLES.LECTURER, ['manageCourses', 'manageGrades']);
roleRights.set(ROLES.STUDENT, ['viewGrades', 'viewCourses']);

/**
 * Middleware to check if user has required role
 * @param {string[]} requiredRoles - Array of required roles
 * @returns {Function} Express middleware function
 */
const auth = (...requiredRoles) => (req, res, next) => {
  try {
    if (!req.user) {
      throw new ApiError(httpStatus.UNAUTHORIZED, 'Authentication required');
    }

    if (!requiredRoles || requiredRoles.length === 0) {
      return next();
    }

    if (!requiredRoles.includes(req.user.role)) {
      throw new ApiError(httpStatus.FORBIDDEN, 'Forbidden - Insufficient permissions');
    }

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Middleware to check if user has required permissions
 * @param {string[]} requiredPermissions - Array of required permissions
 * @returns {Function} Express middleware function
 */
const hasPermission = (...requiredPermissions) => (req, res, next) => {
  try {
    if (!req.user) {
      throw new ApiError(httpStatus.UNAUTHORIZED, 'Authentication required');
    }

    const userRole = req.user.role;
    const allowedPermissions = roleRights.get(userRole) || [];

    const hasRequiredPermission = requiredPermissions.every(permission => 
      allowedPermissions.includes(permission)
    );

    if (!hasRequiredPermission) {
      throw new ApiError(httpStatus.FORBIDDEN, 'Forbidden - Insufficient permissions');
    }

    next();
  } catch (error) {
    next(error);
  }
};

module.exports = {
  ROLES,
  auth,
  hasPermission
};
