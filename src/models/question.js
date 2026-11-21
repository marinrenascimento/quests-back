const { randomUUID } = require('crypto');

module.exports = (sequelize, DataTypes) => {
  const Question = sequelize.define(
    'Question',
    {
      id: { type: DataTypes.STRING, primaryKey: true, defaultValue: () => randomUUID() },
      examId: { type: DataTypes.STRING, allowNull: false },
      // Só define a ordem: pode ter buracos depois de uma exclusão
      position: { type: DataTypes.INTEGER, allowNull: false },
      topicId: { type: DataTypes.STRING, allowNull: false },
      title: { type: DataTypes.STRING, allowNull: false },
      statement: { type: DataTypes.TEXT, allowNull: false },
      difficulty: { type: DataTypes.STRING, allowNull: false },
    },
    {
      tableName: 'questions',
      // Excluída com respostas, a questão fica no banco (deletedAt) para os Relatórios não mudarem,
      // mas some das provas e dos sorteios
      paranoid: true,
      indexes: [{ unique: true, fields: ['examId', 'position'] }],
    },
  );

  Question.associate = (models) => {
    Question.belongsTo(models.Exam, { foreignKey: 'examId' });
    Question.belongsTo(models.Topic, { foreignKey: 'topicId' });
    Question.hasMany(models.Alternative, { foreignKey: 'questionId', onDelete: 'CASCADE' });
    Question.hasMany(models.AttemptQuestion, { foreignKey: 'questionId', onDelete: 'CASCADE' });
    Question.hasMany(models.AttemptAnswer, { foreignKey: 'questionId', onDelete: 'CASCADE' });
  };

  return Question;
};
