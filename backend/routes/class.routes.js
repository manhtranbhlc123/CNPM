const express = require('express');
const { body, param, query } = require('express-validator');
const classController = require('../controllers/class.controller');
const { auth, authorize } = require('../middlewares/auth');
const { validateWithExpressValidator } = require('../middlewares/validation');

const router = express.Router();

// Middleware xác thực
router.use(auth());

/**
 * @route GET /api/classes
 * @desc Lấy danh sách lớp học (phân trang, lọc)
 * @access Private
 */
router.get(
  '/',
  validateWithExpressValidator([
    query('courseId')
      .optional()
      .isUUID()
      .withMessage('ID môn học không hợp lệ'),
    query('teacherId')
      .optional()
      .isUUID()
      .withMessage('ID giảng viên không hợp lệ'),
    query('semester')
      .optional()
      .isIn(['HK1', 'HK2', 'HK3'])
      .withMessage('Học kỳ không hợp lệ'),
    query('year')
      .optional()
      .isInt({ min: 2000, max: 2100 })
      .withMessage('Năm học không hợp lệ')
      .toInt(),
    query('search')
      .optional()
      .trim()
      .isLength({ min: 2 })
      .withMessage('Từ khóa tìm kiếm phải có ít nhất 2 ký tự'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 50 })
      .withMessage('Giới hạn phải là số từ 1 đến 50')
      .toInt(),
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Số trang phải lớn hơn 0')
      .toInt()
  ]),
  classController.getAllClasses
);

/**
 * @route POST /api/classes
 * @desc Tạo lớp học mới
 * @access Private/Admin
 */
router.post(
  '/',
  authorize('admin'),
  validateWithExpressValidator([
    body('course_id')
      .isUUID()
      .withMessage('ID môn học không hợp lệ'),
    body('class_code')
      .trim()
      .notEmpty()
      .withMessage('Mã lớp không được để trống')
      .isLength({ max: 20 })
      .withMessage('Mã lớp không được vượt quá 20 ký tự'),
    body('semester')
      .isIn(['HK1', 'HK2', 'HK3'])
      .withMessage('Học kỳ không hợp lệ'),
    body('year')
      .isInt({ min: 2000, max: 2100 })
      .withMessage('Năm học không hợp lệ')
      .toInt(),
    body('max_students')
      .optional()
      .isInt({ min: 1, max: 200 })
      .withMessage('Số lượng sinh viên tối đa phải từ 1 đến 200')
      .toInt(),
    body('teacher_ids')
      .optional()
      .isArray()
      .withMessage('Danh sách giảng viên phải là mảng'),
    body('teacher_ids.*')
      .isUUID()
      .withMessage('ID giảng viên không hợp lệ'),
    body('schedule')
      .optional()
      .isString()
      .withMessage('Lịch học phải là chuỗi')
  ]),
  classController.createClass
);

/**
 * @route GET /api/classes/:id
 * @desc Lấy thông tin chi tiết lớp học
 * @access Private
 */
router.get(
  '/:id',
  validateWithExpressValidator([
    param('id')
      .isUUID()
      .withMessage('ID lớp học không hợp lệ')
  ]),
  classController.getClassById
);

/**
 * @route PUT /api/classes/:id
 * @desc Cập nhật thông tin lớp học
 * @access Private/Admin
 */
router.put(
  '/:id',
  authorize('admin'),
  validateWithExpressValidator([
    param('id')
      .isUUID()
      .withMessage('ID lớp học không hợp lệ'),
    body('class_code')
      .optional()
      .trim()
      .notEmpty()
      .withMessage('Mã lớp không được để trống')
      .isLength({ max: 20 })
      .withMessage('Mã lớp không được vượt quá 20 ký tự'),
    body('semester')
      .optional()
      .isIn(['HK1', 'HK2', 'HK3'])
      .withMessage('Học kỳ không hợp lệ'),
    body('year')
      .optional()
      .isInt({ min: 2000, max: 2100 })
      .withMessage('Năm học không hợp lệ')
      .toInt(),
    body('max_students')
      .optional()
      .isInt({ min: 1, max: 200 })
      .withMessage('Số lượng sinh viên tối đa phải từ 1 đến 200')
      .toInt(),
    body('teacher_ids')
      .optional()
      .isArray()
      .withMessage('Danh sách giảng viên phải là mảng'),
    body('teacher_ids.*')
      .isUUID()
      .withMessage('ID giảng viên không hợp lệ')
  ]),
  classController.updateClass
);

/**
 * @route DELETE /api/classes/:id
 * @desc Xóa lớp học
 * @access Private/Admin
 */
router.delete(
  '/:id',
  authorize('admin'),
  validateWithExpressValidator([
    param('id')
      .isUUID()
      .withMessage('ID lớp học không hợp lệ')
  ]),
  classController.deleteClass
);

/**
 * @route POST /api/classes/:classId/enroll/:studentId
 * @desc Đăng ký sinh viên vào lớp
 * @access Private/Admin
 */
router.post(
  '/:classId/enroll/:studentId',
  authorize('admin'),
  validateWithExpressValidator([
    param('classId')
      .isUUID()
      .withMessage('ID lớp học không hợp lệ'),
    param('studentId')
      .isUUID()
      .withMessage('ID sinh viên không hợp lệ')
  ]),
  classController.enrollStudent
);

/**
 * @route DELETE /api/classes/:classId/students/:studentId
 * @desc Xóa sinh viên khỏi lớp
 * @access Private/Admin
 */
router.delete(
  '/:classId/students/:studentId',
  authorize('admin'),
  validateWithExpressValidator([
    param('classId')
      .isUUID()
      .withMessage('ID lớp học không hợp lệ'),
    param('studentId')
      .isUUID()
      .withMessage('ID sinh viên không hợp lệ')
  ]),
  classController.removeStudent
);

module.exports = router;
