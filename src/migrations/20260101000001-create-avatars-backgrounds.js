module.exports = {
  async up(queryInterface, Sequelize) {
    const timestamps = {
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
    };
    await queryInterface.createTable('avatars', {
      id: { type: Sequelize.STRING, primaryKey: true },
      imageKey: { type: Sequelize.STRING, allowNull: false },
      name: { type: Sequelize.STRING, allowNull: false },
      upgraded: { type: Sequelize.BOOLEAN, allowNull: false },
      requiredLevel: { type: Sequelize.INTEGER, allowNull: false, unique: true },
      ...timestamps,
    });
    await queryInterface.createTable('backgrounds', {
      id: { type: Sequelize.STRING, primaryKey: true },
      imageKey: { type: Sequelize.STRING, allowNull: false },
      name: { type: Sequelize.STRING, allowNull: false },
      character: { type: Sequelize.STRING, allowNull: false, unique: true },
      requiredLevel: { type: Sequelize.INTEGER, allowNull: false, unique: true },
      ...timestamps,
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('backgrounds');
    await queryInterface.dropTable('avatars');
  },
};
