const { Router } = require('express');
const controller = require('../controllers/deckController');
const requireAuth = require('../middlewares/requireAuth');
const requirePermission = require('../middlewares/requirePermission');
const validate = require('../middlewares/validate');
const { paginationQuery } = require('../validators/common');
const schemas = require('../validators/deckValidators');

const router = Router();
const canRead = requirePermission('decks:read');
const canWrite = requirePermission('decks:write');
const canStudy = requirePermission('study:use');

router.use(requireAuth);

router.get('/', canRead, validate({ query: paginationQuery }), controller.list);
router.post('/', canWrite, validate({ body: schemas.createDeckBody }), controller.create);
router.get('/:deckId', canRead, controller.get);
router.patch('/:deckId', canWrite, validate({ body: schemas.deckPatchBody }), controller.update);
router.delete('/:deckId', canWrite, controller.remove);
router.get('/:deckId/review', canStudy, controller.getReview);
router.get('/:deckId/cards', canRead, validate({ query: paginationQuery }), controller.listCards);
router.post('/:deckId/cards', canWrite, validate({ body: schemas.cardBody }), controller.addCard);
router.get('/:deckId/cards/:cardId', canRead, controller.getCard);
router.patch('/:deckId/cards/:cardId', canWrite, validate({ body: schemas.cardPatchBody }), controller.updateCard);
router.delete('/:deckId/cards/:cardId', canWrite, controller.deleteCard);
router.put('/:deckId/cards/:cardId/difficulty', canStudy, validate({ body: schemas.difficultyBody }), controller.setDifficulty);

module.exports = router;
