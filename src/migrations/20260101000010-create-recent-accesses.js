module.exports = {
  async up(queryInterface) {
    // SQL direto porque o createTable do Sequelize não aceita CHECK
    await queryInterface.sequelize.query(`
      CREATE TABLE recent_accesses (
        id VARCHAR(255) PRIMARY KEY,
        userId VARCHAR(255) NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        deckId VARCHAR(255) REFERENCES decks (id) ON DELETE CASCADE,
        examId VARCHAR(255) REFERENCES exams (id) ON DELETE CASCADE,
        accessedAt DATETIME NOT NULL,
        CONSTRAINT recent_accesses_one_target CHECK ((deckId IS NULL) <> (examId IS NULL))
      )
    `);
    await queryInterface.addIndex('recent_accesses', ['userId', 'deckId'], { unique: true });
    await queryInterface.addIndex('recent_accesses', ['userId', 'examId'], { unique: true });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('recent_accesses');
  },
};
