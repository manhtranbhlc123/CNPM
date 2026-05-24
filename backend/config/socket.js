const socketIO = require('socket.io');
const logger = require('../utils/logger');
const { verifyToken } = require('../services/tokenService');
const { User } = require('../models');

/**
 * Initialize Socket.IO with authentication and connection handling
 * @param {http.Server} server - HTTP server instance
 * @returns {SocketIO.Server} Configured Socket.IO server
 */
const initializeSocket = (server) => {
  const io = socketIO(server, {
    cors: {
      origin: process.env.FRONTEND_URL ? process.env.FRONTEND_URL.split(',') : ['http://localhost:3000'],
      methods: ['GET', 'POST'],
      credentials: true
    },
    pingTimeout: 60000, // 60 seconds
    pingInterval: 25000, // 25 seconds
  });

  // Socket.IO middleware for authentication
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token || 
                   socket.handshake.headers.authorization?.split(' ')[1];
      
      if (!token) {
        return next(new Error('Authentication error: No token provided'));
      }

      // Verify JWT token
      const decoded = verifyToken(token);
      
      // Check if user still exists
      const user = await User.findByPk(decoded.id);
      if (!user || !user.is_active) {
        return next(new Error('Authentication error: User not found or inactive'));
      }

      // Attach user to socket for later use
      socket.user = {
        id: user.id,
        role: user.role,
        email: user.email
      };

      next();
    } catch (error) {
      logger.error('Socket authentication error:', error);
      next(new Error('Authentication error: Invalid token'));
    }
  });

  // Connection handling
  io.on('connection', (socket) => {
    const userId = socket.user.id;
    const userRoom = `user_${userId}`;
    
    logger.info(`User ${userId} connected with socket ${socket.id}`);
    
    // Join user's personal room for private messages
    socket.join(userRoom);

    // Handle join room event (for group chats or classes)
    socket.on('join_room', (roomId) => {
      socket.join(`room_${roomId}`);
      logger.info(`User ${userId} joined room ${roomId}`);
    });

    // Handle leave room event
    socket.on('leave_room', (roomId) => {
      socket.leave(`room_${roomId}`);
      logger.info(`User ${userId} left room ${roomId}`);
    });

    // Handle disconnect
    socket.on('disconnect', () => {
      logger.info(`User ${userId} disconnected`);
    });

    // Error handling
    socket.on('error', (error) => {
      logger.error(`Socket error for user ${userId}:`, error);
    });
  });

  // Make io accessible to routes
  io.io = io;
  
  return io;
};

module.exports = { initializeSocket };
