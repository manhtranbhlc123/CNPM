const { StudentTag, User, Grade, Course, AcademicClass } = require('../models');
const GradeService = require('../services/gradeService');
const ApiError = require('../utils/ApiError');

const getManagedClasses = async (req, res, next) => {
  try {
    const advisorId = (req.user && (req.user.id || req.user.user_id)) || null;
    if (!advisorId) return next(ApiError.unauthorized('Yêu cầu xác thực'));

    const classes = await AcademicClass.findAll({
      where: { advisor_id: advisorId },
      attributes: ['class_id', 'class_name'],
      order: [['class_name', 'ASC']],
    });

    res.json({
      success: true,
      data: {
        classes: (classes || []).map((c) => ({ class_id: c.class_id, class_name: c.class_name })),
      },
    });
  } catch (error) {
    next(ApiError.internal('Lỗi khi lấy danh sách lớp quản lý'));
  }
};

const getStudentsByClass = async (req, res, next) => {
  try {
    const advisorId = (req.user && (req.user.id || req.user.user_id)) || null;
    if (!advisorId) return next(ApiError.unauthorized('Yêu cầu xác thực'));

    const className = String(req.query.className || '').trim();
    if (!className) {
      return next(ApiError.badRequest('Thiếu tham số className'));
    }

    const academicClass = await AcademicClass.findOne({
      where: { class_name: className },
      attributes: ['class_id', 'class_name', 'advisor_id'],
    });
    if (!academicClass) {
      return res.json({
        success: true,
        data: {
          class_name: className,
          students: [],
        },
      });
    }

    // Ensure advisor is assigned to this class
    if (String(academicClass.advisor_id || '') !== String(advisorId)) {
      return next(ApiError.forbidden('Bạn không có quyền xem lớp này'));
    }

    const students = await User.findAll({
      where: {
        role: 'student',
        class_id: academicClass.class_id,
      },
      attributes: ['id', 'full_name', 'email', 'email_school', 'class_name', 'student_status'],
      order: [['created_at', 'DESC']],
    });

    res.json({
      success: true,
      data: {
        class_name: className,
        class_id: academicClass.class_id,
        students,
      },
    });
  } catch (error) {
    next(ApiError.internal('Lỗi khi lấy danh sách sinh viên theo lớp'));
  }
};

module.exports = {
  getManagedClasses,
  getStudentsByClass,
  getStudentResult,
};

async function getStudentResult(req, res, next) {
  try {
    const advisorId = (req.user && (req.user.id || req.user.user_id)) || null;
    if (!advisorId) return next(ApiError.unauthorized('Yêu cầu xác thực'));

    const studentId = String(req.params.studentId || '').trim();
    if (!studentId) return next(ApiError.badRequest('Thiếu studentId'));

    const student = await User.findByPk(studentId, {
      attributes: [
        'id',
        'full_name',
        'email',
        'email_school',
        'class_name',
        'student_status',
        'avatar',
        'class_id',
      ],
    });
    if (!student) return next(ApiError.notFound('Sinh viên không tồn tại'));

    // Authorize: advisor must manage student's academic class
    const studentClassId = student.class_id || null;
    if (!studentClassId) {
      return next(ApiError.forbidden('Không xác định được lớp của sinh viên'));
    }

    const studentClass = await AcademicClass.findByPk(String(studentClassId), {
      attributes: ['class_id', 'advisor_id'],
    });

    // Backward compatibility: if system still uses StudentTag, accept that too
    let allowed = !!(studentClass && String(studentClass.advisor_id || '') === String(advisorId));
    if (!allowed) {
      const tag = await StudentTag.findOne({
        where: { advisor_id: advisorId, student_id: studentId },
      });
      allowed = !!tag;
    }

    if (!allowed) {
      return next(ApiError.forbidden('Bạn không có quyền xem sinh viên này'));
    }

    const grades = await Grade.findAll({
      where: { student_id: studentId },
      include: [
        {
          model: Course,
          as: 'course',
          attributes: ['course_id', 'course_code', 'course_name', 'credits'],
        },
      ],
      order: [['created_at', 'DESC']],
    });

    const summary = GradeService.computeKqhtSummaryFromGrades(grades);

    res.json({
      success: true,
      data: {
        student,
        grades,
        summary: {
          avg10: summary.avg10,
          gpa4: summary.gpa4,
          credits: summary.credits,
          rank: summary.rank,
        },
      },
    });
  } catch (error) {
    next(ApiError.internal('Lỗi khi lấy kết quả học tập của sinh viên'));
  }
}
