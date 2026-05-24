const express = require('express');
const gradeController = require('../controllers/gradeController');
const { auth } = require('../middlewares/auth');

const router = express.Router();

router.use(auth());

router.get('/', gradeController.getUserGrades);
router.get('/semester/:semester', gradeController.getGradesBySemester);
router.get('/passed', gradeController.getPassedGrades);
router.get('/incomplete', gradeController.getIncompleteGrades);
router.get('/gpa', gradeController.calculateGPA);
router.get('/stats/:semester', gradeController.getSemesterStats);
router.get('/semesters', gradeController.getSemesters);
router.get('/course/:courseId', gradeController.getGradesByCourse);

router.post('/', gradeController.createGrade);
router.post('/bulk', gradeController.createMultipleGrades);

router.get('/:id', gradeController.getGradeById);
router.put('/:id', gradeController.updateGrade);
router.delete('/:id', gradeController.deleteGrade);

module.exports = router;
