const { CoinTransaction, User } = require('../models');
const { COIN_REASONS } = require('../config/enums');
const { addDays, dayKey } = require('../utils/dates');

/**
 * Moedas que validam o dia na sequência: a moeda da própria sequência não conta (RN-097), e os jogos
 * também não, enquanto a RN-288 está em aberto
 */
const STREAK_REASONS = new Set([
  COIN_REASONS.REVIEW_COMPLETED,
  COIN_REASONS.STUDY_COMPLETED,
  COIN_REASONS.EXAM_CORRECT_ANSWERS,
]);

/** Sobe a sequência uma vez por dia e devolve a moeda ganha por isso, se houver (RN-096 a RN-098) */
async function advanceStreak(userId, transaction) {
  const user = await User.findByPk(userId, { transaction });
  const today = dayKey();
  if (user.lastStreakDate === today) {
    return 0;
  }
  const continues = user.lastStreakDate === addDays(today, -1);
  await user.update(
    { streakDays: continues ? user.streakDays + 1 : 1, lastStreakDate: today },
    { transaction },
  );
  await CoinTransaction.create(
    { userId, amount: 1, reason: COIN_REASONS.STREAK_DAY },
    { transaction },
  );
  return 1;
}

/**
 * Dá moedas na transação de quem chamou: registra o histórico, atualiza a sequência e o total do
 * usuário. Devolve o total ganho, com a moeda da sequência.
 */
async function awardCoins({ userId, amount, reason, reviewSessionId, attemptId, gameMatchId, transaction }) {
  if (amount <= 0) {
    return 0;
  }
  await CoinTransaction.create(
    { userId, amount, reason, reviewSessionId, attemptId, gameMatchId },
    { transaction },
  );
  const streakCoin = STREAK_REASONS.has(reason) ? await advanceStreak(userId, transaction) : 0;
  const earned = amount + streakCoin;
  await User.increment('coins', { by: earned, where: { id: userId }, transaction });
  return earned;
}

module.exports = { awardCoins };
