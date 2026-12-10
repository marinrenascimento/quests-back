const { Sequelize } = require('sequelize');
const { CardReview, Deck, Flashcard, ReviewSession, Subject, Topic } = require('../models');
const { forbidden, invalidField, notFound } = require('../utils/httpError');
const { runInTransaction } = require('../utils/transaction');
const { paginate } = require('../utils/pagination');
const { shuffle } = require('../utils/shuffle');
const { recordAccess } = require('./recentAccessService');
const { buildReviewQueue } = require('./reviewQueue');
const { findSubject } = require('./subjectService');

const DECK_NOT_FOUND = 'Deck Não Encontrado';
const CARD_NOT_FOUND = 'Card Não Encontrado';
const NO_TOPIC = 'Conteúdo Não Encontrado.';
const NOT_DECK_OWNER = 'Só Quem Criou o Deck Pode Alterá-lo.';

const cardInclude = [{ model: Topic, include: [Subject] }];
// Aspas duplas e CAST valem no SQLite e no PostgreSQL: o PostgreSQL não aceita crase e devolveria o
// COUNT como texto ("5").
const cardsCount = [
  Sequelize.literal('(SELECT CAST(COUNT(*) AS INTEGER) FROM flashcards AS f WHERE f."deckId" = "Deck"."id")'),
  'cardsCount',
];

const serializeDeck = (deck) => ({
  id: deck.id,
  title: deck.title,
  description: deck.description ?? '',
  cardsCount: deck.get('cardsCount'),
});

const serializeCard = (card) => ({
  id: card.id,
  deckId: card.deckId,
  front: card.front,
  back: card.back,
  difficulty: card.difficulty,
  lastReviewedAt: card.lastReviewedAt,
  subject: { id: card.Topic.Subject.id, name: card.Topic.Subject.name },
  topic: { id: card.Topic.id, name: card.Topic.name },
});

async function findOwnedDeck(deckId, userId, options = {}) {
  const deck = await Deck.findOne({
    where: { id: deckId, userId },
    attributes: { include: [cardsCount] },
    ...options,
  });
  if (!deck) {
    throw notFound(DECK_NOT_FOUND);
  }
  return deck;
}

/**
 * Editar e excluir o deck: o que não existe responde 404 e o deck de outro usuário, 403 (RN-384).
 * As outras rotas de deck continuam respondendo 404 para o deck de outro usuário.
 */
async function findDeckForChange(deckId, userId, transaction) {
  const deck = await Deck.findByPk(deckId, { transaction });
  if (!deck) {
    throw notFound(DECK_NOT_FOUND);
  }
  if (deck.userId !== userId) {
    throw forbidden(NOT_DECK_OWNER, 'NOT_OWNER');
  }
  return deck;
}

async function findOwnedCard(deckId, cardId, userId, options = {}) {
  await findOwnedDeck(deckId, userId, options);
  const card = await Flashcard.findOne({
    where: { id: cardId, deckId },
    include: cardInclude,
    ...options,
  });
  if (!card) {
    throw notFound(CARD_NOT_FOUND);
  }
  return card;
}

async function assertTopicsExist(topicIds, field, transaction) {
  const unique = [...new Set(topicIds)];
  const found = await Topic.count({ where: { id: unique }, transaction });
  if (found !== unique.length) {
    throw invalidField(field, NO_TOPIC);
  }
}

async function listDecks(userId, { cursor, limit }) {
  const { items, nextCursor } = await paginate(Deck, {
    where: { userId },
    attributes: { include: [cardsCount] },
    orderBy: 'createdAt',
    direction: 'DESC',
    cursor,
    limit,
  });
  return { items: items.map(serializeDeck), nextCursor };
}

/** Cria o deck com os cards vinculados, numa transação só (RN-025) */
async function createDeck(userId, { title, description, cards }) {
  const deckId = await runInTransaction(async (transaction) => {
    await assertTopicsExist(cards.map((card) => card.topicId), 'cards', transaction);
    const deck = await Deck.create({ userId, title, description }, { transaction });
    await Flashcard.bulkCreate(
      cards.map((card, index) => ({ ...card, deckId: deck.id, position: index + 1 })),
      { transaction },
    );
    return deck.id;
  });
  return serializeDeck(await findOwnedDeck(deckId, userId));
}

async function getDeck(deckId, userId) {
  return serializeDeck(await findOwnedDeck(deckId, userId));
}

/** Edita o nome e a descrição do deck, com as validações do cadastro; os cards não mudam (RN-380) */
async function updateDeck(deckId, userId, values) {
  await runInTransaction(async (transaction) => {
    const deck = await findDeckForChange(deckId, userId, transaction);
    await deck.update(values, { transaction });
  });
  return serializeDeck(await findOwnedDeck(deckId, userId));
}

/**
 * Exclui o deck com todos os cards (RN-381, RN-385). O banco apaga em cascata os cards, as revisões
 * de cada card e o acesso recente; as sessões de revisão ficam, sem o deck, para as horas de estudo
 * dos Relatórios não mudarem.
 */
async function deleteDeck(deckId, userId) {
  await runInTransaction(async (transaction) => {
    const deck = await findDeckForChange(deckId, userId, transaction);
    await deck.destroy({ transaction });
  });
}

async function listCards(deckId, userId, { cursor, limit }) {
  await findOwnedDeck(deckId, userId);
  const { items, nextCursor } = await paginate(Flashcard, {
    where: { deckId },
    include: cardInclude,
    orderBy: 'position',
    cursor,
    limit,
  });
  return { items: items.map(serializeCard), nextCursor };
}

/** Adiciona o card no fim do deck (RN-053) */
async function addCard(deckId, userId, values) {
  const cardId = await runInTransaction(async (transaction) => {
    await findOwnedDeck(deckId, userId, { transaction });
    await assertTopicsExist([values.topicId], 'topicId', transaction);
    const lastPosition = (await Flashcard.max('position', { where: { deckId }, transaction })) ?? 0;
    const card = await Flashcard.create({ ...values, deckId, position: lastPosition + 1 }, { transaction });
    return card.id;
  });
  return serializeCard(await findOwnedCard(deckId, cardId, userId));
}

async function getCard(deckId, cardId, userId) {
  return serializeCard(await findOwnedCard(deckId, cardId, userId));
}

/** Mantém a posição e a dificuldade do card (RN-061, RN-170) */
async function updateCard(deckId, cardId, userId, values) {
  const card = await findOwnedCard(deckId, cardId, userId);
  if (values.topicId) {
    await assertTopicsExist([values.topicId], 'topicId');
  }
  await card.update(values);
  return serializeCard(await findOwnedCard(deckId, cardId, userId));
}

/** Excluir o último card exclui o deck: não existe deck sem cards (RN-034) */
async function deleteCard(deckId, cardId, userId) {
  return runInTransaction(async (transaction) => {
    const card = await findOwnedCard(deckId, cardId, userId, { transaction });
    const remaining = await Flashcard.count({ where: { deckId }, transaction });
    if (remaining === 1) {
      await Deck.destroy({ where: { id: deckId }, transaction });
      return { deckDeleted: true };
    }
    await card.destroy({ transaction });
    return { deckDeleted: false };
  });
}

/** Fila da revisão. Só abrir não conta como acesso recente: conta responder um card (RN-117). */
async function getReviewQueue(deckId, userId) {
  const deck = await findOwnedDeck(deckId, userId);
  const cards = await Flashcard.findAll({
    where: { deckId },
    include: cardInclude,
    order: [['position', 'ASC']],
  });
  return { deck: serializeDeck(deck), queue: buildReviewQueue(cards).map(serializeCard) };
}

/**
 * Salva a última dificuldade marcada e, dentro de uma sessão, guarda o histórico (RN-089, RN-170).
 * Responder o card (na revisão do deck ou no estudo por disciplina) leva o deck dele ao topo dos
 * acessos recentes (RN-117).
 */
async function setCardDifficulty(deckId, cardId, userId, { difficulty, sessionId }) {
  return runInTransaction(async (transaction) => {
    const card = await findOwnedCard(deckId, cardId, userId, { transaction });
    const reviewedAt = new Date();
    if (sessionId) {
      const session = await ReviewSession.findOne({ where: { id: sessionId, userId }, transaction });
      if (!session) {
        throw notFound('Sessão Não Encontrada.');
      }
      await CardReview.create({ sessionId, flashcardId: cardId, difficulty, reviewedAt }, { transaction });
    }
    await card.update({ difficulty, lastReviewedAt: reviewedAt }, { transaction });
    await recordAccess(userId, { deckId }, transaction);
    return serializeCard(card);
  });
}

/** Nome da prova ou do estudo: "Disciplina - Conteúdo" ou só a disciplina (RN-173) */
const studyTitle = (subject, topic) => (topic ? `${subject.name} - ${topic.name}` : subject.name);

/** Sorteia os cards da disciplina entre os decks do usuário, sem criar deck (RN-077, RN-084, RN-085) */
async function studySubject(userId, { subjectId, topicId, quantity }) {
  const subject = await findSubject(subjectId);
  let topic = null;
  if (topicId) {
    topic = await Topic.findOne({ where: { id: topicId, subjectId } });
    if (!topic) {
      throw invalidField('topicId', NO_TOPIC);
    }
  }
  const cards = await Flashcard.findAll({
    where: topicId ? { topicId } : {},
    include: [
      { model: Deck, attributes: [], required: true, where: { userId } },
      { model: Topic, required: true, where: { subjectId }, include: [Subject] },
    ],
  });
  return {
    title: studyTitle(subject, topic),
    cards: shuffle(cards).slice(0, quantity).map(serializeCard),
  };
}

module.exports = {
  cardsCount,
  listDecks,
  createDeck,
  getDeck,
  updateDeck,
  deleteDeck,
  listCards,
  addCard,
  getCard,
  updateCard,
  deleteCard,
  getReviewQueue,
  setCardDifficulty,
  studySubject,
  studyTitle,
};
