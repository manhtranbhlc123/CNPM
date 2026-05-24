'use strict';

const createBaseModel = require('./base.model');

module.exports = (sequelize, DataTypes) => {
  const BaseModel = createBaseModel(sequelize, DataTypes);

  class AcademicClass extends BaseModel {
    static associate(models) {
      this.hasMany(models.User, { foreignKey: 'class_id', as: 'students' });

      this.belongsTo(models.User, { foreignKey: 'advisor_id', as: 'advisor' });
    }
  }

  AcademicClass.tableName = 'academic_classes';

  const schema = {
    class_id: {
      type: DataTypes.CHAR(36),
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    advisor_id: {
      type: DataTypes.CHAR(36),
      allowNull: true,
      references: {
        model: 'users',
        key: 'user_id',
      },
      onDelete: 'SET NULL',
    },
    class_name: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
    },
    major: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    cohort: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
  };

  return AcademicClass.init(schema, {
    sequelize,
    modelName: 'AcademicClass',
    tableName: AcademicClass.tableName,
    timestamps: true,
    underscored: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  });
};
