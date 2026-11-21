const jwt = require('jsonwebtoken');
const env = require('../config/env');

/** Token com sub = id do usuário, email e expiração. "Lembrar de Mim" dá um token mais longo (RN-005). */
function signAccessToken(user, { remember = false } = {}) {
  return jwt.sign({ email: user.email }, env.jwtSecret, {
    subject: user.id,
    expiresIn: remember ? env.jwtRememberExpiresIn : env.jwtExpiresIn,
    algorithm: 'HS256',
  });
}

/** Devolve o conteúdo do token. Lança erro se ele for inválido ou estiver expirado. */
function verifyAccessToken(token) {
  return jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
}

module.exports = { signAccessToken, verifyAccessToken };
