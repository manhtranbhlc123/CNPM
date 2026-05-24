const express = require('express');
const router = express.Router();

const { auth, authorize } = require('../middlewares/auth');
const adminGradeController = require('../controllers/adminGradeController');

// All admin grade routes require authentication + admin role
router.use(auth(), authorize('admin'));

// Upsert a single grade by email_school + course_code + semester
router.post('/', adminGradeController.upsertGradeByIdentifiers);

// Import grades from Excel (.xlsx)
router.post('/import', adminGradeController.importGradesFromExcel);

// Export grades to Excel by academic class
router.get('/export/class/:classId', adminGradeController.exportGradesByClass);

// Export grades to Excel by student code (A00001)
router.get('/export/student-code/:studentCode', adminGradeController.exportGradesByStudentCode);

// Export grades to Excel by student
router.get('/export/student/:studentId', adminGradeController.exportGradesByStudent);

module.exports = router;
