const { Sequelize } = require('sequelize');
const config = require('./config');
const logger = require('../utils/logger');

const sequelize = new Sequelize({
  ...config.db,
  logging: config.isDevelopment ? (msg) => logger.debug(msg) : false
});

const testConnection = async () => {
  try {
    logger.info(`Đang kết nối đến cơ sở dữ liệu: ${config.db.database}@${config.db.host}:${config.db.port} với tài khoản ${config.db.username}`);
    await sequelize.authenticate();
    logger.info('Kết nối cơ sở dữ liệu thành công!');
    
    if (process.env.NODE_ENV === 'development') {
      logger.info('Đang đồng bộ hóa mô hình...');
      const alter = process.env.DB_SYNC_ALTER === 'true';
      await sequelize.sync({ alter });
      logger.info('Đồng bộ hóa mô hình thành công!');
    }
    
    return true;
  } catch (error) {
    logger.error('Không thể kết nối đến cơ sở dữ liệu:');
    logger.error(`- Lỗi: ${error.message}`);
    logger.error(`- Cơ sở dữ liệu: ${config.db.database}@${config.db.host}:${config.db.port}`);
    logger.error(`- Tài khoản: ${config.db.username}`);
    logger.error('Vui lòng kiểm tra cấu hình cơ sở dữ liệu trong file .env');
    logger.error('Đảm bảo rằng MySQL đang chạy và cơ sở dữ liệu tồn tại');

    const exitOnFail =
      process.env.DB_EXIT_ON_FAIL === 'true' ||
      config.isProduction;

    if (exitOnFail) {
      process.exit(1);
    }

    return false;
  }
};

module.exports = {
  sequelize,
  testConnection,
};
