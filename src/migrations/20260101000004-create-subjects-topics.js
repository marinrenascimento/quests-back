module.exports = {
  async up(queryInterface, Sequelize) {
    const timestamps = {
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
    };
    await queryInterface.createTable('subjects', {
      id: { type: Sequelize.STRING, primaryKey: true },
      name: { type: Sequelize.STRING, allowNull: false },
      normalizedName: { type: Sequelize.STRING, allowNull: false, unique: true },
      createdById: {
        type: Sequelize.STRING,
        references: { model: 'users', key: 'id' },
        onDelete: 'SET NULL',
      },
      ...timestamps,
    });
    await queryInterface.createTable('topics', {
      id: { type: Sequelize.STRING, primaryKey: true },
      subjectId: {
        type: Sequelize.STRING,
        allowNull: false,
        references: { model: 'subjects', key: 'id' },
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING, allowNull: false },
      normalizedName: { type: Sequelize.STRING, allowNull: false },
      ...timestamps,
    });
    await queryInterface.addIndex('topics', ['subjectId', 'normalizedName'], { unique: true });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('topics');
    await queryInterface.dropTable('subjects');
  },
};
