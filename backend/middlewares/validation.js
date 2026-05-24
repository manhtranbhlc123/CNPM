const Joi = require('joi');
const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

// Common validation schemas
const schemas = {
  // User validation
  user: {
    login: Joi.object({
      email: Joi.string().email().required(),
      password: Joi.string().required()
    }),
    register: Joi.object({
      email: Joi.string().email().required(),
      password: Joi.string().min(6).required(),
      full_name: Joi.string().required(),
      role: Joi.string().valid('student', 'teacher', 'admin').required(),
    }),
    update: Joi.object({
      full_name: Joi.string(),
      avatar: Joi.string().uri(),
      phone: Joi.string().pattern(/^[0-9]{10,15}$/),
    }).min(1),
  },
  // Thêm các schema khác ở đây
};

/**
 * Validate request data against Joi schema
 */
const validate = (schema, property = 'body') => {
  return (req, res, next) => {
    const { error } = schema.validate(req[property], {
      abortEarly: false,
      allowUnknown: false,
    });

    if (error) {
      const errors = error.details.map((err) => ({
        field: err.path.join('.'),
        message: err.message.replace(/['"]/g, ''),
      }));

      return next(
        new ApiError(422, 'Validation failed', {
          errors,
        })
      );
    }

    next();
  };
};

/**
 * Express-validator middleware wrapper
 */
const validateWithExpressValidator = (validations) => {
  return async (req, res, next) => {
    await Promise.all(validations.map(validation => validation.run(req)));

    const errors = validationResult(req);
    if (errors.isEmpty()) {
      return next();
    }

    const formattedErrors = errors.array().map(err => ({
      field: err.param,
      message: err.msg,
    }));

    next(
      new ApiError(422, 'Validation failed', {
        errors: formattedErrors,
      })
    );
  };
};

module.exports = {
  schemas,
  validate,
  validateWithExpressValidator
};