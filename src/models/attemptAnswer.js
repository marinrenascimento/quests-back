module.exports = (sequelize, DataTypes) => {
  const AttemptAnswer = sequelize.define(
    'AttemptAnswer',
    {
      attemptId: { type: DataTypes.STRING, primaryKey: true },
      questionId: { type: DataTypes.STRING, primaryKey: true },
      // Fica vazio se a alternativa for removida depois. Questão em branco não tem linha.
      alternativeId: DataTypes.STRING,
      // Resultado gravado na entrega: editar o gabarito depois não muda os Relatórios
      isCorrect: { type: DataTypes.BOOLEAN, allowNull: false },
    },
    { tableName: 'attempt_answers' },
  );

  AttemptAnswer.associate = (models) => {
    AttemptAnswer.belongsTo(models.ExamAttempt, { foreignKey: 'attemptId' });
    AttemptAnswer.belongsTo(models.Question, { foreignKey: 'questionId' });
    AttemptAnswer.belongsTo(models.Alternative, { foreignKey: 'alternativeId', onDelete: 'SET NULL' });
  };

  return AttemptAnswer;
};
