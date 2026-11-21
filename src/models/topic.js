const { randomUUID } = require('crypto');

module.exports = (sequelize, DataTypes) => {
  const Topic = sequelize.define(
    'Topic',
    {
      id: { type: DataTypes.STRING, primaryKey: true, defaultValue: () => randomUUID() },
      subjectId: { type: DataTypes.STRING, allowNull: false },
      name: { type: DataTypes.STRING, allowNull: false },
      normalizedName: { type: DataTypes.STRING, allowNull: false },
    },
    {
      tableName: 'topics',
      indexes: [{ unique: true, fields: ['subjectId', 'normalizedName'] }],
    },
  );

  Topic.associate = (models) => {
    Topic.belongsTo(models.Subject, { foreignKey: 'subjectId' });
    Topic.hasMany(models.Flashcard, { foreignKey: 'topicId' });
    Topic.hasMany(models.Question, { foreignKey: 'topicId' });
  };

  return Topic;
};
