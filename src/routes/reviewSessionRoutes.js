const { Router } = require('express');
const controller = require('../controllers/reviewSessionController');
const requireAuth = require('../middlewares/requireAuth');
const requirePermission = require('../middlewares/requirePermission');
const validate = require('../middlewares/validate');
const { finishSessionBody, startSessionBody } = require('../validators/reviewSessionValidators');

const router = Router();

router.use(requireAuth, requirePermission('study:use'));

router.post('/', validate({ body: startSessionBody }), controller.start);
router.post('/:sessionId/finish', validate({ body: finishSessionBody }), controller.finish);

module.exports = router;
