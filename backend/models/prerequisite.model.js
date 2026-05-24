'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Prerequisite extends Model {
    static associate(models) {
      // Mối quan hệ với Course (môn học chính)
      this.belongsTo(models.Course, {
        foreignKey: 'course_id',
        as: 'course',
        onDelete: 'CASCADE',
      });
      
      // Mối quan hệ với Course (môn học tiên quyết)
      this.belongsTo(models.Course, {
        foreignKey: 'required_course_id',
        as: 'requiredCourse',
        onDelete: 'CASCADE',
      });
    }

    static async findByCourseId(courseId) {
      return this.findAll({
        where: { course_id: courseId },
        include: [
          {
            model: sequelize.models.Course,
            as: 'requiredCourse',
            include: [
              {
                model: sequelize.models.User,
                as: 'lecturer',
                attributes: ['full_name', 'email_school'],
              },
            ],
          },
        ],
        order: [[{ model: sequelize.models.Course, as: 'requiredCourse' }, 'course_name', 'ASC']],
      });
    }

    static async findCoursesRequiringThis(courseId) {
      return this.findAll({
        where: { required_course_id: courseId },
        include: [
          {
            model: sequelize.models.Course,
            as: 'course',
            include: [
              {
                model: sequelize.models.User,
                as: 'lecturer',
                attributes: ['full_name', 'email_school'],
              },
            ],
          },
        ],
        order: [[{ model: sequelize.models.Course, as: 'course' }, 'course_name', 'ASC']],
      });
    }

    static async hasPrerequisites(courseId) {
      const count = await this.count({
        where: { course_id: courseId }
      });
      return count > 0;
    }

    static async exists(courseId, requiredCourseId) {
      const count = await this.count({
        where: {
          course_id: courseId,
          required_course_id: requiredCourseId
        }
      });
      return count > 0;
    }
  }

  Prerequisite.init({
    course_id: {
      type: DataTypes.CHAR(36),
      primaryKey: true,
      allowNull: false,
      references: {
        model: 'courses',
        key: 'course_id',
      },
      onDelete: 'CASCADE',
    },
    required_course_id: {
      type: DataTypes.CHAR(36),
      primaryKey: true,
      allowNull: false,
      references: {
        model: 'courses',
        key: 'course_id',
      },
      onDelete: 'CASCADE',
    },
  }, {
    sequelize,
    modelName: 'Prerequisite',
    tableName: 'course_prerequisites',
    timestamps: true,
    underscored: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: []
  });

  return Prerequisite;
};
