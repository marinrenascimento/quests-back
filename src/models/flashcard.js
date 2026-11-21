const { randomUUID } = require('crypto');

module.exports = (sequelize, DataTypes) => {
  const Flashcard = sequelize.define(
    'Flashcard',
    {
      id: { type: DataTypes.STRING, primaryKey: true, defaultValue: () => randomUUID() },
      deckId: { type: DataTypes.STRING, allowNull: false },
      topicId: { type: DataTypes.STRING, allowNull: false },
      front: { type: DataTypes.TEXT, allowNull: false },
      back: { type: DataTypes.TEXT, allowNull: false },
      // Só define a ordem: pode ter buracos depois de uma exclusão
      position: { type: DataTypes.INTEGER, allowNull: false },
      // Última dificuldade marcada na revisão (RN-170)
      difficulty: DataTypes.STRING,
      lastReviewedAt: DataTypes.DATE,
    },
    {
      tableName: 'flashcards',
      indexes: [{ unique: true, fields: ['deckId', 'position'] }],
    },
  );

  Flashcard.associate = (models) => {
    Flashcard.belongsTo(models.Deck, { foreignKey: 'deckId' });
    Flashcard.belongsTo(models.Topic, { foreignKey: 'topicId' });
    Flashcard.hasMany(models.CardReview, { foreignKey: 'flashcardId', onDelete: 'CASCADE' });
  };

  return Flashcard;
};
