const { Router } = require('express');
const controller = require('../controllers/examController');
const requireAuth = require('../middlewares/requireAuth');
const requirePermission = require('../middlewares/requirePermission');
const validate = require('../middlewares/validate');
const { paginationQuery } = require('../validators/common');
const schemas = require('../validators/examValidators');

const router = Router();
const canRead = requirePermission('exams:read');
const canWrite = requirePermission('exams:write');

router.use(requireAuth);

router.get('/', canRead, validate({ query: paginationQuery }), controller.listMine);
router.post('/', canWrite, validate({ body: schemas.createExamBody }), controller.create);
// Rota fixa: precisa vir antes de /:examId
router.get('/entrance', canRead, validate({ query: paginationQuery }), controller.listEntrance);
router.get('/:examId', canRead, controller.get);
router.patch('/:examId', canWrite, validate({ body: schemas.examPatchBody }), controller.update);
router.delete('/:examId', canWrite, controller.remove);
router.post('/:examId/attempts', requirePermission('study:use'), controller.startAttempt);
router.get('/:examId/questions', canRead, validate({ query: schemas.questionListQuery }), controller.listQuestions);
router.post('/:examId/questions', canWrite, validate({ body: schemas.questionBody }), controller.addQuestion);
router.get('/:examId/questions/:questionId', canRead, controller.getQuestion);
router.patch('/:examId/questions/:questionId', canWrite, validate({ body: schemas.questionPatchBody }), controller.updateQuestion);
router.delete('/:examId/questions/:questionId', canWrite, controller.deleteQuestion);

module.exports = router;
