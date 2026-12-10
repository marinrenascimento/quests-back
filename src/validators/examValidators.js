const { z } = require('zod');
const { QUESTION_DIFFICULTIES } = require('../config/enums');
const { idField, paginationQuery, quantityField, requiredText } = require('./common');

const alternativeFields = z.object({
  id: z.string().min(1).optional(),
  text: requiredText('Informe o Texto da Alternativa.'),
  isCorrect: z.boolean().default(false),
});

// Mínimo e máximo de alternativas continuam em aberto (RN-257): a exigência é ter uma correta
const alternativesField = z
  .array(alternativeFields, { error: 'Adicione as Alternativas.' })
  .refine((items) => items.filter((item) => item.isCorrect).length === 1, 'Marque Uma Alternativa Correta.');

const questionFields = z.object({
  topicId: idField('Informe o Conteúdo.'),
  title: requiredText('Informe o Título.'),
  statement: requiredText('Informe o Enunciado.'),
  difficulty: z.enum(QUESTION_DIFFICULTIES, { error: 'Informe o Nível de Dificuldade.' }),
  alternatives: alternativesField,
});

const examTitleField = requiredText('Informe o Nome da Prova.');

// Editar a prova: o nome é o único campo da prova no cadastro; as questões têm rotas próprias (RN-382)
const examPatchBody = z.object({ title: examTitleField });

const createExamBody = z.object({
  title: examTitleField,
  // A prova do usuário não fica sem questões (RN-259)
  questions: z
    .array(questionFields, { error: 'Adicione Pelo Menos 1 Questão.' })
    .min(1, 'Adicione Pelo Menos 1 Questão.'),
});

const studyExamBody = z.object({
  subjectId: idField('Informe a Disciplina.'),
  topicId: z.string().min(1).optional(),
  difficulty: z.enum(QUESTION_DIFFICULTIES, { error: 'Dificuldade inválida.' }).optional(),
  quantity: quantityField,
});

// Sem retomar a prova (RN-159), as respostas chegam todas na entrega. Questão fora da lista: em branco.
const submitAttemptBody = z.object({
  answers: z
    .array(
      z.object({
        questionId: idField('Informe a Questão.'),
        alternativeId: idField('Informe a Alternativa.'),
      }),
      { error: 'Envie a lista de respostas.' },
    )
    .refine(
      (answers) => new Set(answers.map((answer) => answer.questionId)).size === answers.length,
      'Cada Questão Só Pode Ter Uma Resposta.',
    ),
});

/** Lista de questões: ?details=true traz cada questão completa, com o gabarito */
const questionListQuery = paginationQuery.extend({
  details: z
    .enum(['true', 'false'], { error: 'Valor inválido.' })
    .default('false')
    .transform((value) => value === 'true'),
});

module.exports = {
  questionListQuery,
  questionBody: questionFields,
  questionPatchBody: questionFields.partial(),
  createExamBody,
  examPatchBody,
  studyExamBody,
  submitAttemptBody,
};
