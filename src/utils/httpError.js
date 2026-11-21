class HttpError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

const badRequest = (message, fields) => new HttpError(400, 'VALIDATION_ERROR', message, fields);
const invalidField = (field, message) => badRequest('Dados inválidos.', { [field]: message });
const unauthorized = (message = 'Token inválido ou ausente.', code = 'UNAUTHORIZED') =>
  new HttpError(401, code, message);
const forbidden = (message = 'Você não tem permissão para esta ação.', code = 'FORBIDDEN') =>
  new HttpError(403, code, message);
const notFound = (message = 'Não encontrado.') => new HttpError(404, 'NOT_FOUND', message);
const conflict = (message, fields, code = 'CONFLICT') => new HttpError(409, code, message, fields);

module.exports = { HttpError, badRequest, invalidField, unauthorized, forbidden, notFound, conflict };
