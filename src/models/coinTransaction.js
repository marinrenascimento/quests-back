const { randomUUID } = require('crypto');

module.exports = (sequelize, DataTypes) => {
  const CoinTransaction = sequelize.define(
    'CoinTransaction',
    {
      id: { type: DataTypes.STRING, primaryKey: true, defaultValue: () => randomUUID() },
      userId: { type: DataTypes.STRING, allowNull: false },
      amount: { type: DataTypes.INTEGER, allowNull: false },
      reason: { type: DataTypes.STRING, allowNull: false },
      reviewSessionId: DataTypes.STRING,
      attemptId: DataTypes.STRING,
      gameMatchId: DataTypes.STRING,
    },
    { tableName: 'coin_transactions', updatedAt: false },
  );

  CoinTransaction.associate = (models) => {
    CoinTransaction.belongsTo(models.User, { foreignKey: 'userId' });
    CoinTransaction.belongsTo(models.ReviewSession, { foreignKey: 'reviewSessionId', onDelete: 'SET NULL' });
    CoinTransaction.belongsTo(models.ExamAttempt, { foreignKey: 'attemptId', onDelete: 'SET NULL' });
    CoinTransaction.belongsTo(models.GameMatch, { foreignKey: 'gameMatchId', onDelete: 'SET NULL' });
  };

  return CoinTransaction;
};
