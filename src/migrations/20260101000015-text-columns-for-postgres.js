// Textos sem limite no cadastro (o nome do deck, da prova e da questão, a disciplina, o conteúdo e o
// nome do usuário) eram STRING, que vira VARCHAR(255). O SQLite não confere esse tamanho, mas o
// PostgreSQL de produção (Neon) recusaria um texto maior, e a rota responderia 500. No PostgreSQL, as
// colunas passam a TEXT. No SQLite não muda nada: ele já aceita qualquer tamanho, e mudar a coluna
// lá recriaria a tabela.
const TEXT_COLUMNS = {
  users: ['name'],
  subjects: ['name', 'normalizedName'],
  topics: ['name', 'normalizedName'],
  decks: ['title'],
  exams: ['title'],
  questions: ['title'],
  exam_attempts: ['title'],
};

async function setType(queryInterface, type) {
  if (queryInterface.sequelize.getDialect() !== 'postgres') {
    return;
  }
  for (const [table, columns] of Object.entries(TEXT_COLUMNS)) {
    for (const column of columns) {
      await queryInterface.sequelize.query(`ALTER TABLE "${table}" ALTER COLUMN "${column}" TYPE ${type}`);
    }
  }
}

module.exports = {
  TEXT_COLUMNS,

  async up(queryInterface) {
    await setType(queryInterface, 'TEXT');
  },

  // Falha se algum texto já passou de 255 caracteres
  async down(queryInterface) {
    await setType(queryInterface, 'VARCHAR(255)');
  },
};
