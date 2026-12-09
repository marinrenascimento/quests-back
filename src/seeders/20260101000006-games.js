// Conteúdo dos jogos (docs/JOGOS.md do app): os exercícios do Elfo Matemático, as palavras do Goblin
// Ortográfico e as perguntas do Mago da Ciência, todos em data/games.json.
//
// Só insere o que ainda não está no banco (pelo id). Assim, depois de acrescentar itens no
// games.json, um banco que já tem o seed recebe só os novos, sem apagar nada:
//   npx sequelize-cli db:seed --seed 20260101000006-games.js
const { mathExercises, spellingWords, wordSearchQuestions } = require('./data/games.json');

/** Insere as linhas cujo id ainda não existe na tabela */
async function insertMissing(queryInterface, table, rows) {
  const [existing] = await queryInterface.sequelize.query(`SELECT id FROM ${table}`);
  const ids = new Set(existing.map((row) => row.id));
  const missing = rows.filter((row) => !ids.has(row.id));
  if (missing.length > 0) {
    await queryInterface.bulkInsert(table, missing);
  }
}

module.exports = {
  async up(queryInterface) {
    const now = new Date();
    const timestamps = { createdAt: now, updatedAt: now };
    await insertMissing(
      queryInterface,
      'math_exercises',
      mathExercises.map((exercise) => ({ ...exercise, ...timestamps })),
    );
    await insertMissing(
      queryInterface,
      'spelling_words',
      spellingWords.map(({ wrong: [firstWrong, secondWrong], ...word }) => ({
        ...word,
        firstWrong,
        secondWrong,
        ...timestamps,
      })),
    );
    await insertMissing(
      queryInterface,
      'word_search_questions',
      wordSearchQuestions.map((question) => ({ ...question, ...timestamps })),
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('word_search_questions', null, {});
    await queryInterface.bulkDelete('spelling_words', null, {});
    await queryInterface.bulkDelete('math_exercises', null, {});
  },
};
