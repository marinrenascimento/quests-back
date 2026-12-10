// O seeder que troca as questões copiadas, num banco que ainda tem o seed antigo. O SQL dele põe os
// nomes das colunas entre aspas, para rodar também no PostgreSQL; aqui ele roda de verdade no SQLite.
const fs = require('fs');
const path = require('path');
const { Sequelize } = require('sequelize');
const { closeDb, migrate } = require('../helpers/db');
const { AttemptQuestion, ExamAttempt, Question, sequelize } = require('../../src/models');
const { entranceExams, userExams } = require('../../src/seeders/data/mocks.json');

const SEEDERS = path.join(__dirname, '..', '..', 'src', 'seeders');
const REPLACE = '20260101000008-replace-duplicate-questions.js';
const run = (file) => require(path.join(SEEDERS, file)).up(sequelize.getQueryInterface(), Sequelize);

const replacements = [...userExams, ...entranceExams].flatMap((exam) =>
  exam.questions
    .map((question, index) => ({ examId: exam.id, position: index + 1, question }))
    .filter(({ question }) => question.replaces),
);

/** Volta a questão nova para a cópia antiga, como estava no seed antigo */
async function restoreOldCopy({ examId, position, question }) {
  await Question.destroy({ where: { id: question.id }, force: true });
  await Question.create({
    id: question.replaces,
    examId,
    position,
    topicId: question.topicId,
    title: question.title,
    statement: `Cópia antiga de ${question.id}`,
    difficulty: question.difficulty.toUpperCase(),
  });
}

describe('seed: troca das questões copiadas num banco antigo', () => {
  const [used, unused] = replacements;

  beforeAll(async () => {
    await migrate();
    for (const file of fs.readdirSync(SEEDERS).filter((name) => name.endsWith('.js')).sort()) {
      if (file !== REPLACE) await run(file);
    }
    await restoreOldCopy(used);
    await restoreOldCopy(unused);
    const attempt = await ExamAttempt.create({
      userId: 'user-eloria',
      examId: used.examId,
      title: 'Prova antiga',
      status: 'SUBMITTED',
      startedAt: new Date(),
    });
    await AttemptQuestion.create({ attemptId: attempt.id, questionId: used.question.replaces, position: 1 });
    await run(REPLACE);
  });
  afterAll(closeDb);

  it('a cópia já realizada fica com deletedAt e libera a posição para a questão nova', async () => {
    const old = await Question.findByPk(used.question.replaces, { paranoid: false });
    expect(old.deletedAt).not.toBeNull();
    expect(old.position).toBeLessThan(0);
    const fresh = await Question.findByPk(used.question.id);
    expect(fresh).toMatchObject({ examId: used.examId, position: used.position, deletedAt: null });
  });

  it('a cópia nunca realizada sai de vez', async () => {
    expect(await Question.findByPk(unused.question.replaces, { paranoid: false })).toBeNull();
    expect(await Question.findByPk(unused.question.id)).toMatchObject({ position: unused.position });
  });
});
