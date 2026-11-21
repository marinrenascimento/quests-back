const { Op } = require('sequelize');
const { User } = require('../models');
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

/**
 * Pódio e lista saem de items (os 3 primeiros são o pódio). `me` é o cartão do usuário, mesmo fora da
 * lista. O desempate e o tamanho do Rank estão em aberto (RN-099): por enquanto, quem chegou primeiro.
 */
async function getRanking(userId, { limit }) {
  const users = await User.findAll({
    order: [['coins', 'DESC'], ['createdAt', 'ASC'], ['id', 'ASC']],
    limit,
  });
  const me = await User.findByPk(userId);
  const ahead = await User.count({
    where: {
      [Op.or]: [
        { coins: { [Op.gt]: me.coins } },
        { coins: me.coins, createdAt: { [Op.lt]: me.createdAt } },
        { coins: me.coins, createdAt: me.createdAt, id: { [Op.lt]: me.id } },
      ],
    },
  });
  return {
    items: users.map((user, index) => serializeEntry(user, index + 1)),
    me: serializeEntry(me, ahead + 1),
  };
}

module.exports = { getRanking };
