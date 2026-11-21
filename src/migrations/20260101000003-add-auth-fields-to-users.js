module.exports = {
  async up(queryInterface, Sequelize) {
    // O SQLite só adiciona coluna NOT NULL com valor padrão. Um hash vazio nunca confere com uma senha.
    await queryInterface.addColumn('users', 'passwordHash', {
      type: Sequelize.STRING,
      allowNull: false,
      defaultValue: '',
    });
    await queryInterface.addColumn('users', 'role', {
      type: Sequelize.STRING,
      allowNull: false,
      defaultValue: 'visitante',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('users', 'role');
    await queryInterface.removeColumn('users', 'passwordHash');
  },
};
