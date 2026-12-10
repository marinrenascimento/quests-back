const {
  Alternative,
  AttemptAnswer,
  AttemptQuestion,
  Exam,
  ExamAttempt,
  Question,
  Topic,
  User,
} = require('../models');
const { ATTEMPT_STATUS, COIN_REASONS } = require('../config/enums');
const { conflict, invalidField, notFound } = require('../utils/httpError');
const { runInTransaction } = require('../utils/transaction');
const { shuffle } = require('../utils/shuffle');
const { statementKey } = require('../utils/normalizeSearch');
const { awardCoins } = require('./coinService');
const { studyTitle } = require('./deckService');
const { findVisibleExam, questionInclude, questionOrder, serializeLabels } = require('./examService');
const { recordAccess } = require('./recentAccessService');
const { findSubject, visibleExamWhere } = require('./subjectService');

const COINS_PER_CORRECT_ANSWER = 1;
const NO_QUESTIONS = 'Nenhuma Questão com Esse Nível de Dificuldade.';

/** Questão da realização, SEM o gabarito: isCorrect nunca sai daqui (RN-151, RN-244) */
const serializeAttemptQuestion = (question, position) => ({
  id: question.id,
  position,
  title: question.title,
  statement: question.statement,
  difficulty: question.difficulty,
  ...serializeLabels(question),
  alternatives: question.Alternatives.map((alternative) => ({
    id: alternative.id,
    text: alternative.text,
  })),
});

/**
 * Cria a realização. Como não dá para retomar uma prova (RN-159), a que ficou em andamento (app
 * fechado no meio) vira abandonada. Sem endedAt, o tempo dela não conta nos Relatórios.
 */
async function createAttempt({ userId, examId = null, title, questions, transaction }) {
  await ExamAttempt.update(
    { status: ATTEMPT_STATUS.ABANDONED },
    { where: { userId, status: ATTEMPT_STATUS.IN_PROGRESS }, transaction },
  );
  const attempt = await ExamAttempt.create(
    { userId, examId, title, status: ATTEMPT_STATUS.IN_PROGRESS, startedAt: new Date() },
    { transaction },
  );
  await AttemptQuestion.bulkCreate(
    questions.map((question, index) => ({
      attemptId: attempt.id,
      questionId: question.id,
      position: index + 1,
    })),
    { transaction },
  );
  return {
    attemptId: attempt.id,
    examId,
    title,
    startedAt: attempt.startedAt,
    questions: questions.map((question, index) => serializeAttemptQuestion(question, index + 1)),
  };
}

/** Uma questão por enunciado, na ordem recebida: cópias da mesma questão nunca entram juntas */
function uniqueStatements(questions) {
  const seen = new Set();
  return questions.filter((question) => {
    const key = statementKey(question.statement);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Quando o usuário viu cada enunciado pela última vez, em qualquer realização (entregue ou não),
 * pela chave do enunciado: uma cópia de questão já vista também conta como vista.
 */
async function lastSeenByStatement(userId) {
  const rows = await AttemptQuestion.findAll({
    attributes: ['createdAt'],
    include: [
      { model: ExamAttempt, attributes: [], required: true, where: { userId } },
      // paranoid: false conta também as questões excluídas depois
      { model: Question, attributes: ['statement'], required: true, paranoid: false },
    ],
  });
  const lastSeen = new Map();
  for (const row of rows) {
    const key = statementKey(row.Question.statement);
    const time = new Date(row.createdAt).getTime();
    if (time > (lastSeen.get(key) ?? 0)) lastSeen.set(key, time);
  }
  return lastSeen;
}

/** Só começar não conta como acesso recente: conta entregar (RN-117) */
async function startExamAttempt(examId, userId) {
  return runInTransaction(async (transaction) => {
    const exam = await findVisibleExam(examId, userId, { transaction });
    // Uma prova nunca mostra a mesma questão duas vezes (vale também para provas antigas)
    const questions = uniqueStatements(
      await Question.findAll({
        where: { examId },
        include: questionInclude,
        order: questionOrder,
        transaction,
      }),
    );
    if (questions.length === 0) {
      throw conflict('Nenhuma Questão Nesta Prova', undefined, 'EXAM_EMPTY');
    }
    const attempt = await createAttempt({ userId, examId, title: exam.title, questions, transaction });
    return attempt;
  });
}

/**
 * Estudar por Disciplina: sorteia só entre as questões de vestibular e as do próprio usuário (decisão
 * do grupo). Não cria prova: a realização fica sem examId (RN-251, RN-261).
 *
 * Sem repetir (RN-267): o mesmo enunciado entra uma vez só, mesmo que exista em várias provas, e as
 * questões que o usuário nunca viu vêm primeiro; depois, as vistas há mais tempo. Assim, sorteios
 * seguidos só repetem questões quando as inéditas acabam.
 */
async function startSubjectAttempt(userId, { subjectId, topicId, difficulty, quantity }) {
  const subject = await findSubject(subjectId);
  let topic = null;
  if (topicId) {
    topic = await Topic.findOne({ where: { id: topicId, subjectId } });
    if (!topic) {
      throw invalidField('topicId', 'Conteúdo Não Encontrado.');
    }
  }

  const candidates = await Question.findAll({
    attributes: ['id', 'statement'],
    where: { ...(topicId && { topicId }), ...(difficulty && { difficulty }) },
    include: [
      { model: Exam, attributes: [], required: true, where: visibleExamWhere(userId) },
      { model: Topic, attributes: [], required: true, where: { subjectId } },
    ],
  });
  if (candidates.length === 0) {
    throw invalidField('difficulty', NO_QUESTIONS);
  }

  const lastSeen = await lastSeenByStatement(userId);
  // Embaralha antes: a ordenação é estável, então empates (ex.: as nunca vistas) ficam aleatórios
  const chosen = uniqueStatements(shuffle(candidates))
    .map((question) => ({ id: question.id, seenAt: lastSeen.get(statementKey(question.statement)) ?? 0 }))
    .sort((a, b) => a.seenAt - b.seenAt)
    .slice(0, quantity);
  // A ordem da prova é aleatória: as já vistas, se entrarem, não ficam sempre no fim
  const drawnIds = shuffle(chosen.map((question) => question.id));
  const rows = await Question.findAll({
    where: { id: drawnIds },
    include: questionInclude,
    order: [[Alternative, 'position', 'ASC']],
  });
  const byId = new Map(rows.map((question) => [question.id, question]));

  return runInTransaction((transaction) =>
    createAttempt({
      userId,
      title: studyTitle(subject, topic),
      questions: drawnIds.map((id) => byId.get(id)),
      transaction,
    }),
  );
}

async function findOpenAttempt(attemptId, userId, transaction) {
  const attempt = await ExamAttempt.findOne({ where: { id: attemptId, userId }, transaction });
  if (!attempt) {
    throw notFound('Realização Não Encontrada');
  }
  if (attempt.status !== ATTEMPT_STATUS.IN_PROGRESS) {
    throw conflict('Essa Prova Já Foi Encerrada.', undefined, 'ATTEMPT_CLOSED');
  }
  return attempt;
}

/** Corrige pelo gabarito e dá 1 moeda por acerto. Refazer dá moedas de novo (RN-096, RN-097, RN-152). */
async function submitAttempt(attemptId, userId, { answers }) {
  return runInTransaction(async (transaction) => {
    const attempt = await findOpenAttempt(attemptId, userId, transaction);
    const attemptQuestions = await AttemptQuestion.findAll({ where: { attemptId }, transaction });
    const questionIds = new Set(attemptQuestions.map((row) => row.questionId));

    const alternatives = await Alternative.findAll({
      where: { id: answers.map((answer) => answer.alternativeId) },
      transaction,
    });
    const byId = new Map(alternatives.map((alternative) => [alternative.id, alternative]));

    const rows = answers.map(({ questionId, alternativeId }) => {
      const alternative = byId.get(alternativeId);
      if (!questionIds.has(questionId) || alternative?.questionId !== questionId) {
        throw invalidField('answers', 'Resposta Inválida.');
      }
      return { attemptId, questionId, alternativeId, isCorrect: alternative.isCorrect };
    });
    await AttemptAnswer.bulkCreate(rows, { transaction });

    const correctCount = rows.filter((row) => row.isCorrect).length;
    // Entregar uma prova salva (não um sorteio por disciplina) a leva ao topo dos recentes (RN-117)
    // A prova excluída durante a realização não volta aos recentes (RN-385)
    if (attempt.examId && (await Exam.count({ where: { id: attempt.examId }, transaction }))) {
      await recordAccess(userId, { examId: attempt.examId }, transaction);
    }
    await attempt.update(
      { status: ATTEMPT_STATUS.SUBMITTED, endedAt: new Date(), correctCount },
      { transaction },
    );
    const coinsEarned = await awardCoins({
      userId,
      amount: correctCount * COINS_PER_CORRECT_ANSWER,
      reason: COIN_REASONS.EXAM_CORRECT_ANSWERS,
      attemptId,
      transaction,
    });
    const { coins } = await User.findByPk(userId, { attributes: ['coins'], transaction });

    // Resultado do modal de entrega, com os mesmos números que o Relatório usa (RN-152, RN-190):
    // errada é a respondida que não acertou; em branco é a que não tem resposta (não conta como erro)
    return {
      attemptId,
      status: attempt.status,
      total: attemptQuestions.length,
      answered: rows.length,
      correctCount,
      wrongCount: rows.length - correctCount,
      blankCount: attemptQuestions.length - rows.length,
      coinsEarned,
      coins,
    };
  });
}

/** Sair sem entregar descarta as respostas e guarda só o tempo (RN-153, RN-159) */
async function abandonAttempt(attemptId, userId) {
  await runInTransaction(async (transaction) => {
    const attempt = await findOpenAttempt(attemptId, userId, transaction);
    await attempt.update({ status: ATTEMPT_STATUS.ABANDONED, endedAt: new Date() }, { transaction });
  });
}

module.exports = { startExamAttempt, startSubjectAttempt, submitAttempt, abandonAttempt };
