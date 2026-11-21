const { randomUUID } = require('crypto');

module.exports = (sequelize, DataTypes) => {
  const ReviewSession = sequelize.define(
    'ReviewSession',
    {
      id: { type: DataTypes.STRING, primaryKey: true, defaultValue: () => randomUUID() },
      userId: { type: DataTypes.STRING, allowNull: false },
      // Com deckId: revisão de um deck. Com subjectId: estudo por disciplina (RN-077).
      deckId: DataTypes.STRING,
      subjectId: DataTypes.STRING,
      topicId: DataTypes.STRING,
      startedAt: { type: DataTypes.DATE, allowNull: false },
      endedAt: DataTypes.DATE,
      completed: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    },
    { tableName: 'review_sessions' },
  );

  ReviewSession.associate = (models) => {
    ReviewSession.belongsTo(models.User, { foreignKey: 'userId' });
    // SET NULL: excluir o deck não apaga as horas de estudo dos Relatórios
    ReviewSession.belongsTo(models.Deck, { foreignKey: 'deckId', onDelete: 'SET NULL' });
    ReviewSession.belongsTo(models.Subject, { foreignKey: 'subjectId', onDelete: 'SET NULL' });
    ReviewSession.belongsTo(models.Topic, { foreignKey: 'topicId', onDelete: 'SET NULL' });
    ReviewSession.hasMany(models.CardReview, { foreignKey: 'sessionId', onDelete: 'CASCADE' });
  };

  return ReviewSession;
};
