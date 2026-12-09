const { Op } = require('sequelize');
const { User } = require('../models');
const { ROLES } = require('../config/permissions');
const { levelForCoins, tierForCoins } = require('../utils/level');
const { sanitizeUser } = require('../utils/sanitizeUser');

const serializeEntry = (user, position) => {
  const { avatarId, backgroundId } = sanitizeUser(user);
  return {
    id: user.id,
    position,
    name: user.name,
    points: user.coins,
    level: levelForCoins(user.coins),
    tier: tierForCoins(user.coins),
    avatarId,
    backgroundId,
  };
};

// O admin não joga: fica fora do Rank, e as posições contam só os outros (RN-099)
const players = { role: { [Op.ne]: ROLES.ADMIN } };

/**
 * Pódio e lista saem de items: os 20 primeiros (`limit`, RN-099), sendo os 3 primeiros o pódio. `me`
 * é o cartão do usuário, com a posição contada entre todos os jogadores, mesmo fora dos 20; para o
 * admin, que não entra no Rank, é null. O desempate está em aberto (RN-099): por enquanto, quem
 * chegou primeiro.
 */
async function getRanking(userId, { limit }) {
  const users = await User.findAll({
    where: players,
    order: [['coins', 'DESC'], ['createdAt', 'ASC'], ['id', 'ASC']],
    limit,
  });
  const items = users.map((user, index) => serializeEntry(user, index + 1));
  const me = await User.findByPk(userId);
  if (me.role === ROLES.ADMIN) {
    return { items, me: null };
  }
  const ahead = await User.count({
    where: {
      ...players,
      [Op.or]: [
        { coins: { [Op.gt]: me.coins } },
        { coins: me.coins, createdAt: { [Op.lt]: me.createdAt } },
        { coins: me.coins, createdAt: me.createdAt, id: { [Op.lt]: me.id } },
      ],
    },
  });
  return { items, me: serializeEntry(me, ahead + 1) };
}

module.exports = { getRanking };
