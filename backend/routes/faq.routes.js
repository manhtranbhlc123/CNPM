const express = require('express');
const { body, query } = require('express-validator');

const faqController = require('../controllers/faqController');
const { auth, authorize } = require('../middlewares/auth');
const { validateWithExpressValidator } = require('../middlewares/validation');

const router = express.Router();

router.use(auth());

router.get(
  '/',
  validateWithExpressValidator([
    query('topic')
      .optional()
      .isIn(['all', 'tai-khoan', 'hoc-tap', 'hoc-phi'])
      .withMessage('Chủ đề không hợp lệ'),
  ]),
  faqController.getFaqList
);

router.post(
  '/',
  authorize('admin'),
  validateWithExpressValidator([
    body('category')
      .trim()
      .isIn(['tai-khoan', 'hoc-tap', 'hoc-phi'])
      .withMessage('Chủ đề không hợp lệ'),
    body('question')
      .trim()
      .notEmpty()
      .withMessage('Câu hỏi không được để trống'),
    body('answer')
      .trim()
      .notEmpty()
      .withMessage('Câu trả lời không được để trống'),
  ]),
  faqController.createFaq
);

module.exports = router;
