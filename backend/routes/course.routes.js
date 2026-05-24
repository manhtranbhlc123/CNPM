const express = require('express');
const { body, param, query } = require('express-validator');
const courseController = require('../controllers/courseController');
const { auth, authorize } = require('../middlewares/auth');
const { validateWithExpressValidator } = require('../middlewares/validation');

const router = express.Router();

// All course routes require authentication
router.use(auth());

router.get(
  '/',
  validateWithExpressValidator([
    query('includePrerequisites')
      .optional()
      .isBoolean()
      .withMessage('includePrerequisites phải là true hoặc false')
  ]),
  courseController.getAllCourses
);

router.get(
  '/search',
  validateWithExpressValidator([
    query('q')
      .trim()
      .notEmpty()
      .withMessage('Vui lòng nhập từ khóa tìm kiếm')
  ]),
  courseController.searchCourses
);

router.get('/recommendations', courseController.getCourseRecommendations);

router.get(
  '/credits/:credits',
  validateWithExpressValidator([
    param('credits')
      .isInt({ min: 1 })
      .withMessage('Số tín chỉ phải là số nguyên dương')
      .toInt()
  ]),
  courseController.getCoursesByCredits
);

router.get(
  '/lecturer/:lecturerId',
  validateWithExpressValidator([
    param('lecturerId')
      .isUUID()
      .withMessage('ID giảng viên không hợp lệ')
  ]),
  courseController.getCoursesByLecturer
);

router.get(
  '/semester/:semester',
  validateWithExpressValidator([
    param('semester')
      .trim()
      .notEmpty()
      .withMessage('Học kỳ không hợp lệ')
  ]),
  courseController.getCoursesBySemester
);

router.get('/with-status', courseController.getCoursesWithCompletionStatus);
router.get('/available', courseController.getAvailableCourses);

router.get(
  '/:id',
  validateWithExpressValidator([
    param('id')
      .isUUID()
      .withMessage('ID môn học không hợp lệ'),
    query('includePrerequisites')
      .optional()
      .isBoolean()
      .withMessage('includePrerequisites phải là true hoặc false')
  ]),
  courseController.getCourseById
);

router.post(
  '/',
  authorize('admin'),
  validateWithExpressValidator([
    body('course_name')
      .trim()
      .notEmpty()
      .withMessage('Tên môn học không được để trống'),
    body('credits')
      .isInt({ min: 1, max: 10 })
      .withMessage('Số tín chỉ phải từ 1 đến 10')
      .toInt(),
    body('coefficient')
      .optional()
      .isFloat({ min: 0, max: 10 })
      .withMessage('coefficient không hợp lệ')
      .toFloat(),
    body('description')
      .optional()
      .isString(),
    body('eval_cc')
      .optional()
      .isInt({ min: 0, max: 100 })
      .withMessage('eval_cc không hợp lệ')
      .toInt(),
    body('eval_gk')
      .optional()
      .isInt({ min: 0, max: 100 })
      .withMessage('eval_gk không hợp lệ')
      .toInt(),
    body('eval_ck')
      .optional()
      .isInt({ min: 0, max: 100 })
      .withMessage('eval_ck không hợp lệ')
      .toInt()
  ]),
  courseController.createCourse
);

router.put(
  '/:id',
  authorize('admin'),
  validateWithExpressValidator([
    param('id')
      .isUUID()
      .withMessage('ID môn học không hợp lệ'),
    body('course_name')
      .optional()
      .trim()
      .notEmpty()
      .withMessage('Tên môn học không được để trống'),
    body('credits')
      .optional()
      .isInt({ min: 1, max: 10 })
      .withMessage('Số tín chỉ phải từ 1 đến 10')
      .toInt(),
    body('coefficient')
      .optional()
      .isFloat({ min: 0, max: 10 })
      .withMessage('coefficient không hợp lệ')
      .toFloat(),
    body('eval_cc')
      .optional()
      .isInt({ min: 0, max: 100 })
      .withMessage('eval_cc không hợp lệ')
      .toInt(),
    body('eval_gk')
      .optional()
      .isInt({ min: 0, max: 100 })
      .withMessage('eval_gk không hợp lệ')
      .toInt(),
    body('eval_ck')
      .optional()
      .isInt({ min: 0, max: 100 })
      .withMessage('eval_ck không hợp lệ')
      .toInt()
  ]),
  courseController.updateCourse
);

router.delete(
  '/:id',
  authorize('admin'),
  validateWithExpressValidator([
    param('id')
      .isUUID()
      .withMessage('ID môn học không hợp lệ')
  ]),
  courseController.deleteCourse
);

module.exports = router;
