const { randomUUID } = require('crypto');

module.exports = (sequelize, DataTypes) => {
  const User = sequelize.define(
    'User',
    {
      id: { type: DataTypes.STRING, primaryKey: true, defaultValue: () => randomUUID() },
      name: { type: DataTypes.STRING, allowNull: false },
      username: { type: DataTypes.STRING, allowNull: false, unique: true },
      email: { type: DataTypes.STRING, allowNull: false, unique: true },
      passwordHash: { type: DataTypes.STRING, allowNull: false },
      role: { type: DataTypes.STRING, allowNull: false, defaultValue: 'visitante' },
      avatarId: DataTypes.STRING,
      backgroundId: DataTypes.STRING,
      twoFactorEnabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      // Total ganho. É a soma de CoinTransaction, e os dois mudam na mesma transação.
      coins: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      streakDays: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      lastStreakDate: DataTypes.DATEONLY,
    },
    { tableName: 'users' },
  );

  User.associate = (models) => {
    User.belongsTo(models.Avatar, { foreignKey: 'avatarId' });
    User.belongsTo(models.Background, { foreignKey: 'backgroundId' });
    User.hasMany(models.Deck, { foreignKey: 'userId', onDelete: 'CASCADE' });
    User.hasMany(models.Exam, { foreignKey: 'ownerId', onDelete: 'CASCADE' });
    User.hasMany(models.ExamAttempt, { foreignKey: 'userId', onDelete: 'CASCADE' });
    User.hasMany(models.ReviewSession, { foreignKey: 'userId', onDelete: 'CASCADE' });
    User.hasMany(models.CoinTransaction, { foreignKey: 'userId', onDelete: 'CASCADE' });
    User.hasMany(models.RecentAccess, { foreignKey: 'userId', onDelete: 'CASCADE' });
    User.hasMany(models.GameMatch, { foreignKey: 'userId', onDelete: 'CASCADE' });
    User.hasMany(models.GameProgress, { foreignKey: 'userId', onDelete: 'CASCADE' });
  };

  return User;
};
