const { z } = require('zod');
const { REVIEW_DIFFICULTIES } = require('../config/enums');
const { idField, quantityField, requiredText } = require('./common');

/** RN-036: frente e verso do card com até 70 caracteres; descrição do deck com até 120 */
const CARD_SIDE_MAX = 70;
const DECK_DESCRIPTION_MAX = 120;

const cardFields = z.object({
  topicId: idField('Informe o Conteúdo.'),
  front: requiredText('Informe a Frente do Card.').max(
    CARD_SIDE_MAX,
    'A Frente do Card Pode Ter Até 70 Caracteres.',
  ),
  back: requiredText('Informe o Verso do Card.').max(
    CARD_SIDE_MAX,
    'O Verso do Card Pode Ter Até 70 Caracteres.',
  ),
});

// O nome do deck pode repetir: dois decks com o mesmo nome são decks diferentes (RN-036)
const deckFields = z.object({
  title: requiredText('Informe o Nome do Deck.'),
  description: z
    .string()
    .trim()
    .max(DECK_DESCRIPTION_MAX, 'A Descrição do Deck Pode Ter Até 120 Caracteres.')
    .optional(),
});

const createDeckBody = deckFields.extend({
  // Não existe deck sem cards (RN-034)
  cards: z.array(cardFields, { error: 'Cadastre Pelo Menos 1 Card.' }).min(1, 'Cadastre Pelo Menos 1 Card.'),
});

const difficultyBody = z.object({
  difficulty: z.enum(REVIEW_DIFFICULTIES, { error: 'Dificuldade inválida.' }),
  sessionId: z.string().min(1).optional(),
});

const studySubjectBody = z.object({
  subjectId: idField('Informe a Disciplina.'),
  topicId: z.string().min(1).optional(),
  quantity: quantityField,
});

module.exports = {
  cardBody: cardFields,
  cardPatchBody: cardFields.partial(),
  createDeckBody,
  // Editar o deck: os mesmos campos e validações do cadastro, sem os cards (RN-380)
  deckPatchBody: deckFields
    .partial()
    .refine((body) => Object.keys(body).length > 0, 'Informe o Nome ou a Descrição do Deck.'),
  difficultyBody,
  studySubjectBody,
};
