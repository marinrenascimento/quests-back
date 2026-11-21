module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'Avatar',
    {
      // Os mesmos ids do front (constants/profile.ts)
      id: { type: DataTypes.STRING, primaryKey: true },
      imageKey: { type: DataTypes.STRING, allowNull: false },
      name: { type: DataTypes.STRING, allowNull: false },
      upgraded: { type: DataTypes.BOOLEAN, allowNull: false },
      requiredLevel: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    },
    { tableName: 'avatars' },
  );
