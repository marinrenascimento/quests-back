// Mapa de permissões por role (RBAC). O admin tem tudo o que o visitante tem e mais a gestão de
// usuários. Ser admin não dá acesso aos decks e provas dos outros: os dados continuam sendo do dono.
const ROLES = { ADMIN: 'admin', VISITOR: 'visitante' };

const VISITOR_PERMISSIONS = [
  'profile:read',
  'profile:write',
  'subjects:read',
  'subjects:write',
  'decks:read',
  'decks:write',
  'exams:read',
  'exams:write',
  'study:use',
  'ranking:read',
  'reports:read',
  'games:play',
];

const ROLE_PERMISSIONS = {
  [ROLES.VISITOR]: VISITOR_PERMISSIONS,
  [ROLES.ADMIN]: [...VISITOR_PERMISSIONS, 'users:read', 'users:write'],
};

function hasPermission(role, permission) {
  return (ROLE_PERMISSIONS[role] ?? []).includes(permission);
}

module.exports = { ROLES, ROLE_PERMISSIONS, hasPermission };
