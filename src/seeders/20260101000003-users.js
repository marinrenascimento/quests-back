const bcrypt = require('bcryptjs');

// Contas só para desenvolvimento e testes. Nunca use estas senhas em produção.
const USERS = [
  { id: 'user-admin', name: 'Administrador', username: 'admin', role: 'admin', coins: 0, password: 'Admin1234' },
  { id: 'user-cavaleiro', name: 'Sr. Cavaleiro', username: 'sr.cavaleiro', role: 'visitante', coins: 10000, password: 'Quests123' },
  { id: 'user-eloria', name: 'Eloria', username: 'eloria', role: 'visitante', coins: 19000, avatarId: 'fada', password: 'Quests123' },
  { id: 'user-durg', name: 'Durg', username: 'durg', role: 'visitante', coins: 16000, avatarId: 'goblin', password: 'Quests123' },
  { id: 'user-edmund', name: 'Edmund', username: 'edmund', role: 'visitante', coins: 14000, avatarId: 'rei', password: 'Quests123' },
  { id: 'user-maria', name: 'Maria', username: 'maria', role: 'visitante', coins: 9000, avatarId: 'mago', password: 'Quests123' },
];

module.exports = {
  async up(queryInterface) {
    const now = new Date();
    const rows = await Promise.all(
      USERS.map(async ({ password, avatarId = null, ...user }) => ({
        ...user,
        avatarId,
        email: `${user.username}@quests.com`,
        passwordHash: await bcrypt.hash(password, 10),
        createdAt: now,
        updatedAt: now,
      })),
    );
    await queryInterface.bulkInsert('users', rows);
    // O total de moedas é sempre a soma do histórico
    await queryInterface.bulkInsert(
      'coin_transactions',
      USERS.filter((user) => user.coins > 0).map((user) => ({
        id: `seed-coins-${user.id}`,
        userId: user.id,
        amount: user.coins,
        reason: 'SEED',
        createdAt: now,
      })),
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('users', { id: USERS.map((user) => user.id) }, {});
  },
};
