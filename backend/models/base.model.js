'use strict';

module.exports = (sequelize, DataTypes) => {
  class BaseModel extends require('sequelize').Model {
    static init(schema, options) {
      return super.init(schema, {
        ...options,
        sequelize,
        modelName: this.name,
        tableName: (options && options.tableName) ? options.tableName : this.tableName,
        timestamps: true,
        underscored: true,
        createdAt: 'created_at',
        updatedAt: 'updated_at',
        paranoid: options.paranoid || false
      });
    }
  }

  return BaseModel;
};
