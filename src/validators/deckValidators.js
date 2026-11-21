const { z } = require('zod');
const { REVIEW_DIFFICULTIES } = require('../config/enums');
const { idField, quantityField, requiredText } = require('./common');

const cardFields = z.object({
  topicId: idField('Informe o Conteúdo.'),
  front: requiredText('Informe a Frente do Card.'),
  back: requiredText('Informe o Verso do Card.'),
});

const createDeckBody = z.object({
  title: requiredText('Informe o Nome do Deck.'),
  description: z.string().trim().optional(),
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
  difficultyBody,
  studySubjectBody,
};
