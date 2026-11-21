const { Op } = require('sequelize');
const { Exam, Flashcard, Deck, Question, Subject, Topic } = require('../models');
const { conflict, notFound } = require('../utils/httpError');
const { normalizeSearch } = require('../utils/normalizeSearch');

const serializeNamed = ({ id, name }) => ({ id, name });

const searchWhere = (search) =>
  search?.trim() ? { normalizedName: { [Op.substring]: normalizeSearch(search) } } : {};

/** Provas de onde saem as questões do usuário: as de vestibular e as dele */
const visibleExamWhere = (userId) => ({ [Op.or]: [{ ownerId: null }, { ownerId: userId }] });

async function listSubjects(search) {
  const subjects = await Subject.findAll({ where: searchWhere(search), order: [['normalizedName', 'ASC']] });
  return subjects.map(serializeNamed);
}

async function createSubject(name, userId) {
  const normalizedName = normalizeSearch(name);
  if (await Subject.findOne({ where: { normalizedName } })) {
    throw conflict('Dados já cadastrados.', { name: 'Essa Disciplina Já Existe.' });
  }
  return serializeNamed(await Subject.create({ name, normalizedName, createdById: userId }));
}

async function findSubject(subjectId) {
  const subject = await Subject.findByPk(subjectId);
  if (!subject) {
    throw notFound('Disciplina Não Encontrada.');
  }
  return subject;
}

async function listTopics(subjectId, search) {
  await findSubject(subjectId);
  const topics = await Topic.findAll({
    where: { subjectId, ...searchWhere(search) },
    order: [['normalizedName', 'ASC']],
  });
  return topics.map(serializeNamed);
}

async function createTopic(subjectId, name) {
  await findSubject(subjectId);
  const normalizedName = normalizeSearch(name);
  if (await Topic.findOne({ where: { subjectId, normalizedName } })) {
    throw conflict('Dados já cadastrados.', { name: 'Esse Conteúdo Já Existe.' });
  }
  return serializeNamed(await Topic.create({ subjectId, name, normalizedName }));
}

const byName = (a, b) => a.name.localeCompare(b.name, 'pt-BR');

/** Agrupa as linhas por disciplina e conteúdo, sem repetir e em ordem alfabética */
function groupBySubject(rows, describeTopic = () => ({})) {
  const subjects = new Map();
  for (const { Topic: topic } of rows) {
    const { id, name } = topic.Subject;
    if (!subjects.has(id)) {
      subjects.set(id, { id, name, topics: new Map() });
    }
    subjects.get(id).topics.set(topic.id, { id: topic.id, name: topic.name, ...describeTopic(topic.id) });
  }
  return [...subjects.values()]
    .map((subject) => ({ ...subject, topics: [...subject.topics.values()].sort(byName) }))
    .sort(byName);
}

const topicInclude = { model: Topic, attributes: ['id', 'name'], include: [{ model: Subject, attributes: ['id', 'name'] }] };

/** Disciplinas e conteúdos com cards nos decks do usuário (RN-079) */
async function listStudySubjects(userId) {
  const cards = await Flashcard.findAll({
    attributes: ['id', 'topicId'],
    include: [{ model: Deck, attributes: [], required: true, where: { userId } }, topicInclude],
  });
  return groupBySubject(cards);
}

/**
 * Disciplinas e conteúdos com questões que o usuário pode sortear: as de vestibular e as dele
 * (RN-250, decisão do grupo). Cada conteúdo traz as dificuldades disponíveis.
 */
async function listExamStudySubjects(userId) {
  const questions = await Question.findAll({
    attributes: ['id', 'topicId', 'difficulty'],
    include: [
      { model: Exam, attributes: [], required: true, where: visibleExamWhere(userId) },
      topicInclude,
    ],
  });
  const difficulties = new Map();
  for (const question of questions) {
    if (!difficulties.has(question.topicId)) {
      difficulties.set(question.topicId, new Set());
    }
    difficulties.get(question.topicId).add(question.difficulty);
  }
  return groupBySubject(questions, (topicId) => ({ difficulties: [...difficulties.get(topicId)] }));
}

module.exports = {
  listSubjects,
  createSubject,
  findSubject,
  listTopics,
  createTopic,
  listStudySubjects,
  listExamStudySubjects,
  visibleExamWhere,
};
