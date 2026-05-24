const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/auth.controller');
const { auth } = require('../middlewares/auth');

const router = express.Router();

// Validation rules
const registerRules = [
  body('email').isEmail().withMessage('Email không hợp lệ'),
  body('password')
    .isLength({ min: 8 })
    .withMessage('Mật khẩu phải có ít nhất 8 ký tự'),
  body('full_name').notEmpty().withMessage('Vui lòng nhập họ và tên'),
];

const loginRules = [
  body('email').isEmail().withMessage('Email không hợp lệ'),
  body('password').exists().withMessage('Vui lòng nhập mật khẩu'),
];

// Routes
router.post('/register', registerRules, authController.register);
router.post('/login', loginRules, authController.login);
router.post('/refresh-token', authController.refreshToken);
router.get('/me', auth(), authController.getProfile);
router.post('/logout', auth(), authController.logout);
router.patch('/update-password', auth(), authController.updatePassword);

module.exports = router;
