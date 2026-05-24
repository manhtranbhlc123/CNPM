const express = require('express');
const prerequisiteController = require('../controllers/prerequisiteController');
const { auth, authorize } = require('../middlewares/auth');

const router = express.Router();

router.use(auth());

router.get('/course/:courseId', prerequisiteController.getPrerequisitesByCourseId);
router.get('/required-by/:courseId', prerequisiteController.getCoursesRequiringThis);

router.get('/courses/without', prerequisiteController.getCoursesWithoutPrerequisites);
router.get('/courses/with', prerequisiteController.getCoursesWithPrerequisites);

router.get('/check/:courseId', prerequisiteController.checkPrerequisitesCompleted);

router.post('/course/:courseId', authorize('admin'), prerequisiteController.addPrerequisite);
router.post('/course/:courseId/bulk', authorize('admin'), prerequisiteController.addMultiplePrerequisites);
router.post('/course/:courseId/multiple', authorize('admin'), prerequisiteController.addMultiplePrerequisites);

router.delete('/course/:courseId/:requiredCourseId', authorize('admin'), prerequisiteController.removePrerequisite);
router.delete('/course/:courseId', authorize('admin'), prerequisiteController.removeAllPrerequisites);
router.delete('/course/:courseId/all', authorize('admin'), prerequisiteController.removeAllPrerequisites);

module.exports = router;
