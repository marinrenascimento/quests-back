const { UniqueConstraintError } = require('sequelize');
const { HttpError } = require('../utils/httpError');

function notFoundHandler(req, res) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Rota não encontrada.' } });
}

// O Express só reconhece o tratador de erros se ele tiver os 4 parâmetros
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    res.status(err.status).json({
      error: { code: err.code, message: err.message, ...(err.fields && { fields: err.fields }) },
    });
    return;
  }
  if (err instanceof UniqueConstraintError) {
    res.status(409).json({ error: { code: 'CONFLICT', message: 'Esse registro já existe.' } });
    return;
  }
  // JSON malformado no corpo da requisição
  if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') {
    res.status(err.status).json({ error: { code: 'VALIDATION_ERROR', message: 'Corpo da requisição inválido.' } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Erro inesperado.' } });
}

module.exports = { notFoundHandler, errorHandler };
