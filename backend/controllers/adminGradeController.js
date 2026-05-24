const multer = require('multer');

const AdminGradeService = require('../services/adminGradeService');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
  },
  fileFilter: (req, file, cb) => {
    const name = (file && file.originalname) ? String(file.originalname).toLowerCase() : '';
    const ok = name.endsWith('.xlsx') || name.endsWith('.xls');
    if (!ok) {
      const err = new Error('Chỉ hỗ trợ file Excel .xlsx/.xls');
      err.statusCode = 400;
      return cb(err);
    }
    cb(null, true);
  },
});

const upsertGradeByIdentifiers = async (req, res, next) => {
  try {
    const result = await AdminGradeService.upsertGradeByIdentifiers(req.body);
    res.status(result && result.created ? 201 : 200).json({
      success: true,
      data: result,
      message: 'Lưu điểm thành công',
    });
  } catch (error) {
    next(error);
  }
};

const importGradesFromExcel = [
  upload.single('file'),
  async (req, res, next) => {
    try {
      const file = req.file;
      if (!file || !file.buffer) {
        return res.status(400).json({
          success: false,
          message: 'Vui lòng chọn file Excel để import',
        });
      }

      const result = await AdminGradeService.importGradesFromExcelBuffer(file.buffer);
      res.status(200).json({
        success: result.failed.length === 0,
        data: result,
        message: `Import hoàn tất: ${result.successful.length}/${result.total}`,
      });
    } catch (error) {
      next(error);
    }
  },
];

const exportGradesByClass = async (req, res, next) => {
  try {
    const { classId } = req.params;
    const { semester } = req.query;

    const { buffer, filename } = await AdminGradeService.exportGradesByClassToExcel(classId, { semester });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(buffer);
  } catch (error) {
    next(error);
  }
};

const exportGradesByStudentCode = async (req, res, next) => {
  try {
    const { studentCode } = req.params;
    const { semester } = req.query;

    const { buffer, filename } = await AdminGradeService.exportGradesByStudentCodeToExcel(studentCode, { semester });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(buffer);
  } catch (error) {
    next(error);
  }
};

const exportGradesByStudent = async (req, res, next) => {
  try {
    const { studentId } = req.params;
    const { semester } = req.query;

    const { buffer, filename } = await AdminGradeService.exportGradesByStudentToExcel(studentId, { semester });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(buffer);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  upsertGradeByIdentifiers,
  importGradesFromExcel,
  exportGradesByClass,
  exportGradesByStudent,
  exportGradesByStudentCode,
};
