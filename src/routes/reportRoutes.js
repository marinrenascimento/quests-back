const { Router } = require('express');
const controller = require('../controllers/reportController');
const requireAuth = require('../middlewares/requireAuth');
const requirePermission = require('../middlewares/requirePermission');
const validate = require('../middlewares/validate');
const { reportQuery } = require('../validators/reportValidators');

const router = Router();

router.get('/', requireAuth, requirePermission('reports:read'), validate({ query: reportQuery }), controller.get);

module.exports = router;
