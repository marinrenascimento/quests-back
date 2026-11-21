const { z } = require('zod');
const { requiredText } = require('./common');

const subjectBody = z.object({ name: requiredText('Informe a Disciplina.') });
const topicBody = z.object({ name: requiredText('Informe o Conteúdo.') });

module.exports = { subjectBody, topicBody };
