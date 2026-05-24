CREATE DATABASE IF NOT EXISTS student_advisor_db;
USE student_advisor_db;

DROP TABLE IF EXISTS course_prerequisites;
DROP TABLE IF EXISTS prerequisites;
DROP TABLE IF EXISTS grades;
DROP TABLE IF EXISTS courses;
DROP TABLE IF EXISTS messages;
DROP TABLE IF EXISTS student_tags;
DROP TABLE IF EXISTS faqs;
DROP TABLE IF EXISTS token_blacklist;
DROP TABLE IF EXISTS user_tokens;
DROP TABLE IF EXISTS user_sessions;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS academic_classes;

-- users
CREATE TABLE IF NOT EXISTS users (
    user_id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
    avatar VARCHAR(500) NULL,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    email_school VARCHAR(255) UNIQUE NULL,
    year INT NULL,
    major VARCHAR(255) NULL,
    gender VARCHAR(10) NULL,
    date_of_birth DATE NULL,
    id_number VARCHAR(20) NULL,
    mobile_phone VARCHAR(20) NULL,
    home_phone VARCHAR(20) NULL,
    address VARCHAR(500) NULL,
    class_id CHAR(36) NULL,
    class_name VARCHAR(50) NULL,
    student_status VARCHAR(50) NULL,
    education_type VARCHAR(50) NULL,
    degree VARCHAR(100) NULL,
    department VARCHAR(255) NULL,
    position VARCHAR(255) NULL,
    join_date DATE NULL,
    role ENUM('student', 'advisor', 'admin') DEFAULT 'student',
    password_hash VARCHAR(255) NOT NULL,
    is_email_verified TINYINT(1) DEFAULT 0,
    last_login TIMESTAMP NULL,
    status ENUM('active', 'inactive', 'suspended') DEFAULT 'active',
    is_active TINYINT(1) DEFAULT 1,
    login_attempts INT DEFAULT 0,
    last_login_attempt TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Indexes for users table
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_email_school ON users(email_school);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_year ON users(year);

-- Academic classes (danh mục lớp sinh viên: TT3601, ...)
CREATE TABLE IF NOT EXISTS academic_classes (
    class_id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
    advisor_id CHAR(36) NULL,
    class_name VARCHAR(50) NOT NULL UNIQUE,
    major VARCHAR(255) NULL,
    cohort INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

ALTER TABLE academic_classes
  ADD CONSTRAINT fk_academic_classes_advisor
  FOREIGN KEY (advisor_id) REFERENCES users(user_id)
  ON DELETE SET NULL;

-- Add FK from users.class_id to academic_classes
ALTER TABLE users
  ADD CONSTRAINT fk_users_academic_class
  FOREIGN KEY (class_id) REFERENCES academic_classes(class_id)
  ON DELETE SET NULL;

CREATE INDEX idx_users_class_id ON users(class_id);
CREATE INDEX idx_academic_classes_class_name ON academic_classes(class_name);

-- Test bảng users
-- INSERT INTO users (full_name, email, email_school, year, major, password_hash, role) 
-- VALUES ('Nguyễn Văn A', 'nguyenvana@gmail.com', 'a1111@thanglong.edu.vn', 36, 'Công nghệ thông tin', '$2a$10$example.hash.for.testing', 'student');
-- SELECT user_id, full_name, email, email_school, year, major, role, created_at FROM users WHERE email = 'nguyenvana@gmail.com';

CREATE TABLE IF NOT EXISTS user_sessions (
    session_id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
    user_id CHAR(36) NOT NULL,
    token TEXT NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    user_agent TEXT NULL,
    ip_address VARCHAR(45) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS user_tokens (
    token_id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
    user_id CHAR(36) NOT NULL,
    refresh_token TEXT NOT NULL,
    device_info VARCHAR(255) NULL,
    expires_at DATETIME NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE INDEX idx_user_tokens_user_id ON user_tokens(user_id);
CREATE INDEX idx_user_tokens_expires_at ON user_tokens(expires_at);

CREATE TABLE IF NOT EXISTS token_blacklist (
    id INT AUTO_INCREMENT PRIMARY KEY,
    token_jti VARCHAR(255) NOT NULL,
    blacklisted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX uq_token_blacklist_token_jti ON token_blacklist(token_jti);
CREATE INDEX idx_token_blacklist_blacklisted_at ON token_blacklist(blacklisted_at);
CREATE INDEX idx_token_blacklist_expires_at ON token_blacklist(expires_at);

-- test bảng users_sesions
-- INSERT INTO user_sessions (user_id, token, expires_at)
-- VALUES ('550e8...', 'hashed_refresh_token_here', '2025-10-19 12:00:00');

-- FAQ table
CREATE TABLE IF NOT EXISTS faqs (
    faq_id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    category VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Add indexes for better performance
CREATE INDEX idx_faqs_category ON faqs(category);

-- Courses table
CREATE TABLE IF NOT EXISTS courses (
    course_id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
    course_code VARCHAR(20) NOT NULL UNIQUE,
    course_name VARCHAR(255) NOT NULL, -- Tên môn học
    credits INT NOT NULL DEFAULT 3, -- Số tín chỉ
    coefficient DECIMAL(4,2) NULL,
    department VARCHAR(255) NULL, -- Khoa/Bộ môn quản lý
    description TEXT NULL, -- Mô tả chi tiết môn học
    eval_cc INT NULL,
    eval_gk INT NULL,
    eval_ck INT NULL,
    lecturer_id CHAR(36) NOT NULL, -- Giảng viên phụ trách (Foreign key đến users)
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (lecturer_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- Grades table
CREATE TABLE IF NOT EXISTS grades (
    grade_id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
    student_id CHAR(36) NOT NULL, -- Mã sinh viên (Foreign key đến users)
    course_id CHAR(36) NOT NULL, -- Mã môn học (Foreign key đến courses)
    grade DECIMAL(5,2) NULL, -- Điểm
    status ENUM('PASSED', 'FAILED', 'IN_PROGRESS') DEFAULT 'IN_PROGRESS', -- Trạng thái
    semester VARCHAR(20) NOT NULL, -- Học kỳ (VD: HK01, HK02, HK03...)
    academic_year VARCHAR(9) NOT NULL, -- Năm học (VD: 2024-2025)
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (course_id) REFERENCES courses(course_id) ON DELETE CASCADE,
    UNIQUE KEY unique_student_course_semester_year (student_id, course_id, semester, academic_year)
);

-- Course prerequisites (join table)
CREATE TABLE IF NOT EXISTS course_prerequisites (
    course_id CHAR(36) NOT NULL,
    required_course_id CHAR(36) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (course_id, required_course_id),
    FOREIGN KEY (course_id) REFERENCES courses(course_id) ON DELETE CASCADE,
    FOREIGN KEY (required_course_id) REFERENCES courses(course_id) ON DELETE CASCADE
);

-- Student Tags table
CREATE TABLE IF NOT EXISTS student_tags (
    tag_id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
    student_id CHAR(36) NOT NULL, -- Mã sinh viên (Foreign key đến users)
    advisor_id CHAR(36) NOT NULL, -- Mã cố vấn học tập (Foreign key đến users)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  
    tag_content TEXT NOT NULL, -- Nội dung tag
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, -- Ngày tạo tag
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, -- Ngày cập nhật tag
    FOREIGN KEY (student_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (advisor_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- Messages table
CREATE TABLE IF NOT EXISTS messages (
    message_id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
    sender_id CHAR(36) NOT NULL, -- Mã người gửi (Foreign key đến users)
    receiver_id CHAR(36) NOT NULL, -- Mã người nhận (Foreign key đến users)
    content LONGTEXT NOT NULL, -- Nội dung tin nhắn
    is_read TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (sender_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (receiver_id) REFERENCES users(user_id) ON DELETE CASCADE
);


CREATE INDEX idx_grades_student_id ON grades(student_id);
CREATE INDEX idx_grades_course_id ON grades(course_id);
CREATE INDEX idx_grades_semester ON grades(semester);
CREATE INDEX idx_grades_academic_year ON grades(academic_year);
CREATE INDEX idx_grades_semester_year ON grades(semester, academic_year);
CREATE INDEX idx_courses_lecturer_id ON courses(lecturer_id);
CREATE INDEX idx_course_prerequisites_course_id ON course_prerequisites(course_id);
CREATE INDEX idx_course_prerequisites_required_course_id ON course_prerequisites(required_course_id);
CREATE INDEX idx_student_tags_student_id ON student_tags(student_id);
CREATE INDEX idx_student_tags_advisor_id ON student_tags(advisor_id);
CREATE INDEX idx_student_tags_created_at ON student_tags(created_at);
CREATE INDEX idx_student_tags_student_advisor ON student_tags(student_id, advisor_id);
CREATE INDEX idx_messages_sender_id ON messages(sender_id);
CREATE INDEX idx_messages_receiver_id ON messages(receiver_id);
CREATE INDEX idx_messages_created_at ON messages(created_at);
CREATE INDEX idx_messages_sender_receiver ON messages(sender_id, receiver_id);

INSERT IGNORE INTO users (full_name, email, email_school, year, major, password_hash, role, gender, class_name, student_status, education_type, mobile_phone, address)
VALUES
('Nguyễn Minh Quân', 'A00001@thanglong.edu.vn', 'A00001@thanglong.edu.vn', 36, 'Công nghệ thông tin', '$2a$10$N2MDsXR5MZ5pih4j8PTtv.BVwkjfYx.hn.V8jaiq/.vEomdCMIkXC', 'student', 'Nam', 'TT3601', 'Bình thường', 'Chính quy', '0900000001', 'Hà Nội');

INSERT IGNORE INTO users (full_name, email, email_school, password_hash, role, gender, degree, department, position, mobile_phone, address) VALUES
('Trần Hữu Phong', 'C00001@thanglong.edu.vn', 'C00001@thanglong.edu.vn', '$2a$10$N2MDsXR5MZ5pih4j8PTtv.BVwkjfYx.hn.V8jaiq/.vEomdCMIkXC', 'advisor', 'Nam', 'Thạc sĩ', 'Khoa Công nghệ thông tin', 'Giảng viên', '0900000003', 'Hà Nội');

INSERT IGNORE INTO users (full_name, email, email_school, year, major, password_hash, role, gender, class_name, student_status, education_type, mobile_phone, address) VALUES
('Lê Thu Hà', 'A00002@thanglong.edu.vn', 'A00002@thanglong.edu.vn', 36, 'Công nghệ thông tin', '$2a$10$N2MDsXR5MZ5pih4j8PTtv.BVwkjfYx.hn.V8jaiq/.vEomdCMIkXC', 'student', 'Nữ', 'TT3601', 'Bình thường', 'Chính quy', '0900000002', 'Hà Nội');

INSERT IGNORE INTO users (full_name, email, email_school, year, major, password_hash, role, gender, class_name, student_status, education_type, mobile_phone, address) VALUES
('Phạm Đức Anh', 'A00003@thanglong.edu.vn', 'A00003@thanglong.edu.vn', 36, 'Công nghệ thông tin', '$2a$10$N2MDsXR5MZ5pih4j8PTtv.BVwkjfYx.hn.V8jaiq/.vEomdCMIkXC', 'student', 'Nam', 'TT3601', 'Bình thường', 'Chính quy', '0900000005', 'Hà Nội'),
('Vũ Ngọc Mai', 'A00004@thanglong.edu.vn', 'A00004@thanglong.edu.vn', 36, 'Công nghệ thông tin', '$2a$10$N2MDsXR5MZ5pih4j8PTtv.BVwkjfYx.hn.V8jaiq/.vEomdCMIkXC', 'student', 'Nữ', 'TT3501', 'Bình thường', 'Chính quy', '0900000006', 'Hà Nội'),
('Đỗ Hoàng Long', 'A00005@thanglong.edu.vn', 'A00005@thanglong.edu.vn', 36, 'Công nghệ thông tin', '$2a$10$N2MDsXR5MZ5pih4j8PTtv.BVwkjfYx.hn.V8jaiq/.vEomdCMIkXC', 'student', 'Nam', 'TT3501', 'Bình thường', 'Chính quy', '0900000007', 'Hà Nội'),
('Nguyễn Thùy Linh', 'A00006@thanglong.edu.vn', 'A00006@thanglong.edu.vn', 36, 'Công nghệ thông tin', '$2a$10$N2MDsXR5MZ5pih4j8PTtv.BVwkjfYx.hn.V8jaiq/.vEomdCMIkXC', 'student', 'Nữ', 'TT3401', 'Bình thường', 'Chính quy', '0900000008', 'Hà Nội'),
('Trương Quốc Huy', 'A00007@thanglong.edu.vn', 'A00007@thanglong.edu.vn', 36, 'Công nghệ thông tin', '$2a$10$N2MDsXR5MZ5pih4j8PTtv.BVwkjfYx.hn.V8jaiq/.vEomdCMIkXC', 'student', 'Nam', 'TT3401', 'Bình thường', 'Chính quy', '0900000009', 'Hà Nội'),
('Bùi Khánh Vy', 'A00008@thanglong.edu.vn', 'A00008@thanglong.edu.vn', 36, 'Công nghệ thông tin', '$2a$10$N2MDsXR5MZ5pih4j8PTtv.BVwkjfYx.hn.V8jaiq/.vEomdCMIkXC', 'student', 'Nữ', 'TT3601', 'Bình thường', 'Chính quy', '0900000010', 'Hà Nội');

INSERT IGNORE INTO users (full_name, email, email_school, password_hash, role, gender, degree, department, position, mobile_phone, address) VALUES
('Nguyễn Thanh Hương', 'C00002@thanglong.edu.vn', 'C00002@thanglong.edu.vn', '$2a$10$N2MDsXR5MZ5pih4j8PTtv.BVwkjfYx.hn.V8jaiq/.vEomdCMIkXC', 'advisor', 'Nữ', 'Thạc sĩ', 'Khoa Công nghệ thông tin', 'Giảng viên', '0900000011', 'Hà Nội');

INSERT IGNORE INTO users (full_name, email, email_school, password_hash, role, gender) VALUES
('Quản Trị Viên', 'admin@thanglong.edu.vn', 'admin@thanglong.edu.vn', '$2a$10$N2MDsXR5MZ5pih4j8PTtv.BVwkjfYx.hn.V8jaiq/.vEomdCMIkXC', 'admin', 'Nam');

SET @advisor_id := (SELECT user_id FROM users WHERE email_school = 'C00001@thanglong.edu.vn' LIMIT 1);
SET @advisor2_id := (SELECT user_id FROM users WHERE email_school = 'C00002@thanglong.edu.vn' LIMIT 1);
SET @student1_id := (SELECT user_id FROM users WHERE email_school = 'A00001@thanglong.edu.vn' LIMIT 1);
SET @student2_id := (SELECT user_id FROM users WHERE email_school = 'A00002@thanglong.edu.vn' LIMIT 1);
SET @student3_id := (SELECT user_id FROM users WHERE email_school = 'A00003@thanglong.edu.vn' LIMIT 1);
SET @student4_id := (SELECT user_id FROM users WHERE email_school = 'A00004@thanglong.edu.vn' LIMIT 1);
SET @student5_id := (SELECT user_id FROM users WHERE email_school = 'A00005@thanglong.edu.vn' LIMIT 1);
SET @student6_id := (SELECT user_id FROM users WHERE email_school = 'A00006@thanglong.edu.vn' LIMIT 1);
SET @student7_id := (SELECT user_id FROM users WHERE email_school = 'A00007@thanglong.edu.vn' LIMIT 1);
SET @student8_id := (SELECT user_id FROM users WHERE email_school = 'A00008@thanglong.edu.vn' LIMIT 1);

-- Seed academic classes (normalized)
INSERT IGNORE INTO academic_classes (class_id, class_name, major, cohort, created_at, updated_at)
SELECT UUID(), 'TT3601', 'Công nghệ thông tin', 36, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM academic_classes WHERE class_name = 'TT3601');

INSERT IGNORE INTO academic_classes (class_id, class_name, major, cohort, created_at, updated_at)
SELECT UUID(), 'TT3501', 'Công nghệ thông tin', 35, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM academic_classes WHERE class_name = 'TT3501');

INSERT IGNORE INTO academic_classes (class_id, class_name, major, cohort, created_at, updated_at)
SELECT UUID(), 'TT3401', 'Công nghệ thông tin', 34, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM academic_classes WHERE class_name = 'TT3401');

SET @cls36_id := (SELECT class_id FROM academic_classes WHERE class_name = 'TT3601' LIMIT 1);
SET @cls35_id := (SELECT class_id FROM academic_classes WHERE class_name = 'TT3501' LIMIT 1);
SET @cls34_id := (SELECT class_id FROM academic_classes WHERE class_name = 'TT3401' LIMIT 1);

-- Assign students to normalized classes (keep users.class_name for UI)
UPDATE users SET class_id = @cls36_id WHERE role = 'student' AND class_name = 'TT3601';
UPDATE users SET class_id = @cls35_id WHERE role = 'student' AND class_name = 'TT3501';
UPDATE users SET class_id = @cls34_id WHERE role = 'student' AND class_name = 'TT3401';

-- Assign advisors to classes they manage
UPDATE academic_classes SET advisor_id = @advisor_id WHERE class_id IN (@cls36_id, @cls35_id);
UPDATE academic_classes SET advisor_id = @advisor2_id WHERE class_id = @cls34_id;

INSERT IGNORE INTO courses (
  course_id, course_code, course_name, credits, coefficient, department, description,
  eval_cc, eval_gk, eval_ck,
  lecturer_id, created_at, updated_at
) VALUES
  (UUID(), 'CS100', 'Tin đại cương', 2, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'CS102', 'Tin học văn phòng', 2, NULL, 'Trung tâm Elearning', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'EC102', 'Nhập môn kinh tế học', 2, NULL, 'Khoa Kinh tế - Quản lý', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'GE111', 'Tiếng Anh sơ cấp 1', 2, NULL, 'Bộ môn Ngôn ngữ Anh', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'MA101', 'Logic, suy luận toán học và kỹ thuật đếm', 3, NULL, 'Bộ môn Toán', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'ML113', 'Triết học Mác - Lênin', 3, NULL, 'Trung tâm Elearning', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'NA151', 'Khoa học môi trường', 2, NULL, 'Trung tâm Elearning', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'SH131', 'Pháp luật đại cương', 2, NULL, 'Khoa Khoa học xã hội và nhân văn', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'VL101', 'Tiếng Việt thực hành', 2, NULL, 'Khoa Khoa học xã hội và nhân văn', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'CS121', 'Lập trình cơ sở 1', 3, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'CS212', 'Kiến trúc máy tính', 3, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'GE112', 'Tiếng Anh sơ cấp 2', 2, NULL, 'Bộ môn Ngôn ngữ Anh', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'MA120', 'Đại số tuyến tính', 3, NULL, 'Bộ môn Toán', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'ML114', 'Kinh tế chính trị Mác - Lênin', 2, NULL, 'Trung tâm Elearning', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'CS110', 'Kỹ thuật số', 2, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'CS122', 'Lập trình hướng đối tượng', 3, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'GE121', 'Tiếng Anh sơ trung cấp 1', 2, NULL, 'Bộ môn Ngôn ngữ Anh', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'MA110', 'Giải tích 1', 3, NULL, 'Bộ môn Toán', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'MA111', 'Giải tích 2', 3, NULL, 'Bộ môn Toán', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'MI201', 'Toán rời rạc', 3, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'ML115', 'Chủ nghĩa xã hội khoa học', 2, NULL, 'Trung tâm Elearning', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'CF213', 'Cấu trúc dữ liệu và giải thuật', 4, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'GE222', 'Tiếng Anh sơ trung cấp 2', 2, NULL, 'Bộ môn Ngôn ngữ Anh', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'IS222', 'Cơ sở dữ liệu', 3, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'MA239', 'Xác suất thống kê', 4, NULL, 'Bộ môn Toán', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'ML202', 'Tư tưởng Hồ Chí Minh', 2, NULL, 'Trung tâm Elearning', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'ML204', 'Lịch sử Đảng Cộng sản Việt Nam', 2, NULL, 'Trung tâm Elearning', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'CS223', 'Lập trình Java', 3, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'CS224', 'Lập trình .Net', 3, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'MA238', 'Thống kê nâng cao', 3, NULL, 'Bộ môn Toán', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'CF231', 'Lý thuyết thông tin và mã hóa', 2, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'GE231', 'Tiếng Anh trung cấp 1', 2, NULL, 'Bộ môn Ngôn ngữ Anh', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'NW212', 'Mạng máy tính', 2, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'GE232', 'Tiếng Anh trung cấp 2', 2, NULL, 'Bộ môn Ngôn ngữ Anh', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'CS315', 'Nguyên lý hệ điều hành', 3, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'CS318', 'Lập trình ứng dụng di động', 3, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'IS314', 'Hệ thống thông tin', 3, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'IS322', 'Hệ quản trị cơ sở dữ liệu', 3, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'IS330', 'Dữ liệu lớn', 2, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'IS332', 'Phân tích thiết kế hướng đối tượng', 3, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'IS334', 'Quản lý dự án hệ thống thông tin', 3, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'SE302', 'Công nghệ phần mềm', 2, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'CS320', 'Học máy', 3, NULL, 'Khoa Công nghệ thông tin', 'NHOM-LCN', NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'CS323', 'Lập trình JavaScript', 3, NULL, 'Khoa Công nghệ thông tin', 'NHOM-LCN', NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'IS324', 'Phân tích dữ liệu', 3, NULL, 'Khoa Công nghệ thông tin', 'NHOM-LCN', NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'IS326', 'Khai phá dữ liệu', 3, NULL, 'Khoa Công nghệ thông tin', 'NHOM-LCN', NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'IT320', 'Phát triển ứng dụng với Python', 3, NULL, 'Khoa Công nghệ thông tin', 'NHOM-LCN', NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'IT333', 'Công nghệ Web', 3, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'IT334', 'Internet of Things', 3, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'IT335', 'Công nghệ web nâng cao', 3, NULL, 'Khoa Công nghệ thông tin', 'NHOM-LCN', NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'IT380', 'Dự án Công nghệ thông tin', 2, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'MI312', 'Đồ họa', 2, NULL, 'Khoa Công nghệ thông tin', 'NHOM-LCN', NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'MI322', 'Trí tuệ nhân tạo và công nghệ tri thức', 3, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'IP406', 'Thực tập tốt nghiệp ngành Công nghệ thông tin', 3, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'IT486', 'CĐTN ngành Công nghệ thông tin', 6, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'IT499', 'KLTN ngành Công nghệ thông tin', 6, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'IS430', 'Công nghệ Blockchain', 3, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'IS345', 'An toàn thông tin', 3, NULL, 'Khoa Công nghệ thông tin', 'NHOM-LCN', NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'SE312', 'Kiểm thử và đảm bảo chất lượng phần mềm', 3, NULL, 'Khoa Công nghệ thông tin', 'NHOM-LCN', NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'AD205', 'Kỹ năng soạn thảo văn bản (MS Office)', 3, NULL, 'Phòng Đào tạo', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'AD206', 'Ẩm thực Việt Nam', 3, NULL, 'Khoa Du lịch', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'AD207', 'Kỹ năng soạn thảo văn bản (MS Open)', 3, NULL, 'Phòng Đào tạo', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'AD212', 'Phương pháp hùng biện và các thủ thuật tranh biện', 3, NULL, 'Phòng Đào tạo', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'AD215', 'Ứng dụng Power Point', 3, NULL, 'Khoa Công nghệ thông tin', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'AD216', 'Kỹ năng sống', 3, NULL, 'Khoa Khoa học xã hội và nhân văn', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'AD218', 'Hát - Nhạc', 4, NULL, 'Khoa Âm nhạc ứng dụng', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'AD219', 'Nâng cao chất lượng giọng hát', 4, NULL, 'Khoa Âm nhạc ứng dụng', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'AD240', 'Nhiếp ảnh cơ bản', 3, NULL, 'Khoa Truyền thông đa phương tiện', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'AD241', 'Dẫn chương trình (MC)', 3, NULL, 'Khoa Truyền thông đa phương tiện', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'AD242', 'Thiết kế mỹ thuật', 3, NULL, 'Phòng Đào tạo', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'AD243', 'Hội họa cơ bản', 3, NULL, 'Khoa Truyền thông đa phương tiện', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'AD250', 'Dinh dưỡng và tiết chế', 3, NULL, 'Khoa Khoa học Sức khỏe', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'AD312', 'Bóng đá', 4, NULL, 'Bộ môn Giáo dục thể chất', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'AD313', 'Bóng đá nâng cao', 4, NULL, 'Phòng Đào tạo', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'AD314', 'Nhảy hiện đại', 4, NULL, 'Khoa Âm nhạc ứng dụng', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'AD315', 'Nhảy hiện đại nâng cao', 4, NULL, 'Phòng Đào tạo', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'GF101', 'Tiếng Pháp 1', 2, NULL, 'Bộ môn Ngôn ngữ Pháp', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'GF102', 'Tiếng Pháp 2', 2, NULL, 'Bộ môn Ngôn ngữ Pháp', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'GI101', 'Tiếng Ý 1', 2, NULL, 'Bộ môn Ngôn ngữ Pháp', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'GI102', 'Tiếng Ý 2', 2, NULL, 'Bộ môn Ngôn ngữ Pháp', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'GJ101', 'Tiếng Nhật 1', 2, NULL, 'Bộ môn Ngôn ngữ Nhật', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'GJ102', 'Tiếng Nhật 2', 2, NULL, 'Bộ môn Ngôn ngữ Nhật', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'GK101', 'Tiếng Hàn 1', 2, NULL, 'Bộ môn Ngôn ngữ Hàn Quốc', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'GK102', 'Tiếng Hàn 2', 2, NULL, 'Bộ môn Ngôn ngữ Hàn Quốc', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'GZ101', 'Tiếng Trung 1', 2, NULL, 'Bộ môn Ngôn ngữ Trung Quốc', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'GZ102', 'Tiếng Trung 2', 2, NULL, 'Bộ môn Ngôn ngữ Trung Quốc', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'PG118', 'GDTC: Thể dục cơ bản (*)', 1, NULL, 'Bộ môn Giáo dục thể chất', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'PG120', 'GDTC: Thể dục cơ bản nâng cao (*)', 1, NULL, 'Bộ môn Giáo dục thể chất', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'PG102', 'GDTC: Thể dục cổ truyền cơ bản (*)', 1, NULL, 'Bộ môn Giáo dục thể chất', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'PG106', 'GDTC: Bóng bàn cơ bản (*)', 1, NULL, 'Bộ môn Giáo dục thể chất', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'PG110', 'GDTC: Bơi cơ bản (*)', 1, NULL, 'Bộ môn Giáo dục thể chất', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'PG113', 'GDTC: Bóng rổ cơ bản (*)', 1, NULL, 'Bộ môn Giáo dục thể chất', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'PG115', 'GDTC: Bóng chuyền cơ bản (*)', 1, NULL, 'Bộ môn Giáo dục thể chất', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'PG145', 'GDTC: Gym cơ bản (*)', 1, NULL, 'Bộ môn Giáo dục thể chất', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'PG146', 'GDTC: Gym nâng cao 1 (*)', 1, NULL, 'Bộ môn Giáo dục thể chất', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'PG147', 'GDTC: Gym nâng cao 2 (*)', 1, NULL, 'Bộ môn Giáo dục thể chất', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'PG148', 'GDTC: Gym nâng cao 3 (*)', 1, NULL, 'Bộ môn Giáo dục thể chất', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'PG121', 'Giáo dục quốc phòng (*)', 4, NULL, 'Phòng Đào tạo', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'PG122', 'Đường lối quốc phòng và an ninh của Đảng cộng sản Việt Nam (*)', 1, NULL, 'Phòng Đào tạo', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'PG123', 'Công tác quốc phòng và an ninh (*)', 1, NULL, 'Phòng Đào tạo', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'PG124', 'Quân sự chung (*)', 1, NULL, 'Phòng Đào tạo', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'PG125', 'Kỹ thuật chiến đấu bộ binh và chiến thuật (*)', 1, NULL, 'Phòng Đào tạo', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW()),
  (UUID(), 'PG100', 'Giáo dục thể chất (*)', 4, NULL, 'Bộ môn Giáo dục thể chất', NULL, NULL, NULL, NULL, @advisor_id, NOW(), NOW());

SET @cs100_id := (SELECT course_id FROM courses WHERE course_code = 'CS100' LIMIT 1);
SET @cs102_id := (SELECT course_id FROM courses WHERE course_code = 'CS102' LIMIT 1);
SET @ec102_id := (SELECT course_id FROM courses WHERE course_code = 'EC102' LIMIT 1);
SET @ge111_id := (SELECT course_id FROM courses WHERE course_code = 'GE111' LIMIT 1);
SET @ge112_id := (SELECT course_id FROM courses WHERE course_code = 'GE112' LIMIT 1);
SET @ma101_id := (SELECT course_id FROM courses WHERE course_code = 'MA101' LIMIT 1);
SET @ma120_id := (SELECT course_id FROM courses WHERE course_code = 'MA120' LIMIT 1);
SET @ml113_id := (SELECT course_id FROM courses WHERE course_code = 'ML113' LIMIT 1);
SET @sh131_id := (SELECT course_id FROM courses WHERE course_code = 'SH131' LIMIT 1);
SET @vl101_id := (SELECT course_id FROM courses WHERE course_code = 'VL101' LIMIT 1);
SET @na151_id := (SELECT course_id FROM courses WHERE course_code = 'NA151' LIMIT 1);
SET @cs121_id := (SELECT course_id FROM courses WHERE course_code = 'CS121' LIMIT 1);
SET @cs122_id := (SELECT course_id FROM courses WHERE course_code = 'CS122' LIMIT 1);
SET @is222_id := (SELECT course_id FROM courses WHERE course_code = 'IS222' LIMIT 1);
INSERT IGNORE INTO student_tags (tag_id, student_id, advisor_id, tag_content, created_at, updated_at)
VALUES
(UUID(), @student1_id, @advisor_id, 'managed', NOW(), NOW()),
(UUID(), @student2_id, @advisor_id, 'managed', NOW(), NOW()),
(UUID(), @student3_id, @advisor_id, 'managed', NOW(), NOW()),
(UUID(), @student4_id, @advisor_id, 'managed', NOW(), NOW()),
(UUID(), @student5_id, @advisor_id, 'managed', NOW(), NOW()),
(UUID(), @student6_id, @advisor2_id, 'managed', NOW(), NOW()),
(UUID(), @student7_id, @advisor2_id, 'managed', NOW(), NOW()),
(UUID(), @student8_id, @advisor_id, 'managed', NOW(), NOW());

INSERT IGNORE INTO grades (grade_id, student_id, course_id, grade, status, semester, academic_year, created_at, updated_at)
VALUES
(UUID(), @student1_id, @cs100_id, 8.50, 'PASSED', '2024-1', '2024-2025', NOW(), NOW()),
(UUID(), @student1_id, @cs102_id, 7.50, 'PASSED', '2024-1', '2024-2025', NOW(), NOW()),
(UUID(), @student1_id, @ec102_id, 7.00, 'PASSED', '2024-1', '2024-2025', NOW(), NOW()),
(UUID(), @student1_id, @ge111_id, 6.50, 'PASSED', '2024-1', '2024-2025', NOW(), NOW()),
(UUID(), @student1_id, @ma101_id, 7.25, 'PASSED', '2024-1', '2024-2025', NOW(), NOW()),
(UUID(), @student1_id, @ml113_id, 7.00, 'PASSED', '2024-1', '2024-2025', NOW(), NOW()),
(UUID(), @student1_id, @sh131_id, 8.00, 'PASSED', '2024-1', '2024-2025', NOW(), NOW()),
(UUID(), @student1_id, @vl101_id, 7.00, 'PASSED', '2024-1', '2024-2025', NOW(), NOW()),
(UUID(), @student1_id, @na151_id, 6.00, 'PASSED', '2024-1', '2024-2025', NOW(), NOW()),
(UUID(), @student1_id, @ge112_id, 6.75, 'PASSED', '2024-2', '2024-2025', NOW(), NOW()),
(UUID(), @student1_id, @ma120_id, 6.50, 'PASSED', '2024-2', '2024-2025', NOW(), NOW()),
(UUID(), @student2_id, @cs100_id, 7.25, 'PASSED', '2024-1', '2024-2025', NOW(), NOW()),
(UUID(), @student2_id, @cs102_id, 6.25, 'PASSED', '2024-1', '2024-2025', NOW(), NOW()),
(UUID(), @student2_id, @ge111_id, 5.75, 'PASSED', '2024-1', '2024-2025', NOW(), NOW()),
(UUID(), @student3_id, @cs121_id, 6.00, 'PASSED', '2024-1', '2024-2025', NOW(), NOW()),
(UUID(), @student4_id, @cs121_id, 4.00, 'FAILED', '2024-1', '2024-2025', NOW(), NOW()),
(UUID(), @student5_id, @cs100_id, 9.00, 'PASSED', '2024-1', '2024-2025', NOW(), NOW()),
(UUID(), @student1_id, @cs122_id, 8.00, 'PASSED', '2024-2', '2024-2025', NOW(), NOW()),
(UUID(), @student1_id, @is222_id, NULL, 'IN_PROGRESS', '2024-2', '2024-2025', NOW(), NOW()),
(UUID(), @student2_id, @cs121_id, 4.50, 'FAILED', '2024-1', '2024-2025', NOW(), NOW()),
(UUID(), @student2_id, @cs121_id, 6.00, 'PASSED', '2024-2', '2024-2025', NOW(), NOW()),
(UUID(), @student2_id, @cs122_id, NULL, 'IN_PROGRESS', '2024-2', '2024-2025', NOW(), NOW()),
(UUID(), @student3_id, @cs100_id, 8.75, 'PASSED', '2024-1', '2024-2025', NOW(), NOW()),
(UUID(), @student3_id, @is222_id, 6.50, 'PASSED', '2024-2', '2024-2025', NOW(), NOW()),
(UUID(), @student4_id, @cs100_id, 5.00, 'PASSED', '2024-2', '2024-2025', NOW(), NOW()),
(UUID(), @student4_id, @cs122_id, 4.75, 'FAILED', '2024-2', '2024-2025', NOW(), NOW()),
(UUID(), @student6_id, @cs100_id, 7.00, 'PASSED', '2024-1', '2024-2025', NOW(), NOW()),
(UUID(), @student6_id, @cs121_id, 7.50, 'PASSED', '2024-2', '2024-2025', NOW(), NOW());

INSERT IGNORE INTO messages (message_id, sender_id, receiver_id, content, is_read, created_at, updated_at)
VALUES
(UUID(), @advisor_id, @student1_id, 'Chào em, cập nhật tình hình học tập nhé.', 0, NOW(), NOW()),
(UUID(), @student1_id, @advisor_id, 'Dạ em đang học bình thường ạ.', 0, NOW(), NOW()),
(UUID(), @advisor_id, @student2_id, 'Nhớ nộp học phí đúng hạn.', 0, NOW(), NOW()),
(UUID(), @student2_id, @advisor_id, 'Dạ em cảm ơn thầy/cô.', 0, NOW(), NOW()),
(UUID(), @advisor2_id, @student6_id, 'Em cần hỗ trợ gì không?', 0, NOW(), NOW()),
(UUID(), @student6_id, @advisor2_id, 'Dạ em muốn hỏi về đăng ký môn HK3 ạ.', 0, NOW(), NOW()),
(UUID(), @advisor2_id, @student7_id, 'Kỳ này em đăng ký bao nhiêu tín chỉ?', 0, NOW(), NOW()),
(UUID(), @student7_id, @advisor2_id, 'Dạ em dự kiến 18 tín chỉ ạ.', 0, NOW(), NOW()),
(UUID(), @advisor_id, @student8_id, 'Em kiểm tra lại điều kiện tiên quyết trước khi đăng ký nhé.', 0, NOW(), NOW()),
(UUID(), @student8_id, @advisor_id, 'Dạ vâng ạ.', 0, NOW(), NOW());

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'CS100'
WHERE c.course_code = 'CS121';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'CS121'
WHERE c.course_code = 'CS122';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'CS100'
WHERE c.course_code = 'IS222';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'GE111'
WHERE c.course_code = 'GE112';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'GE111'
WHERE c.course_code = 'GE121';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'GE112'
WHERE c.course_code = 'GE121';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'GE112'
WHERE c.course_code = 'GE222';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'GE121'
WHERE c.course_code = 'GE222';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'GE222'
WHERE c.course_code = 'GE231';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'GE231'
WHERE c.course_code = 'GE232';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'MA101'
WHERE c.course_code = 'MA120';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'MA120'
WHERE c.course_code = 'MA110';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'MA110'
WHERE c.course_code = 'MA111';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'MA120'
WHERE c.course_code = 'MA239';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'MA239'
WHERE c.course_code = 'MA238';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'ML113'
WHERE c.course_code = 'ML114';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'ML114'
WHERE c.course_code = 'ML115';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'ML114'
WHERE c.course_code = 'ML202';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'ML114'
WHERE c.course_code = 'ML204';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'MA101'
WHERE c.course_code = 'CS110';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'CS122'
WHERE c.course_code = 'MI201';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'CS122'
WHERE c.course_code = 'CF213';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'CS122'
WHERE c.course_code = 'CS223';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'IS222'
WHERE c.course_code = 'CS224';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'MA239'
WHERE c.course_code = 'CF231';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'CS212'
WHERE c.course_code = 'NW212';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'IS222'
WHERE c.course_code = 'IS314';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'IS222'
WHERE c.course_code = 'IS322';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'IS222'
WHERE c.course_code = 'IS330';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'CS122'
WHERE c.course_code = 'IS332';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'IS222'
WHERE c.course_code = 'IS332';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'IS332'
WHERE c.course_code = 'SE302';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'SE302'
WHERE c.course_code = 'IS334';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'IS332'
WHERE c.course_code = 'IS334';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'CS122'
WHERE c.course_code = 'IT333';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'CS122'
WHERE c.course_code = 'IT334';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'CS212'
WHERE c.course_code = 'IT334';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'IS314'
WHERE c.course_code = 'IT380';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'CF213'
WHERE c.course_code = 'MI322';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'MI201'
WHERE c.course_code = 'MI322';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'MA239'
WHERE c.course_code = 'CS320';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'MI322'
WHERE c.course_code = 'CS320';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'IS222'
WHERE c.course_code = 'CS323';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'IS222'
WHERE c.course_code = 'IS324';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'IS322'
WHERE c.course_code = 'IS324';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'IS322'
WHERE c.course_code = 'IS326';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'IT333'
WHERE c.course_code = 'IT335';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'CF213'
WHERE c.course_code = 'IS430';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'CF231'
WHERE c.course_code = 'IS430';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'CF231'
WHERE c.course_code = 'IS345';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'SE302'
WHERE c.course_code = 'SE312';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'IP406'
WHERE c.course_code = 'IT499';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'AD218'
WHERE c.course_code = 'AD219';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'AD312'
WHERE c.course_code = 'AD313';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'AD314'
WHERE c.course_code = 'AD315';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'GF101'
WHERE c.course_code = 'GF102';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'GI101'
WHERE c.course_code = 'GI102';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'GJ101'
WHERE c.course_code = 'GJ102';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'GK101'
WHERE c.course_code = 'GK102';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'GZ101'
WHERE c.course_code = 'GZ102';

INSERT IGNORE INTO course_prerequisites (course_id, required_course_id, created_at, updated_at)
SELECT c.course_id, r.course_id, NOW(), NOW()
FROM courses c
JOIN courses r ON r.course_code = 'PG118'
WHERE c.course_code = 'PG120';

INSERT IGNORE INTO faqs (faq_id, question, answer, category, created_at)
VALUES
(UUID(), 'Làm sao để đổi mật khẩu?', 'Vào trang hồ sơ và chọn đổi mật khẩu, hoặc liên hệ phòng CTSV.', 'tai-khoan', NOW()),
(UUID(), 'Tên đăng nhập là gì?', 'Tên đăng nhập là email trường theo định dạng MÃ@thanglong.edu.vn.', 'tai-khoan', NOW()),
(UUID(), 'Xem lịch thi ở đâu?', 'Vào mục Tra cứu thông tin -> Lịch thi.', 'hoc-tap', NOW()),
(UUID(), 'Số tín chỉ tối đa mỗi kỳ?', 'Theo quy chế đào tạo, tối đa 24 tín chỉ/kỳ (không tính GDTC, GDQP).', 'hoc-tap', NOW()),
(UUID(), 'Tra cứu học phí thế nào?', 'Vào mục Tra cứu thông tin -> Tài chính sinh viên.', 'hoc-phi', NOW());