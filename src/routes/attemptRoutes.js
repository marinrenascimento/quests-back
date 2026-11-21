const { Router } = require('express');
const controller = require('../controllers/attemptController');
const requireAuth = require('../middlewares/requireAuth');
const requirePermission = require('../middlewares/requirePermission');
const validate = require('../middlewares/validate');
const { submitAttemptBody } = require('../validators/examValidators');

const router = Router();

router.use(requireAuth, requirePermission('study:use'));

router.post('/:attemptId/submit', validate({ body: submitAttemptBody }), controller.submit);
router.post('/:attemptId/abandon', controller.abandon);

module.exports = router;
