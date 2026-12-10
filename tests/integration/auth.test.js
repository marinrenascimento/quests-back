const { api, closeDb, createUser, migrate } = require('../helpers/db');
const jwt = require('jsonwebtoken');
const { User } = require('../../src/models');

const valid = { name: 'Ana', username: 'ana_lu', email: 'ana@teste.com', password: 'Senha1234' };

describe('autenticação', () => {
  beforeAll(migrate);
  afterAll(closeDb);

  it('cadastra, guarda só o hash e nunca devolve o hash', async () => {
    const { status, body } = await api().post('/auth/register').send(valid);
    expect(status).toBe(201);
    expect(JSON.stringify(body)).not.toContain('passwordHash');
    expect(body.user).toMatchObject({ username: 'ana_lu', role: 'visitante', coins: 0, level: 0 });

    const saved = await User.findOne({ where: { username: 'ana_lu' } });
    expect(saved.passwordHash).not.toBe(valid.password);
    expect(saved.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  it('não deixa escolher o role no cadastro', async () => {
    const { body } = await api()
      .post('/auth/register')
      .send({ ...valid, username: 'esperta', email: 'esperta@teste.com', role: 'admin' })
      .expect(201);
    expect(body.user.role).toBe('visitante');
  });

  it('responde 409 com e-mail repetido, sem diferenciar maiúsculas', async () => {
    const { status, body } = await api()
      .post('/auth/register')
      .send({ ...valid, username: 'outra', email: 'ANA@teste.com' });
    expect(status).toBe(409);
    expect(body.error.fields.email).toBeDefined();
  });

  it('responde 409 com usuário repetido', async () => {
    const { status, body } = await api()
      .post('/auth/register')
      .send({ ...valid, email: 'outra@teste.com' });
    expect(status).toBe(409);
    expect(body.error.fields.username).toBeDefined();
  });

  it('responde 409 com usuário repetido em outras maiúsculas (RN-011)', async () => {
    const { status, body } = await api()
      .post('/auth/register')
      .send({ ...valid, username: 'ANA_LU', email: 'outra@teste.com' });
    expect(status).toBe(409);
    expect(body.error.fields.username).toBeDefined();
    expect(body.error.fields.email).toBeUndefined();
  });

  it.each([
    ['nome faltando', { name: undefined }, 'name'],
    ['e-mail inválido', { email: 'ana' }, 'email'],
    ['senha curta', { password: 'a1' }, 'password'],
    ['senha sem número', { password: 'somenteletras' }, 'password'],
    ['senha sem letra', { password: '1234567890' }, 'password'],
  ])('responde 400: %s', async (_name, change, field) => {
    const { status, body } = await api()
      .post('/auth/register')
      .send({ ...valid, username: 'novinha', email: 'nova@teste.com', ...change });
    expect(status).toBe(400);
    expect(body.error.fields[field]).toBeDefined();
  });

  it.each([
    ['com 4 caracteres', 'joao'],
    ['com 16 caracteres', 'abcdefghijklmnop'],
    ['começando com _', '_joao1'],
    ['com espaço', 'joao silva'],
    ['com acento', 'joãozinho'],
    ['com hífen', 'joao-silva'],
    ['com ponto', 'joao.silva'],
    ['com @', 'joao@silva'],
  ])('recusa o usuário %s (RN-011)', async (_name, username) => {
    const { status, body } = await api()
      .post('/auth/register')
      .send({ ...valid, username, email: 'regra@teste.com' });
    expect(status).toBe(400);
    expect(body.error.fields.username).toBeDefined();
  });

  it.each([
    ['com 5 caracteres', 'Joao1'],
    ['com 15 caracteres', 'abcdefghijklmno'],
    ['com _ no meio e no fim', 'joao_da_silva_'],
    ['começando com número', '1joao'],
  ])('aceita o usuário %s (RN-011)', async (_name, username) => {
    await api()
      .post('/auth/register')
      .send({ ...valid, username, email: `${username.toLowerCase()}@regra.com` })
      .expect(201);
  });

  it('a conta antiga com usuário fora da regra continua entrando (RN-011)', async () => {
    const { body } = await api()
      .post('/auth/register')
      .send({ ...valid, username: 'antigo', email: 'antigo@teste.com' })
      .expect(201);
    await User.update({ username: 'dur' }, { where: { id: body.user.id } });
    const login = await api().post('/auth/login').send({ username: 'DUR', password: valid.password }).expect(200);
    expect(login.body.user.username).toBe('dur');
  });

  it('o usuário não muda depois do cadastro (RN-011)', async () => {
    const user = await createUser('fixo1');
    const { body } = await user.client.patch('/me').send({ name: 'Outro Nome', username: 'trocado' }).expect(200);
    expect(body).toMatchObject({ name: 'Outro Nome', username: 'fixo1' });
    await api().post('/auth/login').send({ username: 'trocado', password: 'Senha1234' }).expect(401);
  });

  it('responde 400 com JSON malformado', async () => {
    await api().post('/auth/login').set('Content-Type', 'application/json').send('{ruim').expect(400);
  });

  it('o login devolve accessToken, tokenType e user, com sub e email no token', async () => {
    const { status, body } = await api().post('/auth/login').send({ username: ' ana_lu ', password: valid.password });
    expect(status).toBe(200);
    expect(body.tokenType).toBe('Bearer');
    expect(body.user.role).toBe('visitante');
    expect(JSON.stringify(body.user)).not.toContain('passwordHash');
    const payload = jwt.decode(body.accessToken);
    expect(payload.sub).toBe(body.user.id);
    expect(payload.email).toBe('ana@teste.com');
  });

  it('o login não diferencia maiúsculas no usuário, só na senha (RN-011)', async () => {
    const { body } = await api().post('/auth/login').send({ username: 'Ana_Lu', password: valid.password }).expect(200);
    expect(body.user.username).toBe('ana_lu');
    await api().post('/auth/login').send({ username: 'ANA_LU', password: valid.password.toUpperCase() }).expect(401);
  });

  it('o login responde 400 sem dados e 401 com credenciais erradas, com a mesma mensagem', async () => {
    await api().post('/auth/login').send({}).expect(400);
    const wrongPassword = await api().post('/auth/login').send({ username: 'ana_lu', password: 'errada123' }).expect(401);
    const wrongUser = await api().post('/auth/login').send({ username: 'ninguem', password: 'errada123' }).expect(401);
    expect(wrongPassword.body.error.message).toBe(wrongUser.body.error.message);
  });

  it('rotas protegidas respondem 401 sem token, com token inválido e com token expirado', async () => {
    await api().get('/me').expect(401);
    await api().get('/me').set('Authorization', 'Bearer abc').expect(401);
    const expired = jwt.sign({ email: 'a' }, process.env.JWT_SECRET, { subject: 'x', expiresIn: -10 });
    await api().get('/me').set('Authorization', `Bearer ${expired}`).expect(401);
  });

  it('visitante recebe 403 em rota de admin e admin passa', async () => {
    const visitor = await createUser('visitante1');
    await visitor.client.get('/users').expect(403);
    await visitor.client.patch(`/users/${visitor.user.id}/role`).send({ role: 'admin' }).expect(403);

    const admin = await createUser('admin1');
    await User.update({ role: 'admin' }, { where: { id: admin.user.id } });

    const { body } = await admin.client.get('/users').expect(200);
    expect(body.items.length).toBeGreaterThan(0);
    expect(JSON.stringify(body)).not.toContain('passwordHash');

    await admin.client.patch(`/users/${visitor.user.id}/role`).send({ role: 'admin' }).expect(200);
    await visitor.client.get('/users').expect(200);
    await admin.client.patch(`/users/${admin.user.id}/role`).send({ role: 'visitante' }).expect(400);
  });
});
