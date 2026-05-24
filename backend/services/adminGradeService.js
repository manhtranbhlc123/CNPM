const XLSX = require('xlsx');

const { Op } = require('sequelize');
const { User, Course, Grade, AcademicClass } = require('../models');

class AdminGradeService {
  static _normalizeEmail(value) {
    if (value === null || typeof value === 'undefined') return '';
    return String(value).trim().toLowerCase();
  }

  static _normalizeStudentCode(value) {
    if (value === null || typeof value === 'undefined') return '';
    return String(value).trim().toUpperCase();
  }

  static _schoolEmailFromStudentCode(code) {
    const c = this._normalizeStudentCode(code);
    if (!c) return '';
    if (!/^A\d{5}$/.test(c)) return '';
    return `${c.toLowerCase()}@thanglong.edu.vn`;
  }

  static _normalizeCourseCode(value) {
    if (value === null || typeof value === 'undefined') return '';
    return String(value).trim();
  }

  static _normalizeSemester(value) {
    if (value === null || typeof value === 'undefined') return '';
    const raw = String(value).trim();
    if (!raw) return '';

    const compact = raw.replace(/\s+/g, '');
    if (/^hk\d{1,2}$/i.test(compact)) {
      throw new Error('Học kỳ không hợp lệ. Vui lòng nhập theo định dạng YYYY-1 hoặc YYYY-2 (ví dụ: 2024-1).');
    }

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

  static _academicYearFromSemester(normalizedSemester) {
    if (!normalizedSemester) return '';
    const m = /^(20\d{2})-(\d)$/.exec(String(normalizedSemester).trim());
    if (!m) return '';
    const startYear = Number(m[1]);
    return `${startYear}-${startYear + 1}`;
  }

  static _parseGrade(value) {
    if (value === null || typeof value === 'undefined' || value === '') return null;
    const num = Number(value);
    if (!Number.isFinite(num)) return NaN;
    return num;
  }

  static async upsertGradeByIdentifiers(payload) {
    const student_code = this._normalizeStudentCode(payload && (payload.student_code !== undefined ? payload.student_code : payload.studentCode));
    const email_school_raw = this._normalizeEmail(payload && payload.email_school);
    const email_school = email_school_raw || this._schoolEmailFromStudentCode(student_code);
    const course_code = this._normalizeCourseCode(payload && payload.course_code);
    const semester = this._normalizeSemester(payload && payload.semester);
    const academic_year = this._academicYearFromSemester(semester);
    const gradeValue = this._parseGrade(payload && (payload.grade !== undefined ? payload.grade : payload.score));

    if (!email_school || !course_code || !semester) {
      throw new Error('Thiếu thông tin bắt buộc: student_code hoặc email_school, course_code, semester');
    }

    if (!academic_year) {
      throw new Error('Không thể xác định năm học từ học kỳ. Vui lòng nhập học kỳ theo định dạng YYYY-1 hoặc YYYY-2 (ví dụ: 2024-1).');
    }

    if (Number.isNaN(gradeValue) || (gradeValue !== null && (gradeValue < 0 || gradeValue > 10))) {
      throw new Error('Điểm số phải từ 0 đến 10');
    }

    const student = await User.findOne({
      where: { email_school },
      attributes: ['id', 'role', 'email_school', 'full_name', 'class_id', 'class_name'],
    });

    if (!student) {
      if (student_code) {
        throw new Error(`Không tìm thấy sinh viên với mã: ${student_code}`);
      }
      throw new Error(`Không tìm thấy sinh viên với email_school: ${email_school}`);
    }

    const role = String(student.role || '').toLowerCase();
    if (role !== 'student') {
      throw new Error('Tài khoản không phải sinh viên');
    }

    const course = await Course.findOne({
      where: { course_code },
      attributes: ['course_id', 'course_code', 'course_name', 'credits'],
    });

    if (!course) {
      throw new Error(`Không tìm thấy môn học với mã môn: ${course_code}`);
    }

    const existing = await Grade.findOne({
      where: {
        student_id: student.id,
        course_id: course.course_id,
        semester,
        academic_year,
      },
    });

    const finalStatus = gradeValue === null ? 'IN_PROGRESS' : (gradeValue >= 5.0 ? 'PASSED' : 'FAILED');

    if (existing) {
      await existing.update({ grade: gradeValue, status: finalStatus });
      return {
        created: false,
        grade_id: existing.grade_id,
        student_id: student.id,
        course_id: course.course_id,
        semester,
      };
    }

    const created = await Grade.create({
      student_id: student.id,
      course_id: course.course_id,
      semester,
      academic_year,
      grade: gradeValue,
      status: finalStatus,
    });

    return {
      created: true,
      grade_id: created.grade_id,
      student_id: student.id,
      course_id: course.course_id,
      semester,
    };
  }

  static async importGradesFromExcelBuffer(buffer) {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames && workbook.SheetNames[0];
    if (!sheetName) {
      throw new Error('File Excel không có sheet');
    }

    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

    const successful = [];
    const failed = [];

    for (let i = 0; i < rows.length; i += 1) {
      const rowNumber = i + 2; // header row = 1
      const r = rows[i] || {};

      const student_code = this._normalizeStudentCode(r.student_code || r.StudentCode || r.studentCode || r.ma_sv || r.maSV || r.msv || r.MSV);
      const email_school = this._normalizeEmail(r.email_school || r.EmailSchool || r.emailSchool || r.email);
      const course_code = this._normalizeCourseCode(r.course_code || r.CourseCode || r.courseCode || r.ma_mon || r.maMon);
      const semester = this._normalizeSemester(r.semester || r.Semester || r.hoc_ky || r.hocky);
      const gradeRaw = r.grade !== undefined ? r.grade : (r.score !== undefined ? r.score : r.diem);

      try {
        const result = await this.upsertGradeByIdentifiers({ student_code, email_school, course_code, semester, grade: gradeRaw });
        successful.push({ row: rowNumber, ...result });
      } catch (err) {
        failed.push({
          row: rowNumber,
          student_code,
          email_school,
          course_code,
          semester,
          error: err && err.message ? err.message : String(err),
        });
      }
    }

    return {
      total: rows.length,
      successful,
      failed,
    };
  }

  static async exportGradesByClassToExcel(classId, opts = {}) {
    const semester = opts && opts.semester ? this._normalizeSemester(opts.semester) : '';

    const cls = await AcademicClass.findByPk(String(classId), {
      attributes: ['class_id', 'class_name'],
    });

    if (!cls) {
      throw new Error('Không tìm thấy lớp');
    }

    const students = await User.findAll({
      where: {
        class_id: String(classId),
        role: 'student',
      },
      attributes: ['id', 'full_name', 'email_school', 'class_id', 'class_name'],
      order: [['full_name', 'ASC']],
    });

    const studentIds = students.map((s) => s.id);

    const gradeWhere = {
      student_id: { [Op.in]: studentIds.length ? studentIds : ['00000000-0000-0000-0000-000000000000'] },
    };
    if (semester) {
      gradeWhere.semester = semester;
    }

    const grades = await Grade.findAll({
      where: gradeWhere,
      include: [
        { model: Course, as: 'course', required: false, attributes: ['course_code', 'course_name', 'credits'] },
        { model: User, as: 'student', required: false, attributes: ['full_name', 'email_school'] },
      ],
      order: [
        ['semester', 'ASC'],
        ['created_at', 'ASC'],
      ],
    });

    const data = (grades || []).map((g) => {
      const student = g.student || {};
      const course = g.course || {};
      return {
        class_name: cls.class_name,
        email_school: student.email_school || '',
        full_name: student.full_name || '',
        course_code: course.course_code || '',
        course_name: course.course_name || '',
        credits: course.credits != null ? Number(course.credits) : '',
        semester: g.semester || '',
        grade: g.grade != null ? Number(g.grade) : '',
        status: g.status || '',
      };
    });

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Grades');

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    const safeClassName = String(cls.class_name || 'class')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .slice(0, 60);

    const filename = semester
      ? `grades_${safeClassName}_${semester}.xlsx`
      : `grades_${safeClassName}.xlsx`;

    return { buffer, filename };
  }

  static async exportGradesByStudentToExcel(studentId, opts = {}) {
    const semester = opts && opts.semester ? this._normalizeSemester(opts.semester) : '';
    const student = await User.findByPk(String(studentId), {
      attributes: ['id', 'full_name', 'email_school', 'role', 'class_id', 'class_name'],
    });

    if (!student) {
      throw new Error('Không tìm thấy sinh viên');
    }

    const role = String(student.role || '').toLowerCase();
    if (role !== 'student') {
      throw new Error('Người dùng không phải sinh viên');
    }

    const where = {
      student_id: student.id,
    };
    if (semester) {
      where.semester = semester;
    }

    const grades = await Grade.findAll({
      where,
      include: [
        { model: Course, as: 'course', required: false, attributes: ['course_code', 'course_name', 'credits'] },
      ],
      order: [
        ['semester', 'ASC'],
        ['created_at', 'ASC'],
      ],
    });

    const data = (grades || []).map((g) => {
      const course = g.course || {};
      return {
        email_school: student.email_school || '',
        full_name: student.full_name || '',
        class_name: student.class_name || '',
        course_code: course.course_code || '',
        course_name: course.course_name || '',
        credits: course.credits != null ? Number(course.credits) : '',
        semester: g.semester || '',
        grade: g.grade != null ? Number(g.grade) : '',
        status: g.status || '',
      };
    });

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Grades');

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    const safeStudent = String(student.email_school || student.full_name || 'student')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .slice(0, 60);

    const filename = semester
      ? `grades_${safeStudent}_${semester}.xlsx`
      : `grades_${safeStudent}.xlsx`;

    return { buffer, filename };
  }

  static async exportGradesByStudentCodeToExcel(studentCode, opts = {}) {
    const normalized = this._normalizeStudentCode(studentCode);
    if (!normalized) {
      throw new Error('Vui lòng nhập mã sinh viên');
    }

    const email_school = this._schoolEmailFromStudentCode(normalized);
    if (!email_school) {
      throw new Error('Mã sinh viên không hợp lệ (định dạng: A00001)');
    }

    const student = await User.findOne({
      where: { email_school },
      attributes: ['id'],
    });

    if (!student) {
      throw new Error(`Không tìm thấy sinh viên với mã: ${normalized}`);
    }

    return this.exportGradesByStudentToExcel(student.id, opts);
  }
}

module.exports = AdminGradeService;
