const { Router } = require('express');
const controller = require('../controllers/gameController');
const requireAuth = require('../middlewares/requireAuth');
const requirePermission = require('../middlewares/requirePermission');
const validate = require('../middlewares/validate');
const { gameMatchBody } = require('../validators/gameValidators');

const router = Router();

router.post('/', requireAuth, requirePermission('games:play'), validate({ body: gameMatchBody }), controller.recordMatch);

module.exports = router;
