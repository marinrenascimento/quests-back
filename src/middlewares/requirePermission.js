const { hasPermission } = require('../config/permissions');
const { forbidden, unauthorized } = require('../utils/httpError');

/** Só deixa passar quem tem a permissão no mapa de permissões. Vem depois do requireAuth. */
function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.authUser) {
      throw unauthorized();
    }
    if (!hasPermission(req.authUser.role, permission)) {
      throw forbidden();
    }
    next();
  };
}

module.exports = requirePermission;
