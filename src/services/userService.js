const { User } = require('../models');
const { invalidField, notFound } = require('../utils/httpError');
const { paginate } = require('../utils/pagination');
const { sanitizeUser } = require('../utils/sanitizeUser');

async function listUsers({ cursor, limit }) {
  const { items, nextCursor } = await paginate(User, { orderBy: 'createdAt', cursor, limit });
  return { items: items.map(sanitizeUser), nextCursor };
}

async function setRole(adminId, userId, role) {
  // Evita o admin tirar o próprio acesso e deixar o sistema sem nenhum admin
  if (adminId === userId) {
    throw invalidField('role', 'Você Não Pode Alterar o Próprio Role.');
  }
  const user = await User.findByPk(userId);
  if (!user) {
    throw notFound('Usuário Não Encontrado.');
  }
  await user.update({ role });
  return sanitizeUser(user);
}

module.exports = { listUsers, setRole };
