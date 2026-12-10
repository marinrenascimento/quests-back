// Prova excluída que já foi realizada fica no banco (deletedAt), como a questão (RN-383, RN-385): o histórico
// e os Relatórios dependem das questões dela, e apagar a linha da prova apagaria as questões em cascata.
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('exams', 'deletedAt', { type: Sequelize.DATE, allowNull: true });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('exams', 'deletedAt');
  },
};
