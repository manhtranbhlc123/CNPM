'use strict';

const { Model, DataTypes } = require('sequelize');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const config = require('../config/config');

module.exports = (sequelize) => {
  class User extends Model {
    static associate(models) {
      // Sessions
      this.hasMany(models.UserSession, {
        foreignKey: 'user_id',
        as: 'sessions',
        onDelete: 'CASCADE',
      });

      // Tokens (refresh token sessions)
      if (models.UserToken) {
        this.hasMany(models.UserToken, {
          foreignKey: 'user_id',
          as: 'tokens',
          onDelete: 'CASCADE',
        });
      }

      // Courses taught (for lecturers)
      this.hasMany(models.Course, {
        foreignKey: 'lecturer_id',
        as: 'taughtCourses',
      });

      // Grades received (for students)
      this.hasMany(models.Grade, {
        foreignKey: 'student_id',
        as: 'grades',
      });

      // Academic class (normalized)
      if (models.AcademicClass) {
        this.belongsTo(models.AcademicClass, {
          foreignKey: 'class_id',
          as: 'academicClass',
        });
      }

      // Advisor manages many academic classes
      if (models.AcademicClass) {
        this.hasMany(models.AcademicClass, {
          foreignKey: 'advisor_id',
          as: 'managedAcademicClasses',
        });
      }

      // Classes (student enrollment)
      if (models.Class && models.StudentClass) {
        this.belongsToMany(models.Class, {
          through: models.StudentClass,
          as: 'enrolledClasses',
          foreignKey: 'student_id',
          otherKey: 'class_id',
        });
      }

      // Classes (teacher/advisor management)
      if (models.Class && models.TeacherClass) {
        this.belongsToMany(models.Class, {
          through: models.TeacherClass,
          as: 'teachingClasses',
          foreignKey: 'teacher_id',
          otherKey: 'class_id',
        });
      }
    }

    // Check if password is correct
    async isPasswordMatch(enteredPassword) {
      return await bcrypt.compare(enteredPassword, this.password);
    }

    // Generate JWT token
    generateAuthToken() {
      const token = jwt.sign(
        { id: this.id, role: this.role },
        config.jwt.secret,
        { expiresIn: config.jwt.expiresIn }
      );
      return token;
    }

  }

  const attributes = {
    id: {
      type: DataTypes.CHAR(36),
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      field: 'user_id',
    },
    full_name: {
      type: DataTypes.STRING,
      allowNull: false,
      trim: true,
      validate: {
        notEmpty: { msg: 'Họ tên không được để trống' },
        len: {
          args: [2, 100],
          msg: 'Họ tên phải từ 2 đến 100 ký tự',
        },
      },
    },
    email: {
      type: DataTypes.STRING,
      unique: {
        msg: 'Email đã được sử dụng',
      },
      allowNull: false,
      trim: true,
      lowercase: true,
      validate: {
        isEmail: { msg: 'Email không hợp lệ' },
        notEmpty: { msg: 'Email không được để trống' },
      },
    },
    email_school: {
      type: DataTypes.STRING,
      unique: {
        msg: 'Email trường đã được sử dụng',
      },
      allowNull: true,
      trim: true,
      lowercase: true,
      validate: {
        isEmail: { msg: 'Email trường không hợp lệ' },
      },
    },
    password: {
      type: DataTypes.STRING,
      field: 'password_hash',
      allowNull: false,
      validate: {
        len: {
          args: [8, 100],
          msg: 'Mật khẩu phải từ 8 ký tự trở lên',
        },
      },
    },
    role: {
      type: DataTypes.ENUM('student', 'advisor', 'admin'),
      defaultValue: 'student',
      validate: {
        isIn: {
          args: [['student', 'advisor', 'admin']],
          msg: 'Vai trò không hợp lệ',
        },
      },
    },
    year: {
      type: DataTypes.INTEGER,
      allowNull: true,
      validate: {
        min: 1,
        max: 99,
      },
    },
    major: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: {
        len: [0, 100],
      },
    },
    gender: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: {
        len: [0, 10],
      },
    },
    date_of_birth: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    id_number: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: {
        len: [0, 20],
      },
    },
    mobile_phone: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: {
        len: [0, 20],
      },
    },
    home_phone: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: {
        len: [0, 20],
      },
    },
    address: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: {
        len: [0, 500],
      },
    },
    class_id: {
      type: DataTypes.CHAR(36),
      allowNull: true,
      field: 'class_id',
    },
    class_name: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: {
        len: [0, 50],
      },
    },
    student_status: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: {
        isIn: {
          args: [['Bình thường', 'Bảo lưu', 'Bỏ học']],
          msg: 'Trạng thái sinh viên không hợp lệ',
        },
        len: [0, 50],
      },
    },
    education_type: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: {
        len: [0, 50],
      },
    },
    degree: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: {
        len: [0, 100],
      },
    },
    department: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: {
        len: [0, 255],
      },
    },
    position: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: {
        len: [0, 255],
      },
    },
    join_date: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    avatar: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: {
        isUrl: { msg: 'Đường dẫn avatar không hợp lệ' },
      },
    },
    is_email_verified: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    last_login: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM('active', 'inactive', 'suspended'),
      defaultValue: 'active',
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
    login_attempts: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    last_login_attempt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  };

  const options = {
    sequelize,
    modelName: 'User',
    tableName: 'users',
    timestamps: true,
    underscored: true,
    defaultScope: {
      attributes: { 
        exclude: [
          'password', 
          'password_reset_token', 
          'password_reset_expires',
          'verification_token',
        ] 
      },
    },
    scopes: {
      withPassword: {
        attributes: { include: ['password'] },
      },
      withSensitiveData: {
        attributes: { include: ['password', 'password_reset_token', 'password_reset_expires'] },
      },
      active: {
        where: { status: 'active' },
      },
    },
    hooks: {
      beforeCreate: async (user) => {
        if (user.password) {
          user.password = await bcrypt.hash(user.password, 10);
        }
      },
      beforeUpdate: async (user) => {
        if (user.changed('password')) {
          user.password = await bcrypt.hash(user.password, 10);
        }
      },
    },
  };

  User.init(attributes, options);

  // Instance methods
  User.prototype.toJSON = function () {
    const values = { ...this.get() };
    delete values.password;
    delete values.password_reset_token;
    delete values.password_reset_expires;
    delete values.verification_token;
    return values;
  };

  // Static methods
  User.findByEmail = async function (email) {
    return this.findOne({
      where: {
        [sequelize.Op.or]: [
          { email },
          { email_school: email }
        ]
      },
      include: ['sessions']
    });
  };

  User.findByVerificationToken = function (token) {
    return this.findOne({
      where: { verification_token: token },
    });
  };

  return User;
};
