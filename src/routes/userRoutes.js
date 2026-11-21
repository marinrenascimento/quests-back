const { Router } = require('express');
const controller = require('../controllers/userController');
const { ROLES } = require('../config/permissions');
const requireAuth = require('../middlewares/requireAuth');
const requirePermission = require('../middlewares/requirePermission');
const requireRole = require('../middlewares/requireRole');
const validate = require('../middlewares/validate');
const { paginationQuery } = require('../validators/common');
const { roleBody } = require('../validators/userValidators');

const router = Router();

router.use(requireAuth);

router.get('/', requireRole(ROLES.ADMIN), validate({ query: paginationQuery }), controller.list);
router.patch('/:userId/role', requirePermission('users:write'), validate({ body: roleBody }), controller.setRole);

module.exports = router;
