const { RecentAccess } = require('../models');

/** Registra um acesso. Um novo acesso ao mesmo item só atualiza a data (RN-112). */
async function recordAccess(userId, target, transaction) {
  const accessedAt = new Date();
  const existing = await RecentAccess.findOne({ where: { userId, ...target }, transaction });
  if (existing) {
    await existing.update({ accessedAt }, { transaction });
  } else {
    await RecentAccess.create({ userId, ...target, accessedAt }, { transaction });
  }
}

module.exports = { recordAccess };
