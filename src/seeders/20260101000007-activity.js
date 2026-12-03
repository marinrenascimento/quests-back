// Histórico de estudo dos usuários do seed, para a Home, os Relatórios, o Rank e o Perfil terem dados
// coerentes: revisões dos decks (com as marcações de dificuldade), provas entregues, partidas dos
// jogos, acessos recentes, a sequência de dias e as moedas de cada coisa. O saldo inicial (`SEED`)
// completa os pontos de cada usuário (seedUsers.js), para User.coins continuar igual à soma de
// CoinTransaction.
//
// As datas são contadas a partir da hora em que o seed roda, então a semana e o mês dos Relatórios
// sempre têm dados. O sorteio usa uma semente fixa: rodar de novo gera o mesmo histórico.
const { decks, entranceExams, userExams } = require('./data/mocks.json');
const { DECK_OWNERS, EXAM_OWNERS, SEED_USERS } = require('./data/seedUsers');
const { addDays, dayKey, startOfDay } = require('../utils/dates');

/**
 * Data no formato que o Sequelize grava no SQLite ("2026-11-21 23:40:50.907 +00:00"). O bulkUpdate
 * não conhece o tipo da coluna e gravaria um Date como número, que o Sequelize não consegue ler.
 */
const sqliteDate = (date) => date.toISOString().replace('T', ' ').replace('Z', ' +00:00');

const MINUTE = 60000;
const HOUR = 60 * MINUTE;
/** Os dias de estudo mais antigos ficam nesta janela */
const HISTORY_DAYS = 60;
const GAME_IDS = ['elfo-matematico', 'goblin-ortografico', 'mago-da-ciencia'];
const GAME_DIFFICULTIES = ['facil', 'medio', 'dificil'];
/** Marcações da revisão: Fácil aparece mais que Impossível */
const REVIEW_MARKS = ['FACIL', 'FACIL', 'FACIL', 'MEDIO', 'MEDIO', 'DIFICIL', 'IMPOSSIVEL'];

/** Gerador com semente (mulberry32): o mesmo usuário sempre gera o mesmo histórico */
function randomFor(text) {
  let seed = [...text].reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619), 2166136261);
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
    chance: (probability) => next() < probability,
  };
}

/**
 * Dias de estudo de um usuário ('YYYY-MM-DD'), do mais antigo ao mais novo: a sequência termina hoje
 * (ou ontem, se o dia acabou de começar) e há outros dias soltos antes dela, com pelo menos um dia de
 * folga para a sequência não ficar maior.
 */
function studyDays(activity, random, now) {
  const today = dayKey(now);
  // Pelo menos 1 hora de hoje para caberem as atividades; senão, a sequência termina ontem
  const lastDay = now - startOfDay(today) >= HOUR ? today : addDays(today, -1);
  const days = new Set(Array.from({ length: activity.streak }, (_, index) => addDays(lastDay, -index)));
  const firstStreakDay = addDays(lastDay, -(activity.streak - 1));
  let tries = 0;
  while (days.size < activity.streak + activity.extraDays && tries < 1000) {
    tries += 1;
    const day = addDays(lastDay, -random.int(activity.streak + 1, HISTORY_DAYS));
    if (day < addDays(firstStreakDay, -1)) {
      days.add(day);
    }
  }
  return [...days].sort();
}

/** Horários das atividades de um dia: das 7h às 22h, ou até agora, se for hoje */
function dayWindow(day, now) {
  const start = startOfDay(day).getTime();
  const from = start + 7 * HOUR;
  const until = Math.min(start + 22 * HOUR, now.getTime() - 10 * MINUTE);
  return until - from >= HOUR ? [from, until] : [start, now.getTime() - 10 * MINUTE];
}

function buildUserActivity(user, now, rows) {
  const { activity } = user;
  const random = randomFor(user.id);
  const ownDecks = decks.filter((deck) => DECK_OWNERS[user.id].includes(deck.id));
  const examsToTake = [
    ...userExams.filter((exam) => EXAM_OWNERS[user.id].includes(exam.id)),
    ...entranceExams.filter((exam) => exam.questions.length > 0),
  ];
  const coins = [];
  const lastReview = new Map();
  const recent = new Map();
  const days = studyDays(activity, random, now);
  let count = 0;
  const nextId = (kind) => `seed-${user.username}-${kind}-${(count += 1)}`;

  const coin = (amount, reason, createdAt, link = {}) =>
    coins.push({ id: nextId('moeda'), userId: user.id, amount, reason, createdAt, ...link });
  const touch = (key, target, accessedAt) => {
    const previous = recent.get(key);
    if (!previous || previous.accessedAt < accessedAt) {
      recent.set(key, { ...target, accessedAt });
    }
  };

  for (const day of days) {
    const [from, until] = dayWindow(day, now);
    // Atividades do dia: revisões, talvez uma prova e talvez partidas, em horários crescentes
    const events = [];
    const reviews = random.int(...activity.reviewsPerDay);
    for (let index = 0; index < reviews; index += 1) events.push('review');
    if (random.chance(activity.examChance)) events.push('exam');
    const matches = random.int(...activity.matchesPerDay);
    for (let index = 0; index < matches; index += 1) events.push('game');

    const slot = (until - from) / (events.length + 1);
    let streakPaid = false;
    events.forEach((kind, index) => {
      const startedAt = new Date(from + slot * index + random.int(0, Math.floor(slot / 3)));
      let validatedAt = null;
      // Hoje, nada termina depois de agora
      const finish = (minutes) => new Date(Math.min(startedAt.getTime() + minutes * MINUTE, until));

      if (kind === 'game') {
        const completedAt = finish(random.int(2, 8));
        const id = nextId('partida');
        rows.gameMatches.push({
          id,
          userId: user.id,
          gameId: random.pick(GAME_IDS),
          difficulty: random.pick(GAME_DIFFICULTIES),
          completedAt,
        });
        coin(1, 'GAME_MATCH_COMPLETED', completedAt, { gameMatchId: id });
        return;
      }

      if (kind === 'review') {
        const deck = random.pick(ownDecks);
        const endedAt = finish(random.int(8, 25));
        const id = nextId('revisao');
        rows.reviewSessions.push({
          id,
          userId: user.id,
          deckId: deck.id,
          subjectId: null,
          topicId: null,
          startedAt,
          endedAt,
          completed: true,
          createdAt: startedAt,
          updatedAt: endedAt,
        });
        const step = (endedAt - startedAt) / (deck.cards.length + 1);
        deck.cards.forEach((card, position) => {
          const reviewedAt = new Date(startedAt.getTime() + step * (position + 1));
          const difficulty = random.pick(REVIEW_MARKS);
          rows.cardReviews.push({ id: nextId('marcacao'), sessionId: id, flashcardId: card.id, difficulty, reviewedAt });
          lastReview.set(card.id, { difficulty, lastReviewedAt: reviewedAt });
        });
        coin(1, 'REVIEW_COMPLETED', endedAt, { reviewSessionId: id });
        touch(`deck:${deck.id}`, { deckId: deck.id, examId: null }, startedAt);
        validatedAt = endedAt;
      } else {
        const exam = random.pick(examsToTake);
        const endedAt = finish(random.int(15, 50));
        const id = nextId('prova');
        let correctCount = 0;
        exam.questions.forEach((question, position) => {
          const timestamps = { createdAt: startedAt, updatedAt: endedAt };
          rows.attemptQuestions.push({ attemptId: id, questionId: question.id, position: position + 1, ...timestamps });
          // Algumas ficam em branco: não têm linha de resposta
          if (!random.chance(0.92)) return;
          const right = question.alternatives.find((alternative) => alternative.isCorrect);
          const wrongs = question.alternatives.filter((alternative) => !alternative.isCorrect);
          const isCorrect = wrongs.length === 0 || random.chance(activity.accuracy);
          const alternative = isCorrect ? right : random.pick(wrongs);
          correctCount += isCorrect ? 1 : 0;
          rows.attemptAnswers.push({ attemptId: id, questionId: question.id, alternativeId: alternative.id, isCorrect, ...timestamps });
        });
        rows.examAttempts.push({
          id,
          userId: user.id,
          examId: exam.id,
          title: exam.title,
          status: 'SUBMITTED',
          startedAt,
          endedAt,
          correctCount,
          createdAt: startedAt,
          updatedAt: endedAt,
        });
        if (correctCount > 0) {
          coin(correctCount, 'EXAM_CORRECT_ANSWERS', endedAt, { attemptId: id });
          validatedAt = endedAt;
        }
        touch(`exam:${exam.id}`, { deckId: null, examId: exam.id }, startedAt);
      }

      // A primeira revisão ou prova do dia que deu moeda vale o dia da sequência e dá a moeda dela
      // (RN-096 a RN-098). Todo dia de estudo tem pelo menos uma revisão, então todos valem.
      if (!streakPaid && validatedAt) {
        streakPaid = true;
        coin(1, 'STREAK_DAY', validatedAt);
      }
    });
  }

  // Sequência: os dias seguidos que terminam no último dia de estudo
  const lastDay = days.at(-1);
  let streakDays = 1;
  while (days.includes(addDays(lastDay, -streakDays))) streakDays += 1;

  // O saldo inicial completa os pontos do Rank e fica antes de todo o histórico
  const earned = coins.reduce((sum, item) => sum + item.amount, 0);
  if (earned > user.coins) {
    throw new Error(`Seed: o histórico de ${user.username} passou dos ${user.coins} pontos`);
  }
  coin(user.coins - earned, 'SEED', new Date(startOfDay(addDays(dayKey(now), -HISTORY_DAYS - 1))));

  for (const [cardId, review] of lastReview) rows.cardUpdates.push({ cardId, ...review });
  for (const access of recent.values()) rows.recentAccesses.push({ id: nextId('acesso'), userId: user.id, ...access });
  rows.coinTransactions.push(...coins);
  rows.streaks.push({ userId: user.id, streakDays, lastStreakDate: lastDay });
}

module.exports = {
  async up(queryInterface) {
    const now = new Date();
    const rows = {
      reviewSessions: [],
      cardReviews: [],
      examAttempts: [],
      attemptQuestions: [],
      attemptAnswers: [],
      gameMatches: [],
      coinTransactions: [],
      recentAccesses: [],
      cardUpdates: [],
      streaks: [],
    };
    for (const user of SEED_USERS.filter((item) => item.activity)) {
      buildUserActivity(user, now, rows);
    }

    // Na ordem das chaves estrangeiras
    await queryInterface.bulkInsert('review_sessions', rows.reviewSessions);
    await queryInterface.bulkInsert('card_reviews', rows.cardReviews);
    await queryInterface.bulkInsert('exam_attempts', rows.examAttempts);
    await queryInterface.bulkInsert('attempt_questions', rows.attemptQuestions);
    await queryInterface.bulkInsert('attempt_answers', rows.attemptAnswers);
    await queryInterface.bulkInsert('game_matches', rows.gameMatches);
    await queryInterface.bulkInsert(
      'coin_transactions',
      rows.coinTransactions.map((item) => ({
        reviewSessionId: null,
        attemptId: null,
        gameMatchId: null,
        ...item,
      })),
    );
    await queryInterface.bulkInsert('recent_accesses', rows.recentAccesses);
    for (const { cardId, difficulty, lastReviewedAt } of rows.cardUpdates) {
      await queryInterface.bulkUpdate(
        'flashcards',
        { difficulty, lastReviewedAt: sqliteDate(lastReviewedAt) },
        { id: cardId },
      );
    }
    for (const { userId, streakDays, lastStreakDate } of rows.streaks) {
      await queryInterface.bulkUpdate('users', { streakDays, lastStreakDate }, { id: userId });
    }
  },

  async down(queryInterface) {
    const userId = SEED_USERS.map((user) => user.id);
    for (const table of ['recent_accesses', 'coin_transactions', 'game_matches', 'exam_attempts', 'review_sessions']) {
      await queryInterface.bulkDelete(table, { userId }, {});
    }
    await queryInterface.bulkUpdate('flashcards', { difficulty: null, lastReviewedAt: null }, {});
    await queryInterface.bulkUpdate('users', { streakDays: 0, lastStreakDate: null }, { id: userId });
  },
};
