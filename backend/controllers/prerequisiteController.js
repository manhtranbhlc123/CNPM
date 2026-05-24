const PrerequisiteService = require('../services/prerequisiteService');

// Lấy tất cả môn tiên quyết của một môn học
const getPrerequisitesByCourseId = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    const result = await PrerequisiteService.getPrerequisitesByCourseId(courseId);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Lấy tất cả môn học yêu cầu môn học này làm tiên quyết
const getCoursesRequiringThis = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    const result = await PrerequisiteService.getCoursesRequiringThis(courseId);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Thêm môn tiên quyết
const addPrerequisite = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    const { required_course_id } = req.body;

    if (!required_course_id) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng cung cấp mã môn học tiên quyết'
      });
    }

    const result = await PrerequisiteService.addPrerequisite(courseId, required_course_id);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
};

// Xóa môn tiên quyết
const removePrerequisite = async (req, res, next) => {
  try {
    const { courseId, requiredCourseId } = req.params;
    const result = await PrerequisiteService.removePrerequisite(courseId, requiredCourseId);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Xóa tất cả môn tiên quyết của một môn học
const removeAllPrerequisites = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    const result = await PrerequisiteService.removeAllPrerequisites(courseId);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Thêm nhiều môn tiên quyết cùng lúc
const addMultiplePrerequisites = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    const { required_course_ids } = req.body;

    if (!required_course_ids || !Array.isArray(required_course_ids) || required_course_ids.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng cung cấp danh sách mã môn học tiên quyết hợp lệ'
      });
    }

    const result = await PrerequisiteService.addMultiplePrerequisites(courseId, required_course_ids);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
};

// Lấy tất cả môn học không có tiên quyết
const getCoursesWithoutPrerequisites = async (req, res, next) => {
  try {
    const result = await PrerequisiteService.getCoursesWithoutPrerequisites();
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Lấy tất cả môn học có tiên quyết
const getCoursesWithPrerequisites = async (req, res, next) => {
  try {
    const result = await PrerequisiteService.getCoursesWithPrerequisites();
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Kiểm tra student đã hoàn thành tất cả môn tiên quyết chưa
const checkPrerequisitesCompleted = async (req, res, next) => {
  try {
    const studentId = req.user.user_id;
    const { courseId } = req.params;

    if (!courseId) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng cung cấp mã môn học'
      });
    }

    const result = await PrerequisiteService.checkPrerequisitesCompleted(studentId, courseId);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getPrerequisitesByCourseId,
  getCoursesRequiringThis,
  addPrerequisite,
  removePrerequisite,
  removeAllPrerequisites,
  addMultiplePrerequisites,
  getCoursesWithoutPrerequisites,
  getCoursesWithPrerequisites,
  checkPrerequisitesCompleted
};

