const { Class, User, Course, StudentClass, TeacherClass, sequelize } = require('../models');
const ApiError = require('../utils/ApiError');
const { Op } = require('sequelize');

/**
 * Get all classes with filtering and pagination
 */
const getAllClasses = async (req, res, next) => {
  try {
    const { 
      courseId, 
      teacherId, 
      semester, 
      year,
      search,
      page = 1, 
      limit = 10 
    } = req.query;

    const currentUserId = (req.user && (req.user.id || req.user.user_id)) || null;
    const currentRole = (req.user && req.user.role) || null;

    const offset = (page - 1) * limit;
    const whereClause = {};

    // Apply filters
    if (courseId) whereClause.course_id = courseId;
    if (semester) whereClause.semester = semester;
    if (year) whereClause.year = year;

    // Search by class code or name
    if (search) {
      whereClause[Op.or] = [
        { class_code: { [Op.like]: `%${search}%` } },
        { '$course.course_name$': { [Op.like]: `%${search}%` } }
      ];
    }

    // If teacher filter is applied
    let includeTeacherClause = [];
    const effectiveTeacherId = teacherId || (currentRole === 'advisor' ? currentUserId : null);
    if (effectiveTeacherId) {
      includeTeacherClause = [
        {
          model: User,
          as: 'teachers',
          where: { id: effectiveTeacherId },
          attributes: [],
          through: { attributes: [] }
        }
      ];
    }

    const { count, rows: classes } = await Class.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: Course,
          as: 'course',
          attributes: ['course_id', 'course_code', 'course_name', 'credits']
        },
        {
          model: User,
          as: 'students',
          attributes: ['id', 'full_name', 'email', 'email_school', 'class_name', 'student_status'],
          through: { attributes: [] },
          required: false
        },
        ...includeTeacherClause
      ],
      distinct: true,
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['created_at', 'DESC']]
    });

    res.json({
      success: true,
      data: {
        classes,
        pagination: {
          total: count,
          page: parseInt(page),
          totalPages: Math.ceil(count / limit)
        }
      }
    });
  } catch (error) {
    next(ApiError.internal('Lỗi khi lấy danh sách lớp học'));
  }
};

/**
 * Get class by ID
 */
const getClassById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const classData = await Class.findByPk(id, {
      include: [
        {
          model: Course,
          as: 'course',
          attributes: ['course_id', 'course_code', 'course_name', 'credits', 'description']
        },
        {
          model: User,
          as: 'students',
          attributes: ['id', 'full_name', 'email', 'email_school', 'class_name', 'student_status', 'avatar'],
          through: { attributes: [] }
        },
        {
          model: User,
          as: 'teachers',
          attributes: ['id', 'full_name', 'email', 'avatar'],
          through: { attributes: [] }
        }
      ]
    });

    if (!classData) {
      return next(ApiError.notFound('Lớp học không tồn tại'));
    }

    res.json({
      success: true,
      data: classData
    });
  } catch (error) {
    next(ApiError.internal('Lỗi khi lấy thông tin lớp học'));
  }
};

/**
 * Create a new class
 */
const createClass = async (req, res, next) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { 
      course_id, 
      class_code, 
      semester, 
      year, 
      max_students, 
      teacher_ids = [],
      schedule 
    } = req.body;

    // Validate required fields
    if (!course_id || !class_code || !semester || !year) {
      await transaction.rollback();
      return next(ApiError.badRequest('Vui lòng điền đầy đủ thông tin bắt buộc'));
    }

    // Check if class code already exists
    const existingClass = await Class.findOne({
      where: { class_code },
      transaction
    });

    if (existingClass) {
      await transaction.rollback();
      return next(ApiError.badRequest('Mã lớp đã tồn tại'));
    }

    // Create class
    const newClass = await Class.create({
      course_id,
      class_code,
      semester,
      year,
      max_students,
      schedule: schedule || null,
      current_students: 0
    }, { transaction });

    // Add teachers to class
    if (teacher_ids && teacher_ids.length > 0) {
      const teacherClasses = teacher_ids.map(teacherId => ({
        class_id: newClass.id,
        teacher_id: teacherId
      }));
      
      await TeacherClass.bulkCreate(teacherClasses, { transaction });
    }

    await transaction.commit();

    res.status(201).json({
      success: true,
      data: newClass
    });
  } catch (error) {
    await transaction.rollback();
    next(ApiError.internal('Lỗi khi tạo lớp học mới'));
  }
};

/**
 * Update class information
 */
const updateClass = async (req, res, next) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { id } = req.params;
    const { 
      course_id, 
      class_code, 
      semester, 
      year, 
      max_students, 
      teacher_ids,
      schedule
    } = req.body;

    const classData = await Class.findByPk(id, { transaction });
    
    if (!classData) {
      await transaction.rollback();
      return next(ApiError.notFound('Lớp học không tồn tại'));
    }

    // Check if class code is being updated and already exists
    if (class_code && class_code !== classData.class_code) {
      const existingClass = await Class.findOne({
        where: { class_code },
        transaction
      });

      if (existingClass) {
        await transaction.rollback();
        return next(ApiError.badRequest('Mã lớp đã tồn tại'));
      }
      classData.class_code = class_code;
    }

    // Update class fields
    if (course_id) classData.course_id = course_id;
    if (semester) classData.semester = semester;
    if (year) classData.year = year;
    if (max_students) classData.max_students = max_students;
    if (schedule) classData.schedule = schedule;

    await classData.save({ transaction });

    // Update teachers if provided
    if (Array.isArray(teacher_ids)) {
      // Remove existing teacher associations
      await TeacherClass.destroy({
        where: { class_id: id },
        transaction
      });

      // Add new teacher associations
      if (teacher_ids.length > 0) {
        const teacherClasses = teacher_ids.map(teacherId => ({
          class_id: id,
          teacher_id: teacherId
        }));
        
        await TeacherClass.bulkCreate(teacherClasses, { transaction });
      }
    }

    await transaction.commit();

    res.json({
      success: true,
      data: classData
    });
  } catch (error) {
    await transaction.rollback();
    next(ApiError.internal('Lỗi khi cập nhật thông tin lớp học'));
  }
};

/**
 * Delete a class
 */
const deleteClass = async (req, res, next) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { id } = req.params;

    const classData = await Class.findByPk(id, { transaction });
    
    if (!classData) {
      await transaction.rollback();
      return next(ApiError.notFound('Lớp học không tồn tại'));
    }

    // Check if class has students enrolled
    if (classData.current_students > 0) {
      await transaction.rollback();
      return next(ApiError.badRequest('Không thể xóa lớp đã có sinh viên đăng ký'));
    }

    // Delete related records
    await StudentClass.destroy({
      where: { class_id: id },
      transaction
    });

    await TeacherClass.destroy({
      where: { class_id: id },
      transaction
    });

    // Delete class
    await classData.destroy({ transaction });

    await transaction.commit();

    res.json({
      success: true,
      message: 'Đã xóa lớp học thành công'
    });
  } catch (error) {
    await transaction.rollback();
    next(ApiError.internal('Lỗi khi xóa lớp học'));
  }
};

/**
 * Enroll student in a class
 */
const enrollStudent = async (req, res, next) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { classId, studentId } = req.params;

    // Check if class exists and has available slots
    const classData = await Class.findByPk(classId, { transaction });
    
    if (!classData) {
      await transaction.rollback();
      return next(ApiError.notFound('Lớp học không tồn tại'));
    }

    if (classData.current_students >= classData.max_students) {
      await transaction.rollback();
      return next(ApiError.badRequest('Lớp học đã đầy'));
    }

    // Check if student exists
    const student = await User.findByPk(studentId, { 
      where: { role: 'student' },
      transaction 
    });
    
    if (!student) {
      await transaction.rollback();
      return next(ApiError.notFound('Sinh viên không tồn tại'));
    }

    // Check if student is already enrolled
    const existingEnrollment = await StudentClass.findOne({
      where: { class_id: classId, student_id: studentId },
      transaction
    });

    if (existingEnrollment) {
      await transaction.rollback();
      return next(ApiError.badRequest('Sinh viên đã đăng ký lớp này'));
    }

    // Enroll student
    await StudentClass.create({
      class_id: classId,
      student_id: studentId,
      enrolled_at: new Date()
    }, { transaction });

    // Update student count
    await classData.increment('current_students', { transaction });

    await transaction.commit();

    res.status(201).json({
      success: true,
      message: 'Đăng ký lớp học thành công'
    });
  } catch (error) {
    await transaction.rollback();
    next(ApiError.internal('Lỗi khi đăng ký lớp học'));
  }
};

/**
 * Remove student from a class
 */
const removeStudent = async (req, res, next) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { classId, studentId } = req.params;

    // Find and delete enrollment
    const result = await StudentClass.destroy({
      where: { class_id: classId, student_id: studentId },
      transaction
    });

    if (result === 0) {
      await transaction.rollback();
      return next(ApiError.notFound('Không tìm thấy đăng ký lớp học'));
    }

    // Update student count
    await Class.decrement('current_students', {
      where: { id: classId },
      by: 1,
      transaction
    });

    await transaction.commit();

    res.json({
      success: true,
      message: 'Đã xóa sinh viên khỏi lớp học'
    });
  } catch (error) {
    await transaction.rollback();
    next(ApiError.internal('Lỗi khi xóa sinh viên khỏi lớp học'));
  }
};

module.exports = {
  getAllClasses,
  getClassById,
  createClass,
  updateClass,
  deleteClass,
  enrollStudent,
  removeStudent
};
