const { z } = require('zod');

/** Texto obrigatório, sem espaços nas pontas */
const requiredText = (message) => z.string({ error: message }).trim().min(1, message);

/** Id recebido no corpo de uma requisição */
const idField = (message) => z.string({ error: message }).trim().min(1, message);

/** Query das listas: ?cursor=<id>&limit=<n> */
const paginationQuery = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce
    .number({ error: 'Limite inválido.' })
    .int('Limite inválido.')
    .min(1, 'Limite inválido.')
    .max(100, 'O limite máximo é 100.')
    .default(20),
});

const searchQuery = z.object({ search: z.string().optional() });

/** Quantidade do estudo por disciplina (RN-081 e RN-262) */
const quantityField = z
  .number({ error: 'Informe a Quantidade.' })
  .int('Quantidade inválida.')
  .min(1, 'Quantidade inválida.')
  .max(100, 'Quantidade inválida.');

module.exports = { requiredText, idField, paginationQuery, searchQuery, quantityField };
