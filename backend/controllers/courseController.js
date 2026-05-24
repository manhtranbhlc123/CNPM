const CourseService = require('../services/courseService');

// Lấy tất cả môn học
const getAllCourses = async (req, res, next) => {
  try {
    const includePrerequisites = req.query.includePrerequisites === 'true';
    const result = await CourseService.getAllCourses(includePrerequisites);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Lấy môn học theo ID
const getCourseById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const includePrerequisites = req.query.includePrerequisites === 'true';
    const result = await CourseService.getCourseById(id, includePrerequisites);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Tìm kiếm môn học
const searchCourses = async (req, res, next) => {
  try {
    const { q } = req.query;
    if (!q) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập từ khóa tìm kiếm'
      });
    }
    const result = await CourseService.searchCourses(q);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Lấy môn học theo số tín chỉ
const getCoursesByCredits = async (req, res, next) => {
  try {
    const { credits } = req.params;
    const creditsNum = parseInt(credits);
    
    if (isNaN(creditsNum) || creditsNum < 1) {
      return res.status(400).json({
        success: false,
        message: 'Số tín chỉ không hợp lệ'
      });
    }
    
    const result = await CourseService.getCoursesByCredits(creditsNum);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Lấy môn học theo giảng viên
const getCoursesByLecturer = async (req, res, next) => {
  try {
    const { lecturerId } = req.params;
    const result = await CourseService.getCoursesByLecturer(lecturerId);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Lấy môn học theo học kỳ
const getCoursesBySemester = async (req, res, next) => {
  try {
    const { semester } = req.params;
    const result = await CourseService.getCoursesBySemester(semester);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Lấy môn học với trạng thái hoàn thành của student
const getCoursesWithCompletionStatus = async (req, res, next) => {
  try {
    const studentId = (req.user && (req.user.id || req.user.user_id)) || null;
    const result = await CourseService.getCoursesWithCompletionStatus(studentId);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Lấy môn học có thể đăng ký
const getAvailableCourses = async (req, res, next) => {
  try {
    const studentId = (req.user && (req.user.id || req.user.user_id)) || null;
    const result = await CourseService.getAvailableCourses(studentId);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Gợi ý môn học (không lưu DB)
const getCourseRecommendations = async (req, res, next) => {
  try {
    const studentId = (req.user && (req.user.id || req.user.user_id)) || null;
    const result = await CourseService.getCourseRecommendations(studentId);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Tạo môn học mới (chỉ admin)
const createCourse = async (req, res, next) => {
  try {
    const courseData = req.body;

    const hasAnyEval =
      typeof courseData.eval_cc !== 'undefined' ||
      typeof courseData.eval_gk !== 'undefined' ||
      typeof courseData.eval_ck !== 'undefined';
    if (hasAnyEval) {
      const hasAllEval =
        typeof courseData.eval_cc !== 'undefined' &&
        typeof courseData.eval_gk !== 'undefined' &&
        typeof courseData.eval_ck !== 'undefined';
      if (!hasAllEval) {
        return res.status(400).json({
          success: false,
          message: 'Vui lòng nhập đầy đủ eval_cc, eval_gk, eval_ck'
        });
      }
      const sum = Number(courseData.eval_cc) + Number(courseData.eval_gk) + Number(courseData.eval_ck);
      if (!Number.isFinite(sum) || sum !== 100) {
        return res.status(400).json({
          success: false,
          message: 'Tổng eval_cc + eval_gk + eval_ck phải bằng 100'
        });
      }
    }
    
    // Validate dữ liệu đầu vào
    if (!courseData.course_name || !courseData.credits) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng điền đầy đủ thông tin: tên môn, số tín chỉ'
      });
    }

    if (courseData.credits < 1 || courseData.credits > 10) {
      return res.status(400).json({
        success: false,
        message: 'Số tín chỉ phải từ 1 đến 10'
      });
    }

    const result = await CourseService.createCourse(courseData);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
};

// Cập nhật môn học (chỉ admin)
const updateCourse = async (req, res, next) => {
  try {
    const { id } = req.params;
    const courseData = req.body;

    const hasAnyEval =
      typeof courseData.eval_cc !== 'undefined' ||
      typeof courseData.eval_gk !== 'undefined' ||
      typeof courseData.eval_ck !== 'undefined';
    if (hasAnyEval) {
      const hasAllEval =
        typeof courseData.eval_cc !== 'undefined' &&
        typeof courseData.eval_gk !== 'undefined' &&
        typeof courseData.eval_ck !== 'undefined';
      if (!hasAllEval) {
        return res.status(400).json({
          success: false,
          message: 'Vui lòng cập nhật đồng thời eval_cc, eval_gk, eval_ck'
        });
      }
      const sum = Number(courseData.eval_cc) + Number(courseData.eval_gk) + Number(courseData.eval_ck);
      if (!Number.isFinite(sum) || sum !== 100) {
        return res.status(400).json({
          success: false,
          message: 'Tổng eval_cc + eval_gk + eval_ck phải bằng 100'
        });
      }
    }

    if (courseData.credits && (courseData.credits < 1 || courseData.credits > 10)) {
      return res.status(400).json({
        success: false,
        message: 'Số tín chỉ phải từ 1 đến 10'
      });
    }

    const result = await CourseService.updateCourse(id, courseData);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Xóa môn học (chỉ admin)
const deleteCourse = async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await CourseService.deleteCourse(id);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllCourses,
  getCourseById,
  searchCourses,
  getCoursesByCredits,
  getCoursesByLecturer,
  getCoursesBySemester,
  getCoursesWithCompletionStatus,
  getAvailableCourses,
  getCourseRecommendations,
  createCourse,
  updateCourse,
  deleteCourse
};
