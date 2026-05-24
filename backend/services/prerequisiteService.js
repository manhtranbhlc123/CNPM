const { Prerequisite, Course } = require('../models');

class PrerequisiteService {
  // Lấy tất cả môn tiên quyết của một môn học
  static async getPrerequisitesByCourseId(courseId) {
    try {
      // Kiểm tra môn học có tồn tại không
      const courseExists = await Course.findByPk(courseId);
      if (!courseExists) {
        throw new Error('Môn học không tồn tại');
      }

      const prerequisites = await Prerequisite.findByCourseId(courseId);
      return {
        success: true,
        data: prerequisites,
        message: `Lấy ${prerequisites.length} môn tiên quyết thành công`
      };
    } catch (error) {
      throw new Error(`Lỗi khi lấy môn tiên quyết: ${error.message}`);
    }
  }

  // Lấy tất cả môn học yêu cầu môn học này làm tiên quyết
  static async getCoursesRequiringThis(courseId) {
    try {
      // Kiểm tra môn học có tồn tại không
      const courseExists = await Course.findByPk(courseId);
      if (!courseExists) {
        throw new Error('Môn học không tồn tại');
      }

      const courses = await Prerequisite.findCoursesRequiringThis(courseId);
      return {
        success: true,
        data: courses,
        message: `Lấy ${courses.length} môn học yêu cầu môn này làm tiên quyết thành công`
      };
    } catch (error) {
      throw new Error(`Lỗi khi lấy danh sách môn học: ${error.message}`);
    }
  }

  // Thêm môn tiên quyết
  static async addPrerequisite(courseId, requiredCourseId) {
    try {
      // Kiểm tra cả hai môn học đều tồn tại
      const courseExists = await Course.findByPk(courseId);
      if (!courseExists) {
        throw new Error('Môn học không tồn tại');
      }

      const requiredCourseExists = await Course.findByPk(requiredCourseId);
      if (!requiredCourseExists) {
        throw new Error('Môn học tiên quyết không tồn tại');
      }

      // Kiểm tra môn tiên quyết đã tồn tại chưa
      const exists = await Prerequisite.exists(courseId, requiredCourseId);
      if (exists) {
        throw new Error('Môn tiên quyết này đã tồn tại');
      }

      await Prerequisite.create({
        course_id: courseId,
        required_course_id: requiredCourseId,
      });
      return {
        success: true,
        data: { message: 'Thêm môn tiên quyết thành công' },
        message: 'Thêm môn tiên quyết thành công'
      };
    } catch (error) {
      throw new Error(`Lỗi khi thêm môn tiên quyết: ${error.message}`);
    }
  }

  // Xóa môn tiên quyết
  static async removePrerequisite(courseId, requiredCourseId) {
    try {
      // Kiểm tra môn tiên quyết có tồn tại không
      const exists = await Prerequisite.exists(courseId, requiredCourseId);
      if (!exists) {
        throw new Error('Môn tiên quyết không tồn tại');
      }

      const result = await Prerequisite.destroy({
        where: {
          course_id: courseId,
          required_course_id: requiredCourseId,
        },
      });
      return {
        success: true,
        data: { affectedRows: result },
        message: 'Xóa môn tiên quyết thành công'
      };
    } catch (error) {
      throw new Error(`Lỗi khi xóa môn tiên quyết: ${error.message}`);
    }
  }

  // Xóa tất cả môn tiên quyết của một môn học
  static async removeAllPrerequisites(courseId) {
    try {
      const result = await Prerequisite.destroy({
        where: { course_id: courseId },
      });
      return {
        success: true,
        data: { affectedRows: result },
        message: 'Xóa tất cả môn tiên quyết thành công'
      };
    } catch (error) {
      throw new Error(`Lỗi khi xóa môn tiên quyết: ${error.message}`);
    }
  }

  // Thêm nhiều môn tiên quyết cùng lúc
  static async addMultiplePrerequisites(courseId, requiredCourseIds) {
    try {
      // Kiểm tra môn học có tồn tại không
      const courseExists = await Course.findByPk(courseId);
      if (!courseExists) {
        throw new Error('Môn học không tồn tại');
      }

      // Kiểm tra tất cả môn tiên quyết đều tồn tại
      for (const requiredId of requiredCourseIds) {
        const exists = await Course.findByPk(requiredId);
        if (!exists) {
          throw new Error(`Môn học tiên quyết ${requiredId} không tồn tại`);
        }
      }

      // Insert ignore duplicates by pre-checking
      const toInsert = [];
      for (const requiredId of requiredCourseIds) {
        const already = await Prerequisite.exists(courseId, requiredId);
        if (!already) {
          toInsert.push({ course_id: courseId, required_course_id: requiredId });
        }
      }

      const created = toInsert.length ? await Prerequisite.bulkCreate(toInsert) : [];
      return {
        success: true,
        data: { affectedRows: Array.isArray(created) ? created.length : 0 },
        message: `Thêm ${Array.isArray(created) ? created.length : 0} môn tiên quyết thành công`
      };
    } catch (error) {
      throw new Error(`Lỗi khi thêm môn tiên quyết: ${error.message}`);
    }
  }

  // Lấy tất cả môn học không có tiên quyết
  static async getCoursesWithoutPrerequisites() {
    try {
      const courses = await Prerequisite.findCoursesWithoutPrerequisites();
      return {
        success: true,
        data: courses,
        message: `Tìm thấy ${courses.length} môn học không có tiên quyết`
      };
    } catch (error) {
      throw new Error(`Lỗi khi lấy môn học không có tiên quyết: ${error.message}`);
    }
  }

  // Lấy tất cả môn học có tiên quyết
  static async getCoursesWithPrerequisites() {
    try {
      const courses = await Prerequisite.findCoursesWithPrerequisites();
      return {
        success: true,
        data: courses,
        message: `Tìm thấy ${courses.length} môn học có tiên quyết`
      };
    } catch (error) {
      throw new Error(`Lỗi khi lấy môn học có tiên quyết: ${error.message}`);
    }
  }

  // Kiểm tra student đã hoàn thành tất cả môn tiên quyết chưa
  static async checkPrerequisitesCompleted(studentId, courseId) {
    try {
      const Grade = require('../models/Grade');
      const prerequisites = await Prerequisite.findByCourseId(courseId);
      
      if (prerequisites.length === 0) {
        return {
          success: true,
          data: {
            canEnroll: true,
            missingPrerequisites: [],
            message: 'Môn học này không có môn tiên quyết'
          }
        };
      }

      // Lấy danh sách môn đã đạt của student
      const passedGrades = await Grade.findPassedGrades(studentId);
      const passedCourseIds = new Set(passedGrades.map(grade => grade.course_id));

      // Kiểm tra môn tiên quyết nào chưa đạt
      const missingPrerequisites = prerequisites.filter(prereq => 
        !passedCourseIds.has(prereq.required_course_id)
      );

      return {
        success: true,
        data: {
          canEnroll: missingPrerequisites.length === 0,
          missingPrerequisites: missingPrerequisites.map(prereq => ({
            course_id: prereq.required_course_id,
            course_name: prereq.course_name,
            credits: prereq.credits
          })),
          message: missingPrerequisites.length === 0 
            ? 'Đã hoàn thành tất cả môn tiên quyết' 
            : `Còn thiếu ${missingPrerequisites.length} môn tiên quyết`
        }
      };
    } catch (error) {
      throw new Error(`Lỗi khi kiểm tra môn tiên quyết: ${error.message}`);
    }
  }
}

module.exports = PrerequisiteService;

