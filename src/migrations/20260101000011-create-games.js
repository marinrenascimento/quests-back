// Jogos (RN-270 a RN-315): as partidas completas, que dão pontos, e o conteúdo do Goblin Ortográfico e
// do Mago da Ciência. As equações do Elfo Matemático continuam sendo sorteadas no app.
module.exports = {
  async up(queryInterface, Sequelize) {
    const timestamps = {
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
    };

    await queryInterface.createTable('game_matches', {
      id: { type: Sequelize.STRING, primaryKey: true },
      userId: {
        type: Sequelize.STRING,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
      },
      // 'elfo-matematico', 'goblin-ortografico' ou 'mago-da-ciencia' (os ids da lista do front)
      gameId: { type: Sequelize.STRING, allowNull: false },
      // 'facil', 'medio' ou 'dificil' (o nível escolhido na preparação)
      difficulty: { type: Sequelize.STRING, allowNull: false },
      completedAt: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('game_matches', ['userId', 'completedAt']);

    // A moeda ganha numa partida aponta para ela, como as da revisão e da prova
    await queryInterface.addColumn('coin_transactions', 'gameMatchId', {
      type: Sequelize.STRING,
      references: { model: 'game_matches', key: 'id' },
      onDelete: 'SET NULL',
    });

    await queryInterface.createTable('spelling_words', {
      id: { type: Sequelize.STRING, primaryKey: true },
      difficulty: { type: Sequelize.STRING, allowNull: false },
      // Ordem da lista do nível (o app embaralha)
      position: { type: Sequelize.INTEGER, allowNull: false },
      correct: { type: Sequelize.STRING, allowNull: false, unique: true },
      shown: { type: Sequelize.STRING, allowNull: false },
      firstWrong: { type: Sequelize.STRING, allowNull: false },
      secondWrong: { type: Sequelize.STRING, allowNull: false },
      meaning: { type: Sequelize.STRING, allowNull: false },
      ...timestamps,
    });
    await queryInterface.addIndex('spelling_words', ['difficulty', 'position'], { unique: true });

    await queryInterface.createTable('word_search_questions', {
      id: { type: Sequelize.STRING, primaryKey: true },
      difficulty: { type: Sequelize.STRING, allowNull: false },
      position: { type: Sequelize.INTEGER, allowNull: false },
      // A disciplina do catálogo (biologia ou química)
      subjectId: {
        type: Sequelize.STRING,
        allowNull: false,
        references: { model: 'subjects', key: 'id' },
        onDelete: 'CASCADE',
      },
      question: { type: Sequelize.STRING, allowNull: false },
      answer: { type: Sequelize.STRING, allowNull: false },
      ...timestamps,
    });
    await queryInterface.addIndex('word_search_questions', ['difficulty', 'position'], { unique: true });
    await queryInterface.addIndex('word_search_questions', ['difficulty', 'answer'], { unique: true });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('word_search_questions');
    await queryInterface.dropTable('spelling_words');
    await queryInterface.removeColumn('coin_transactions', 'gameMatchId');
    await queryInterface.dropTable('game_matches');
  },
};
