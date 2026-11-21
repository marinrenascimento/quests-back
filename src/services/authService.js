const bcrypt = require('bcryptjs');
const { Op, UniqueConstraintError } = require('sequelize');
const { User } = require('../models');
const { ROLES } = require('../config/permissions');
const { conflict, unauthorized } = require('../utils/httpError');
const { sanitizeUser } = require('../utils/sanitizeUser');
const jwtService = require('./jwtService');

const BCRYPT_ROUNDS = 10;
const USERNAME_TAKEN = 'Esse Usuário Já Está em Uso.';
const EMAIL_TAKEN = 'Esse E-mail Já Está em Uso.';

const hashPassword = (password) => bcrypt.hash(password, BCRYPT_ROUNDS);

async function register({ name, username, email, password }) {
  const existing = await User.findOne({
    where: { [Op.or]: [{ username }, { email }] },
    attributes: ['username', 'email'],
  });
  if (existing) {
    const fields = {
      ...(existing.email === email && { email: EMAIL_TAKEN }),
      ...(existing.username === username && { username: USERNAME_TAKEN }),
    };
    throw conflict('Dados já cadastrados.', fields);
  }

  try {
    const user = await User.create({
      name,
      username,
      email,
      passwordHash: await hashPassword(password),
      role: ROLES.VISITOR,
    });
    return sanitizeUser(user);
  } catch (err) {
    if (err instanceof UniqueConstraintError) {
      throw conflict('Dados já cadastrados.');
    }
    throw err;
  }
}

async function login({ username, password, remember }) {
  const user = await User.findOne({ where: { username } });
  // A mesma mensagem nos dois casos: não revela se foi o usuário ou a senha que errou
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw unauthorized('Usuário ou Senha Incorretos.', 'INVALID_CREDENTIALS');
  }
  return {
    accessToken: jwtService.signAccessToken(user, { remember }),
    tokenType: 'Bearer',
    user: sanitizeUser(user),
  };
}

module.exports = { register, login, hashPassword, EMAIL_TAKEN };
