const deckService = require('../services/deckService');

async function list(req, res) {
  res.json(await deckService.listDecks(req.authUser.id, req.validated.query));
}

async function create(req, res) {
  res.status(201).json(await deckService.createDeck(req.authUser.id, req.validated.body));
}

async function get(req, res) {
  res.json(await deckService.getDeck(req.params.deckId, req.authUser.id));
}

async function update(req, res) {
  res.json(await deckService.updateDeck(req.params.deckId, req.authUser.id, req.validated.body));
}

async function remove(req, res) {
  await deckService.deleteDeck(req.params.deckId, req.authUser.id);
  res.status(204).end();
}

async function listCards(req, res) {
  res.json(await deckService.listCards(req.params.deckId, req.authUser.id, req.validated.query));
}

async function addCard(req, res) {
  res.status(201).json(await deckService.addCard(req.params.deckId, req.authUser.id, req.validated.body));
}

async function getCard(req, res) {
  res.json(await deckService.getCard(req.params.deckId, req.params.cardId, req.authUser.id));
}

async function updateCard(req, res) {
  const { deckId, cardId } = req.params;
  res.json(await deckService.updateCard(deckId, cardId, req.authUser.id, req.validated.body));
}

async function deleteCard(req, res) {
  res.json(await deckService.deleteCard(req.params.deckId, req.params.cardId, req.authUser.id));
}

async function getReview(req, res) {
  res.json(await deckService.getReviewQueue(req.params.deckId, req.authUser.id));
}

async function setDifficulty(req, res) {
  const { deckId, cardId } = req.params;
  res.json(await deckService.setCardDifficulty(deckId, cardId, req.authUser.id, req.validated.body));
}

module.exports = {
  list,
  create,
  get,
  update,
  remove,
  listCards,
  addCard,
  getCard,
  updateCard,
  deleteCard,
  getReview,
  setDifficulty,
};
