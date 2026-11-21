const { randomUUID } = require('crypto');

module.exports = (sequelize, DataTypes) => {
  const CardReview = sequelize.define(
    'CardReview',
    {
      id: { type: DataTypes.STRING, primaryKey: true, defaultValue: () => randomUUID() },
      sessionId: { type: DataTypes.STRING, allowNull: false },
      flashcardId: { type: DataTypes.STRING, allowNull: false },
      difficulty: { type: DataTypes.STRING, allowNull: false },
      reviewedAt: { type: DataTypes.DATE, allowNull: false },
    },
    { tableName: 'card_reviews', timestamps: false },
  );

  CardReview.associate = (models) => {
    CardReview.belongsTo(models.ReviewSession, { foreignKey: 'sessionId' });
    CardReview.belongsTo(models.Flashcard, { foreignKey: 'flashcardId' });
  };

  return CardReview;
};
