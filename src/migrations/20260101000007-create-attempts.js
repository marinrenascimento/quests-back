module.exports = {
  async up(queryInterface, Sequelize) {
    const timestamps = {
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
    };
    await queryInterface.createTable('exam_attempts', {
      id: { type: Sequelize.STRING, primaryKey: true },
      userId: {
        type: Sequelize.STRING,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
      },
      examId: {
        type: Sequelize.STRING,
        references: { model: 'exams', key: 'id' },
        onDelete: 'SET NULL',
      },
      title: { type: Sequelize.STRING, allowNull: false },
      status: { type: Sequelize.STRING, allowNull: false, defaultValue: 'IN_PROGRESS' },
      startedAt: { type: Sequelize.DATE, allowNull: false },
      endedAt: Sequelize.DATE,
      correctCount: Sequelize.INTEGER,
      ...timestamps,
    });
    await queryInterface.addIndex('exam_attempts', ['userId', 'status']);
    await queryInterface.addIndex('exam_attempts', ['userId', 'endedAt']);

    const attemptKey = {
      attemptId: {
        type: Sequelize.STRING,
        primaryKey: true,
        references: { model: 'exam_attempts', key: 'id' },
        onDelete: 'CASCADE',
      },
      questionId: {
        type: Sequelize.STRING,
        primaryKey: true,
        references: { model: 'questions', key: 'id' },
        onDelete: 'CASCADE',
      },
    };
    await queryInterface.createTable('attempt_questions', {
      ...attemptKey,
      position: { type: Sequelize.INTEGER, allowNull: false },
      ...timestamps,
    });
    await queryInterface.createTable('attempt_answers', {
      ...attemptKey,
      alternativeId: {
        type: Sequelize.STRING,
        references: { model: 'alternatives', key: 'id' },
        onDelete: 'SET NULL',
      },
      isCorrect: { type: Sequelize.BOOLEAN, allowNull: false },
      ...timestamps,
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('attempt_answers');
    await queryInterface.dropTable('attempt_questions');
    await queryInterface.dropTable('exam_attempts');
  },
};
