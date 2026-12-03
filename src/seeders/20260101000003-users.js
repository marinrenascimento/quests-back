const bcrypt = require('bcryptjs');
const { SEED_PASSWORD, SEED_USERS, emailOf } = require('./data/seedUsers');

// Os pontos (`coins`) já entram com o total do Rank. O histórico que soma esse total, com o saldo
// inicial, é criado no seeder de atividade (20260101000007-activity.js), junto com a sequência.
module.exports = {
  async up(queryInterface) {
    const now = new Date();
    const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);
    await queryInterface.bulkInsert(
      'users',
      // Cadastrados em ordem, com 1 minuto entre eles: o desempate do Rank é quem chegou primeiro
      SEED_USERS.map((user, index) => {
        const createdAt = new Date(now.getTime() - (SEED_USERS.length - index) * 60000);
        return {
          id: user.id,
          name: user.name,
          username: user.username,
          email: emailOf(user),
          passwordHash,
          role: user.role,
          avatarId: user.avatarId,
          backgroundId: user.backgroundId,
          twoFactorEnabled: false,
          coins: user.coins,
          streakDays: 0,
          lastStreakDate: null,
          createdAt,
          updatedAt: createdAt,
        };
      }),
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('users', { id: SEED_USERS.map((user) => user.id) }, {});
  },
};
