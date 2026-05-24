'use strict';

const { Model } = require('sequelize');
const createBaseModel = require('./base.model');

module.exports = (sequelize, DataTypes) => {
  const BaseModel = createBaseModel(sequelize, DataTypes);
  class Course extends BaseModel {
    static associate(models) {
      this.belongsTo(models.User, { foreignKey: 'lecturer_id', as: 'lecturer' });
      this.hasMany(models.Grade, { foreignKey: 'course_id', as: 'grades' });
      this.belongsToMany(models.Course, {
        through: 'course_prerequisites',
        as: 'prerequisites',
        foreignKey: 'course_id',
        otherKey: 'required_course_id'
      });
    }
  }

  Course.tableName = 'courses';
  
  const schema = {
    course_id: {
      type: DataTypes.CHAR(36),
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4
    },
    course_code: {
      type: DataTypes.STRING(20),
      allowNull: false,
      unique: true
    },
    course_name: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    credits: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    coefficient: {
      type: DataTypes.DECIMAL(4, 2),
      allowNull: true,
      validate: {
        min: 0,
        max: 10,
      },
    },
    department: {
      type: DataTypes.STRING(255),
      allowNull: true
    },
    lecturer_id: {
      type: DataTypes.CHAR(36),
      allowNull: false,
      references: {
        model: 'users',
        key: 'user_id'
      }
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    eval_cc: {
      type: DataTypes.INTEGER,
      allowNull: true,
      validate: {
        min: 0,
        max: 100,
      },
    },
    eval_gk: {
      type: DataTypes.INTEGER,
      allowNull: true,
      validate: {
        min: 0,
        max: 100,
      },
    },
    eval_ck: {
      type: DataTypes.INTEGER,
      allowNull: true,
      validate: {
        min: 0,
        max: 100,
      },
    }
  };

  return Course.init(schema, { sequelize, modelName: 'Course' });
};
