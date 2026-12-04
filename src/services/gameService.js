const {
  GameMatch,
  GameProgress,
  MathExercise,
  SpellingWord,
  User,
  WordSearchQuestion,
} = require('../models');
const { COIN_REASONS, GAME_IDS } = require('../config/enums');
const { runInTransaction } = require('../utils/transaction');
const { awardCoins } = require('./coinService');

/** Pontos de cada partida completa (RN-313) */
const POINTS_PER_MATCH = 1;

/** Partida de quem nunca completou nenhuma naquele jogo (RN-370) */
const FIRST_MATCH = 1;

/**
 * Registra uma partida completa e dá o ponto dela (RN-313). Quem sabe se a partida foi vencida é o
 * app: a API confia nele, sem limite por dia (decisão do grupo). A moeda do jogo não conta para a
 * sequência de dias (RN-288 em aberto). Completar a partida também leva o jogador à próxima
 * naquele jogo (RN-370), na mesma transação: o número só sobe aqui.
 */
async function recordMatch(userId, { gameId, difficulty }) {
  return runInTransaction(async (transaction) => {
    const match = await GameMatch.create({ userId, gameId, difficulty }, { transaction });
    const [progress] = await GameProgress.findOrCreate({
      where: { userId, gameId },
      defaults: { currentMatch: FIRST_MATCH },
      transaction,
    });
    await progress.increment('currentMatch', { transaction });
    await progress.reload({ transaction });
    const pointsEarned = await awardCoins({
      userId,
      amount: POINTS_PER_MATCH,
      reason: COIN_REASONS.GAME_MATCH_COMPLETED,
      gameMatchId: match.id,
      transaction,
    });
    const user = await User.findByPk(userId, { attributes: ['coins'], transaction });
    return {
      id: match.id,
      gameId: match.gameId,
      difficulty: match.difficulty,
      completedAt: match.completedAt,
      pointsEarned,
      coins: user.coins,
      /** A partida em que o jogador passa a estar nesse jogo */
      currentMatch: progress.currentMatch,
    };
  });
}

/**
 * A partida em que o jogador está em cada jogo (RN-370): a 1 nos jogos em que ele nunca completou
 * uma partida. Ao entrar de novo num jogo, ele recomeça do início dessa partida.
 */
async function getProgress(userId) {
  const rows = await GameProgress.findAll({ where: { userId } });
  const byGame = new Map(rows.map((row) => [row.gameId, row.currentMatch]));
  return GAME_IDS.map((gameId) => ({ gameId, currentMatch: byGame.get(gameId) ?? FIRST_MATCH }));
}

/** Os exercícios do nível do Elfo Matemático (RN-277, RN-289): o app embaralha e monta as opções */
async function listMathExercises(difficulty) {
  const exercises = await MathExercise.findAll({ where: { difficulty }, order: [['position', 'ASC']] });
  return exercises.map(({ id, text, answer }) => ({ id, text, answer }));
}

/** As palavras do nível do Goblin Ortográfico (RN-296, RN-301): o app embaralha e confere */
async function listSpellingWords(difficulty) {
  const words = await SpellingWord.findAll({ where: { difficulty }, order: [['position', 'ASC']] });
  return words.map(({ id, correct, shown, firstWrong, secondWrong, meaning }) => ({
    id,
    correct,
    shown,
    wrong: [firstWrong, secondWrong],
    meaning,
  }));
}

/** As perguntas do nível do Mago da Ciência (RN-305, RN-308): o app monta a grade */
async function listWordSearchQuestions(difficulty) {
  const questions = await WordSearchQuestion.findAll({
    where: { difficulty },
    order: [['position', 'ASC']],
  });
  return questions.map(({ id, subjectId, question, answer }) => ({
    id,
    subject: subjectId,
    question,
    answer,
  }));
}

module.exports = {
  POINTS_PER_MATCH,
  recordMatch,
  getProgress,
  listMathExercises,
  listSpellingWords,
  listWordSearchQuestions,
};
