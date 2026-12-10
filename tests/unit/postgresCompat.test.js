// O que roda só no PostgreSQL de produção (Neon): os testes usam SQLite, então aqui o SQL gerado para
// o PostgreSQL é conferido com um queryInterface falso, que só guarda o que seria executado.
const { Sequelize } = require('sequelize');
const { cardsCount } = require('../../src/services/deckService');
const { questionsCount } = require('../../src/services/examService');

const migration = (name) => require(`../../src/migrations/${name}`);

function fakeQueryInterface(dialect) {
  const sql = [];
  const queryInterface = {
    sequelize: { getDialect: () => dialect, query: async (text) => sql.push(text.replace(/\s+/g, ' ').trim()) },
    createTable: async () => {},
    addIndex: async () => {},
  };
  return { queryInterface, sql };
}

async function sqlOf(name, dialect, direction = 'up') {
  const { queryInterface, sql } = fakeQueryInterface(dialect);
  await migration(name)[direction](queryInterface, Sequelize);
  return sql;
}

/** Nome em camelCase sem aspas, que o PostgreSQL guardaria em minúsculas */
const UNQUOTED_CAMEL_CASE = /(?<!")\b[a-z]+[A-Z]\w*\b(?!")/;

describe('compatibilidade com o PostgreSQL', () => {
  it('o índice de uma alternativa correta usa aspas e booleano no PostgreSQL', async () => {
    expect(await sqlOf('20260101000006-create-exams-questions-alternatives', 'postgres')).toEqual([
      'CREATE UNIQUE INDEX alternatives_one_correct ON alternatives ("questionId") WHERE "isCorrect"',
    ]);
  });

  it('no SQLite, o índice continua com o SQL de antes', async () => {
    expect(await sqlOf('20260101000006-create-exams-questions-alternatives', 'sqlite')).toEqual([
      'CREATE UNIQUE INDEX alternatives_one_correct ON alternatives (questionId) WHERE isCorrect = 1',
    ]);
  });

  it('recent_accesses no PostgreSQL: data com fuso, nomes entre aspas e o CHECK', async () => {
    const [create] = await sqlOf('20260101000010-create-recent-accesses', 'postgres');
    expect(create).not.toMatch(/DATETIME/);
    expect(create).not.toMatch(UNQUOTED_CAMEL_CASE);
    expect(create).toContain('"accessedAt" TIMESTAMP WITH TIME ZONE NOT NULL');
    expect(create).toContain('CHECK (("deckId" IS NULL) <> ("examId" IS NULL))');
  });

  it('no SQLite, recent_accesses continua com o SQL de antes', async () => {
    const [create] = await sqlOf('20260101000010-create-recent-accesses', 'sqlite');
    expect(create).toContain('accessedAt DATETIME NOT NULL');
  });

  it('o conserto das datas dos cards só roda no SQLite', async () => {
    expect(await sqlOf('20260101000012-fix-flashcard-review-dates', 'postgres')).toEqual([]);
    expect(await sqlOf('20260101000012-fix-flashcard-review-dates', 'sqlite')).toHaveLength(1);
  });

  it('no PostgreSQL, os textos sem limite do cadastro passam a TEXT', async () => {
    const name = '20260101000015-text-columns-for-postgres';
    const sql = await sqlOf(name, 'postgres');
    expect(sql).toContain('ALTER TABLE "decks" ALTER COLUMN "title" TYPE TEXT');
    expect(sql).toContain('ALTER TABLE "subjects" ALTER COLUMN "normalizedName" TYPE TEXT');
    const columns = Object.values(migration(name).TEXT_COLUMNS).flat();
    expect(sql).toHaveLength(columns.length);
    expect(await sqlOf(name, 'postgres', 'down')).toContain('ALTER TABLE "decks" ALTER COLUMN "title" TYPE VARCHAR(255)');
  });

  it('no SQLite, a migration dos textos não faz nada', async () => {
    expect(await sqlOf('20260101000015-text-columns-for-postgres', 'sqlite')).toEqual([]);
  });

  it('as contagens de cards e de questões não usam crase nem nomes sem aspas', () => {
    for (const [literal] of [cardsCount, questionsCount]) {
      expect(literal.val).not.toContain('`');
      expect(literal.val).not.toMatch(UNQUOTED_CAMEL_CASE);
      expect(literal.val).toContain('CAST(COUNT(*) AS INTEGER)');
    }
  });
});
