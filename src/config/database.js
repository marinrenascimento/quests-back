// Usado pelos models e pelo sequelize-cli (migrations e seeders).
// Desenvolvimento e testes usam SQLite. Só a produção (NODE_ENV=production) usa PostgreSQL, pela
// variável DATABASE_URL (no Render, a connection string do Neon).
require('dotenv').config({ quiet: true });

const sqlite = {
  dialect: 'sqlite',
  storage: process.env.DB_STORAGE || './database.sqlite',
  logging: false,
  // Pega o bloqueio de escrita no início da transação e espera, em vez de falhar no meio dela.
  transactionType: 'IMMEDIATE',
  retry: { match: [/SQLITE_BUSY/], max: 5 },
};

const production = {
  use_env_variable: 'DATABASE_URL',
  dialect: 'postgres',
  logging: false,
  // O Neon só aceita conexão com SSL. O certificado dele é de uma autoridade pública, então ele é conferido.
  dialectOptions: { ssl: { require: true, rejectUnauthorized: true } },
};

module.exports = { development: sqlite, test: sqlite, production };
