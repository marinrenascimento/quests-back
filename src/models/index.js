const fs = require('fs');
const path = require('path');
const { Sequelize, DataTypes } = require('sequelize');
const config = require('../config/database')[process.env.NODE_ENV || 'development'];

/** Em produção, a conexão vem da variável apontada por `use_env_variable` (DATABASE_URL) */
function connect() {
  if (!config.use_env_variable) {
    return new Sequelize(config);
  }
  const url = process.env[config.use_env_variable];
  if (!url) {
    throw new Error(`${config.use_env_variable} não definida. Em produção, a API precisa da URL do PostgreSQL.`);
  }
  return new Sequelize(url, config);
}

const sequelize = connect();
const models = {};

for (const file of fs.readdirSync(__dirname)) {
  if (file !== 'index.js' && file.endsWith('.js')) {
    const model = require(path.join(__dirname, file))(sequelize, DataTypes);
    models[model.name] = model;
  }
}

for (const model of Object.values(models)) {
  model.associate?.(models);
}

module.exports = { ...models, sequelize, Sequelize };
