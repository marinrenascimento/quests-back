const { z } = require('zod');
const { requiredText } = require('./common');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MESSAGE = 'A senha precisa ter pelo menos 8 caracteres, com letras e números.';

/** RN-011: de 5 a 15 caracteres, só letras sem acento, números e "_", sem começar com "_" */
const USERNAME_MIN = 5;
const USERNAME_MAX = 15;
const USERNAME_REGEX = /^[A-Za-z0-9][A-Za-z0-9_]*$/;
const USERNAME_LENGTH_MESSAGE = 'O Usuário Precisa Ter de 5 a 15 Caracteres.';
const USERNAME_CHARS_MESSAGE = 'Use Só Letras, Números e _ (Sem Começar com _).';

/** RN-009. É mais rígida que o mínimo de 6 caracteres pedido na aula. */
const passwordField = z
  .string({ error: 'Informe a Senha.' })
  .refine((value) => value.length >= 8 && /\p{L}/u.test(value) && /\d/.test(value), PASSWORD_MESSAGE);

const emailField = z
  .string({ error: 'Informe o E-mail.' })
  .trim()
  .toLowerCase()
  .regex(EMAIL_REGEX, 'Informe um E-mail válido.');

/**
 * Usuário do cadastro (RN-011). O login não confere o formato: as contas criadas antes da regra
 * continuam entrando. Maiúsculas não contam: "Joao" e "joao" são o mesmo usuário (authService).
 */
const usernameField = requiredText('Informe o Usuário.')
  .min(USERNAME_MIN, USERNAME_LENGTH_MESSAGE)
  .max(USERNAME_MAX, USERNAME_LENGTH_MESSAGE)
  .regex(USERNAME_REGEX, USERNAME_CHARS_MESSAGE);

// O role não faz parte do cadastro: toda conta nova é "visitante"
const registerBody = z.object({
  name: requiredText('Informe o Nome.'),
  username: usernameField,
  email: emailField,
  password: passwordField,
});

const loginBody = z.object({
  username: requiredText('Informe o Usuário.'),
  password: z.string({ error: 'Informe a Senha.' }).min(1, 'Informe a Senha.'),
  remember: z.boolean().default(false),
});

module.exports = { registerBody, loginBody, passwordField, emailField };
