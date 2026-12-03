const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const { Avatar, Background, Deck, Exam, RecentAccess, User } = require('../models');
const { conflict, forbidden, invalidField, notFound, HttpError } = require('../utils/httpError');
const { levelForCoins } = require('../utils/level');
const { sanitizeUser } = require('../utils/sanitizeUser');
const { EMAIL_TAKEN, hashPassword } = require('./authService');
const { cardsCount } = require('./deckService');
const { questionsCount } = require('./examService');

const WRONG_PASSWORD = 'Senha Incorreta.';
const RECENT_LIMIT = 2;

async function findUser(userId) {
  const user = await User.findByPk(userId);
  if (!user) {
    throw notFound('Usuário Não Encontrado.');
  }
  return user;
}

async function assertPassword(user, password, field = 'password') {
  if (!password || !(await bcrypt.compare(password, user.passwordHash))) {
    throw invalidField(field, WRONG_PASSWORD);
  }
}

async function getMe(userId) {
  return sanitizeUser(await findUser(userId));
}

/** Nome e e-mail. Trocar o e-mail pede a senha (RN-332). */
async function updateMe(userId, { name, email, password }) {
  const user = await findUser(userId);
  const changes = {};
  if (name !== undefined) {
    changes.name = name;
  }
  if (email !== undefined && email !== user.email) {
    await assertPassword(user, password);
    const taken = await User.count({ where: { email, id: { [Op.ne]: userId } } });
    if (taken > 0) {
      throw conflict('Dados já cadastrados.', { email: EMAIL_TAKEN });
    }
    changes.email = email;
  }
  await user.update(changes);
  return sanitizeUser(user);
}

/** RN-333: confere a senha atual, e a nova precisa ser diferente dela */
async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await findUser(userId);
  await assertPassword(user, currentPassword, 'currentPassword');
  if (currentPassword === newPassword) {
    throw invalidField('newPassword', 'A Nova Senha Precisa Ser Diferente da Atual.');
  }
  await user.update({ passwordHash: await hashPassword(newPassword) });
}

/** Só guarda a escolha: o método da segunda etapa está em aberto (RN-341) */
async function setTwoFactor(userId, enabled) {
  const user = await findUser(userId);
  await user.update({ twoFactorEnabled: enabled });
  return sanitizeUser(user);
}

/** Os dados do usuário saem em cascata pelas chaves estrangeiras (RN-339) */
async function deleteMe(userId, password) {
  const user = await findUser(userId);
  await assertPassword(user, password);
  await user.destroy();
}

/** Enviar os dados por e-mail depende do formato (RN-341) e de um serviço de e-mail, que não existe */
function requestDataExport() {
  throw new HttpError(501, 'NOT_IMPLEMENTED', 'A Exportação de Dados Ainda Não Está Disponível.');
}

/**
 * Os 2 últimos decks ou provas respondidos, do mais recente ao mais antigo, com o que o cartão da
 * Home mostra: nome, descrição (só deck) e quantidade de cards ou de questões (RN-112, RN-117).
 * Excluído, o item sai da tabela em cascata e o seguinte ocupa o lugar.
 */
async function listRecent(userId) {
  const rows = await RecentAccess.findAll({
    where: { userId },
    include: [
      { model: Deck, attributes: ['id', 'title', 'description', cardsCount] },
      { model: Exam, attributes: ['id', 'title', questionsCount] },
    ],
    order: [['accessedAt', 'DESC']],
    limit: RECENT_LIMIT,
  });
  return rows.map((row) =>
    row.Deck
      ? {
          type: 'deck',
          id: row.Deck.id,
          name: row.Deck.title,
          description: row.Deck.description ?? '',
          count: Number(row.Deck.get('cardsCount')),
          accessedAt: row.accessedAt,
        }
      : {
          type: 'exam',
          id: row.Exam.id,
          name: row.Exam.title,
          count: Number(row.Exam.get('questionsCount')),
          accessedAt: row.accessedAt,
        },
  );
}

async function listAvatars(userId) {
  const user = await findUser(userId);
  const level = levelForCoins(user.coins);
  const selectedId = sanitizeUser(user).avatarId;
  const avatars = await Avatar.findAll({ order: [['requiredLevel', 'ASC']] });
  return avatars.map((avatar) => ({
    id: avatar.id,
    name: avatar.name,
    imageKey: avatar.imageKey,
    upgraded: avatar.upgraded,
    requiredLevel: avatar.requiredLevel,
    unlocked: avatar.requiredLevel <= level,
    selected: avatar.id === selectedId,
  }));
}

async function listBackgrounds(userId) {
  const user = await findUser(userId);
  const level = levelForCoins(user.coins);
  const backgrounds = await Background.findAll({ order: [['requiredLevel', 'ASC']] });
  return backgrounds.map((background) => ({
    id: background.id,
    name: background.name,
    imageKey: background.imageKey,
    character: background.character,
    requiredLevel: background.requiredLevel,
    unlocked: background.requiredLevel <= level,
    selected: background.id === user.backgroundId,
  }));
}

function assertUnlocked(item, user, message) {
  if (!item) {
    throw notFound(message);
  }
  if (item.requiredLevel > levelForCoins(user.coins)) {
    throw forbidden('Esse Item Ainda Não Foi Liberado.', 'ITEM_LOCKED');
  }
}

async function selectAvatar(userId, avatarId) {
  const user = await findUser(userId);
  assertUnlocked(await Avatar.findByPk(avatarId), user, 'Avatar Não Encontrado.');
  await user.update({ avatarId });
  return sanitizeUser(user);
}

/** null tira o fundo (RN-336) */
async function selectBackground(userId, backgroundId) {
  const user = await findUser(userId);
  if (backgroundId !== null) {
    assertUnlocked(await Background.findByPk(backgroundId), user, 'Fundo Não Encontrado.');
  }
  await user.update({ backgroundId });
  return sanitizeUser(user);
}

module.exports = {
  getMe,
  updateMe,
  changePassword,
  setTwoFactor,
  deleteMe,
  requestDataExport,
  listRecent,
  listAvatars,
  listBackgrounds,
  selectAvatar,
  selectBackground,
};
