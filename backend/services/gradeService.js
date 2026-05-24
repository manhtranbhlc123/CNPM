const { Grade, Course } = require('../models');

class GradeService {
  static score10ToGpa4(score10) {
    const s = Number(score10);
    if (!Number.isFinite(s)) return null;
    const clamped = Math.min(10, Math.max(0, s));
    return (clamped / 10) * 4;
  }

  static rankFromGpa4(gpa4) {
    const n = Number(gpa4);
    if (!Number.isFinite(n)) return null;
    if (n >= 3.6) return 'Xuất sắc';
    if (n >= 3.2) return 'Giỏi';
    if (n >= 2.5) return 'Khá';
    if (n >= 2.0) return 'Trung bình';
    return 'Yếu';
  }

  static computeKqhtSummaryFromGrades(grades) {
    let credits = 0;
    let sumWeighted10 = 0;
    let sumWeighted4 = 0;

    const list = Array.isArray(grades) ? grades : [];
    list.forEach((g) => {
      const statusRaw = g && g.status ? String(g.status).toLowerCase() : '';
      if (statusRaw.includes('in_progress')) return;

      const grade10 = g && g.grade !== null && typeof g.grade !== 'undefined' ? Number(g.grade) : null;
      if (!Number.isFinite(grade10)) return;

      const passedByStatus = statusRaw.includes('pass');
      const passedByScore = grade10 >= 5.0;
      if (!passedByStatus && !passedByScore) return;

      const creditsValue = g && g.course && typeof g.course.credits !== 'undefined' ? Number(g.course.credits) : 0;
      if (!Number.isFinite(creditsValue) || creditsValue <= 0) return;

      const gpa4 = GradeService.score10ToGpa4(grade10);
      if (gpa4 == null) return;

      credits += creditsValue;
      sumWeighted10 += grade10 * creditsValue;
      sumWeighted4 += gpa4 * creditsValue;
    });

    if (!credits) {
      return {
        avg10: 0,
        gpa4: 0,
        credits: 0,
        rank: null,
      };
    }

    const avg10 = sumWeighted10 / credits;
    const gpa4 = sumWeighted4 / credits;

    return {
      avg10: parseFloat(avg10.toFixed(2)),
      gpa4: parseFloat(gpa4.toFixed(2)),
      credits: parseInt(String(Math.round(credits)), 10),
      rank: GradeService.rankFromGpa4(gpa4),
    };
  }

  static normalizeSemester(value) {
    if (value === null || typeof value === 'undefined') return '';
    const raw = String(value).trim();
    if (!raw) return '';

    // Normalize common separators and forms
    const compact = raw.replace(/\s+/g, '');

    // Reject legacy formats like HK01/HK1
    if (/^hk\d{1,2}$/i.test(compact)) {
      throw new Error('Học kỳ không hợp lệ. Vui lòng nhập theo định dạng YYYY-1 hoặc YYYY-2 (ví dụ: 2024-1).');
    }

    // Accept YYYY-1 / YYYY-2 / YYYY-01 / YYYY.1 / YYYY/1
    const m = /^(20\d{2})[-./](\d{1,2})$/.exec(compact);
    if (!m) {
      throw new Error('Học kỳ không hợp lệ. Vui lòng nhập theo định dạng YYYY-1 hoặc YYYY-2 (ví dụ: 2024-1).');
    }

    const year = Number(m[1]);
    const term = Number(m[2]);
    if (!Number.isFinite(year) || !Number.isFinite(term) || (term !== 1 && term !== 2)) {
      throw new Error('Học kỳ không hợp lệ. Vui lòng nhập theo định dạng YYYY-1 hoặc YYYY-2 (ví dụ: 2024-1).');
    }

    return `${year}-${term}`;
  }

  static academicYearFromSemester(normalizedSemester) {
    if (!normalizedSemester) return '';
    const m = /^(20\d{2})-(\d)$/.exec(String(normalizedSemester).trim());
    if (!m) return '';
    const startYear = Number(m[1]);
    return `${startYear}-${startYear + 1}`;
  }

  // Lấy tất cả điểm của student
  static async getStudentGrades(studentId) {
    try {
      const grades = await Grade.findAll({
        where: { student_id: studentId },
        include: [
          {
            model: Course,
            as: 'course',
            required: false,
          },
        ],
        order: [
          ['semester', 'DESC'],
          ['created_at', 'DESC'],
        ],
      });
      return {
        success: true,
        data: grades.map((g) => (typeof g.get === 'function' ? g.get({ plain: true }) : g)),
        message: 'Lấy danh sách điểm thành công'
      };
    } catch (error) {
      throw new Error(`Lỗi khi lấy danh sách điểm: ${error.message}`);
    }
  }

  // Lấy điểm theo ID
  static async getGradeById(gradeId) {
    try {
      const grade = await Grade.findByPk(gradeId);
      if (!grade) {
        throw new Error('Không tìm thấy điểm');
      }
      return {
        success: true,
        data: grade,
        message: 'Lấy thông tin điểm thành công'
      };
    } catch (error) {
      throw new Error(`Lỗi khi lấy thông tin điểm: ${error.message}`);
    }
  }

  // Tạo điểm mới
  static async createGrade(studentId, gradeData) {
    try {
      const { course_id, semester, grade, score, status } = gradeData;
      const normalizedSemester = GradeService.normalizeSemester(semester);
      const academic_year = GradeService.academicYearFromSemester(normalizedSemester);
      const rawGrade = grade !== undefined ? grade : score;
      const gradeValue = rawGrade === '' || rawGrade === undefined ? null : Number(rawGrade);

      // Validate required fields
      if (!course_id || !normalizedSemester) {
        throw new Error('Mã môn học và học kỳ là bắt buộc');
      }

      if (!academic_year) {
        throw new Error('Không thể xác định năm học từ học kỳ. Vui lòng nhập học kỳ theo định dạng YYYY-1 hoặc YYYY-2 (ví dụ: 2024-1).');
      }

      // Kiểm tra môn học có tồn tại không
      const courseExists = await Course.findByPk(course_id);
      if (!courseExists) {
        throw new Error('Môn học không tồn tại');
      }

      // Kiểm tra điểm đã tồn tại cho môn học trong học kỳ chưa
      const existing = await Grade.findOne({
        where: { student_id: studentId, course_id, semester: normalizedSemester, academic_year },
      });
      if (existing) {
        throw new Error('Điểm cho môn học này trong học kỳ này đã tồn tại');
      }

      // Validate điểm số
      if (gradeValue !== null && gradeValue !== undefined) {
        if (!Number.isFinite(gradeValue) || gradeValue < 0 || gradeValue > 10) {
          throw new Error('Điểm số phải từ 0 đến 10');
        }
      }

      // Normalize trạng thái
      const normalizeStatus = (st) => {
        if (!st) return null;
        const s = String(st).trim().toUpperCase();
        if (s === 'PASSED' || s === 'FAILED' || s === 'IN_PROGRESS') return s;
        if (s === 'PASS' || s === 'PASSED') return 'PASSED';
        if (s === 'FAIL' || s === 'FAILED') return 'FAILED';
        if (s === 'INCOMPLETE' || s === 'IN_PROGRESS') return 'IN_PROGRESS';
        if (String(st).trim().toLowerCase() === 'passed') return 'PASSED';
        if (String(st).trim().toLowerCase() === 'failed') return 'FAILED';
        if (String(st).trim().toLowerCase() === 'incomplete') return 'IN_PROGRESS';
        return null;
      };

      const normalizedStatus = normalizeStatus(status);
      if (status && !normalizedStatus) {
        throw new Error('Trạng thái không hợp lệ');
      }

      // Tự động xác định trạng thái dựa trên điểm số nếu không được cung cấp
      let finalStatus = normalizedStatus;
      if (!finalStatus) {
        if (gradeValue === null || gradeValue === undefined) {
          finalStatus = 'IN_PROGRESS';
        } else {
          finalStatus = gradeValue >= 5.0 ? 'PASSED' : 'FAILED';
        }
      }

      await Grade.create({
        student_id: studentId,
        course_id,
        grade: gradeValue,
        status: finalStatus,
        semester: normalizedSemester,
        academic_year
      });

      return {
        success: true,
        data: { message: 'Tạo điểm thành công' },
        message: 'Tạo điểm thành công'
      };
    } catch (error) {
      throw new Error(`Lỗi khi tạo điểm: ${error.message}`);
    }
  }

  // Cập nhật điểm
  static async updateGrade(gradeId, studentId, gradeData) {
    try {
      const rawGrade = gradeData.grade !== undefined ? gradeData.grade : gradeData.score;
      const grade = rawGrade === '' || rawGrade === undefined ? undefined : rawGrade;
      const { status, semester } = gradeData;
      const normalizedSemester = semester !== undefined ? GradeService.normalizeSemester(semester) : undefined;

      // Kiểm tra điểm có tồn tại không
      const existingGrade = await Grade.findByPk(gradeId);
      if (!existingGrade) {
        throw new Error('Không tìm thấy điểm');
      }

      // Kiểm tra quyền sở hữu
      if (existingGrade.student_id !== studentId) {
        throw new Error('Không có quyền cập nhật điểm này');
      }

      // Validate điểm số
      if (grade !== null && grade !== undefined) {
        const gradeNum = Number(grade);
        if (!Number.isFinite(gradeNum) || gradeNum < 0 || gradeNum > 10) {
          throw new Error('Điểm số phải từ 0 đến 10');
        }
      }

      // Validate trạng thái
      const normalizeStatus = (st) => {
        if (!st) return null;
        const s = String(st).trim().toUpperCase();
        if (s === 'PASSED' || s === 'FAILED' || s === 'IN_PROGRESS') return s;
        if (String(st).trim().toLowerCase() === 'passed') return 'PASSED';
        if (String(st).trim().toLowerCase() === 'failed') return 'FAILED';
        if (String(st).trim().toLowerCase() === 'incomplete') return 'IN_PROGRESS';
        return null;
      };
      const normalizedStatus = normalizeStatus(status);
      if (status && !normalizedStatus) {
        throw new Error('Trạng thái không hợp lệ');
      }

      // Tự động xác định trạng thái dựa trên điểm số
      let finalStatus = normalizedStatus || existingGrade.status;
      if (grade !== null && grade !== undefined) {
        finalStatus = Number(grade) >= 5.0 ? 'PASSED' : 'FAILED';
      }

      const updateData = { status: finalStatus };
      if (grade !== undefined) {
        updateData.grade = grade === null ? null : Number(grade);
      }
      if (normalizedSemester !== undefined) {
        const academic_year = GradeService.academicYearFromSemester(normalizedSemester);
        if (!academic_year) {
          throw new Error('Không thể xác định năm học từ học kỳ. Vui lòng nhập học kỳ theo định dạng YYYY-1 hoặc YYYY-2 (ví dụ: 2024-1).');
        }

        const conflict = await Grade.findOne({
          where: {
            student_id: studentId,
            course_id: existingGrade.course_id,
            semester: normalizedSemester,
            academic_year,
          },
        });
        if (conflict && conflict.grade_id !== existingGrade.grade_id) {
          throw new Error('Điểm cho môn học này trong học kỳ này đã tồn tại');
        }

        updateData.semester = normalizedSemester;
        updateData.academic_year = academic_year;
      }

      await existingGrade.update(updateData);

      return {
        success: true,
        data: { affectedRows: 1 },
        message: 'Cập nhật điểm thành công'
      };
    } catch (error) {
      throw new Error(`Lỗi khi cập nhật điểm: ${error.message}`);
    }
  }

  // Xóa điểm
  static async deleteGrade(gradeId, studentId) {
    try {
      // Kiểm tra điểm có tồn tại không
      const existingGrade = await Grade.findByPk(gradeId);
      if (!existingGrade) {
        throw new Error('Không tìm thấy điểm');
      }

      // Kiểm tra quyền sở hữu
      if (existingGrade.student_id !== studentId) {
        throw new Error('Không có quyền xóa điểm này');
      }

      await existingGrade.destroy();
      return {
        success: true,
        data: { affectedRows: 1 },
        message: 'Xóa điểm thành công'
      };
    } catch (error) {
      throw new Error(`Lỗi khi xóa điểm: ${error.message}`);
    }
  }

  // Lấy điểm theo học kỳ
  static async getGradesBySemester(studentId, semester) {
    try {
      const normalizedSemester = GradeService.normalizeSemester(semester);
      const grades = await Grade.findAll({
        where: { student_id: studentId, semester: normalizedSemester },
        include: [
          {
            model: Course,
            as: 'course',
            required: false,
          },
        ],
        order: [['created_at', 'DESC']],
      });
      return {
        success: true,
        data: grades.map((g) => (typeof g.get === 'function' ? g.get({ plain: true }) : g)),
        message: `Lấy điểm học kỳ ${normalizedSemester} thành công`
      };
    } catch (error) {
      throw new Error(`Lỗi khi lấy điểm theo học kỳ: ${error.message}`);
    }
  }

  // Lấy điểm đã đạt
  static async getPassedGrades(studentId) {
    try {
      const grades = await Grade.findAll({
        where: { student_id: studentId, status: 'PASSED' },
        include: [
          {
            model: Course,
            as: 'course',
            required: false,
          },
        ],
        order: [['created_at', 'DESC']],
      });
      return {
        success: true,
        data: grades.map((g) => (typeof g.get === 'function' ? g.get({ plain: true }) : g)),
        message: `Lấy ${grades.length} môn học đã đạt thành công`
      };
    } catch (error) {
      throw new Error(`Lỗi khi lấy điểm đã đạt: ${error.message}`);
    }
  }

  // Lấy điểm chưa hoàn thành
  static async getIncompleteGrades(studentId) {
    try {
      const grades = await Grade.findAll({
        where: { student_id: studentId, status: 'IN_PROGRESS' },
        include: [
          {
            model: Course,
            as: 'course',
            required: false,
          },
        ],
        order: [['created_at', 'DESC']],
      });
      return {
        success: true,
        data: grades.map((g) => (typeof g.get === 'function' ? g.get({ plain: true }) : g)),
        message: `Lấy ${grades.length} môn học chưa hoàn thành thành công`
      };
    } catch (error) {
      throw new Error(`Lỗi khi lấy điểm chưa hoàn thành: ${error.message}`);
    }
  }

  // Tính GPA và tín chỉ
  static async calculateGPA(studentId) {
    try {
      const grades = await Grade.findAll({
        where: { student_id: studentId },
        include: [
          {
            model: Course,
            as: 'course',
            required: false,
            attributes: ['course_id', 'course_code', 'course_name', 'credits'],
          },
        ],
        order: [
          ['semester', 'DESC'],
          ['created_at', 'DESC'],
        ],
      });

      const summary = GradeService.computeKqhtSummaryFromGrades(grades);

      const list = Array.isArray(grades) ? grades : [];
      const totalCourses = list.filter((g) => {
        const statusRaw = g && g.status ? String(g.status).toLowerCase() : '';
        return !statusRaw.includes('in_progress');
      }).length;

      const passedCredits = list.reduce((sum, g) => {
        const statusRaw = g && g.status ? String(g.status).toLowerCase() : '';
        if (statusRaw.includes('in_progress')) return sum;

        const grade10 = g && g.grade !== null && typeof g.grade !== 'undefined' ? Number(g.grade) : null;
        if (!Number.isFinite(grade10)) return sum;

        const passedByStatus = statusRaw.includes('pass');
        const passedByScore = grade10 >= 5.0;
        if (!passedByStatus && !passedByScore) return sum;

        const creditsValue = g && g.course && typeof g.course.credits !== 'undefined' ? Number(g.course.credits) : 0;
        if (!Number.isFinite(creditsValue) || creditsValue <= 0) return sum;
        return sum + creditsValue;
      }, 0);

      return {
        success: true,
        data: {
          avg10: summary.avg10,
          gpa4: summary.gpa4,
          credits: summary.credits,
          rank: summary.rank,
          total_courses: parseInt(String(totalCourses), 10),
          total_credits: parseInt(String(summary.credits), 10),
          passed_credits: parseInt(String(Math.round(passedCredits)), 10),
          failed_credits: 0,
          incomplete_credits: 0,
        },
        message: 'Tính GPA và tín chỉ thành công'
      };
    } catch (error) {
      throw new Error(`Lỗi khi tính GPA: ${error.message}`);
    }
  }

  // Lấy thống kê điểm theo học kỳ
  static async getSemesterStats(studentId, semester) {
    try {
      const normalizedSemester = GradeService.normalizeSemester(semester);
      const stats = await Grade.getSemesterStats(studentId, normalizedSemester);
      
      // Tính GPA với 2 chữ số thập phân
      const semesterGpa = stats.semester_gpa ? parseFloat(stats.semester_gpa.toFixed(2)) : 0;
      
      return {
        success: true,
        data: {
          ...stats,
          semester_gpa: semesterGpa,
          total_courses: parseInt(stats.total_courses),
          total_credits: parseInt(stats.total_credits),
          passed_credits: parseInt(stats.passed_credits),
          passed_courses: parseInt(stats.passed_courses),
          failed_courses: parseInt(stats.failed_courses),
          incomplete_courses: parseInt(stats.incomplete_courses)
        },
        message: `Thống kê học kỳ ${normalizedSemester} thành công`
      };
    } catch (error) {
      throw new Error(`Lỗi khi lấy thống kê học kỳ: ${error.message}`);
    }
  }

  // Lấy danh sách học kỳ
  static async getSemesters(studentId) {
    try {
      const semesters = await Grade.getSemesters(studentId);
      return {
        success: true,
        data: semesters,
        message: 'Lấy danh sách học kỳ thành công'
      };
    } catch (error) {
      throw new Error(`Lỗi khi lấy danh sách học kỳ: ${error.message}`);
    }
  }

  // Lấy điểm theo môn học
  static async getGradesByCourse(studentId, courseId) {
    try {
      const grades = await Grade.findByCourse(studentId, courseId);
      return {
        success: true,
        data: grades,
        message: 'Lấy điểm theo môn học thành công'
      };
    } catch (error) {
      throw new Error(`Lỗi khi lấy điểm theo môn học: ${error.message}`);
    }
  }

  // Nhập điểm hàng loạt
  static async createMultipleGrades(studentId, gradesData) {
    try {
      const results = [];
      const errors = [];

      for (const gradeData of gradesData) {
        try {
          const result = await this.createGrade(studentId, gradeData);
          results.push(result.data);
        } catch (error) {
          errors.push({
            course_id: gradeData.course_id,
            error: error.message
          });
        }
      }

      return {
        success: errors.length === 0,
        data: {
          successful: results,
          failed: errors
        },
        message: `Nhập điểm thành công: ${results.length}/${gradesData.length}`
      };
    } catch (error) {
      throw new Error(`Lỗi khi nhập điểm hàng loạt: ${error.message}`);
    }
  }
}

module.exports = GradeService;
