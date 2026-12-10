const fs = require('fs');
const path = require('path');
const { Sequelize } = require('sequelize');
const request = require('supertest');
const app = require('../../src/app');
const { sequelize, Subject, Topic } = require('../../src/models');
const { normalizeSearch } = require('../../src/utils/normalizeSearch');

const MIGRATIONS = path.join(__dirname, '..', '..', 'src', 'migrations');

/** Cria o banco com as migrations de verdade, as mesmas do npm run db:migrate */
async function migrate() {
  const queryInterface = sequelize.getQueryInterface();
  for (const file of fs.readdirSync(MIGRATIONS).sort()) {
    await require(path.join(MIGRATIONS, file)).up(queryInterface, Sequelize);
  }
}

async function closeDb() {
  await sequelize.close();
  fs.rmSync(process.env.DB_STORAGE, { force: true });
}

const api = () => request(app);

/**
 * Usuário no formato do cadastro (RN-011): de 5 a 15 caracteres, só letras, números e "_". Os nomes
 * curtos dos testes ganham zeros no fim ("bob" vira "bob00") e o hífen vira "_".
 */
const toUsername = (label) => label.replace(/[^A-Za-z0-9_]/g, '_').padEnd(5, '0').slice(0, 15);

/** Cria um usuário e devolve o token, os dados e um cliente que manda o token em toda requisição */
async function createUser(label, { password = 'Senha1234' } = {}) {
  const username = toUsername(label);
  await api()
    .post('/auth/register')
    .send({ name: label, username, email: `${label}@teste.com`, password })
    .expect(201);
  const { body } = await api().post('/auth/login').send({ username, password }).expect(200);
  const header = `Bearer ${body.accessToken}`;
  const client = {};
  for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
    client[method] = (url) => api()[method](url).set('Authorization', header);
  }
  return { token: body.accessToken, user: body.user, client };
}

async function createTopic(subjectName = 'História', topicName = 'Guerra Fria') {
  const [subject] = await Subject.findOrCreate({
    where: { normalizedName: normalizeSearch(subjectName) },
    defaults: { name: subjectName },
  });
  const [topic] = await Topic.findOrCreate({
    where: { subjectId: subject.id, normalizedName: normalizeSearch(topicName) },
    defaults: { name: topicName },
  });
  return { subject, topic };
}

let statementSequence = 0;

/**
 * Questão válida: a alternativa `correct` é o gabarito. Cada chamada tem um enunciado diferente, porque
 * uma prova não aceita duas questões com o mesmo enunciado.
 */
const questionData = (topicId, overrides = {}, correct = 0) => ({
  topicId,
  title: 'Questão de teste',
  statement: `Enunciado da questão ${(statementSequence += 1)}`,
  difficulty: 'FACIL',
  alternatives: ['A', 'B', 'C'].map((text, index) => ({ text, isCorrect: index === correct })),
  ...overrides,
});

module.exports = { migrate, closeDb, api, createUser, createTopic, questionData };
