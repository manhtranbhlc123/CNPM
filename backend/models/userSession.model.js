'use strict';

const { Model, DataTypes } = require('sequelize');
const createBaseModel = require('./base.model');

module.exports = (sequelize) => {
  const BaseModel = createBaseModel(sequelize, DataTypes);
  
  class UserSession extends BaseModel {
    static associate(models) {
      this.belongsTo(models.User, {
        foreignKey: 'user_id',
        as: 'user',
        onDelete: 'CASCADE',
      });
    }

    static async createSession(userId, token, expiresAt) {
      return this.create({
        user_id: userId,
        token,
        expires_at: expiresAt
      });
    }

    static async findValidSession(token) {
      return this.findOne({
        where: {
          token,
          expires_at: { [sequelize.Op.gt]: new Date() }
        },
        include: ['user']
      });
    }

    static async invalidateSession(token) {
      return this.destroy({
        where: { token }
      });
    }

    static async invalidateAllUserSessions(userId) {
      return this.destroy({
        where: { user_id: userId }
      });
    }
  }

  UserSession.init({
    session_id: {
      type: DataTypes.CHAR(36),
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    user_id: {
      type: DataTypes.CHAR(36),
      allowNull: false,
      references: {
        model: 'users',
        key: 'user_id'
      },
      onDelete: 'CASCADE',
    },
    token: {
      type: DataTypes.TEXT,
      allowNull: false
    },
    expires_at: {
      type: DataTypes.DATE,
      allowNull: false
    },
    user_agent: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    ip_address: {
      type: DataTypes.STRING(45),
      allowNull: true
    }
  }, {
    sequelize,
    modelName: 'UserSession',
    tableName: 'user_sessions',
    timestamps: true,
    underscored: true,
    createdAt: 'created_at',
    updatedAt: false,
    indexes: [
      {
        fields: ['user_id']
      },
      {
        fields: ['expires_at']
      }
    ]
  });

  return UserSession;
};
