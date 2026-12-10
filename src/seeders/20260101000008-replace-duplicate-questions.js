// Questões repetidas (dez/2026). O mocks.json copiava as mesmas 21 questões em quase todas as provas
// (até 20 cópias de cada), e o Estudar por Disciplina sorteava várias cópias da mesma questão numa
// prova só. No mocks.json, cada cópia virou uma questão nova e inédita do mesmo conteúdo e da mesma
// dificuldade, com o campo `replaces` apontando para a cópia que ela substitui (a 1ª ocorrência de
// cada questão continua onde estava).
//
// Este seeder leva a troca para um banco que já tinha o seed antigo, sem perder o histórico:
//   npx sequelize-cli db:seed --seed 20260101000008-replace-duplicate-questions.js
// - a cópia é excluída com a mesma regra do app (deleteQuestion): a que já foi usada numa realização
//   fica no banco com deletedAt (as realizações e os Relatórios antigos continuam com ela) e a
//   posição dela passa a ser negativa (como faz o replaceAlternatives); a que nunca foi usada sai de
//   vez. Nos dois casos, a questão nova entra na mesma posição da prova;
// - é idempotente: questão nova que já existe é pulada, e num banco novo (seed já com as questões
//   novas) não faz nada. Cópia que o usuário já tinha excluído fica como está, sem substituta.
const { entranceExams, userExams } = require('./data/mocks.json');

/** Data no formato que o Sequelize grava no SQLite (ver o seeder de atividade) */
const sqliteDate = (date) => date.toISOString().replace('T', ' ').replace('Z', ' +00:00');

/** As questões novas do mocks.json, com a prova e a posição de cada uma */
function replacements() {
  return [...userExams, ...entranceExams].flatMap((exam) =>
    exam.questions
      .map((question, index) => ({ examId: exam.id, position: index + 1, question }))
      .filter(({ question }) => question.replaces),
  );
}

async function findOne(queryInterface, sql, replacements, transaction) {
  const [rows] = await queryInterface.sequelize.query(sql, { replacements, transaction });
  return rows[0] ?? null;
}

module.exports = {
  async up(queryInterface) {
    const now = sqliteDate(new Date());
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const { examId, question } of replacements()) {
        const exists = await findOne(queryInterface, 'SELECT id FROM questions WHERE id = ?', [question.id], transaction);
        if (exists) continue;
        const old = await findOne(
          queryInterface,
          'SELECT id, position, "deletedAt" FROM questions WHERE id = ? AND "examId" = ?',
          [question.replaces, examId],
          transaction,
        );
        if (!old || old.deletedAt !== null) continue;

        const used = await findOne(
          queryInterface,
          'SELECT 1 AS used FROM attempt_questions WHERE "questionId" = ? LIMIT 1',
          [old.id],
          transaction,
        );
        if (used) {
          const { lowest } = await findOne(
            queryInterface,
            'SELECT MIN(position) AS lowest FROM questions WHERE "examId" = ?',
            [examId],
            transaction,
          );
          await queryInterface.sequelize.query(
            'UPDATE questions SET "deletedAt" = ?, "updatedAt" = ?, position = ? WHERE id = ?',
            { replacements: [now, now, Math.min(lowest, 0) - 1, old.id], transaction },
          );
        } else {
          await queryInterface.bulkDelete('alternatives', { questionId: old.id }, { transaction });
          await queryInterface.bulkDelete('questions', { id: old.id }, { transaction });
        }
        await queryInterface.bulkInsert(
          'questions',
          [
            {
              id: question.id,
              examId,
              position: old.position,
              topicId: question.topicId,
              title: question.title,
              statement: question.statement,
              difficulty: question.difficulty.toUpperCase(),
              createdAt: now,
              updatedAt: now,
            },
          ],
          { transaction },
        );
        await queryInterface.bulkInsert(
          'alternatives',
          question.alternatives.map((alternative, position) => ({
            id: alternative.id,
            questionId: question.id,
            position,
            text: alternative.text,
            isCorrect: alternative.isCorrect,
            createdAt: now,
            updatedAt: now,
          })),
          { transaction },
        );
      }
    });
  },

  // Desfaz só o que dá para desfazer: a questão nova sem realizações sai e a cópia que ficou no banco
  // (a que já tinha sido usada) volta ao lugar. As cópias nunca usadas saíram de vez no up.
  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const { examId, position, question } of replacements()) {
        const used = await findOne(
          queryInterface,
          'SELECT 1 AS used FROM attempt_questions WHERE "questionId" = ? LIMIT 1',
          [question.id],
          transaction,
        );
        const old = await findOne(
          queryInterface,
          'SELECT id, "deletedAt" FROM questions WHERE id = ? AND "examId" = ?',
          [question.replaces, examId],
          transaction,
        );
        if (used || !old || old.deletedAt === null) continue;
        await queryInterface.bulkDelete('alternatives', { questionId: question.id }, { transaction });
        await queryInterface.bulkDelete('questions', { id: question.id }, { transaction });
        await queryInterface.sequelize.query(
          'UPDATE questions SET "deletedAt" = NULL, position = ? WHERE id = ?',
          { replacements: [position, old.id], transaction },
        );
      }
    });
  },
};
