const changes = require('./data/cardBacks.json');

/**
 * Verso do card com até 70 caracteres (RN-366). O seed antigo tinha versos maiores; este seeder
 * troca, num banco que já tinha o seed, o verso de cada card do seed pelo texto curto de
 * `data/cardBacks.json` (o mesmo que está agora em `data/mocks.json`). Só muda o card que ainda está
 * com o texto antigo: um verso que o usuário já editou fica como está. Num banco novo não faz nada.
 */
module.exports = {
  async up(queryInterface) {
    for (const { id, from, to } of changes) {
      await queryInterface.bulkUpdate('flashcards', { back: to }, { id, back: from });
    }
  },

  async down(queryInterface) {
    for (const { id, from, to } of changes) {
      await queryInterface.bulkUpdate('flashcards', { back: from }, { id, back: to });
    }
  },
};
