const { randomUUID } = require('crypto');

/**
 * A partida em que o jogador está em cada jogo (RN-370). Sem linha, ele está na partida 1. Só sobe
 * ao completar uma partida; sair, fechar o app ou perder não mudam o número.
 */
module.exports = (sequelize, DataTypes) => {
  const GameProgress = sequelize.define(
    'GameProgress',
    {
      id: { type: DataTypes.STRING, primaryKey: true, defaultValue: () => randomUUID() },
      userId: { type: DataTypes.STRING, allowNull: false },
      gameId: { type: DataTypes.STRING, allowNull: false },
      currentMatch: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    },
    {
      tableName: 'game_progress',
      indexes: [{ unique: true, fields: ['userId', 'gameId'] }],
    },
  );

  GameProgress.associate = (models) => {
    GameProgress.belongsTo(models.User, { foreignKey: 'userId' });
  };

  return GameProgress;
};
