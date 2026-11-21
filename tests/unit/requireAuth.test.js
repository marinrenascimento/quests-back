const jwt = require('jsonwebtoken');
const requireAuth = require('../../src/middlewares/requireAuth');
const jwtService = require('../../src/services/jwtService');
const { User } = require('../../src/models');
const { HttpError } = require('../../src/utils/httpError');

const user = { id: 'user-1', email: 'a@teste.com', role: 'visitante' };
const withHeader = (authorization) => ({ headers: authorization ? { authorization } : {} });

describe('requireAuth', () => {
  afterEach(() => vi.restoreAllMocks());

  it('coloca o usuário, com o role, em req.authUser', async () => {
    vi.spyOn(User, 'findByPk').mockResolvedValue(user);
    const req = withHeader(`Bearer ${jwtService.signAccessToken(user)}`);
    const next = vi.fn();

    await requireAuth(req, {}, next);

    expect(req.authUser).toEqual({ id: 'user-1', email: 'a@teste.com', role: 'visitante' });
    expect(next).toHaveBeenCalledOnce();
  });

  it.each([
    ['sem cabeçalho', undefined],
    ['sem Bearer', 'Basic abc'],
    ['sem token', 'Bearer'],
    ['com token inválido', 'Bearer abc'],
  ])('responde 401 %s', async (_name, header) => {
    const next = vi.fn();
    await expect(requireAuth(withHeader(header), {}, next)).rejects.toMatchObject({ status: 401 });
    expect(next).not.toHaveBeenCalled();
  });

  it('responde 401 com token expirado', async () => {
    const token = jwt.sign({ email: user.email }, process.env.JWT_SECRET, {
      subject: user.id,
      expiresIn: -10,
    });
    await expect(requireAuth(withHeader(`Bearer ${token}`), {}, vi.fn())).rejects.toBeInstanceOf(HttpError);
  });

  it('responde 401 se o usuário do token não existe mais', async () => {
    vi.spyOn(User, 'findByPk').mockResolvedValue(null);
    const req = withHeader(`Bearer ${jwtService.signAccessToken(user)}`);
    await expect(requireAuth(req, {}, vi.fn())).rejects.toMatchObject({ status: 401 });
  });
});
