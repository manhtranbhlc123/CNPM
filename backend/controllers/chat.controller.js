const { Message, User, StudentTag, AcademicClass } = require('../models');
const ApiError = require('../utils/ApiError');
const { Op } = require('sequelize');

async function canChatWith(userId, userRole, otherUserId) {
  if (!userId || !otherUserId) return false;
  if (String(userId) === String(otherUserId)) return false;

  const role = String(userRole || '').toLowerCase();

  if (role === 'student') {
    const tag = await StudentTag.findOne({
      where: {
        student_id: userId,
        advisor_id: otherUserId,
      },
    });

    if (tag) return true;

    // Fallback: allow if advisor manages student's academic class
    const student = await User.findByPk(userId, {
      attributes: ['id', 'role', 'class_id'],
    });
    if (!student || String(student.role || '').toLowerCase() !== 'student') return false;
    if (!student.class_id) return false;

    const advisor = await User.findByPk(otherUserId, {
      attributes: ['id', 'role'],
    });
    if (!advisor || String(advisor.role || '').toLowerCase() !== 'advisor') return false;

    const cls = await AcademicClass.findByPk(String(student.class_id), {
      attributes: ['class_id', 'advisor_id'],
    });
    return !!(cls && String(cls.advisor_id || '') === String(otherUserId));
  }

  if (role === 'advisor') {
    const tag = await StudentTag.findOne({
      where: {
        advisor_id: userId,
        student_id: otherUserId,
      },
    });

    if (tag) return true;

    // Fallback: allow if advisor manages student's academic class
    const advisor = await User.findByPk(userId, {
      attributes: ['id', 'role'],
    });
    if (!advisor || String(advisor.role || '').toLowerCase() !== 'advisor') return false;

    const student = await User.findByPk(otherUserId, {
      attributes: ['id', 'role', 'class_id'],
    });
    if (!student || String(student.role || '').toLowerCase() !== 'student') return false;
    if (!student.class_id) return false;

    const cls = await AcademicClass.findByPk(String(student.class_id), {
      attributes: ['class_id', 'advisor_id'],
    });
    return !!(cls && String(cls.advisor_id || '') === String(userId));
  }

  return false;
}

/**
 * Get chat history between two users
 */
const getChatHistory = async (req, res, next) => {
  try {
    const { receiverId } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;

    // Validate receiver exists
    const receiver = await User.findByPk(receiverId);
    if (!receiver) {
      return next(ApiError.notFound('Người dùng không tồn tại'));
    }

    const allowed = await canChatWith(userId, userRole, receiverId);
    if (!allowed) {
      return next(ApiError.forbidden('Bạn không có quyền chat với người dùng này'));
    }

    const messages = await Message.findAll({
      where: {
        [Op.or]: [
          { sender_id: userId, receiver_id: receiverId },
          { sender_id: receiverId, receiver_id: userId }
        ]
      },
      order: [['created_at', 'ASC']],
      include: [
        { model: User, as: 'sender', attributes: ['id', 'full_name', 'avatar'] },
        { model: User, as: 'receiver', attributes: ['id', 'full_name', 'avatar'] }
      ]
    });

    // Mark messages as read
    await Message.update(
      { is_read: true },
      {
        where: {
          sender_id: receiverId,
          receiver_id: userId,
          is_read: false
        }
      }
    );

    res.json({
      success: true,
      data: messages
    });
  } catch (error) {
    next(ApiError.internal('Lỗi khi lấy lịch sử trò chuyện'));
  }
};

/**
 * Send a message
 */
const sendMessage = async (req, res, next) => {
  try {
    const { receiverId, content } = req.body;
    const userId = req.user.id;
    const userRole = req.user.role;

    // Validate input
    if (!receiverId || !content) {
      return next(ApiError.badRequest('Vui lòng điền đầy đủ thông tin'));
    }

    // Check if receiver exists
    const receiver = await User.findByPk(receiverId);
    if (!receiver) {
      return next(ApiError.notFound('Người nhận không tồn tại'));
    }

    const allowed = await canChatWith(userId, userRole, receiverId);
    if (!allowed) {
      return next(ApiError.forbidden('Bạn không có quyền chat với người dùng này'));
    }

    // Create message
    const message = await Message.create({
      sender_id: userId,
      receiver_id: receiverId,
      content: content.trim(),
      is_read: false
    });

    // Emit socket event for real-time chat
    if (req.io) {
      const newMessage = await Message.findByPk(message.message_id, {
        include: [
          { model: User, as: 'sender', attributes: ['id', 'full_name', 'avatar'] },
          { model: User, as: 'receiver', attributes: ['id', 'full_name', 'avatar'] }
        ]
      });
      
      // Emit to sender
      req.io.to(`user_${userId}`).emit('new_message', newMessage);
      // Emit to receiver
      req.io.to(`user_${receiverId}`).emit('new_message', newMessage);
    }

    res.status(201).json({
      success: true,
      data: message
    });
  } catch (error) {
    next(ApiError.internal('Gửi tin nhắn thất bại'));
  }
};

/**
 * Get list of conversations
 */
const getConversations = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const userRole = req.user.role;

    const role = String(userRole || '').toLowerCase();

    // Eligible partners based on AcademicClass.advisor_id + fallback StudentTag mapping
    let eligibleUsers = [];
    if (role === 'student') {
      const student = await User.findByPk(userId, {
        attributes: ['id', 'class_id'],
      });

      // If student doesn't have class_id yet, fallback to StudentTag
      if (student && student.class_id) {
        const cls = await AcademicClass.findByPk(String(student.class_id), {
          attributes: ['class_id', 'advisor_id'],
        });
        if (cls && cls.advisor_id) {
          const advisor = await User.findByPk(String(cls.advisor_id), {
            attributes: ['id', 'full_name', 'avatar', 'email'],
          });
          if (advisor) eligibleUsers = [advisor];
        }
      }

      if (!eligibleUsers.length) {
        const tags = await StudentTag.findAll({
          where: { student_id: userId },
          include: [
            {
              model: User,
              as: 'advisor',
              attributes: ['id', 'full_name', 'avatar', 'email'],
            },
          ],
          order: [['created_at', 'DESC']],
        });
        eligibleUsers = (tags || []).map((t) => (t ? t.advisor : null)).filter(Boolean);
      }
    } else if (role === 'advisor') {
      const classes = await AcademicClass.findAll({
        where: { advisor_id: userId },
        attributes: ['class_id'],
        order: [['class_name', 'ASC']],
      });
      const classIds = Array.from(
        new Set((classes || []).map((c) => (c && c.class_id ? String(c.class_id) : '')).filter(Boolean))
      );

      if (classIds.length) {
        eligibleUsers = await User.findAll({
          where: {
            role: 'student',
            class_id: { [Op.in]: classIds },
          },
          attributes: ['id', 'full_name', 'avatar', 'email', 'class_name'],
          order: [['created_at', 'DESC']],
        });
      }

      if (!eligibleUsers.length) {
        const tags = await StudentTag.findAll({
          where: { advisor_id: userId },
          include: [
            {
              model: User,
              as: 'student',
              attributes: ['id', 'full_name', 'avatar', 'email', 'class_name'],
            },
          ],
          order: [['created_at', 'DESC']],
        });
        eligibleUsers = (tags || []).map((t) => (t ? t.student : null)).filter(Boolean);
      }
    } else {
      return next(ApiError.forbidden('Chức năng chat chỉ dành cho sinh viên và CVHT'));
    }

    // Deduplicate eligible users by id
    const seen = new Set();
    eligibleUsers = (eligibleUsers || []).filter((u) => {
      const id = u && u.id ? String(u.id) : '';
      if (!id) return false;
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });

    // If no eligible users, return empty list
    if (!eligibleUsers.length) {
      return res.json({
        success: true,
        data: [],
      });
    }

    // Build conversations with last message + unread count
    const result = [];
    for (const otherUser of eligibleUsers) {
      const otherUserId = otherUser.id;

      const lastMessage = await Message.findOne({
        where: {
          [Op.or]: [
            { sender_id: userId, receiver_id: otherUserId },
            { sender_id: otherUserId, receiver_id: userId },
          ],
        },
        order: [['created_at', 'DESC']],
      });

      const unreadCount = await Message.count({
        where: {
          sender_id: otherUserId,
          receiver_id: userId,
          is_read: false,
        },
      });

      result.push({
        userId: otherUserId,
        fullName: otherUser.full_name,
        avatar: otherUser.avatar,
        email: otherUser.email,
        lastMessage: lastMessage
          ? {
              content: lastMessage.content,
              createdAt: lastMessage.created_at,
              isRead: lastMessage.is_read,
              isSender: String(lastMessage.sender_id) === String(userId),
            }
          : null,
        unreadCount,
      });
    }

    // Sort by last message time desc (no message goes last)
    result.sort((a, b) => {
      const at = a.lastMessage && a.lastMessage.createdAt ? new Date(a.lastMessage.createdAt).getTime() : 0;
      const bt = b.lastMessage && b.lastMessage.createdAt ? new Date(b.lastMessage.createdAt).getTime() : 0;
      return bt - at;
    });

    return res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(ApiError.internal('Lỗi khi lấy danh sách trò chuyện'));
  }
};

/**
 * Mark messages as read
 */
const markAsRead = async (req, res, next) => {
  try {
    const { senderId } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;

    const allowed = await canChatWith(userId, userRole, senderId);
    if (!allowed) {
      return next(ApiError.forbidden('Bạn không có quyền chat với người dùng này'));
    }

    await Message.update(
      { is_read: true },
      {
        where: {
          sender_id: senderId,
          receiver_id: userId,
          is_read: false
        }
      }
    );

    res.json({
      success: true,
      message: 'Đã đánh dấu đã đọc'
    });
  } catch (error) {
    next(ApiError.internal('Lỗi khi cập nhật trạng thái tin nhắn'));
  }
};

module.exports = {
  getChatHistory,
  sendMessage,
  getConversations,
  markAsRead
};
