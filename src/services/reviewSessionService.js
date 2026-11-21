const { Deck, ReviewSession, Subject, Topic, User } = require('../models');
const { COIN_REASONS } = require('../config/enums');
const { conflict, invalidField, notFound } = require('../utils/httpError');
const { runInTransaction } = require('../utils/transaction');
const { awardCoins } = require('./coinService');

const COINS_PER_REVIEW = 1;

const serializeSession = (session) => ({
  id: session.id,
  deckId: session.deckId,
  subjectId: session.subjectId,
  topicId: session.topicId,
  startedAt: session.startedAt,
  endedAt: session.endedAt,
  completed: session.completed,
});

async function startSession(userId, { deckId, subjectId, topicId }) {
  if (deckId && !(await Deck.count({ where: { id: deckId, userId } }))) {
    throw notFound('Deck Não Encontrado');
  }
  if (subjectId && !(await Subject.count({ where: { id: subjectId } }))) {
    throw invalidField('subjectId', 'Disciplina Não Encontrada.');
  }
  if (topicId && !(await Topic.count({ where: { id: topicId, subjectId } }))) {
    throw invalidField('topicId', 'Conteúdo Não Encontrado.');
  }
  const session = await ReviewSession.create({ userId, deckId, subjectId, topicId, startedAt: new Date() });
  return serializeSession(session);
}

/** Encerra a sessão. Só a concluída, até "Revisão Concluída!", dá moeda (RN-096). */
async function finishSession(sessionId, userId, { completed }) {
  return runInTransaction(async (transaction) => {
    const session = await ReviewSession.findOne({ where: { id: sessionId, userId }, transaction });
    if (!session) {
      throw notFound('Sessão Não Encontrada.');
    }
    if (session.endedAt) {
      throw conflict('Essa Sessão Já Foi Encerrada.', undefined, 'SESSION_FINISHED');
    }
    await session.update({ endedAt: new Date(), completed }, { transaction });

    const coinsEarned = completed
      ? await awardCoins({
          userId,
          amount: COINS_PER_REVIEW,
          reason: session.subjectId ? COIN_REASONS.STUDY_COMPLETED : COIN_REASONS.REVIEW_COMPLETED,
          reviewSessionId: session.id,
          transaction,
        })
      : 0;
    const { coins } = await User.findByPk(userId, { attributes: ['coins'], transaction });
    return { session: serializeSession(session), coinsEarned, coins };
  });
}

module.exports = { startSession, finishSession };
