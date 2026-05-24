const db = require('../config/db');
const { hashPassword } = require('../utils/bcrypt');

/**
 * Script để import users từ danh sách MSTeams
 * Chạy: node scripts/importUsers.js
 */

const sampleUsers = [
  { 
    full_name: 'Nguyễn Văn A',
    email: 'nguyenvana@gmail.com',
    email_school: 'student1@thanglong.edu.vn',
    password: 'default123',
    role: 'student',
    year: 36,
    major: 'Công nghệ thông tin',
    gender: 'Nam',
    class_name: 'CNTT01',
    student_status: 'Đang học',
    education_type: 'Chính quy',
    mobile_phone: '0900000001',
    address: 'Hà Nội'
  },
  { 
    full_name: 'Trần Thị B',
    email: 'tranthib@gmail.com',
    email_school: 'student2@thanglong.edu.vn',
    password: 'default123',
    role: 'student',
    year: 36,
    major: 'Công nghệ thông tin',
    gender: 'Nữ',
    class_name: 'CNTT02',
    student_status: 'Đang học',
    education_type: 'Chính quy',
    mobile_phone: '0900000002',
    address: 'Hà Nội'
  },
  { 
    full_name: 'Lê Văn C',
    email: 'levanc@gmail.com',
    email_school: 'advisor1@thanglong.edu.vn',
    password: 'default123',
    role: 'advisor',
    gender: 'Nam',
    degree: 'Thạc sĩ',
    department: 'Khoa Công nghệ thông tin',
    position: 'Giảng viên',
    mobile_phone: '0900000003',
    address: 'Hà Nội'
  },
  { 
    full_name: 'Admin User',
    email: 'admin@gmail.com',
    email_school: 'admin@thanglong.edu.vn',
    password: 'admin123',
    role: 'admin',
    mobile_phone: '0900000004'
  }
];

const importUsers = async () => {
  try {
    console.log('🚀 Starting user import...');
    const pool = db.pool;
    
    for (const userData of sampleUsers) {
      // Check if user already exists (by email or email_school)
      const [existing] = await pool.execute(
        'SELECT * FROM users WHERE email = ? OR email_school = ?',
        [userData.email, userData.email_school || '']
      );
      
      if (existing.length === 0) {
        // Hash password and create user
        const passwordHash = await hashPassword(userData.password);
        const now = new Date();
        
        await pool.execute(
          'INSERT INTO users (full_name, email, email_school, year, major, gender, date_of_birth, id_number, mobile_phone, home_phone, address, class_name, student_status, education_type, degree, department, position, join_date, password_hash, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [
            userData.full_name || null,
            userData.email,
            userData.email_school || null,
            userData.year || null,
            userData.major || null,
            userData.gender || null,
            userData.date_of_birth || null,
            userData.id_number || null,
            userData.mobile_phone || null,
            userData.home_phone || null,
            userData.address || null,
            userData.class_name || null,
            userData.student_status || null,
            userData.education_type || null,
            userData.degree || null,
            userData.department || null,
            userData.position || null,
            userData.join_date || null,
            passwordHash,
            userData.role,
            now,
            now
          ]
        );
        console.log(`✅ Created user: ${userData.full_name || userData.email} (${userData.role})`);
      } else {
        const now = new Date();
        await pool.execute(
          'UPDATE users SET login_attempts = 0, last_login_attempt = NULL, updated_at = ? WHERE email = ? OR email_school = ?',
          [now, userData.email, userData.email_school || '']
        );
        console.log(`♻️ Reset lockout for existing user: ${userData.email}`);
      }
    }
    
    console.log('🎉 User import completed!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error importing users:', error);
    process.exit(1);
  }
};

importUsers();