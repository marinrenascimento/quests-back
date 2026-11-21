const { z } = require('zod');
const { requiredText } = require('./common');
const { emailField, passwordField } = require('./authValidators');

const updateMeBody = z.object({
  name: requiredText('Informe o Nome.').optional(),
  email: emailField.optional(),
  password: z.string().optional(),
});

const changePasswordBody = z.object({
  currentPassword: z.string({ error: 'Informe a Senha Atual.' }).min(1, 'Informe a Senha Atual.'),
  newPassword: passwordField,
});

const twoFactorBody = z.object({ enabled: z.boolean({ error: 'Informe se a opção está ligada.' }) });

const deleteMeBody = z.object({
  password: z.string({ error: 'Informe a Senha.' }).min(1, 'Informe a Senha.'),
});

const avatarBody = z.object({ avatarId: requiredText('Informe o Avatar.') });

const backgroundBody = z.object({
  backgroundId: z.string({ error: 'Informe o Fundo.' }).min(1, 'Informe o Fundo.').nullable(),
});

module.exports = {
  updateMeBody,
  changePasswordBody,
  twoFactorBody,
  deleteMeBody,
  avatarBody,
  backgroundBody,
};
