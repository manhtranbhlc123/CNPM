const { Course, Grade, User } = require('../models');
const db = require('../config/db');
const { sequelize } = require('../config/sequelize');
const logger = require('../utils/logger');

class CourseService {
  // Lấy tất cả môn học
  static async getAllCourses(includePrerequisites = false) {
    try {
      const startedAt = Date.now();
      logger.info(`CourseService.getAllCourses start includePrerequisites=${includePrerequisites}`);

      const findStartedAt = Date.now();
      const courseRows = await Course.findAll({
        order: [['created_at', 'DESC']],
      });
      logger.info(`CourseService.getAllCourses Course.findAll completed in ${Date.now() - findStartedAt}ms (rows=${courseRows.length})`);

      const courses = courseRows.map((c) => (typeof c.get === 'function' ? c.get({ plain: true }) : c));

      if (includePrerequisites && courses.length > 0) {
        const prereqStartedAt = Date.now();
        const [rows] = await sequelize.query(
          `SELECT cp.course_id AS course_id,
                  c.course_id AS prereq_course_id,
                  c.course_code AS course_code,
                  c.course_name AS course_name
           FROM course_prerequisites cp
           JOIN courses c ON c.course_id = cp.required_course_id
           WHERE cp.course_id IN (:courseIds)`,
          {
            replacements: { courseIds: courses.map((c) => c.course_id) },
          }
        );
        logger.info(`CourseService.getAllCourses prerequisites query completed in ${Date.now() - prereqStartedAt}ms (rows=${rows.length})`);

        const map = new Map();
        for (const r of rows) {
          const list = map.get(r.course_id) || [];
          list.push({
            course_id: r.prereq_course_id,
            course_code: r.course_code,
            course_name: r.course_name,
          });
          map.set(r.course_id, list);
        }

        courses.forEach((c) => {
          c.prerequisites = map.get(c.course_id) || [];
        });
      }
      logger.info(`CourseService.getAllCourses finished in ${Date.now() - startedAt}ms`);
      return {
        success: true,
        data: courses,
        message: 'Lấy danh sách môn học thành công'
      };
    } catch (error) {
      logger.error(`CourseService.getAllCourses failed: ${error.message}`);
      throw new Error(`Lỗi khi lấy danh sách môn học: ${error.message}`);
    }
  }

  // Lấy môn học theo ID
  static async getCourseById(courseId, includePrerequisites = false) {
    try {
      const courseRow = await Course.findByPk(courseId);
      const course = courseRow && typeof courseRow.get === 'function' ? courseRow.get({ plain: true }) : courseRow;
      if (!course) {
        throw new Error('Không tìm thấy môn học');
      }

      if (includePrerequisites) {
        const [rows] = await sequelize.query(
          `SELECT c.course_id AS prereq_course_id,
                  c.course_code AS course_code,
                  c.course_name AS course_name
           FROM course_prerequisites cp
           JOIN courses c ON c.course_id = cp.required_course_id
           WHERE cp.course_id = :courseId`,
          { replacements: { courseId } }
        );
        course.prerequisites = rows.map((r) => ({
          course_id: r.prereq_course_id,
          course_code: r.course_code,
          course_name: r.course_name,
        }));
      }
      return {
        success: true,
        data: course,
        message: 'Lấy thông tin môn học thành công'
      };
    } catch (error) {
      throw new Error(`Lỗi khi lấy thông tin môn học: ${error.message}`);
    }
  }

  // Tìm kiếm môn học
  static async searchCourses(searchTerm) {
    try {
      const { Op } = require('sequelize');
      const courses = await Course.findAll({
        where: {
          course_name: { [Op.like]: `%${searchTerm}%` },
        },
        order: [['created_at', 'DESC']],
      });
      return {
        success: true,
        data: courses.map((c) => (typeof c.get === 'function' ? c.get({ plain: true }) : c)),
        message: `Tìm thấy ${courses.length} môn học`
      };
    } catch (error) {
      throw new Error(`Lỗi khi tìm kiếm môn học: ${error.message}`);
    }
  }

  // Lấy môn học theo số tín chỉ
  static async getCoursesByCredits(credits) {
    try {
      const courses = await Course.findAll({
        where: { credits },
        order: [['created_at', 'DESC']],
      });
      return {
        success: true,
        data: courses.map((c) => (typeof c.get === 'function' ? c.get({ plain: true }) : c)),
        message: `Tìm thấy ${courses.length} môn học có ${credits} tín chỉ`
      };
    } catch (error) {
      throw new Error(`Lỗi khi lấy môn học theo tín chỉ: ${error.message}`);
    }
  }

  // Lấy môn học theo giảng viên
  static async getCoursesByLecturer(lecturerId) {
    try {
      const courses = await Course.findAll({
        where: { lecturer_id: lecturerId },
        order: [['created_at', 'DESC']],
      });
      return {
        success: true,
        data: courses.map((c) => (typeof c.get === 'function' ? c.get({ plain: true }) : c)),
        message: `Tìm thấy ${courses.length} môn học của giảng viên`
      };
    } catch (error) {
      throw new Error(`Lỗi khi lấy môn học theo giảng viên: ${error.message}`);
    }
  }

  // Lấy môn học theo học kỳ
  static async getCoursesBySemester(semester) {
    try {
      // courses table in this project does not store semester; keep endpoint functional by returning all
      const courses = await Course.findAll({
        order: [['created_at', 'DESC']],
      });
      return {
        success: true,
        data: courses.map((c) => (typeof c.get === 'function' ? c.get({ plain: true }) : c)),
        message: `Tìm thấy ${courses.length} môn học`
      };
    } catch (error) {
      throw new Error(`Lỗi khi lấy môn học theo học kỳ: ${error.message}`);
    }
  }

  // Tạo môn học mới
  static async createCourse(courseData) {
    try {
      // Validate required fields
      if (!courseData.course_name || !courseData.credits) {
        throw new Error('Tên môn học và số tín chỉ là bắt buộc');
      }

      // Kiểm tra giảng viên có tồn tại không (nếu có)
      if (courseData.lecturer_id) {
        const lecturer = await User.findByPk(courseData.lecturer_id);
        if (!lecturer) {
          throw new Error('Giảng viên không tồn tại');
        }
      }

      const result = await Course.create(courseData);
      return {
        success: true,
        data: { message: 'Tạo môn học thành công' },
        message: 'Tạo môn học thành công'
      };
    } catch (error) {
      throw new Error(`Lỗi khi tạo môn học: ${error.message}`);
    }
  }

  // Cập nhật môn học
  static async updateCourse(courseId, courseData) {
    try {
      // Kiểm tra môn học có tồn tại không
      const course = await Course.findByPk(courseId);
      if (!course) {
        throw new Error('Môn học không tồn tại');
      }

      // Kiểm tra giảng viên có tồn tại không (nếu có)
      if (courseData.lecturer_id) {
        const lecturer = await User.findByPk(courseData.lecturer_id);
        if (!lecturer) {
          throw new Error('Giảng viên không tồn tại');
        }
      }

      await course.update(courseData);
      return {
        success: true,
        data: course,
        message: 'Cập nhật môn học thành công'
      };
    } catch (error) {
      throw new Error(`Lỗi khi cập nhật môn học: ${error.message}`);
    }
  }

  // Xóa môn học
  static async deleteCourse(courseId) {
    try {
      // Kiểm tra môn học có tồn tại không
      const course = await Course.findByPk(courseId);
      if (!course) {
        throw new Error('Môn học không tồn tại');
      }

      // Kiểm tra có điểm nào đang sử dụng môn học này không
      const grade = await Grade.findOne({
        where: { course_id: courseId },
        attributes: ['grade_id'],
      });
      if (grade) {
        throw new Error('Không thể xóa môn học đã có điểm');
      }

      await course.destroy();
      return {
        success: true,
        data: { affectedRows: 1 },
        message: 'Xóa môn học thành công'
      };
    } catch (error) {
      throw new Error(`Lỗi khi xóa môn học: ${error.message}`);
    }
  }

  // Lấy môn học với trạng thái hoàn thành của student
  static async getCoursesWithCompletionStatus(studentId) {
    try {
      const courses = await Course.findAll();
      const studentGrades = await Grade.findByStudentId(studentId);
      
      // Tạo map để tra cứu điểm của student
      const gradeMap = new Map();
      studentGrades.forEach(grade => {
        gradeMap.set(grade.course_id, grade);
      });

      // Thêm trạng thái hoàn thành vào mỗi môn học
      const coursesWithStatus = courses.map(course => {
        const grade = gradeMap.get(course.course_id);
        return {
          ...course,
          completion_status: grade ? grade.status : 'not_taken',
          user_score: grade ? grade.score : null,
          user_semester: grade ? grade.semester : null
        };
      });

      return {
        success: true,
        data: coursesWithStatus,
        message: 'Lấy danh sách môn học với trạng thái hoàn thành thành công'
      };
    } catch (error) {
      throw new Error(`Lỗi khi lấy môn học với trạng thái hoàn thành: ${error.message}`);
    }
  }

  // Lấy môn học có thể đăng ký (kiểm tra môn tiên quyết)
  static async getAvailableCourses(studentId) {
    try {
      const [prereqRows] = await sequelize.query(
        `SELECT cp.course_id AS course_id,
                c.course_id AS prereq_course_id,
                c.course_code AS course_code,
                c.course_name AS course_name
         FROM course_prerequisites cp
         JOIN courses c ON c.course_id = cp.required_course_id`
      );

      const prereqMap = new Map();
      for (const r of prereqRows) {
        const list = prereqMap.get(r.course_id) || [];
        list.push({
          course_id: r.prereq_course_id,
          course_code: r.course_code,
          course_name: r.course_name,
        });
        prereqMap.set(r.course_id, list);
      }

      const courseRows = await Course.findAll({
        order: [['created_at', 'DESC']],
      });
      const courses = courseRows.map((c) => (typeof c.get === 'function' ? c.get({ plain: true }) : c));

      const passedGradeRows = await Grade.findAll({
        where: {
          student_id: studentId,
          status: 'PASSED',
        },
        attributes: ['course_id'],
      });
      const passedCourseIds = new Set(
        passedGradeRows.map((g) => (typeof g.get === 'function' ? g.get({ plain: true }).course_id : g.course_id))
      );

      courses.forEach((c) => {
        c.prerequisites = prereqMap.get(c.course_id) || [];
      });

      // Lọc môn học có thể đăng ký
      const availableCourses = courses.filter(course => {
        // Không đề xuất lại môn học đã đạt
        if (passedCourseIds.has(course.course_id)) {
          return false;
        }
        // Nếu không có tiên quyết thì có thể đăng ký
        if (!course.prerequisites || course.prerequisites.length === 0) {
          return true;
        }
        // Kiểm tra đã hoàn thành tất cả môn tiên quyết chưa
        const allPrerequisitesPassed = course.prerequisites.every(prereq => 
          passedCourseIds.has(prereq.course_id)
        );
        return allPrerequisitesPassed;
      });

      return {
        success: true,
        data: availableCourses,
        message: `Có ${availableCourses.length} môn học có thể đăng ký`
      };
    } catch (error) {
      throw new Error(`Lỗi khi lấy môn học có thể đăng ký: ${error.message}`);
    }
  }

  static isMathCourse(course) {
    const code = course && (course.course_code || course.courseCode) ? String(course.course_code || course.courseCode).toUpperCase() : '';
    return code.startsWith('MI');
  }

  static isITCourse(course) {
    const code = course && (course.course_code || course.courseCode) ? String(course.course_code || course.courseCode).toUpperCase() : '';
    return (
      code.startsWith('CS') ||
      code.startsWith('IS') ||
      code.startsWith('SE') ||
      code.startsWith('IT') ||
      code.startsWith('CF') ||
      code.startsWith('NW') ||
      code.startsWith('IP')
    );
  }

  static isGeneralCourse(course) {
    const name = course && (course.course_name || course.courseName) ? String(course.course_name || course.courseName).toLowerCase() : '';
    return name.includes('đại cương') || name.includes('dai cuong');
  }

  static isElectiveCourse(course) {
    const name = course && (course.course_name || course.courseName) ? String(course.course_name || course.courseName).toLowerCase() : '';
    return name.includes('tự chọn') || name.includes('tu chon') || name.includes('elective');
  }

  static cosineSimilarity(a, b) {
    if (!a || !b) return 0;
    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (const v of a.values()) {
      normA += v * v;
    }
    for (const v of b.values()) {
      normB += v * v;
    }
    if (normA === 0 || normB === 0) return 0;

    const [small, large] = a.size <= b.size ? [a, b] : [b, a];
    for (const [key, v] of small.entries()) {
      const w = large.get(key);
      if (typeof w === 'number') {
        dot += v * w;
      }
    }

    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  static getCourseCode(course) {
    return course && (course.course_code || course.courseCode)
      ? String(course.course_code || course.courseCode).toUpperCase()
      : '';
  }

  static getCourseName(course) {
    return course && (course.course_name || course.courseName)
      ? String(course.course_name || course.courseName)
      : '';
  }

  static isGeneralCourseByRule(course) {
    const code = CourseService.getCourseCode(course);
    const name = CourseService.getCourseName(course).toLowerCase();
    const prefixes = ['ML', 'SH', 'VL', 'NA', 'EC', 'GE'];
    if (prefixes.some((p) => code.startsWith(p))) return true;

    return (
      name.includes('tin đại cương') ||
      name.includes('tin dai cuong') ||
      name.includes('tin học văn phòng') ||
      name.includes('tin hoc van phong') ||
      name.includes('logic') ||
      name.includes('suy luận toán học') ||
      name.includes('suy luan toan hoc') ||
      name.includes('kỹ thuật đếm') ||
      name.includes('ky thuat dem')
    );
  }

  static isThesisCourse(course) {
    const code = CourseService.getCourseCode(course);
    const name = CourseService.getCourseName(course).toLowerCase();
    return (
      code === 'IP406' ||
      code === 'IT486' ||
      code === 'IT499' ||
      name.includes('cdtn') ||
      name.includes('kltn') ||
      name.includes('khóa luận') ||
      name.includes('khoa luan')
    );
  }

  static isMajorElectiveCourse(course) {
    const desc = course && course.description != null ? String(course.description) : '';
    return desc.toUpperCase().includes('NHOM-LCN');
  }

  static isAdCourse(course) {
    const code = CourseService.getCourseCode(course);
    return code.startsWith('AD');
  }

  static isNonEnglishLanguageCourse(course) {
    const code = CourseService.getCourseCode(course);
    return (
      code.startsWith('GF') ||
      code.startsWith('GI') ||
      code.startsWith('GJ') ||
      code.startsWith('GK') ||
      code.startsWith('GZ')
    );
  }

  static pickCoursesByCredits(courses, {
    minCredits = 18,
    maxCredits = 24,
    requireGeneral = false,
    requireMath = false,
    requireIT = true,
  } = {}) {
    const list = Array.isArray(courses) ? courses.slice() : [];
    const n = list.length;
    const getCredits = (c) => {
      const v = c && c.credits != null ? Number(c.credits) : NaN;
      return Number.isFinite(v) ? v : 0;
    };

    const bitGeneral = 1;
    const bitMath = 2;
    const bitIT = 4;

    const courseMask = (c) => {
      let m = 0;
      if (CourseService.isGeneralCourseByRule(c)) m |= bitGeneral;
      if (CourseService.isMathCourse(c) || CourseService.getCourseCode(c).startsWith('MA')) m |= bitMath;
      if (CourseService.isITCourse(c)) m |= bitIT;
      return m;
    };

    let requiredMask = 0;
    if (requireGeneral) requiredMask |= bitGeneral;
    if (requireMath) requiredMask |= bitMath;
    if (requireIT) requiredMask |= bitIT;

    const dp = Array(8)
      .fill(null)
      .map(() => Array(maxCredits + 1).fill(null));
    dp[0][0] = { score: 0, picked: [] };

    for (let i = 0; i < n; i += 1) {
      const c = list[i];
      const w = getCredits(c);
      const s = c && Number.isFinite(Number(c.recommendation_score)) ? Number(c.recommendation_score) : 0;
      if (!w || w > maxCredits) continue;
      const m = courseMask(c);
      for (let mask = 7; mask >= 0; mask -= 1) {
        for (let cr = maxCredits; cr >= w; cr -= 1) {
          const prev = dp[mask][cr - w];
          if (!prev) continue;
          const nextMask = mask | m;
          const nextScore = prev.score + s;
          const cur = dp[nextMask][cr];
          if (!cur || nextScore > cur.score) {
            dp[nextMask][cr] = { score: nextScore, picked: prev.picked.concat([c]) };
          }
        }
      }
    }

    let best = null;
    for (let cr = minCredits; cr <= maxCredits; cr += 1) {
      const entry = dp[requiredMask][cr];
      if (!entry) continue;
      if (!best || entry.score > best.score) {
        best = { credits: cr, score: entry.score, picked: entry.picked };
      }
    }

    if (!best) {
      for (let cr = maxCredits; cr >= 0; cr -= 1) {
        const entry = dp[requiredMask][cr];
        if (!entry) continue;
        best = { credits: cr, score: entry.score, picked: entry.picked };
        break;
      }
    }

    if (!best) return { credits: 0, score: 0, picked: [] };
    return best;
  }

  static async getCourseRecommendations(studentId) {
    try {
      const availableResult = await CourseService.getAvailableCourses(studentId);
      const availableCoursesRaw = Array.isArray(availableResult.data) ? availableResult.data : [];

      if (!studentId) {
        return {
          success: true,
          data: availableCoursesRaw,
          message: availableResult.message
        };
      }

      const passedRows = await Grade.findAll({
        where: {
          student_id: studentId,
          status: 'PASSED',
        },
        attributes: ['course_id'],
      });
      const passedCourseIds = new Set(
        passedRows.map((g) => (typeof g.get === 'function' ? g.get({ plain: true }).course_id : g.course_id))
      );

      const passedCreditsRows = await Course.findAll({
        where: {
          course_id: Array.from(passedCourseIds),
        },
        attributes: ['credits', 'course_code'],
      });
      const accumulatedCredits = passedCreditsRows.reduce((sum, row) => {
        const plain = typeof row.get === 'function' ? row.get({ plain: true }) : row;
        const v = plain && plain.credits != null ? Number(plain.credits) : NaN;
        return sum + (Number.isFinite(v) ? v : 0);
      }, 0);

      const passedCourseCodes = new Set(
        passedCreditsRows
          .map((row) => {
            const plain = typeof row.get === 'function' ? row.get({ plain: true }) : row;
            return plain && plain.course_code ? String(plain.course_code).toUpperCase() : '';
          })
          .filter(Boolean)
      );

      const englishSequence = ['GE111', 'GE112', 'GE121', 'GE222', 'GE231', 'GE232', 'GE233'];
      const nextEnglishCode = englishSequence.find((code) => !passedCourseCodes.has(code)) || null;

      const availableCourses = availableCoursesRaw.filter((c) => {
        if (!c) return false;
        if (CourseService.isAdCourse(c)) return false;
        if (CourseService.isNonEnglishLanguageCourse(c)) return false;

        // English must be taken in sequence: only suggest the next GE course.
        const code = CourseService.getCourseCode(c);
        if (code.startsWith('GE')) {
          if (!nextEnglishCode) return false;
          return code === nextEnglishCode;
        }

        if (CourseService.isMajorElectiveCourse(c) && accumulatedCredits < 80) return false;
        if (CourseService.isThesisCourse(c) && accumulatedCredits < 100) return false;
        return true;
      });

      const filteredStats = {
        raw: availableCoursesRaw.length,
        filtered: availableCourses.length,
        filtered_out_ad: availableCoursesRaw.filter((c) => CourseService.isAdCourse(c)).length,
        filtered_out_lang2: availableCoursesRaw.filter((c) => CourseService.isNonEnglishLanguageCourse(c)).length,
        filtered_out_lcn: availableCoursesRaw.filter((c) => CourseService.isMajorElectiveCourse(c)).length,
        filtered_out_thesis: availableCoursesRaw.filter((c) => CourseService.isThesisCourse(c)).length,
      };

      if (availableCourses.length === 0) {
        const maybeOnlyElectives = availableCoursesRaw.some((c) => CourseService.isMajorElectiveCourse(c));
        const maybeOnlyThesis = availableCoursesRaw.some((c) => CourseService.isThesisCourse(c));
        const messageParts = [];
        if (maybeOnlyElectives && accumulatedCredits < 80) {
          messageParts.push(`Chưa đủ điều kiện gợi ý môn LCN (tích lũy ${accumulatedCredits}/80 tín).`);
        }
        if (maybeOnlyThesis && accumulatedCredits < 100) {
          messageParts.push(`Chưa đủ điều kiện gợi ý CDTN/KLTN (tích lũy ${accumulatedCredits}/100 tín).`);
        }
        const msg = messageParts.length
          ? messageParts.join(' ')
          : 'Không có môn học nào đủ điều kiện để gợi ý.';
        return {
          success: true,
          data: [],
          message: msg,
        };
      }

      const [prereqPairs] = await sequelize.query(
        `SELECT required_course_id AS required_course_id,
                course_id AS course_id
         FROM course_prerequisites`
      );

      const unlockMap = new Map();
      for (const r of prereqPairs) {
        const reqId = r && r.required_course_id;
        const courseId = r && r.course_id;
        if (!reqId || !courseId) continue;
        if (passedCourseIds.has(courseId)) continue;
        unlockMap.set(reqId, (unlockMap.get(reqId) || 0) + 1);
      }

      const scored = availableCourses.map((c) => {
        const credits = c && c.credits != null ? Number(c.credits) : 0;
        const unlock = unlockMap.get(c.course_id) || 0;

        let group = 'other';
        let groupScore = 0;
        if (CourseService.isGeneralCourseByRule(c)) {
          group = 'general';
          groupScore = 500;
        } else if (CourseService.isMathCourse(c) || CourseService.getCourseCode(c).startsWith('MA')) {
          group = 'math';
          groupScore = 400;
        } else if (CourseService.isMajorElectiveCourse(c)) {
          group = 'major_elective';
          groupScore = 200;
        } else if (CourseService.isITCourse(c)) {
          group = 'it';
          groupScore = 300;
        } else if (CourseService.isThesisCourse(c)) {
          group = 'thesis';
          groupScore = 100;
        }

        if (group === 'thesis' && accumulatedCredits >= 100) {
          groupScore = 100;
        }

        const unlockScore = 30 * unlock;
        const penalty = 5 * (Number.isFinite(credits) ? credits : 0);
        const finalScore = groupScore + unlockScore - penalty;

        const reasons = [];
        if (group === 'general') reasons.push('Ưu tiên đại cương');
        if (group === 'math') reasons.push('Ưu tiên Toán');
        if (group === 'it') reasons.push('Ưu tiên Tin');
        if (group === 'major_elective') reasons.push('Tự chọn ngành (NHOM-LCN)');
        if (group === 'thesis') reasons.push('CDTN/KLTN');
        if (unlock > 0) reasons.push(`Mở khóa ${unlock} môn`);
        if (CourseService.isThesisCourse(c) && accumulatedCredits >= 100) {
          reasons.push(`Đủ điều kiện tích lũy (${accumulatedCredits} tín)`);
        }
        if (CourseService.isThesisCourse(c) && accumulatedCredits < 100) {
          reasons.push(`Chưa đủ điều kiện tích lũy (${accumulatedCredits}/100 tín)`);
        }

        return {
          ...c,
          recommendation_score: finalScore,
          recommendation_reason: reasons.filter(Boolean).join('. ') + (reasons.length ? '.' : ''),
        };
      });

      const scoredStats = {
        general: scored.filter((c) => CourseService.isGeneralCourseByRule(c)).length,
        math: scored.filter((c) => CourseService.isMathCourse(c) || CourseService.getCourseCode(c).startsWith('MA')).length,
        it: scored.filter((c) => CourseService.isITCourse(c)).length,
        lcn: scored.filter((c) => CourseService.isMajorElectiveCourse(c)).length,
        thesis: scored.filter((c) => CourseService.isThesisCourse(c)).length,
      };

      const hasGeneral = scored.some((c) => CourseService.isGeneralCourseByRule(c));
      const hasMath = scored.some((c) => CourseService.isMathCourse(c) || CourseService.getCourseCode(c).startsWith('MA'));
      const hasIT = scored.some((c) => CourseService.isITCourse(c));

      const selection = CourseService.pickCoursesByCredits(scored, {
        minCredits: 18,
        maxCredits: 24,
        requireGeneral: hasGeneral,
        requireMath: hasMath,
        requireIT: hasIT,
      });

      // Fallback: if DP cannot reach 18 credits, still return a sensible list (<=24 credits)
      // rather than showing nothing.
      const selectionFallback = (!selection || selection.credits < 18)
        ? CourseService.pickCoursesByCredits(scored, {
            minCredits: 0,
            maxCredits: 24,
            requireGeneral: false,
            requireMath: false,
            requireIT: false,
          })
        : selection;

      let picked = Array.isArray(selectionFallback.picked) ? selectionFallback.picked : [];
      if ((!picked || picked.length === 0) && scored.length > 0) {
        // Greedy fallback: pick highest-score courses up to 24 credits
        const sorted = scored.slice().sort((a, b) => {
          const as = Number.isFinite(Number(a.recommendation_score)) ? Number(a.recommendation_score) : 0;
          const bs = Number.isFinite(Number(b.recommendation_score)) ? Number(b.recommendation_score) : 0;
          return bs - as;
        });
        const greedy = [];
        let sum = 0;
        for (const c of sorted) {
          const cr = c && c.credits != null ? Number(c.credits) : NaN;
          const w = Number.isFinite(cr) ? cr : 0;
          if (!w) continue;
          if (sum + w > 24) continue;
          greedy.push(c);
          sum += w;
          if (sum >= 18) break;
        }
        if (greedy.length) picked = greedy;
      }
      picked.sort((a, b) => {
        const as = Number.isFinite(Number(a.recommendation_score)) ? Number(a.recommendation_score) : 0;
        const bs = Number.isFinite(Number(b.recommendation_score)) ? Number(b.recommendation_score) : 0;
        if (as !== bs) return bs - as;
        return String(a.course_code || '').localeCompare(String(b.course_code || ''), 'vi');
      });

      const totalCredits = picked.reduce((sum, c) => {
        const v = c && c.credits != null ? Number(c.credits) : NaN;
        return sum + (Number.isFinite(v) ? v : 0);
      }, 0);

      const msgBase = totalCredits
        ? (selection && selection.credits >= 18
            ? `Đề xuất ${totalCredits} tín chỉ (mục tiêu 18-24). Tích lũy: ${accumulatedCredits} tín.`
            : `Chưa đủ môn để đạt 18 tín chỉ, tạm gợi ý ${totalCredits} tín chỉ. Tích lũy: ${accumulatedCredits} tín.`)
        : availableResult.message;

      const msgDebug = `Pool=${filteredStats.filtered}/${filteredStats.raw} | General=${scoredStats.general}, Math=${scoredStats.math}, IT=${scoredStats.it}`;
      const msg = `${msgBase} (${msgDebug})`;

      return {
        success: true,
        data: picked,
        message: msg,
      };
    } catch (error) {
      throw new Error(`Lỗi khi gợi ý môn học: ${error.message}`);
    }
  }
}

module.exports = CourseService;
