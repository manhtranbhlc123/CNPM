const mysql = require('mysql2/promise');
const config = require('./config');
const logger = require('../utils/logger');

class Database {
  constructor() {
    this.pool = mysql.createPool({
      host: config.db.host,
      port: config.db.port,
      user: config.db.username,
      password: config.db.password,
      database: config.db.database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      timezone: '+00:00',
      charset: 'utf8mb4_unicode_ci',
      multipleStatements: true
    });

    // Handle connection events
    this.pool.on('acquire', (connection) => {
      logger.debug(`Connection ${connection.threadId} acquired`);
    });

    this.pool.on('release', (connection) => {
      logger.debug(`Connection ${connection.threadId} released`);
    });
  }

  async getConnection() {
    try {
      const connection = await this.pool.getConnection();
      return connection;
    } catch (error) {
      logger.error('Error getting database connection:', error);
      throw new Error('Failed to get database connection');
    }
  }

  async testConnection() {
    let connection;
    try {
      connection = await this.pool.getConnection();
      await connection.ping();
      logger.info('✅ Database connection successful');
      return true;
    } catch (error) {
      logger.error('❌ Database connection failed:', error.message);
      throw error;
    } finally {
      if (connection) await connection.release();
    }
  }

  async query(sql, params = []) {
    let connection;
    try {
      connection = await this.pool.getConnection();
      const [results] = await connection.query(sql, params);
      return results;
    } catch (error) {
      logger.error('Database query error:', {
        sql: sql,
        params: params,
        error: error.message
      });
      throw error;
    } finally {
      if (connection) await connection.release();
    }
  }

  async transaction(callback) {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const result = await callback(connection);
      await connection.commit();
      return result;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
}

module.exports = new Database();
