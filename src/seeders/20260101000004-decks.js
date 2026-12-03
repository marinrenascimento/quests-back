const { decks } = require('./data/mocks.json');
const { DECK_OWNERS, ownerOf } = require('./data/seedUsers');

const MINUTE = 60000;

module.exports = {
  async up(queryInterface) {
    const base = Date.now();
    // Meus Decks mostra os mais novos primeiro: o primeiro do mock fica com a data mais recente
    await queryInterface.bulkInsert(
      'decks',
      decks.map((deck, index) => {
        const date = new Date(base - index * MINUTE);
        return {
          id: deck.id,
          // Cada usuário do seed fica com os decks do mock da área dele (seedUsers.js)
          userId: ownerOf(DECK_OWNERS, deck.id),
          title: deck.title,
          description: deck.description,
          createdAt: date,
          updatedAt: date,
        };
      }),
    );
    const now = new Date(base);
    await queryInterface.bulkInsert(
      'flashcards',
      decks.flatMap((deck) =>
        deck.cards.map((card, index) => ({
          id: card.id,
          deckId: deck.id,
          topicId: card.topicId,
          front: card.front,
          back: card.back,
          position: index + 1,
          createdAt: now,
          updatedAt: now,
        })),
      ),
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('decks', { id: decks.map((deck) => deck.id) }, {});
  },
};
