// utils/logger.js
const winston = require('winston');
const { combine, timestamp, printf, colorize } = winston.format;
const path = require('path');
const fs = require('fs');

// Create logs directory if it doesn't exist
const logDir = 'logs';
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir);
}

const logFormat = printf(({ level, message, timestamp, ...meta }) => {
  let log = `${timestamp} [${level}]: ${message}`;
  if (Object.keys(meta).length) {
    log += ` ${JSON.stringify(meta, null, 2)}`;
  }
  return log;
});

const logger = winston.createLogger({
  level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  format: combine(
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    process.env.NODE_ENV === 'development' ? colorize() : winston.format.json(),
    logFormat
  ),
  transports: (() => {
    const transports = [
      // Console transport
      new winston.transports.Console({
        format: combine(
          colorize(),
          printf(
            ({ level, message, timestamp }) => `${timestamp} ${level}: ${message}`
          )
        )
      }),
    ];

    const logToFile = process.env.LOG_TO_FILE === 'true';
    if (process.env.NODE_ENV === 'production' || logToFile) {
      // Error file transport
      transports.push(
        new winston.transports.File({
          filename: path.join(logDir, 'error.log'),
          level: 'error'
        })
      );
      // Combined file transport
      transports.push(
        new winston.transports.File({
          filename: path.join(logDir, 'combined.log')
        })
      );
    }

    return transports;
  })(),
  exitOnError: false
});

// Create a stream for Morgan
logger.stream = {
  write: (message) => {
    logger.info(message.trim());
  }
};

module.exports = logger;