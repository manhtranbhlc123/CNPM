'use strict';

const { Model } = require('sequelize');
const createBaseModel = require('./base.model');

module.exports = (sequelize, DataTypes) => {
  const BaseModel = createBaseModel(sequelize, DataTypes);
  
  class Message extends BaseModel {
    static associate(models) {
      this.belongsTo(models.User, { 
        foreignKey: 'sender_id', 
        as: 'sender' 
      });
      this.belongsTo(models.User, { 
        foreignKey: 'receiver_id', 
        as: 'receiver' 
      });
    }
  }

  Message.tableName = 'messages';
  
  const schema = {
    message_id: {
      type: DataTypes.CHAR(36),
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4
    },
    sender_id: {
      type: DataTypes.CHAR(36),
      allowNull: false,
      references: {
        model: 'users',
        key: 'user_id'
      }
    },
    receiver_id: {
      type: DataTypes.CHAR(36),
      allowNull: false,
      references: {
        model: 'users',
        key: 'user_id'
      }
    },
    content: {
      type: DataTypes.TEXT('long'),
      allowNull: false
    },
    is_read: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    }
  };

  return Message.init(schema, { sequelize, modelName: 'Message' });
};
