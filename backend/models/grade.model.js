'use strict';

const { Model } = require('sequelize');
const createBaseModel = require('./base.model');

module.exports = (sequelize, DataTypes) => {
  const BaseModel = createBaseModel(sequelize, DataTypes);
  class Grade extends BaseModel {
    static associate(models) {
      this.belongsTo(models.User, { foreignKey: 'student_id', as: 'student' });
      this.belongsTo(models.Course, { foreignKey: 'course_id', as: 'course' });
    }
  }

  Grade.tableName = 'grades';
  
  const schema = {
    grade_id: {
      type: DataTypes.CHAR(36),
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4
    },
    student_id: {
      type: DataTypes.CHAR(36),
      allowNull: false,
      references: {
        model: 'users',
        key: 'user_id'
      }
    },
    course_id: {
      type: DataTypes.CHAR(36),
      allowNull: false,
      references: {
        model: 'courses',
        key: 'course_id'
      }
    },
    semester: {
      type: DataTypes.STRING(20),
      allowNull: false
    },
    academic_year: {
      type: DataTypes.STRING(9),
      allowNull: false
    },
    grade: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true
    },
    status: {
      type: DataTypes.ENUM('PASSED', 'FAILED', 'IN_PROGRESS'),
      allowNull: false,
      defaultValue: 'IN_PROGRESS'
    }
  };

  return Grade.init(schema, { sequelize, modelName: 'Grade' });
};
