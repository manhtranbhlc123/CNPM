const express = require('express');
const { query } = require('express-validator');

const advisorController = require('../controllers/advisor.controller');
const { auth, authorize } = require('../middlewares/auth');
const { validateWithExpressValidator } = require('../middlewares/validation');

const router = express.Router();

router.use(auth(), authorize('advisor'));

router.get('/managed-classes', advisorController.getManagedClasses);

router.get(
  '/students',
  validateWithExpressValidator([
    query('className')
      .trim()
      .notEmpty()
      .withMessage('className không được để trống'),
  ]),
  advisorController.getStudentsByClass
);

router.get('/students/:studentId/result', advisorController.getStudentResult);

module.exports = router;
