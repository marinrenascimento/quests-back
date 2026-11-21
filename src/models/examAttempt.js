const { randomUUID } = require('crypto');

module.exports = (sequelize, DataTypes) => {
  const ExamAttempt = sequelize.define(
    'ExamAttempt',
    {
      id: { type: DataTypes.STRING, primaryKey: true, defaultValue: () => randomUUID() },
      userId: { type: DataTypes.STRING, allowNull: false },
      // Vazio: prova temporária do Estudar por Disciplina (RN-251)
      examId: DataTypes.STRING,
      title: { type: DataTypes.STRING, allowNull: false },
      status: { type: DataTypes.STRING, allowNull: false, defaultValue: 'IN_PROGRESS' },
      startedAt: { type: DataTypes.DATE, allowNull: false },
      endedAt: DataTypes.DATE,
      correctCount: DataTypes.INTEGER,
    },
    { tableName: 'exam_attempts' },
  );

  ExamAttempt.associate = (models) => {
    ExamAttempt.belongsTo(models.User, { foreignKey: 'userId' });
    ExamAttempt.belongsTo(models.Exam, { foreignKey: 'examId', onDelete: 'SET NULL' });
    ExamAttempt.hasMany(models.AttemptQuestion, { foreignKey: 'attemptId', onDelete: 'CASCADE' });
    ExamAttempt.hasMany(models.AttemptAnswer, { foreignKey: 'attemptId', onDelete: 'CASCADE' });
  };

  return ExamAttempt;
};
