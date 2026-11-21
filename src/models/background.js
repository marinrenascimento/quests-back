module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'Background',
    {
      // Os mesmos ids do front (constants/profile.ts)
      id: { type: DataTypes.STRING, primaryKey: true },
      imageKey: { type: DataTypes.STRING, allowNull: false },
      name: { type: DataTypes.STRING, allowNull: false },
      character: { type: DataTypes.STRING, allowNull: false, unique: true },
      requiredLevel: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    },
    { tableName: 'backgrounds' },
  );
