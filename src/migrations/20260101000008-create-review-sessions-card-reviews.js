module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('review_sessions', {
      id: { type: Sequelize.STRING, primaryKey: true },
      userId: {
        type: Sequelize.STRING,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
      },
      deckId: {
        type: Sequelize.STRING,
        references: { model: 'decks', key: 'id' },
        onDelete: 'SET NULL',
      },
      subjectId: {
        type: Sequelize.STRING,
        references: { model: 'subjects', key: 'id' },
        onDelete: 'SET NULL',
      },
      topicId: {
        type: Sequelize.STRING,
        references: { model: 'topics', key: 'id' },
        onDelete: 'SET NULL',
      },
      startedAt: { type: Sequelize.DATE, allowNull: false },
      endedAt: Sequelize.DATE,
      completed: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('review_sessions', ['userId', 'endedAt']);

    await queryInterface.createTable('card_reviews', {
      id: { type: Sequelize.STRING, primaryKey: true },
      sessionId: {
        type: Sequelize.STRING,
        allowNull: false,
        references: { model: 'review_sessions', key: 'id' },
        onDelete: 'CASCADE',
      },
      flashcardId: {
        type: Sequelize.STRING,
        allowNull: false,
        references: { model: 'flashcards', key: 'id' },
        onDelete: 'CASCADE',
      },
      difficulty: { type: Sequelize.STRING, allowNull: false },
      reviewedAt: { type: Sequelize.DATE, allowNull: false },
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('card_reviews');
    await queryInterface.dropTable('review_sessions');
  },
};
