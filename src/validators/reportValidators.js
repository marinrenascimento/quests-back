const { z } = require('zod');

const reportQuery = z.object({
  period: z.enum(['semanal', 'mensal'], { error: 'Período inválido.' }).default('semanal'),
});

const rankingQuery = z.object({
  limit: z.coerce
    .number({ error: 'Limite inválido.' })
    .int('Limite inválido.')
    .min(1, 'Limite inválido.')
    .max(500, 'Limite inválido.')
    .default(100),
});

module.exports = { reportQuery, rankingQuery };
