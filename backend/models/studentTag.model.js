'use strict';

const createBaseModel = require('./base.model');

module.exports = (sequelize, DataTypes) => {
  const BaseModel = createBaseModel(sequelize, DataTypes);

  class StudentTag extends BaseModel {
    static associate(models) {
      this.belongsTo(models.User, { foreignKey: 'student_id', as: 'student' });
      this.belongsTo(models.User, { foreignKey: 'advisor_id', as: 'advisor' });
    }
  }

  StudentTag.tableName = 'student_tags';

  const schema = {
    tag_id: {
      type: DataTypes.CHAR(36),
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    student_id: {
      type: DataTypes.CHAR(36),
      allowNull: false,
      references: {
        model: 'users',
        key: 'user_id',
      },
    },
    advisor_id: {
      type: DataTypes.CHAR(36),
      allowNull: false,
      references: {
        model: 'users',
        key: 'user_id',
      },
    },
    tag_content: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
  };

  return StudentTag.init(schema, { sequelize, modelName: 'StudentTag' });
};
