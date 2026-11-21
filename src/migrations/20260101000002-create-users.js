module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('users', {
      id: { type: Sequelize.STRING, primaryKey: true },
      name: { type: Sequelize.STRING, allowNull: false },
      username: { type: Sequelize.STRING, allowNull: false, unique: true },
      email: { type: Sequelize.STRING, allowNull: false, unique: true },
      avatarId: {
        type: Sequelize.STRING,
        references: { model: 'avatars', key: 'id' },
        onDelete: 'SET NULL',
      },
      backgroundId: {
        type: Sequelize.STRING,
        references: { model: 'backgrounds', key: 'id' },
        onDelete: 'SET NULL',
      },
      twoFactorEnabled: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      coins: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      streakDays: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      lastStreakDate: Sequelize.DATEONLY,
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('users', ['coins']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('users');
  },
};
