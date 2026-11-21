const env = require('./config/env');
const app = require('./app');
const { sequelize } = require('./models');

async function start() {
  await sequelize.authenticate();
  // 0.0.0.0: o celular acessa pelo IP do PC na mesma rede Wi-Fi
  app.listen(env.port, '0.0.0.0', () => {
    console.log(`API do Quests em http://localhost:${env.port}`);
  });
}

start().catch((err) => {
  console.error('Não foi possível iniciar a API:', err);
  process.exit(1);
});
