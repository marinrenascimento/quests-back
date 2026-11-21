const jwtService = require('../services/jwtService');
const { User } = require('../models');
const { unauthorized } = require('../utils/httpError');

/** Valida o "Authorization: Bearer <token>" e coloca o usuário em req.authUser */
async function requireAuth(req, res, next) {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw unauthorized('Token não enviado.');
  }

  let payload;
  try {
    payload = jwtService.verifyAccessToken(token);
  } catch {
    throw unauthorized('Token inválido ou expirado.');
  }

  // Busca no banco para o role estar sempre atualizado e o token de conta excluída não valer mais
  const user = await User.findByPk(payload.sub, { attributes: ['id', 'email', 'role'] });
  if (!user) {
    throw unauthorized('Token inválido ou expirado.');
  }

  req.authUser = { id: user.id, email: user.email, role: user.role };
  next();
}

module.exports = requireAuth;
