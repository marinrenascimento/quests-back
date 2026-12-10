// Exceção à regra de não editar migration já rodada (deploy no Neon, dez/2026): o SQL do SQLite é o
// mesmo de antes. O PostgreSQL não tem DATETIME e guardaria os nomes sem aspas em minúsculas
// (userid), que o model não encontraria.
const POSTGRES_TABLE = `
      CREATE TABLE recent_accesses (
        id VARCHAR(255) PRIMARY KEY,
        "userId" VARCHAR(255) NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        "deckId" VARCHAR(255) REFERENCES decks (id) ON DELETE CASCADE,
        "examId" VARCHAR(255) REFERENCES exams (id) ON DELETE CASCADE,
        "accessedAt" TIMESTAMP WITH TIME ZONE NOT NULL,
        CONSTRAINT recent_accesses_one_target CHECK (("deckId" IS NULL) <> ("examId" IS NULL))
      )
    `;

module.exports = {
  async up(queryInterface) {
    if (queryInterface.sequelize.getDialect() === 'postgres') {
      await queryInterface.sequelize.query(POSTGRES_TABLE);
    } else {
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
    }
    await queryInterface.addIndex('recent_accesses', ['userId', 'deckId'], { unique: true });
    await queryInterface.addIndex('recent_accesses', ['userId', 'examId'], { unique: true });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('recent_accesses');
  },
};
