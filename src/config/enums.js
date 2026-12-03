const QUESTION_DIFFICULTIES = ['FACIL', 'MEDIO', 'DIFICIL'];
const REVIEW_DIFFICULTIES = ['FACIL', 'MEDIO', 'DIFICIL', 'IMPOSSIVEL'];
const ATTEMPT_STATUS = { IN_PROGRESS: 'IN_PROGRESS', SUBMITTED: 'SUBMITTED', ABANDONED: 'ABANDONED' };
// SEED é só o saldo inicial dos usuários de teste: o que falta para chegar aos pontos do Rank depois
// do histórico gerado pelo seed.
const COIN_REASONS = {
  REVIEW_COMPLETED: 'REVIEW_COMPLETED',
  STUDY_COMPLETED: 'STUDY_COMPLETED',
  EXAM_CORRECT_ANSWERS: 'EXAM_CORRECT_ANSWERS',
  STREAK_DAY: 'STREAK_DAY',
  GAME_MATCH_COMPLETED: 'GAME_MATCH_COMPLETED',
  SEED: 'SEED',
};

// Jogos: os ids da lista do front (constants/games.ts) e os níveis da preparação (RN-274)
const GAME_IDS = ['elfo-matematico', 'goblin-ortografico', 'mago-da-ciencia'];
const GAME_DIFFICULTIES = ['facil', 'medio', 'dificil'];

module.exports = {
  QUESTION_DIFFICULTIES,
  REVIEW_DIFFICULTIES,
  ATTEMPT_STATUS,
  COIN_REASONS,
  GAME_IDS,
  GAME_DIFFICULTIES,
};
