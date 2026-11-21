// Usado pelos models e pelo sequelize-cli (migrations e seeders).
require('dotenv').config({ quiet: true });

const config = {
  dialect: 'sqlite',
  storage: process.env.DB_STORAGE || './database.sqlite',
  logging: false,
  // Pega o bloqueio de escrita no início da transação e espera, em vez de falhar no meio dela.
  transactionType: 'IMMEDIATE',
  retry: { match: [/SQLITE_BUSY/], max: 5 },
};

module.exports = { development: config, test: config, production: config };
