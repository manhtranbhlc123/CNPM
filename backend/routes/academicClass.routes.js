const express = require('express');
const { body } = require('express-validator');

const academicClassController = require('../controllers/academicClass.controller');
const { auth, authorize } = require('../middlewares/auth');
const { validateWithExpressValidator } = require('../middlewares/validation');

const router = express.Router();

router.get('/', auth(), academicClassController.listAcademicClasses);

router.post(
  '/',
  auth(),
  authorize('admin'),
  validateWithExpressValidator([
    body('class_name').trim().notEmpty().withMessage('class_name không được để trống'),
    body('major').optional().isString().withMessage('major không hợp lệ'),
    body('cohort').optional().isInt({ min: 1, max: 100 }).withMessage('cohort không hợp lệ'),
  ]),
  academicClassController.createAcademicClass
);

module.exports = router;
