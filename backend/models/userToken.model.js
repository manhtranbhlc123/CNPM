'use strict';

const { DataTypes } = require('sequelize');
const createBaseModel = require('./base.model');

module.exports = (sequelize) => {
  const BaseModel = createBaseModel(sequelize, DataTypes);

  class UserToken extends BaseModel {
    static associate(models) {
      this.belongsTo(models.User, {
        foreignKey: 'user_id',
        as: 'user',
        onDelete: 'CASCADE',
      });
    }
  }

  UserToken.init(
    {
      token_id: {
        type: DataTypes.CHAR(36),
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      user_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: {
          model: 'users',
          key: 'user_id',
        },
        onDelete: 'CASCADE',
      },
      refresh_token: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      device_info: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      expires_at: {
        type: DataTypes.DATE,
        allowNull: false,
      },
    },
    {
      sequelize,
      modelName: 'UserToken',
      tableName: 'user_tokens',
      indexes: [
        {
          fields: ['user_id'],
        },
        {
          fields: ['expires_at'],
        },
      ],
    }
  );

  return UserToken;
};
