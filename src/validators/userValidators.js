const { z } = require('zod');
const { ROLES } = require('../config/permissions');

const roleBody = z.object({
  role: z.enum(Object.values(ROLES), { error: 'Role inválido.' }),
});

module.exports = { roleBody };
