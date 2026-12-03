const { randomUUID } = require('crypto');

/** Uma partida completa de um jogo (RN-313): cada uma dá 1 ponto, registrado em CoinTransaction */
module.exports = (sequelize, DataTypes) => {
  const GameMatch = sequelize.define(
    'GameMatch',
    {
      id: { type: DataTypes.STRING, primaryKey: true, defaultValue: () => randomUUID() },
      userId: { type: DataTypes.STRING, allowNull: false },
      gameId: { type: DataTypes.STRING, allowNull: false },
      difficulty: { type: DataTypes.STRING, allowNull: false },
      completedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    },
    { tableName: 'game_matches', timestamps: false },
  );

  GameMatch.associate = (models) => {
    GameMatch.belongsTo(models.User, { foreignKey: 'userId' });
    GameMatch.hasMany(models.CoinTransaction, { foreignKey: 'gameMatchId', onDelete: 'SET NULL' });
  };

  return GameMatch;
};
