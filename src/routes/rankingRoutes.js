const { Router } = require('express');
const controller = require('../controllers/rankingController');
const requireAuth = require('../middlewares/requireAuth');
const requirePermission = require('../middlewares/requirePermission');
const validate = require('../middlewares/validate');
const { rankingQuery } = require('../validators/reportValidators');

const router = Router();

router.get('/', requireAuth, requirePermission('ranking:read'), validate({ query: rankingQuery }), controller.get);

module.exports = router;
