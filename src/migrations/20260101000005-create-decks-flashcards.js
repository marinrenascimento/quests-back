module.exports = {
  async up(queryInterface, Sequelize) {
    const timestamps = {
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
    };
    await queryInterface.createTable('decks', {
      id: { type: Sequelize.STRING, primaryKey: true },
      userId: {
        type: Sequelize.STRING,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
      },
      title: { type: Sequelize.STRING, allowNull: false },
      description: Sequelize.TEXT,
      ...timestamps,
    });
    await queryInterface.addIndex('decks', ['userId', 'createdAt']);

    await queryInterface.createTable('flashcards', {
      id: { type: Sequelize.STRING, primaryKey: true },
      deckId: {
        type: Sequelize.STRING,
        allowNull: false,
        references: { model: 'decks', key: 'id' },
        onDelete: 'CASCADE',
      },
      topicId: {
        type: Sequelize.STRING,
        allowNull: false,
        references: { model: 'topics', key: 'id' },
      },
      front: { type: Sequelize.TEXT, allowNull: false },
      back: { type: Sequelize.TEXT, allowNull: false },
      position: { type: Sequelize.INTEGER, allowNull: false },
      difficulty: Sequelize.STRING,
      lastReviewedAt: Sequelize.DATE,
      ...timestamps,
    });
    await queryInterface.addIndex('flashcards', ['deckId', 'position'], { unique: true });
    await queryInterface.addIndex('flashcards', ['topicId']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('flashcards');
    await queryInterface.dropTable('decks');
  },
};
