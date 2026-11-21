const { Router } = require('express');
const controller = require('../controllers/studyController');
const requireAuth = require('../middlewares/requireAuth');
const requirePermission = require('../middlewares/requirePermission');
const validate = require('../middlewares/validate');
const { studySubjectBody } = require('../validators/deckValidators');
const { studyExamBody } = require('../validators/examValidators');

const router = Router();

router.use(requireAuth, requirePermission('study:use'));

router.get('/subjects', controller.listSubjects);
router.get('/exam-subjects', controller.listExamSubjects);
router.post('/subject', validate({ body: studySubjectBody }), controller.studySubject);
router.post('/exam-subject', validate({ body: studyExamBody }), controller.studyExamSubject);

module.exports = router;
