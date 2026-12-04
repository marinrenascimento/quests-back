// Elfo Matemático com os exercícios no banco, como o Goblin e o Mago (RN-289), e a partida em que
// cada jogador parou em cada jogo (RN-370).
module.exports = {
  async up(queryInterface, Sequelize) {
    const timestamps = {
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
    };

    await queryInterface.createTable('math_exercises', {
      id: { type: Sequelize.STRING, primaryKey: true },
      // 'facil', 'medio' ou 'dificil'
      difficulty: { type: Sequelize.STRING, allowNull: false },
      // Ordem da lista do nível (o app embaralha)
      position: { type: Sequelize.INTEGER, allowNull: false },
      // Como aparece em cima do monstro (ex.: "7 + 5 = ?" ou "3x + 4 = 19")
      text: { type: Sequelize.STRING, allowNull: false },
      answer: { type: Sequelize.INTEGER, allowNull: false },
      ...timestamps,
    });
    await queryInterface.addIndex('math_exercises', ['difficulty', 'position'], { unique: true });
    await queryInterface.addIndex('math_exercises', ['difficulty', 'text'], { unique: true });

    await queryInterface.createTable('game_progress', {
      id: { type: Sequelize.STRING, primaryKey: true },
      userId: {
        type: Sequelize.STRING,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
      },
      // 'elfo-matematico', 'goblin-ortografico' ou 'mago-da-ciencia'
      gameId: { type: Sequelize.STRING, allowNull: false },
      // A partida em que o jogador está (começa em 1 e só sobe ao completar uma)
      currentMatch: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 },
      ...timestamps,
    });
    await queryInterface.addIndex('game_progress', ['userId', 'gameId'], { unique: true });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('game_progress');
    await queryInterface.dropTable('math_exercises');
  },
};
