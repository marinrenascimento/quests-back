const { badRequest } = require('../utils/httpError');

/** Valida body, query e params com Zod. Os dados limpos ficam em req.validated. */
function validate(schemas) {
  return (req, res, next) => {
    const validated = {};
    const fields = {};

    for (const [source, schema] of Object.entries(schemas)) {
      const result = schema.safeParse(req[source] ?? {});
      if (result.success) {
        validated[source] = result.data;
      } else {
        for (const issue of result.error.issues) {
          const field = issue.path.join('.') || source;
          fields[field] ??= issue.message;
        }
      }
    }

    if (Object.keys(fields).length > 0) {
      throw badRequest('Dados inválidos.', fields);
    }
    req.validated = validated;
    next();
  };
}

module.exports = validate;
