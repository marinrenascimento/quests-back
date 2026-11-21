const { z } = require('zod');

const startSessionBody = z
  .object({
    deckId: z.string().min(1).optional(),
    subjectId: z.string().min(1).optional(),
    topicId: z.string().min(1).optional(),
  })
  .refine((body) => Boolean(body.deckId) !== Boolean(body.subjectId), {
    message: 'Informe o Deck ou a Disciplina.',
    path: ['deckId'],
  });

const finishSessionBody = z.object({
  completed: z.boolean({ error: 'Informe se a revisão foi concluída.' }),
});

module.exports = { startSessionBody, finishSessionBody };
