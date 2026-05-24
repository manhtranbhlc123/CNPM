const { AcademicClass } = require('../models');
const ApiError = require('../utils/ApiError');

const listAcademicClasses = async (req, res, next) => {
  try {
    const classes = await AcademicClass.findAll({
      attributes: ['class_id', 'class_name', 'major', 'cohort'],
      order: [['class_name', 'ASC']],
    });

    return res.json({
      success: true,
      data: classes,
    });
  } catch (error) {
    next(ApiError.internal('Lỗi khi lấy danh sách lớp'));
  }
};

const createAcademicClass = async (req, res, next) => {
  try {
    const class_name = String((req.body && req.body.class_name) || '').trim();
    const major = req.body && typeof req.body.major !== 'undefined' ? String(req.body.major || '').trim() : null;
    const cohortRaw = req.body && typeof req.body.cohort !== 'undefined' ? req.body.cohort : null;
    const cohort = cohortRaw === null || cohortRaw === '' ? null : Number(cohortRaw);

    if (!class_name) {
      return next(ApiError.badRequest('class_name không được để trống'));
    }

    if (cohort !== null && !Number.isFinite(cohort)) {
      return next(ApiError.badRequest('cohort không hợp lệ'));
    }

    const existing = await AcademicClass.findOne({ where: { class_name } });
    if (existing) {
      return next(ApiError.badRequest('Lớp đã tồn tại'));
    }

    const created = await AcademicClass.create({
      class_name,
      major: major || null,
      cohort,
    });

    return res.status(201).json({
      success: true,
      data: created,
    });
  } catch (error) {
    next(ApiError.internal('Lỗi khi tạo lớp'));
  }
};

module.exports = {
  listAcademicClasses,
  createAcademicClass,
};
