const { hasPermission } = require('../../src/config/permissions');
const requirePermission = require('../../src/middlewares/requirePermission');
const requireRole = require('../../src/middlewares/requireRole');

const run = (middleware, authUser) => {
  const next = vi.fn();
  middleware({ authUser }, {}, next);
  return next;
};

describe('hasPermission', () => {
  it('segue o mapa de permissões por role', () => {
    expect(hasPermission('admin', 'users:read')).toBe(true);
    expect(hasPermission('admin', 'decks:write')).toBe(true);
    expect(hasPermission('visitante', 'decks:write')).toBe(true);
    expect(hasPermission('visitante', 'users:read')).toBe(false);
  });

  it('nega role desconhecido', () => {
    expect(hasPermission('outro', 'decks:read')).toBe(false);
    expect(hasPermission(undefined, 'decks:read')).toBe(false);
  });
});

describe('requireRole', () => {
  it('deixa passar quem tem o role', () => {
    expect(run(requireRole('admin'), { role: 'admin' })).toHaveBeenCalledOnce();
  });

  it('responde 403 para quem não tem o role', () => {
    expect(() => run(requireRole('admin'), { role: 'visitante' })).toThrow(
      expect.objectContaining({ status: 403 }),
    );
  });

  it('responde 401 sem usuário', () => {
    expect(() => run(requireRole('admin'), undefined)).toThrow(expect.objectContaining({ status: 401 }));
  });
});

describe('requirePermission', () => {
  it('deixa passar quem tem a permissão', () => {
    expect(run(requirePermission('users:read'), { role: 'admin' })).toHaveBeenCalledOnce();
  });

  it('responde 403 para quem não tem a permissão', () => {
    expect(() => run(requirePermission('users:read'), { role: 'visitante' })).toThrow(
      expect.objectContaining({ status: 403 }),
    );
  });

  it('responde 401 sem usuário', () => {
    expect(() => run(requirePermission('users:read'), undefined)).toThrow(
      expect.objectContaining({ status: 401 }),
    );
  });
});
