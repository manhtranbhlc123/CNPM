const { User, AcademicClass } = require('../models');
const { error, success } = require('../utils/response');
const logger = require('../utils/logger');
const BaseController = require('./base.controller');
const { Op, QueryTypes } = require('sequelize');
const bcrypt = require('bcryptjs');
const { tokenService } = require('../services');
const ApiError = require('../utils/ApiError');

function normalizeStudentStatus(value) {
  if (value === null || typeof value === 'undefined') return null;
  const raw = String(value).trim();
  if (!raw) return null;

  if (raw === '1' || raw === '2' || raw === '3') {
    if (raw === '1') return 'Bình thường';
    if (raw === '2') return 'Bảo lưu';
    return 'Bỏ học';
  }

  const lower = raw.toLowerCase();
  const normalized = lower
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (normalized === 'binh thuong' || normalized === 'binhthuong' || normalized === 'normal') return 'Bình thường';
  if (normalized === 'bao luu' || normalized === 'baoluu' || normalized === 'reserve') return 'Bảo lưu';
  if (normalized === 'bo hoc' || normalized === 'bohoc' || normalized === 'dropout') return 'Bỏ học';

  if (raw === 'Bình thường' || raw === 'Bảo lưu' || raw === 'Bỏ học') return raw;

  return null;
}

class UserController extends BaseController {
  constructor() {
    super(User, {
      allowedFilters: ['role', 'is_active'],
      searchFields: ['email', 'full_name'],
      defaultSort: [['created_at', 'DESC']],
      include: []
    });

    // Bind methods to maintain 'this' context
    this.getUserById = this.getUserById.bind(this);
    this.createUser = this.createUser.bind(this);
    this.updateUser = this.updateUser.bind(this);
    this.deleteUser = this.deleteUser.bind(this);
    this.changePassword = this.changePassword.bind(this);
    this.updateStatus = this.updateStatus.bind(this);
    this.getCreatedUsersDaily = this.getCreatedUsersDaily.bind(this);
  }

  async getCreatedUsersDaily(req, res, next) {
    try {
      const days = 7;
      const end = new Date();
      end.setHours(23, 59, 59, 999);

      const start = new Date();
      start.setDate(end.getDate() - (days - 1));
      start.setHours(0, 0, 0, 0);

      const sequelize = this.model.sequelize;
      const rows = await sequelize.query(
        `SELECT DATE(created_at) AS d, COUNT(*) AS count
         FROM users
         WHERE created_at >= :start AND created_at <= :end
         GROUP BY d
         ORDER BY d ASC`,
        {
          replacements: { start, end },
          type: QueryTypes.SELECT,
        }
      );

      const byDay = new Map();
      (rows || []).forEach((r) => {
        const key = r && r.d != null ? String(r.d) : '';
        const count = r && r.count != null ? Number(r.count) : 0;
        if (!key) return;
        byDay.set(key, Number.isFinite(count) ? count : 0);
      });

      const labels = [];
      const counts = [];
      for (let i = 0; i < days; i += 1) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);

        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        const key = `${yyyy}-${mm}-${dd}`;

        labels.push(`${dd}/${mm}`);
        counts.push(byDay.get(key) || 0);
      }

      res.json(success({ labels, counts, start, end }));
    } catch (error) {
      next(error);
    }
  }

  /**
   * Format user response (remove sensitive data)
   */
  formatUserResponse(user) {
    const userJson = user.toJSON ? user.toJSON() : user;
    const { password, refresh_token, reset_password_token, ...safeUser } = userJson;
    const role = String((safeUser && safeUser.role) || '').toLowerCase();
    if (role === 'student') {
      safeUser.student_status = normalizeStudentStatus(safeUser.student_status);
    }
    return safeUser;
  }

  /**
   * Get user by ID
   */
  async getUserById(req, res, next) {
    try {
      const { id } = req.params;
      
      const user = await this._findById(id, {
        attributes: { exclude: ['password', 'refresh_token', 'reset_password_token'] }
      });

      if (!user) {
        throw new ApiError(404, 'User not found');
      }

      const role = String((user && user.role) || '').toLowerCase();
      const safeUser = this.formatUserResponse(user);

      if (role === 'advisor') {
        const classes = await AcademicClass.findAll({
          where: { advisor_id: user.id },
          attributes: ['class_id'],
          order: [['class_name', 'ASC']],
        });
        safeUser.managed_class_ids = (classes || [])
          .map((c) => (c && c.class_id ? String(c.class_id) : ''))
          .filter(Boolean);
      }

      res.json(success(safeUser));
    } catch (error) {
      next(error);
    }
  }

  /**
   * Create new user
   */
  async createUser(req, res, next) {
    const transaction = await this.model.sequelize.transaction();
    try {
      const { email, password, full_name, role = 'student', managed_class_ids, ...profileData } = req.body;

      const normalizedRole = String(role || 'student').toLowerCase();

      // Check if user exists
      const emailSchool = profileData && profileData.email_school ? profileData.email_school : undefined;
      const existingUser = await User.findOne({
        where: {
          [Op.or]: [
            { email },
            ...(emailSchool ? [{ email_school: emailSchool }] : []),
          ],
        },
      });
      if (existingUser) {
        throw new ApiError(400, 'Email already in use');
      }

      // Normalize: if student has class_id, auto-fill class_name
      if (normalizedRole === 'student' && profileData && profileData.class_id) {
        const cls = await AcademicClass.findByPk(String(profileData.class_id), {
          attributes: ['class_id', 'class_name'],
          transaction,
        });
        if (!cls) {
          throw new ApiError(400, 'Lớp không tồn tại');
        }
        profileData.class_name = cls.class_name;
      }

      if (normalizedRole === 'student' && profileData && typeof profileData.student_status !== 'undefined') {
        profileData.student_status = normalizeStudentStatus(profileData.student_status);
      }

      // Create user
      const user = await this.model.create(
        {
          email,
          password, // Password hashing is handled in model hook
          full_name,
          role: normalizedRole,
          ...profileData,
        },
        { transaction }
      );

      // Advisor: assign managed classes
      if (normalizedRole === 'advisor' && Array.isArray(managed_class_ids) && managed_class_ids.length) {
        const uniqueClassIds = Array.from(
          new Set(
            managed_class_ids
              .map((v) => (v == null ? '' : String(v).trim()))
              .filter(Boolean)
          )
        );

        // Validate class IDs exist
        const classes = await AcademicClass.findAll({
          where: { class_id: uniqueClassIds },
          attributes: ['class_id'],
          transaction,
        });
        const existingIds = new Set((classes || []).map((c) => String(c.class_id)));
        const missing = uniqueClassIds.filter((id) => !existingIds.has(String(id)));
        if (missing.length) {
          throw new ApiError(400, 'Có lớp không tồn tại');
        }

        // Ensure class is not already assigned to another advisor
        const assigned = await AcademicClass.findAll({
          where: {
            class_id: uniqueClassIds,
            advisor_id: { [Op.ne]: null },
          },
          attributes: ['class_id', 'advisor_id'],
          transaction,
        });
        const conflict = (assigned || []).find((c) => c && c.advisor_id);
        if (conflict) {
          throw new ApiError(400, 'Lớp đã có CVHT quản lý');
        }

        await AcademicClass.update(
          { advisor_id: user.id },
          {
            where: { class_id: uniqueClassIds },
            transaction,
          }
        );
      }

      await transaction.commit();
      
      logger.info(`User created: ${user.id}`);
      res.status(201).json(
        success(this.formatUserResponse(user), 'User created successfully')
      );
    } catch (error) {
      await transaction.rollback();
      next(error);
    }
  }

  /**
   * Update user
   */
  async updateUser(req, res, next) {
    const transaction = await this.model.sequelize.transaction();
    try {
      const { id } = req.params;
      const updates = req.body;

      const managedClassIds = Array.isArray(updates.managed_class_ids) ? updates.managed_class_ids : undefined;
      if (typeof updates.managed_class_ids !== 'undefined') {
        delete updates.managed_class_ids;
      }

      const user = await this._findById(id);
      if (!user) {
        throw new ApiError(404, 'User not found');
      }

      // Prevent self-update via admin endpoint
      if (String(req.user.id) === String(user.id)) {
        throw new ApiError(400, 'Cannot modify your own account');
      }

      const role = String((user && user.role) || '').toLowerCase();

      // Student: if updating class_id, auto-fill class_name
      if (role === 'student' && updates && updates.class_id) {
        const cls = await AcademicClass.findByPk(String(updates.class_id), {
          attributes: ['class_id', 'class_name'],
          transaction,
        });
        if (!cls) {
          throw new ApiError(400, 'Lớp không tồn tại');
        }
        updates.class_name = cls.class_name;
      }

      if (role === 'student' && updates && typeof updates.student_status !== 'undefined') {
        updates.student_status = normalizeStudentStatus(updates.student_status);
      }

      // Prevent changing own role/status
      if (req.user.id === user.id && (updates.role || updates.is_active !== undefined)) {
        throw new ApiError(400, 'Cannot modify your own role/status');
      }

      // Update user
      await user.update(updates, { transaction });

      // Advisor: update managed classes mapping if provided
      if (role === 'advisor' && typeof managedClassIds !== 'undefined') {
        const normalized = Array.from(
          new Set(
            (managedClassIds || [])
              .map((v) => (v == null ? '' : String(v).trim()))
              .filter(Boolean)
          )
        );

        const finalClassIds = normalized;

        // Validate class IDs exist
        if (finalClassIds.length) {
          const classes = await AcademicClass.findAll({
            where: { class_id: finalClassIds },
            attributes: ['class_id'],
            transaction,
          });
          if (!classes || classes.length !== finalClassIds.length) {
            throw new ApiError(400, 'Lớp không tồn tại');
          }
        }

        // Remove previous assignments
        await AcademicClass.update(
          { advisor_id: null },
          { where: { advisor_id: user.id }, transaction }
        );

        if (finalClassIds.length) {
          // Ensure no class is already assigned to another advisor
          const assigned = await AcademicClass.findAll({
            where: {
              class_id: finalClassIds,
              advisor_id: { [Op.ne]: null },
            },
            attributes: ['class_id', 'advisor_id'],
            transaction,
          });
          const conflict = (assigned || []).find((c) => String(c.advisor_id) !== String(user.id));
          if (conflict) {
            throw new ApiError(400, 'Lớp đã có CVHT quản lý');
          }

          await AcademicClass.update(
            { advisor_id: user.id },
            { where: { class_id: finalClassIds }, transaction }
          );
        }
      }

      await transaction.commit();
      
      logger.info(`User updated: ${user.id}`);
      res.json(
        success(this.formatUserResponse(user), 'User updated successfully')
      );
    } catch (error) {
      await transaction.rollback();
      next(error);
    }
  }

  /**
   * Delete user
   */
  async deleteUser(req, res, next) {
    const transaction = await this.model.sequelize.transaction();
    try {
      const { id } = req.params;

      // Prevent self-deletion
      if (String(req.user.id) === String(id)) {
        throw new ApiError(400, 'Cannot delete your own account');
      }

      const user = await this._findById(id);
      if (!user) {
        throw new ApiError(404, 'User not found');
      }

      // Delete user
      await user.destroy({ transaction });
      await transaction.commit();

      logger.info(`User deleted: ${id}`);
      res.json(success(null, 'User deleted successfully'));
    } catch (error) {
      await transaction.rollback();
      next(error);
    }
  }

  /**
   * Change user password
   */
  async changePassword(req, res, next) {
    const transaction = await this.model.sequelize.transaction();
    try {
      const { id } = req.params;
      const { currentPassword, newPassword } = req.body;

      if (!newPassword || newPassword.length < 8) {
        throw new ApiError(400, 'Password must be at least 8 characters long');
      }

      const user = await this._findById(id);
      if (!user) {
        throw new ApiError(404, 'User not found');
      }

      // Verify current password if not admin
      if (req.user.role !== 'admin') {
        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if (!isMatch) {
          throw new ApiError(400, 'Current password is incorrect');
        }
      }

      // Update password
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await user.update({ password: hashedPassword }, { transaction });

      // Invalidate all user sessions
      await tokenService.removeAllUserTokens(user.id);

      await transaction.commit();
      
      logger.info(`Password changed for user: ${user.id}`);
      res.json(success(null, 'Password updated successfully'));
    } catch (error) {
      await transaction.rollback();
      next(error);
    }
  }

  /**
   * Update user status (active/inactive)
   */
  async updateStatus(req, res, next) {
    const transaction = await this.model.sequelize.transaction();
    try {
      const { id } = req.params;
      const { is_active } = req.body;

      if (typeof is_active !== 'boolean') {
        throw new ApiError(400, 'Invalid status value');
      }

      // Prevent self-deactivation
      if (req.user.id === id && !is_active) {
        throw new ApiError(400, 'Cannot deactivate your own account');
      }

      const user = await this._findById(id);
      if (!user) {
        throw new ApiError(404, 'User not found');
      }

      await user.update({ is_active }, { transaction });
      await transaction.commit();

      logger.info(`User ${is_active ? 'activated' : 'deactivated'}: ${id}`);
      res.json(
        success({ is_active }, `User ${is_active ? 'activated' : 'deactivated'} successfully`)
      );
    } catch (error) {
      await transaction.rollback();
      next(error);
    }
  }
}

module.exports = new UserController();