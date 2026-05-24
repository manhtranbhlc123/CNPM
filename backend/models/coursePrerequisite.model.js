'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class CoursePrerequisite extends Model {
    static associate(models) {
      // join table only
    }
  }

  const schema = {
    course_id: {
      type: DataTypes.CHAR(36),
      allowNull: false,
      primaryKey: true,
      references: {
        model: 'courses',
        key: 'course_id',
      },
    },
    required_course_id: {
      type: DataTypes.CHAR(36),
      allowNull: false,
      primaryKey: true,
      references: {
        model: 'courses',
        key: 'course_id',
      },
    },
  };

  return CoursePrerequisite.init(schema, {
    sequelize,
    modelName: 'CoursePrerequisite',
    tableName: 'course_prerequisites',
    timestamps: false,
    underscored: true,
  });
};
