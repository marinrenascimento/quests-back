const { randomUUID } = require('crypto');

module.exports = (sequelize, DataTypes) => {
  const RecentAccess = sequelize.define(
    'RecentAccess',
    {
      id: { type: DataTypes.STRING, primaryKey: true, defaultValue: () => randomUUID() },
      userId: { type: DataTypes.STRING, allowNull: false },
      // Exatamente um dos dois é preenchido (CHECK na migration)
      deckId: DataTypes.STRING,
      examId: DataTypes.STRING,
      accessedAt: { type: DataTypes.DATE, allowNull: false },
    },
    {
      tableName: 'recent_accesses',
      timestamps: false,
      indexes: [
        { unique: true, fields: ['userId', 'deckId'] },
        { unique: true, fields: ['userId', 'examId'] },
      ],
    },
  );

  RecentAccess.associate = (models) => {
    RecentAccess.belongsTo(models.User, { foreignKey: 'userId' });
    RecentAccess.belongsTo(models.Deck, { foreignKey: 'deckId' });
    RecentAccess.belongsTo(models.Exam, { foreignKey: 'examId' });
  };

  return RecentAccess;
};
