module.exports = (sequelize, DataTypes) => {
  const AttemptQuestion = sequelize.define(
    'AttemptQuestion',
    {
      attemptId: { type: DataTypes.STRING, primaryKey: true },
      questionId: { type: DataTypes.STRING, primaryKey: true },
      // O "QUESTÃO N" da realização: sequencial a partir de 1
      position: { type: DataTypes.INTEGER, allowNull: false },
    },
    { tableName: 'attempt_questions' },
  );

  AttemptQuestion.associate = (models) => {
    AttemptQuestion.belongsTo(models.ExamAttempt, { foreignKey: 'attemptId' });
    AttemptQuestion.belongsTo(models.Question, { foreignKey: 'questionId' });
  };

  return AttemptQuestion;
};
