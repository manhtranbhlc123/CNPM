const express = require('express');
const { query, param } = require('express-validator');
const notificationController = require('../controllers/notification.controller');
const { auth } = require('../middlewares/auth');
const { validateWithExpressValidator } = require('../middlewares/validation');

const router = express.Router();

// Middleware xác thực cho tất cả các route
router.use(auth());

/**
 * @route GET /api/notifications
 * @desc Lấy danh sách thông báo (phân trang)
 * @access Private
 */
router.get(
  '/',
  validateWithExpressValidator([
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
  notificationController.getUserNotifications
);

/**
 * @route GET /api/notifications/unread-count
 * @desc Đếm số thông báo chưa đọc
 * @access Private
 */
router.get('/unread-count', notificationController.getUnreadCount);

/**
 * @route PATCH /api/notifications/read/:notificationId
 * @desc Đánh dấu một thông báo đã đọc
 * @access Private
 */
router.patch(
  '/read/:notificationId',
  validateWithExpressValidator([
    param('notificationId')
      .isUUID()
      .withMessage('ID thông báo không hợp lệ')
  ]),
  notificationController.markAsRead
);

/**
 * @route PATCH /api/notifications/read-all
 * @desc Đánh dấu tất cả thông báo đã đọc
 * @access Private
 */
router.patch('/read-all', notificationController.markAllAsRead);

/**
 * @route DELETE /api/notifications/:notificationId
 * @desc Xóa một thông báo
 * @access Private
 */
router.delete(
  '/:notificationId',
  validateWithExpressValidator([
    param('notificationId')
      .isUUID()
      .withMessage('ID thông báo không hợp lệ')
  ]),
  notificationController.deleteNotification
);

/**
 * @route DELETE /api/notifications
 * @desc Xóa tất cả thông báo
 * @access Private
 */
router.delete('/', notificationController.clearAllNotifications);

module.exports = router;
