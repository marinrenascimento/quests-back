const { Router } = require('express');
const controller = require('../controllers/gameController');
const requireAuth = require('../middlewares/requireAuth');
const requirePermission = require('../middlewares/requirePermission');
const validate = require('../middlewares/validate');
const { gameContentQuery } = require('../validators/gameValidators');

// Conteúdo dos jogos, por nível, e a partida em que o jogador está em cada jogo
const router = Router();

router.use(requireAuth, requirePermission('games:play'));

router.get('/progress', controller.getProgress);
router.get('/math/exercises', validate({ query: gameContentQuery }), controller.listMathExercises);
router.get('/spelling/words', validate({ query: gameContentQuery }), controller.listSpellingWords);
router.get('/word-search/questions', validate({ query: gameContentQuery }), controller.listWordSearchQuestions);

module.exports = router;
