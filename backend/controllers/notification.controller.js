const { Notification, User } = require('../models');
const ApiError = require('../utils/ApiError');
const { Op } = require('sequelize');

/**
 * Get all notifications for a user
 */
const getUserNotifications = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { limit = 20, page = 1 } = req.query;
    const offset = (page - 1) * limit;

    const { count, rows: notifications } = await Notification.findAndCountAll({
      where: { user_id: userId },
      order: [['created_at', 'DESC']],
      limit: parseInt(limit),
      offset: parseInt(offset),
      include: [
        {
          model: User,
          as: 'sender',
          attributes: ['id', 'full_name', 'avatar']
        }
      ]
    });

    // Mark notifications as read
    await Notification.update(
      { is_read: true },
      {
        where: {
          user_id: userId,
          is_read: false
        }
      }
    );

    res.json({
      success: true,
      data: {
        notifications,
        pagination: {
          total: count,
          page: parseInt(page),
          totalPages: Math.ceil(count / limit)
        }
      }
    });
  } catch (error) {
    next(ApiError.internal('Lỗi khi lấy thông báo'));
  }
};

/**
 * Get unread notification count
 */
const getUnreadCount = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const count = await Notification.count({
      where: {
        user_id: userId,
        is_read: false
      }
    });

    res.json({
      success: true,
      data: { count }
    });
  } catch (error) {
    next(ApiError.internal('Lỗi khi đếm thông báo chưa đọc'));
  }
};

/**
 * Mark notification as read
 */
const markAsRead = async (req, res, next) => {
  try {
    const { notificationId } = req.params;
    const userId = req.user.id;

    const notification = await Notification.findOne({
      where: {
        id: notificationId,
        user_id: userId
      }
    });

    if (!notification) {
      return next(ApiError.notFound('Thông báo không tồn tại'));
    }

    await notification.update({ is_read: true });

    res.json({
      success: true,
      message: 'Đã đánh dấu đã đọc'
    });
  } catch (error) {
    next(ApiError.internal('Lỗi khi cập nhật thông báo'));
  }
};

/**
 * Mark all notifications as read
 */
const markAllAsRead = async (req, res, next) => {
  try {
    const userId = req.user.id;

    await Notification.update(
      { is_read: true },
      {
        where: {
          user_id: userId,
          is_read: false
        }
      }
    );

    res.json({
      success: true,
      message: 'Đã đánh dấu tất cả là đã đọc'
    });
  } catch (error) {
    next(ApiError.internal('Lỗi khi cập nhật thông báo'));
  }
};

/**
 * Delete a notification
 */
const deleteNotification = async (req, res, next) => {
  try {
    const { notificationId } = req.params;
    const userId = req.user.id;

    const notification = await Notification.findOne({
      where: {
        id: notificationId,
        user_id: userId
      }
    });

    if (!notification) {
      return next(ApiError.notFound('Thông báo không tồn tại'));
    }

    await notification.destroy();

    res.json({
      success: true,
      message: 'Đã xóa thông báo'
    });
  } catch (error) {
    next(ApiError.internal('Lỗi khi xóa thông báo'));
  }
};

/**
 * Clear all notifications
 */
const clearAllNotifications = async (req, res, next) => {
  try {
    const userId = req.user.id;

    await Notification.destroy({
      where: { user_id: userId }
    });

    res.json({
      success: true,
      message: 'Đã xóa tất cả thông báo'
    });
  } catch (error) {
    next(ApiError.internal('Lỗi khi xóa thông báo'));
  }
};

module.exports = {
  getUserNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  clearAllNotifications
};
