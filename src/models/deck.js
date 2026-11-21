const { randomUUID } = require('crypto');

module.exports = (sequelize, DataTypes) => {
  const Deck = sequelize.define(
    'Deck',
    {
      id: { type: DataTypes.STRING, primaryKey: true, defaultValue: () => randomUUID() },
      userId: { type: DataTypes.STRING, allowNull: false },
      title: { type: DataTypes.STRING, allowNull: false },
      description: DataTypes.TEXT,
    },
    { tableName: 'decks' },
  );

  Deck.associate = (models) => {
    Deck.belongsTo(models.User, { foreignKey: 'userId' });
    Deck.hasMany(models.Flashcard, { foreignKey: 'deckId', onDelete: 'CASCADE' });
    Deck.hasMany(models.RecentAccess, { foreignKey: 'deckId', onDelete: 'CASCADE' });
  };

  return Deck;
};
