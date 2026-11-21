const { Router } = require('express');
const controller = require('../controllers/subjectController');
const requireAuth = require('../middlewares/requireAuth');
const requirePermission = require('../middlewares/requirePermission');
const validate = require('../middlewares/validate');
const { searchQuery } = require('../validators/common');
const { subjectBody, topicBody } = require('../validators/subjectValidators');

const router = Router();
const canRead = requirePermission('subjects:read');
const canWrite = requirePermission('subjects:write');

router.use(requireAuth);

router.get('/', canRead, validate({ query: searchQuery }), controller.listSubjects);
router.post('/', canWrite, validate({ body: subjectBody }), controller.createSubject);
router.get('/:subjectId/topics', canRead, validate({ query: searchQuery }), controller.listTopics);
router.post('/:subjectId/topics', canWrite, validate({ body: topicBody }), controller.createTopic);

module.exports = router;
