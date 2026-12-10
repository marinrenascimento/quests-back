module.exports = {
  async up(queryInterface, Sequelize) {
    const timestamps = {
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
    };
    await queryInterface.createTable('exams', {
      id: { type: Sequelize.STRING, primaryKey: true },
      ownerId: {
        type: Sequelize.STRING,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
      },
      title: { type: Sequelize.STRING, allowNull: false },
      institution: Sequelize.STRING,
      year: Sequelize.INTEGER,
      ...timestamps,
    });
    await queryInterface.addIndex('exams', ['ownerId', 'createdAt']);

    await queryInterface.createTable('questions', {
      id: { type: Sequelize.STRING, primaryKey: true },
      examId: {
        type: Sequelize.STRING,
        allowNull: false,
        references: { model: 'exams', key: 'id' },
        onDelete: 'CASCADE',
      },
      position: { type: Sequelize.INTEGER, allowNull: false },
      topicId: {
        type: Sequelize.STRING,
        allowNull: false,
        references: { model: 'topics', key: 'id' },
      },
      title: { type: Sequelize.STRING, allowNull: false },
      statement: { type: Sequelize.TEXT, allowNull: false },
      difficulty: { type: Sequelize.STRING, allowNull: false },
      deletedAt: Sequelize.DATE,
      ...timestamps,
    });
    await queryInterface.addIndex('questions', ['examId', 'position'], { unique: true });
    await queryInterface.addIndex('questions', ['topicId']);

    await queryInterface.createTable('alternatives', {
      id: { type: Sequelize.STRING, primaryKey: true },
      questionId: {
        type: Sequelize.STRING,
        allowNull: false,
        references: { model: 'questions', key: 'id' },
        onDelete: 'CASCADE',
      },
      position: { type: Sequelize.INTEGER, allowNull: false },
      text: { type: Sequelize.TEXT, allowNull: false },
      isCorrect: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      ...timestamps,
    });
    await queryInterface.addIndex('alternatives', ['questionId', 'position'], { unique: true });
    // Índice parcial: no máximo uma alternativa correta por questão, garantido pelo banco (RN-238).
    // Exceção à regra de não editar migration já rodada (deploy no Neon, dez/2026): o SQL do SQLite é
    // o mesmo de antes; o PostgreSQL precisa dos nomes entre aspas e não compara booleano com 1.
    await queryInterface.sequelize.query(
      queryInterface.sequelize.getDialect() === 'postgres'
        ? 'CREATE UNIQUE INDEX alternatives_one_correct ON alternatives ("questionId") WHERE "isCorrect"'
        : 'CREATE UNIQUE INDEX alternatives_one_correct ON alternatives (questionId) WHERE isCorrect = 1',
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable('alternatives');
    await queryInterface.dropTable('questions');
    await queryInterface.dropTable('exams');
  },
};
