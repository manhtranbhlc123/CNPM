const GradeService = require('../services/gradeService');

// Lấy tất cả điểm của student
const getUserGrades = async (req, res, next) => {
  try {
    const studentId = (req.user && (req.user.id || req.user.user_id)) || null;
    const result = await GradeService.getStudentGrades(studentId);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Lấy điểm theo ID
const getGradeById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await GradeService.getGradeById(id);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Tạo điểm mới
const createGrade = async (req, res, next) => {
  try {
    const studentId = (req.user && (req.user.id || req.user.user_id)) || null;
    const gradeData = req.body;

    // Validate dữ liệu đầu vào
    if (!gradeData.course_id || !gradeData.semester) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng điền đầy đủ thông tin: mã môn, học kỳ'
      });
    }

    const rawGrade = gradeData.grade !== undefined ? gradeData.grade : gradeData.score;
    if (rawGrade !== null && rawGrade !== undefined && rawGrade !== '') {
      const gradeNum = Number(rawGrade);
      if (!Number.isFinite(gradeNum) || gradeNum < 0 || gradeNum > 10) {
        return res.status(400).json({
          success: false,
          message: 'Điểm số phải từ 0 đến 10'
        });
      }
    }

    if (gradeData.score !== null && (gradeData.score < 0 || gradeData.score > 10)) {
      return res.status(400).json({
        success: false,
        message: 'Điểm số phải từ 0 đến 10'
      });
    }

    const result = await GradeService.createGrade(studentId, gradeData);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
};

// Cập nhật điểm
const updateGrade = async (req, res, next) => {
  try {
    const { id } = req.params;
    const studentId = (req.user && (req.user.id || req.user.user_id)) || null;
    const gradeData = req.body;

    const rawGrade = gradeData.grade !== undefined ? gradeData.grade : gradeData.score;
    if (rawGrade !== null && rawGrade !== undefined && rawGrade !== '') {
      const gradeNum = Number(rawGrade);
      if (!Number.isFinite(gradeNum) || gradeNum < 0 || gradeNum > 10) {
        return res.status(400).json({
          success: false,
          message: 'Điểm số phải từ 0 đến 10'
        });
      }
    }

    if (gradeData.score !== null && gradeData.score !== undefined && (gradeData.score < 0 || gradeData.score > 10)) {
      return res.status(400).json({
        success: false,
        message: 'Điểm số phải từ 0 đến 10'
      });
    }

    const result = await GradeService.updateGrade(id, studentId, gradeData);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Xóa điểm
const deleteGrade = async (req, res, next) => {
  try {
    const { id } = req.params;
    const studentId = (req.user && (req.user.id || req.user.user_id)) || null;
    const result = await GradeService.deleteGrade(id, studentId);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Lấy điểm theo học kỳ
const getGradesBySemester = async (req, res, next) => {
  try {
    const studentId = (req.user && (req.user.id || req.user.user_id)) || null;
    const { semester } = req.params;
    
    if (!semester) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng cung cấp học kỳ'
      });
    }

    const result = await GradeService.getGradesBySemester(studentId, semester);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Lấy điểm đã đạt
const getPassedGrades = async (req, res, next) => {
  try {
    const studentId = (req.user && (req.user.id || req.user.user_id)) || null;
    const result = await GradeService.getPassedGrades(studentId);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Lấy điểm chưa hoàn thành
const getIncompleteGrades = async (req, res, next) => {
  try {
    const studentId = (req.user && (req.user.id || req.user.user_id)) || null;
    const result = await GradeService.getIncompleteGrades(studentId);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Tính GPA và tín chỉ
const calculateGPA = async (req, res, next) => {
  try {
    const studentId = (req.user && (req.user.id || req.user.user_id)) || null;
    const result = await GradeService.calculateGPA(studentId);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Lấy thống kê điểm theo học kỳ
const getSemesterStats = async (req, res, next) => {
  try {
    const studentId = (req.user && (req.user.id || req.user.user_id)) || null;
    const { semester } = req.params;
    
    if (!semester) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng cung cấp học kỳ'
      });
    }

    const result = await GradeService.getSemesterStats(studentId, semester);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Lấy danh sách học kỳ
const getSemesters = async (req, res, next) => {
  try {
    const studentId = (req.user && (req.user.id || req.user.user_id)) || null;
    const result = await GradeService.getSemesters(studentId);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Lấy điểm theo môn học
const getGradesByCourse = async (req, res, next) => {
  try {
    const studentId = (req.user && (req.user.id || req.user.user_id)) || null;
    const { courseId } = req.params;
    
    if (!courseId) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng cung cấp mã môn học'
      });
    }

    const result = await GradeService.getGradesByCourse(studentId, courseId);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// Nhập điểm hàng loạt
const createMultipleGrades = async (req, res, next) => {
  try {
    const studentId = (req.user && (req.user.id || req.user.user_id)) || null;
    const { grades } = req.body;

    if (!grades || !Array.isArray(grades) || grades.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng cung cấp danh sách điểm hợp lệ'
      });
    }

    // Validate từng điểm
    for (const grade of grades) {
      if (!grade.course_id || !grade.semester) {
        return res.status(400).json({
          success: false,
          message: 'Mỗi điểm phải có đầy đủ thông tin: mã môn, học kỳ'
        });
      }
    }

    const result = await GradeService.createMultipleGrades(studentId, grades);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getUserGrades,
  getGradeById,
  createGrade,
  updateGrade,
  deleteGrade,
  getGradesBySemester,
  getPassedGrades,
  getIncompleteGrades,
  calculateGPA,
  getSemesterStats,
  getSemesters,
  getGradesByCourse,
  createMultipleGrades
};
