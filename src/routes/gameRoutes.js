const { Router } = require('express');
const controller = require('../controllers/gameController');
const requireAuth = require('../middlewares/requireAuth');
const requirePermission = require('../middlewares/requirePermission');
const validate = require('../middlewares/validate');
const { gameContentQuery } = require('../validators/gameValidators');

// Conteúdo dos jogos, por nível. As equações do Elfo Matemático continuam sendo sorteadas no app.
const router = Router();

router.use(requireAuth, requirePermission('games:play'));

router.get('/spelling/words', validate({ query: gameContentQuery }), controller.listSpellingWords);
router.get('/word-search/questions', validate({ query: gameContentQuery }), controller.listWordSearchQuestions);

module.exports = router;
