const { Router } = require('express');
const controller = require('../controllers/authController');
const validate = require('../middlewares/validate');
const { loginBody, registerBody } = require('../validators/authValidators');

const router = Router();

router.post('/register', validate({ body: registerBody }), controller.register);
router.post('/login', validate({ body: loginBody }), controller.login);

module.exports = router;
