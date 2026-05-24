'use strict';

const { DataTypes } = require('sequelize');
const createBaseModel = require('./base.model');

module.exports = (sequelize) => {
  const BaseModel = createBaseModel(sequelize, DataTypes);

  class TokenBlacklist extends BaseModel {}

  TokenBlacklist.init(
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      token_jti: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      blacklisted_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      expires_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'TokenBlacklist',
      tableName: 'token_blacklist',
      indexes: [
        {
          unique: true,
          fields: ['token_jti'],
        },
        {
          fields: ['blacklisted_at'],
        },
        {
          fields: ['expires_at'],
        },
      ],
    }
  );

  return TokenBlacklist;
};
