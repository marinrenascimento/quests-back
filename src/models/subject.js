const { randomUUID } = require('crypto');

module.exports = (sequelize, DataTypes) => {
  const Subject = sequelize.define(
    'Subject',
    {
      id: { type: DataTypes.STRING, primaryKey: true, defaultValue: () => randomUUID() },
      name: { type: DataTypes.STRING, allowNull: false },
      // Sem acentos e em minúsculas: garante que "Historia" e "História" sejam a mesma (RN-045)
      normalizedName: { type: DataTypes.STRING, allowNull: false, unique: true },
      createdById: DataTypes.STRING,
    },
    { tableName: 'subjects' },
  );

  Subject.associate = (models) => {
    Subject.hasMany(models.Topic, { foreignKey: 'subjectId', onDelete: 'CASCADE' });
    Subject.belongsTo(models.User, { foreignKey: 'createdById', as: 'createdBy', onDelete: 'SET NULL' });
  };

  return Subject;
};
