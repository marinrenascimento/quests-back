const { randomUUID } = require('crypto');

module.exports = (sequelize, DataTypes) => {
  const Alternative = sequelize.define(
    'Alternative',
    {
      id: { type: DataTypes.STRING, primaryKey: true, defaultValue: () => randomUUID() },
      questionId: { type: DataTypes.STRING, allowNull: false },
      position: { type: DataTypes.INTEGER, allowNull: false },
      text: { type: DataTypes.TEXT, allowNull: false },
      isCorrect: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    },
    {
      tableName: 'alternatives',
      indexes: [{ unique: true, fields: ['questionId', 'position'] }],
    },
  );

  Alternative.associate = (models) => {
    Alternative.belongsTo(models.Question, { foreignKey: 'questionId' });
  };

  return Alternative;
};
