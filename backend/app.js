require('module-alias/register');
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const path = require('path');
require('dotenv').config();

// Import routes
const authRoutes = require('./routes/auth.routes');
const chatRoutes = require('./routes/chat.routes');
const notificationRoutes = require('./routes/notification.routes');
const userRoutes = require('./routes/user.routes');
const courseRoutes = require('./routes/course.routes');
const gradeRoutes = require('./routes/grade.routes');
const adminGradeRoutes = require('./routes/adminGrade.routes');
const prerequisiteRoutes = require('./routes/prerequisite.routes');
const faqRoutes = require('./routes/faq.routes');
const advisorRoutes = require('./routes/advisor.routes');
const academicClassRoutes = require('./routes/academicClass.routes');

// Import middleware and utils
const { errorHandler, notFound, errorConverter } = require('./middlewares/error');
const { testConnection } = require('./config/sequelize');
const logger = require('./utils/logger');
const ApiError = require('./utils/ApiError');
const { initializeSocket } = require('./config/socket');

// Initialize express app
const app = express();
const server = http.createServer(app);

// Disable ETag to prevent 304 responses (fetch cannot read cached body)
app.set('etag', false);

// Initialize Socket.IO
const io = initializeSocket(server);

// 1. GLOBAL MIDDLEWARE

// Set security HTTP headers
const allowedOrigins = process.env.FRONTEND_URL
  ? process.env.FRONTEND_URL.split(',').map(origin => origin.trim()).filter(Boolean)
  : [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5500',
    'http://127.0.0.1:5500',
  ];

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'blob:'],
      connectSrc: ["'self'", ...allowedOrigins],
      fontSrc: ["'self'", 'data:'],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: [],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

// Trust proxy
app.set('trust proxy', 1);

// Development logging
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev', { 
    stream: { 
      write: (message) => logger.info(message.trim())
    } 
  }));
}

// Enable CORS
const corsOptions = {
  origin: allowedOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-CSRF-Token', 'Cache-Control', 'Pragma', 'Expires'],
  exposedHeaders: ['Content-Range', 'X-Total-Count'],
  maxAge: 600
};
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// Prevent caching for API responses (avoid 304 without body)
app.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});

// Rate limiting
const limiter = rateLimit({
  windowMs: process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000, // 15 minutes
  max: process.env.RATE_LIMIT_MAX || 100, // limit each IP to 100 requests per windowMs
  message: 'Quá nhiều yêu cầu từ địa chỉ IP này, vui lòng thử lại sau 15 phút',
  skip: (req) => {
    if (process.env.NODE_ENV !== 'development') return false;
    const ip = req.ip || '';
    return ip === '::1' || ip === '127.0.0.1' || ip.endsWith('127.0.0.1');
  },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', limiter);

// Body parser, reading data from body into req.body
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser(process.env.COOKIE_SECRET || 'your-secret-key'));

// Add io to request object
app.use((req, res, next) => {
  req.io = io;
  next();
});

// Request logging middleware
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.originalUrl}`);
  next();
});

// Request timeout + timing (prevent pending requests)
app.use('/api', (req, res, next) => {
  const start = Date.now();
  const timeoutMs = parseInt(process.env.REQUEST_TIMEOUT_MS, 10) || 60000;

  req.on('aborted', () => {
    const ms = Date.now() - start;
    logger.warn(`${req.method} ${req.originalUrl} aborted by client after ${ms}ms`);
  });

  const timer = setTimeout(() => {
    if (res.headersSent) return;
    clearTimeout(timer);
    const ms = Date.now() - start;
    logger.warn(`${req.method} ${req.originalUrl} timed out after ${ms}ms`);
    res.status(504).json({
      success: false,
      message: 'Request timeout'
    });
  }, timeoutMs);

  res.on('finish', () => {
    clearTimeout(timer);
    const ms = Date.now() - start;
    logger.info(`${req.method} ${req.originalUrl} completed in ${ms}ms with ${res.statusCode}`);
  });

  res.on('close', () => {
    clearTimeout(timer);
    if (!res.writableEnded) {
      const ms = Date.now() - start;
      logger.warn(`${req.method} ${req.originalUrl} connection closed before response after ${ms}ms`);
    }
  });

  next();
});

// Serving static files
app.use(express.static(path.join(__dirname, 'public')));

// Test database connection
testConnection();

// 2. ROUTES
const API_PREFIX = '/api';

// API routes
app.use(`${API_PREFIX}/auth`, authRoutes);
app.use(`${API_PREFIX}/chat`, chatRoutes);
app.use(`${API_PREFIX}/notifications`, notificationRoutes);
app.use(`${API_PREFIX}/users`, userRoutes);
app.use(`${API_PREFIX}/courses`, courseRoutes);
app.use(`${API_PREFIX}/grades`, gradeRoutes);
app.use(`${API_PREFIX}/admin/grades`, adminGradeRoutes);
app.use(`${API_PREFIX}/prerequisites`, prerequisiteRoutes);
app.use(`${API_PREFIX}/faq`, faqRoutes);
app.use(`${API_PREFIX}/advisor`, advisorRoutes);
app.use(`${API_PREFIX}/academic-classes`, academicClassRoutes);

// Health check endpoint
app.get(`${API_PREFIX}/health`, (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Server is running',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
  });
});

// 3. ERROR HANDLING

// Handle 404 - Not Found
app.use(notFound);

// Handle errors
app.use(errorConverter);
app.use(errorHandler);

module.exports = { app, server };