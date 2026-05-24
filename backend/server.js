const { server } = require('./app');

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log('✅ SERVER ĐÃ CHẠY THÀNH CÔNG!');
  console.log(`📍 Port: ${PORT}`);
  console.log(`🌐 Health check: http://localhost:${PORT}/api/health`);
  console.log(`🔐 Auth API: http://localhost:${PORT}/api/auth`);
});