// Conserta os bancos já criados: o seeder de atividade gravava flashcards.lastReviewedAt como número
// (milissegundos), e o Sequelize não consegue ler a data assim, então a lista de cards e a revisão
// de qualquer deck com card revisado respondiam 500. Converte para o texto que o Sequelize grava
// ("2026-11-21 23:40:50.907 +00:00"). Rodar de novo não muda nada: só mexe nos valores numéricos.
module.exports = {
  async up(queryInterface) {
    // Exceção à regra de não editar migration já rodada (deploy no Neon, dez/2026): o problema era só do
    // SQLite, e strftime e typeof não existem no PostgreSQL, onde a coluna já é de data.
    if (queryInterface.sequelize.getDialect() !== 'sqlite') {
      return;
    }
    await queryInterface.sequelize.query(`
      UPDATE flashcards
      SET lastReviewedAt = strftime('%Y-%m-%d %H:%M:%f', lastReviewedAt / 1000.0, 'unixepoch') || ' +00:00'
      WHERE typeof(lastReviewedAt) IN ('integer', 'real')
    `);
  },

  // Nada a desfazer: voltar a gravar a data como número traria o erro de volta
  async down() {},
};
