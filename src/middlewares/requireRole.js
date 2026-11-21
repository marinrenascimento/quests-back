const { forbidden, unauthorized } = require('../utils/httpError');

/** Só deixa passar quem tem um dos roles. Vem depois do requireAuth. */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.authUser) {
      throw unauthorized();
    }
    if (!roles.includes(req.authUser.role)) {
      throw forbidden();
    }
    next();
  };
}

module.exports = requireRole;
