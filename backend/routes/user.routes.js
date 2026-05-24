const express = require('express');
const { body, param, query } = require('express-validator');
const userController = require('../controllers/user.controller');
const { auth, authorize } = require('../middlewares/auth');
const { validateWithExpressValidator } = require('../middlewares/validation');

const router = express.Router();

// Middleware xác thực và phân quyền (chỉ admin)
router.use(auth(), authorize('admin'));

/**
 * @route GET /api/users
 * @desc Lấy danh sách người dùng (phân trang, lọc)
 * @access Private/Admin
 */
router.get(
  '/',
  validateWithExpressValidator([
    query('role')
      .optional()
      .isIn(['student', 'advisor', 'admin'])
      .withMessage('Vai trò không hợp lệ'),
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
  (req, res, next) => userController.getAll(req, res, next)
);

/**
 * @route POST /api/users
 * @desc Tạo người dùng mới
 * @access Private/Admin
 */
router.post(
  '/',
  validateWithExpressValidator([
    body('email')
      .isEmail()
      .withMessage('Email không hợp lệ')
      .normalizeEmail(),
    body('password')
      .isLength({ min: 6 })
      .withMessage('Mật khẩu phải có ít nhất 6 ký tự'),
    body('full_name')
      .trim()
      .notEmpty()
      .withMessage('Họ tên không được để trống')
      .isLength({ max: 100 })
      .withMessage('Họ tên không được vượt quá 100 ký tự'),
    body('role')
      .isIn(['student', 'advisor', 'admin'])
      .withMessage('Vai trò không hợp lệ'),
    body('class_id')
      .optional()
      .isUUID()
      .withMessage('class_id không hợp lệ'),
    body('managed_class_ids')
      .optional()
      .isArray()
      .withMessage('managed_class_ids phải là mảng'),
    body('managed_class_ids.*')
      .optional()
      .isUUID()
      .withMessage('managed_class_ids có phần tử không hợp lệ'),
    // Thêm các validation khác tùy theo role
  ]),
  userController.createUser
);

router.get('/stats/created-daily', (req, res, next) => userController.getCreatedUsersDaily(req, res, next));

/**
 * @route GET /api/users/:id
 * @desc Lấy thông tin chi tiết người dùng
 * @access Private/Admin
 */
router.get(
  '/:id',
  validateWithExpressValidator([
    param('id')
      .isUUID()
      .withMessage('ID người dùng không hợp lệ')
  ]),
  userController.getUserById
);

/**
 * @route PUT /api/users/:id
 * @desc Cập nhật thông tin người dùng
 * @access Private/Admin
 */
router.put(
  '/:id',
  validateWithExpressValidator([
    param('id')
      .isUUID()
      .withMessage('ID người dùng không hợp lệ'),
    body('email')
      .optional()
      .isEmail()
      .withMessage('Email không hợp lệ')
      .normalizeEmail(),
    body('email_school')
      .optional({ nullable: true })
      .isEmail()
      .withMessage('Email trường không hợp lệ')
      .normalizeEmail(),
    body('full_name')
      .optional()
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Họ tên phải từ 2 đến 100 ký tự'),
    body('role')
      .optional()
      .isIn(['student', 'advisor', 'admin'])
      .withMessage('Vai trò không hợp lệ'),
    body('class_id')
      .optional()
      .isUUID()
      .withMessage('class_id không hợp lệ'),
    body('managed_class_ids')
      .optional()
      .isArray()
      .withMessage('managed_class_ids phải là mảng'),
    body('managed_class_ids.*')
      .optional()
      .isUUID()
      .withMessage('managed_class_ids có phần tử không hợp lệ')
  ]),
  userController.updateUser
);

/**
 * @route DELETE /api/users/:id
 * @desc Xóa người dùng
 * @access Private/Admin
 */
router.delete(
  '/:id',
  validateWithExpressValidator([
    param('id')
      .isUUID()
      .withMessage('ID người dùng không hợp lệ')
  ]),
  userController.deleteUser
);

/**
 * @route PATCH /api/users/:id/status
 * @desc Cập nhật trạng thái người dùng (active/inactive)
 * @access Private/Admin
 */
router.patch(
  '/:id/status',
  validateWithExpressValidator([
    param('id')
      .isUUID()
      .withMessage('ID người dùng không hợp lệ'),
    body('is_active')
      .isBoolean()
      .withMessage('Trạng thái phải là true hoặc false')
  ]),
  userController.updateStatus
);

module.exports = router;
