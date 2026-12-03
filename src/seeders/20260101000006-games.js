// Conteúdo dos jogos: a cópia das listas do front (constants/mockSpellingWords.ts e
// constants/mockWordSearchQuestions.ts), com as mesmas regras de lá (docs/JOGOS.md do front).
const { spellingWords, wordSearchQuestions } = require('./data/games.json');

module.exports = {
  async up(queryInterface) {
    const now = new Date();
    const timestamps = { createdAt: now, updatedAt: now };
    await queryInterface.bulkInsert(
      'spelling_words',
      spellingWords.map(({ wrong: [firstWrong, secondWrong], ...word }) => ({
        ...word,
        firstWrong,
        secondWrong,
        ...timestamps,
      })),
    );
    await queryInterface.bulkInsert(
      'word_search_questions',
      wordSearchQuestions.map((question) => ({ ...question, ...timestamps })),
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('word_search_questions', null, {});
    await queryInterface.bulkDelete('spelling_words', null, {});
  },
};
