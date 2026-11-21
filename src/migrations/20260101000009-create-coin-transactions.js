module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('coin_transactions', {
      id: { type: Sequelize.STRING, primaryKey: true },
      userId: {
        type: Sequelize.STRING,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
      },
      amount: { type: Sequelize.INTEGER, allowNull: false },
      reason: { type: Sequelize.STRING, allowNull: false },
      reviewSessionId: {
        type: Sequelize.STRING,
        references: { model: 'review_sessions', key: 'id' },
        onDelete: 'SET NULL',
      },
      attemptId: {
        type: Sequelize.STRING,
        references: { model: 'exam_attempts', key: 'id' },
        onDelete: 'SET NULL',
      },
      createdAt: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('coin_transactions', ['userId', 'createdAt']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('coin_transactions');
  },
};
