const express = require('express');
const { body, param } = require('express-validator');
const chatController = require('../controllers/chat.controller');
const { auth } = require('../middlewares/auth');
const { validateWithExpressValidator } = require('../middlewares/validation');

const router = express.Router();

// Middleware xác thực cho tất cả các route
router.use(auth());

/**
 * @route GET /api/chat/conversations
 * @desc Lấy danh sách các cuộc trò chuyện
 * @access Private
 */
router.get('/conversations', chatController.getConversations);

/**
 * @route GET /api/chat/history/:receiverId
 * @desc Lấy lịch sử trò chuyện với một người dùng
 * @access Private
 */
router.get(
  '/history/:receiverId',
  validateWithExpressValidator([
    param('receiverId')
      .isUUID()
      .withMessage('ID người nhận không hợp lệ')
  ]),
  chatController.getChatHistory
);

/**
 * @route POST /api/chat/send
 * @desc Gửi tin nhắn
 * @access Private
 */
router.post(
  '/send',
  validateWithExpressValidator([
    body('receiverId')
      .isUUID()
      .withMessage('ID người nhận không hợp lệ'),
    body('content')
      .trim()
      .notEmpty()
      .withMessage('Nội dung không được để trống')
      .isLength({ max: 6000000 })
      .withMessage('Nội dung không được vượt quá giới hạn cho phép')
  ]),
  chatController.sendMessage
);

/**
 * @route PATCH /api/chat/read/:senderId
 * @desc Đánh dấu tin nhắn đã đọc
 * @access Private
 */
router.patch(
  '/read/:senderId',
  validateWithExpressValidator([
    param('senderId')
      .isUUID()
      .withMessage('ID người gửi không hợp lệ')
  ]),
  chatController.markAsRead
);

module.exports = router;
