const { Sequelize } = require('sequelize');
const { Alternative, AttemptQuestion, Exam, Question, RecentAccess, Subject, Topic } = require('../models');
const { conflict, forbidden, invalidField, notFound } = require('../utils/httpError');
const { runInTransaction } = require('../utils/transaction');
const { paginate } = require('../utils/pagination');
const { statementKey } = require('../utils/normalizeSearch');
const { visibleExamWhere } = require('./subjectService');

const EXAM_NOT_FOUND = 'Prova Não Encontrada';
const QUESTION_NOT_FOUND = 'Questão Não Encontrada';
const LOCKED_EXAM = 'Provas de Vestibular Não Podem Ser Alteradas';
const LAST_QUESTION = 'A Prova Precisa de Pelo Menos 1 Questão.';
const REPEATED_QUESTION = 'Essa Questão Já Está na Prova.';
const NOT_EXAM_OWNER = 'Só Quem Criou a Prova Pode Alterá-la.';

const questionInclude = [
  { model: Topic, include: [Subject] },
  { model: Alternative },
];
const questionOrder = [
  ['position', 'ASC'],
  [Alternative, 'position', 'ASC'],
];
// Aspas duplas e CAST valem no SQLite e no PostgreSQL (ver cardsCount, em deckService)
const questionsCount = [
  Sequelize.literal(
    '(SELECT CAST(COUNT(*) AS INTEGER) FROM questions AS q WHERE q."examId" = "Exam"."id" AND q."deletedAt" IS NULL)',
  ),
  'questionsCount',
];

const serializeExam = (exam) => ({
  id: exam.id,
  title: exam.title,
  origin: exam.ownerId ? 'usuario' : 'vestibular',
  ...(exam.ownerId ? {} : { entranceExam: { name: exam.institution, year: exam.year } }),
  questionsCount: exam.get('questionsCount'),
});

const serializeLabels = (question) => ({
  subject: { id: question.Topic.Subject.id, name: question.Topic.Subject.name },
  topic: { id: question.Topic.id, name: question.Topic.name },
});

/** Item da grade de Questões da Prova: o enunciado fica no Visualizar (RN-138) */
const serializeQuestionSummary = (question) => ({
  id: question.id,
  title: question.title,
  difficulty: question.difficulty,
  ...serializeLabels(question),
});

/** Questão completa, COM o gabarito: só para Visualizar e Editar, nunca para a realização (RN-244) */
const serializeQuestion = (question, alternatives = question.Alternatives) => ({
  ...serializeQuestionSummary(question),
  statement: question.statement,
  alternatives: alternatives.map((alternative) => ({
    id: alternative.id,
    text: alternative.text,
    isCorrect: alternative.isCorrect,
  })),
});

/** A prova do usuário ou de vestibular. A de outro usuário responde 404, para não revelar que existe. */
async function findVisibleExam(examId, userId, options = {}) {
  const exam = await Exam.findOne({
    where: { id: examId, ...visibleExamWhere(userId) },
    attributes: { include: [questionsCount] },
    ...options,
  });
  if (!exam) {
    throw notFound(EXAM_NOT_FOUND);
  }
  return exam;
}

/** Só a prova do próprio usuário pode ser alterada (RN-247, RN-258) */
async function findEditableExam(examId, userId, options = {}) {
  const exam = await findVisibleExam(examId, userId, options);
  if (!exam.ownerId) {
    throw forbidden(LOCKED_EXAM, 'EXAM_LOCKED');
  }
  return exam;
}

/**
 * Editar e excluir a prova: a que não existe (ou já foi excluída) responde 404; a de vestibular e a de
 * outro usuário, 403 (RN-384). As outras rotas de prova continuam respondendo 404 para a de outro usuário.
 */
async function findExamForChange(examId, userId, transaction) {
  const exam = await Exam.findByPk(examId, { transaction });
  if (!exam) {
    throw notFound(EXAM_NOT_FOUND);
  }
  if (!exam.ownerId) {
    throw forbidden(LOCKED_EXAM, 'EXAM_LOCKED');
  }
  if (exam.ownerId !== userId) {
    throw forbidden(NOT_EXAM_OWNER, 'NOT_OWNER');
  }
  return exam;
}

async function findQuestion(examId, questionId, options = {}) {
  const question = await Question.findOne({
    where: { id: questionId, examId },
    include: questionInclude,
    order: [[Alternative, 'position', 'ASC']],
    ...options,
  });
  if (!question) {
    throw notFound(QUESTION_NOT_FOUND);
  }
  return question;
}

async function createQuestionRow(examId, position, { alternatives, ...values }, transaction) {
  if (!(await Topic.count({ where: { id: values.topicId }, transaction }))) {
    throw invalidField('topicId', 'Conteúdo Não Encontrado.');
  }
  const question = await Question.create({ ...values, examId, position }, { transaction });
  await Alternative.bulkCreate(
    alternatives.map(({ text, isCorrect }, index) => ({
      questionId: question.id,
      position: index,
      text,
      isCorrect,
    })),
    { transaction },
  );
  return question;
}

/**
 * Uma prova não tem duas questões com o mesmo enunciado (sem contar maiúsculas, acentos e espaços).
 * `exceptId`: a própria questão, na edição.
 */
async function assertNewStatement(examId, statement, { exceptId, transaction } = {}) {
  const key = statementKey(statement);
  const others = await Question.findAll({ attributes: ['id', 'statement'], where: { examId }, transaction });
  if (others.some((question) => question.id !== exceptId && statementKey(question.statement) === key)) {
    throw conflict(REPEATED_QUESTION, undefined, 'REPEATED_QUESTION');
  }
}

async function listMyExams(userId, { cursor, limit }) {
  const { items, nextCursor } = await paginate(Exam, {
    where: { ownerId: userId },
    attributes: { include: [questionsCount] },
    orderBy: 'createdAt',
    direction: 'DESC',
    cursor,
    limit,
  });
  return { items: items.map(serializeExam), nextCursor };
}

async function listEntranceExams({ cursor, limit }) {
  const { items, nextCursor } = await paginate(Exam, {
    where: { ownerId: null },
    attributes: { include: [questionsCount] },
    orderBy: 'createdAt',
    direction: 'DESC',
    cursor,
    limit,
  });
  return { items: items.map(serializeExam), nextCursor };
}

/** Cria a prova com as questões adicionadas, numa transação só (RN-231) */
async function createExam(userId, { title, questions }) {
  const keys = questions.map((question) => statementKey(question.statement));
  if (new Set(keys).size !== keys.length) {
    throw conflict(REPEATED_QUESTION, undefined, 'REPEATED_QUESTION');
  }
  const examId = await runInTransaction(async (transaction) => {
    const exam = await Exam.create({ title, ownerId: userId }, { transaction });
    for (const [index, question] of questions.entries()) {
      await createQuestionRow(exam.id, index + 1, question, transaction);
    }
    return exam.id;
  });
  return serializeExam(await findVisibleExam(examId, userId));
}

async function getExam(examId, userId) {
  return serializeExam(await findVisibleExam(examId, userId));
}

/** Edita o nome da prova, com a validação do cadastro; as questões não mudam (RN-382) */
async function updateExam(examId, userId, { title }) {
  await runInTransaction(async (transaction) => {
    const exam = await findExamForChange(examId, userId, transaction);
    await exam.update({ title }, { transaction });
  });
  return serializeExam(await findVisibleExam(examId, userId));
}

/**
 * Exclui a prova (RN-383, RN-385). As questões são só desta prova: nenhuma outra prova perde questões.
 * A questão nunca realizada sai de vez, com as alternativas. A já realizada (nesta prova ou num
 * Estudar por Disciplina) fica no banco com deletedAt, como na exclusão de uma questão (RN-246), e
 * a prova também, para o histórico e os Relatórios não mudarem: apagar a linha da prova apagaria as
 * questões em cascata. Nos dois casos a prova some das listas, dos acessos recentes e dos sorteios.
 */
async function deleteExam(examId, userId) {
  await runInTransaction(async (transaction) => {
    const exam = await findExamForChange(examId, userId, transaction);
    const questions = await Question.findAll({ attributes: ['id'], where: { examId }, transaction });
    const ids = questions.map((question) => question.id);
    const usedIds = new Set(
      (
        await AttemptQuestion.findAll({
          attributes: ['questionId'],
          where: { questionId: ids },
          transaction,
        })
      ).map((row) => row.questionId),
    );
    const unusedIds = ids.filter((id) => !usedIds.has(id));
    if (unusedIds.length) {
      await Question.destroy({ where: { id: unusedIds }, force: true, transaction });
    }
    if (usedIds.size === 0) {
      await exam.destroy({ force: true, transaction });
      return;
    }
    await Question.destroy({ where: { id: [...usedIds] }, transaction });
    await RecentAccess.destroy({ where: { examId }, transaction });
    await exam.destroy({ transaction });
  });
}

/**
 * Questões da prova. Com `details`, cada uma vem completa (enunciado e alternativas com o gabarito),
 * como no Visualizar: o app carrega as questões das provas do usuário de uma vez, sem uma
 * requisição por questão. As alternativas da página vêm numa consulta só, fora da paginação.
 */
async function listQuestions(examId, userId, { cursor, limit, details = false }) {
  await findVisibleExam(examId, userId);
  const { items, nextCursor } = await paginate(Question, {
    where: { examId },
    include: [{ model: Topic, include: [Subject] }],
    orderBy: 'position',
    cursor,
    limit,
  });
  if (!details) {
    return { items: items.map(serializeQuestionSummary), nextCursor };
  }
  const alternatives = await Alternative.findAll({
    where: { questionId: items.map((question) => question.id) },
    order: [['position', 'ASC']],
  });
  const byQuestion = new Map(items.map((question) => [question.id, []]));
  for (const alternative of alternatives) {
    byQuestion.get(alternative.questionId).push(alternative);
  }
  return {
    items: items.map((question) => serializeQuestion(question, byQuestion.get(question.id))),
    nextCursor,
  };
}

async function getQuestion(examId, questionId, userId) {
  await findVisibleExam(examId, userId);
  return serializeQuestion(await findQuestion(examId, questionId));
}

/** Adiciona no fim da prova. A posição conta as excluídas, que continuam no banco (RN-235 a RN-242). */
async function addQuestion(examId, userId, values) {
  const questionId = await runInTransaction(async (transaction) => {
    await findEditableExam(examId, userId, { transaction });
    await assertNewStatement(examId, values.statement, { transaction });
    const lastPosition =
      (await Question.max('position', { where: { examId }, paranoid: false, transaction })) ?? 0;
    const question = await createQuestionRow(examId, lastPosition + 1, values, transaction);
    return question.id;
  });
  return serializeQuestion(await findQuestion(examId, questionId));
}

/**
 * Atualiza as alternativas mantendo os ids das que continuam, para as respostas antigas não perderem
 * a referência. As posições e a correta são liberadas antes, por causa dos índices únicos.
 */
async function replaceAlternatives(questionId, alternatives, transaction) {
  const existing = await Alternative.findAll({ where: { questionId }, transaction });
  const existingIds = new Set(existing.map((alternative) => alternative.id));
  const keptIds = new Set(alternatives.map((alternative) => alternative.id).filter(Boolean));

  if ([...keptIds].some((id) => !existingIds.has(id))) {
    throw invalidField('alternatives', 'Alternativa Não Encontrada.');
  }

  for (const [index, alternative] of existing.entries()) {
    if (keptIds.has(alternative.id)) {
      await alternative.update({ position: -(index + 1), isCorrect: false }, { transaction });
    } else {
      await alternative.destroy({ transaction });
    }
  }
  for (const [index, { id, text, isCorrect }] of alternatives.entries()) {
    if (id) {
      await Alternative.update(
        { text, isCorrect, position: index },
        { where: { id }, transaction },
      );
    } else {
      await Alternative.create({ questionId, text, isCorrect, position: index }, { transaction });
    }
  }
}

/** Mantém a posição da questão (RN-245) */
async function updateQuestion(examId, questionId, userId, { alternatives, ...values }) {
  await runInTransaction(async (transaction) => {
    await findEditableExam(examId, userId, { transaction });
    const question = await findQuestion(examId, questionId, { transaction });
    if (values.statement !== undefined) {
      await assertNewStatement(examId, values.statement, { exceptId: questionId, transaction });
    }
    if (values.topicId && !(await Topic.count({ where: { id: values.topicId }, transaction }))) {
      throw invalidField('topicId', 'Conteúdo Não Encontrado.');
    }
    await question.update(values, { transaction });
    if (alternatives) {
      await replaceAlternatives(questionId, alternatives, transaction);
    }
  });
  return serializeQuestion(await findQuestion(examId, questionId));
}

/**
 * A prova não fica sem questões (RN-259). A questão já usada numa realização fica no banco (deletedAt),
 * para os Relatórios não mudarem. A que nunca foi usada sai de vez.
 */
async function deleteQuestion(examId, questionId, userId) {
  await runInTransaction(async (transaction) => {
    await findEditableExam(examId, userId, { transaction });
    const question = await findQuestion(examId, questionId, { transaction });
    if ((await Question.count({ where: { examId }, transaction })) <= 1) {
      throw conflict(LAST_QUESTION, undefined, 'LAST_QUESTION');
    }
    const used = await AttemptQuestion.count({ where: { questionId }, transaction });
    await question.destroy({ force: used === 0, transaction });
  });
}

module.exports = {
  questionsCount,
  listMyExams,
  listEntranceExams,
  createExam,
  getExam,
  updateExam,
  deleteExam,
  findVisibleExam,
  listQuestions,
  getQuestion,
  addQuestion,
  updateQuestion,
  deleteQuestion,
  questionInclude,
  questionOrder,
  serializeLabels,
};
