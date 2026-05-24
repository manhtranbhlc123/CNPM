const { Faq } = require('../models');

function getTopicLabel(topic) {
  const map = {
    'tai-khoan': 'Tài khoản & Đăng nhập',
    'hoc-tap': 'Học tập & Tín chỉ',
    'hoc-phi': 'Học phí',
  };
  return map[topic] || topic;
}

const getFaqList = async (req, res, next) => {
  try {
    const topic = String(req.query.topic || 'all').trim();

    const where = {};
    if (topic !== 'all') {
      where.category = topic;
    }

    const faqs = await Faq.findAll({
      where,
      order: [['created_at', 'DESC']],
    });

    const items = (faqs || []).map((row) => ({
      id: row.faq_id,
      topic: row.category,
      topicLabel: getTopicLabel(row.category),
      question: row.question,
      answer: row.answer,
    }));

    res.json({
      success: true,
      data: {
        items,
      },
    });
  } catch (error) {
    next(error);
  }
};

const createFaq = async (req, res, next) => {
  try {
    const { question, answer, category } = req.body;

    const created = await Faq.create({
      question,
      answer,
      category,
    });

    res.status(201).json({
      success: true,
      data: {
        item: {
          id: created.faq_id,
          topic: created.category,
          topicLabel: getTopicLabel(created.category),
          question: created.question,
          answer: created.answer,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getFaqList,
  createFaq,
};
