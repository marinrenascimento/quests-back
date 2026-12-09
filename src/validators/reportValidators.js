const { z } = require('zod');

const reportQuery = z.object({
  period: z.enum(['semanal', 'mensal'], { error: 'Período inválido.' }).default('semanal'),
});

/** O Rank mostra só os 20 primeiros (RN-099); quem está abaixo se vê só no próprio cartão */
const RANKING_SIZE = 20;

const rankingQuery = z.object({
  limit: z.coerce
    .number({ error: 'Limite inválido.' })
    .int('Limite inválido.')
    .min(1, 'Limite inválido.')
    .max(RANKING_SIZE, 'Limite inválido.')
    .default(RANKING_SIZE),
});

module.exports = { reportQuery, rankingQuery, RANKING_SIZE };
