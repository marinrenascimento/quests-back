const { z } = require('zod');
const { requiredText } = require('./common');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MESSAGE = 'A senha precisa ter pelo menos 8 caracteres, com letras e números.';

/** RN-009. É mais rígida que o mínimo de 6 caracteres pedido na aula. */
const passwordField = z
  .string({ error: 'Informe a Senha.' })
  .refine((value) => value.length >= 8 && /\p{L}/u.test(value) && /\d/.test(value), PASSWORD_MESSAGE);

const emailField = z
  .string({ error: 'Informe o E-mail.' })
  .trim()
  .toLowerCase()
  .regex(EMAIL_REGEX, 'Informe um E-mail válido.');

// O role não faz parte do cadastro: toda conta nova é "visitante"
const registerBody = z.object({
  name: requiredText('Informe o Nome.'),
  username: requiredText('Informe o Usuário.'),
  email: emailField,
  password: passwordField,
});

const loginBody = z.object({
  username: requiredText('Informe o Usuário.'),
  password: z.string({ error: 'Informe a Senha.' }).min(1, 'Informe a Senha.'),
  remember: z.boolean().default(false),
});

module.exports = { registerBody, loginBody, passwordField, emailField };
