const { Router } = require('express');
const controller = require('../controllers/meController');
const requireAuth = require('../middlewares/requireAuth');
const requirePermission = require('../middlewares/requirePermission');
const validate = require('../middlewares/validate');
const schemas = require('../validators/meValidators');

const router = Router();
const canRead = requirePermission('profile:read');
const canWrite = requirePermission('profile:write');

router.use(requireAuth);

router.get('/', canRead, controller.getMe);
router.patch('/', canWrite, validate({ body: schemas.updateMeBody }), controller.updateMe);
router.delete('/', canWrite, validate({ body: schemas.deleteMeBody }), controller.deleteMe);
router.put('/password', canWrite, validate({ body: schemas.changePasswordBody }), controller.changePassword);
router.patch('/two-factor', canWrite, validate({ body: schemas.twoFactorBody }), controller.setTwoFactor);
router.post('/data-export', canWrite, controller.requestDataExport);
router.get('/recent', canRead, controller.listRecent);
router.get('/avatars', canRead, controller.listAvatars);
router.patch('/avatar', canWrite, validate({ body: schemas.avatarBody }), controller.selectAvatar);
router.get('/backgrounds', canRead, controller.listBackgrounds);
router.patch('/background', canWrite, validate({ body: schemas.backgroundBody }), controller.selectBackground);

module.exports = router;
