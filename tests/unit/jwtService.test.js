const jwt = require('jsonwebtoken');
const jwtService = require('../../src/services/jwtService');

const user = { id: 'user-1', email: 'a@teste.com' };

describe('jwtService', () => {
  it('assina com sub = id do usuário, email e expiração', () => {
    const payload = jwtService.verifyAccessToken(jwtService.signAccessToken(user));
    expect(payload.sub).toBe('user-1');
    expect(payload.email).toBe('a@teste.com');
    expect(payload.exp - payload.iat).toBe(3600);
  });

  it('usa a duração longa com "Lembrar de Mim"', () => {
    const payload = jwtService.verifyAccessToken(jwtService.signAccessToken(user, { remember: true }));
    expect(payload.exp - payload.iat).toBe(30 * 24 * 3600);
  });

  it('recusa token alterado', () => {
    const token = jwtService.signAccessToken(user);
    expect(() => jwtService.verifyAccessToken(`${token}x`)).toThrow();
  });

  it('recusa token assinado com outra chave', () => {
    const token = jwt.sign({ email: user.email }, 'outra-chave', { subject: user.id });
    expect(() => jwtService.verifyAccessToken(token)).toThrow();
  });

  it('recusa token expirado', () => {
    const token = jwt.sign({ email: user.email }, process.env.JWT_SECRET, {
      subject: user.id,
      expiresIn: -10,
    });
    expect(() => jwtService.verifyAccessToken(token)).toThrow(/expired/);
  });

  it('recusa token sem assinatura (alg none)', () => {
    const token = jwt.sign({ email: user.email }, null, { subject: user.id, algorithm: 'none' });
    expect(() => jwtService.verifyAccessToken(token)).toThrow();
  });
});
