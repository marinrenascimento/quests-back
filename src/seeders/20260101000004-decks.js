const { decks } = require('./data/mocks.json');

const OWNER_ID = 'user-cavaleiro';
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
          userId: OWNER_ID,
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
    await queryInterface.bulkDelete('decks', { userId: OWNER_ID }, {});
  },
};
