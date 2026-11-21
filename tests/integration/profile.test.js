const bcrypt = require('bcryptjs');
const { api, closeDb, createTopic, createUser, migrate, questionData } = require('../helpers/db');
const { Avatar, Background, CoinTransaction, Deck, Exam, Question, User, sequelize } = require('../../src/models');

describe('perfil', () => {
  beforeAll(async () => {
    await migrate();
    await Avatar.bulkCreate([
      { id: 'cavaleiro', imageKey: 'a.png', name: 'Cavaleiro', upgraded: false, requiredLevel: 0 },
      { id: 'goblin', imageKey: 'b.png', name: 'Goblin', upgraded: false, requiredLevel: 1 },
    ]);
    await Background.create({ id: 'fundo', imageKey: 'c.png', name: 'Fundo', character: 'Rei', requiredLevel: 14 });
  });
  afterAll(closeDb);

  it('/me traz os dados sem o hash, com o avatar padrão do nível 0', async () => {
    const { client } = await createUser('perfil1');
    const { body } = await client.get('/me').expect(200);
    expect(body).toMatchObject({ username: 'perfil1', avatarId: 'cavaleiro', backgroundId: null, streakDays: 0 });
    expect(body.passwordHash).toBeUndefined();
  });

  it('trocar o e-mail pede a senha e recusa e-mail em uso', async () => {
    const { client } = await createUser('perfil2');
    await createUser('perfil3');
    await client.patch('/me').send({ name: 'Novo Nome' }).expect(200);
    await client.patch('/me').send({ email: 'novo@teste.com' }).expect(400);
    await client.patch('/me').send({ email: 'novo@teste.com', password: 'errada' }).expect(400);
    await client.patch('/me').send({ email: 'perfil3@teste.com', password: 'Senha1234' }).expect(409);
    const { body } = await client.patch('/me').send({ email: 'NOVO@teste.com', password: 'Senha1234' }).expect(200);
    expect(body.email).toBe('novo@teste.com');
  });

  it('troca a senha conferindo a atual, e a nova segue a regra e é diferente', async () => {
    const { client } = await createUser('perfil4');
    await client.put('/me/password').send({ currentPassword: 'errada', newPassword: 'Nova12345' }).expect(400);
    await client.put('/me/password').send({ currentPassword: 'Senha1234', newPassword: 'curta1' }).expect(400);
    await client.put('/me/password').send({ currentPassword: 'Senha1234', newPassword: 'Senha1234' }).expect(400);
    await client.put('/me/password').send({ currentPassword: 'Senha1234', newPassword: 'Nova12345' }).expect(204);
    await api().post('/auth/login').send({ username: 'perfil4', password: 'Senha1234' }).expect(401);
    await api().post('/auth/login').send({ username: 'perfil4', password: 'Nova12345' }).expect(200);
    const saved = await User.findOne({ where: { username: 'perfil4' } });
    expect(await bcrypt.compare('Nova12345', saved.passwordHash)).toBe(true);
  });

  it('só escolhe avatar e fundo liberados pelo nível', async () => {
    const { client, user } = await createUser('perfil5');
    await client.patch('/me/avatar').send({ avatarId: 'goblin' }).expect(403);
    await client.patch('/me/avatar').send({ avatarId: 'nao-existe' }).expect(404);
    await client.patch('/me/background').send({ backgroundId: 'fundo' }).expect(403);

    await User.update({ coins: 14000 }, { where: { id: user.id } });
    const { body } = await client.patch('/me/avatar').send({ avatarId: 'goblin' }).expect(200);
    expect(body.avatarId).toBe('goblin');
    await client.patch('/me/background').send({ backgroundId: 'fundo' }).expect(200);
    const off = await client.patch('/me/background').send({ backgroundId: null }).expect(200);
    expect(off.body.backgroundId).toBeNull();

    const avatars = await client.get('/me/avatars').expect(200);
    expect(avatars.body.items.find((item) => item.id === 'goblin')).toMatchObject({ unlocked: true, selected: true });
  });

  it('liga e desliga a autenticação em duas etapas e a exportação responde 501', async () => {
    const { client } = await createUser('perfil6');
    const { body } = await client.patch('/me/two-factor').send({ enabled: true }).expect(200);
    expect(body.twoFactorEnabled).toBe(true);
    await client.post('/me/data-export').expect(501);
  });

  it('excluir a conta confere a senha, apaga os dados e invalida o token', async () => {
    const { client, user } = await createUser('perfil7');
    const { topic } = await createTopic();
    const deck = await client
      .post('/decks')
      .send({ title: 'D', cards: [{ topicId: topic.id, front: 'f', back: 'b' }] })
      .expect(201);
    const exam = await client
      .post('/exams')
      .send({ title: 'P', questions: [questionData(topic.id)] })
      .expect(201);
    const attempt = await client.post(`/exams/${exam.body.id}/attempts`).expect(201);
    const [question] = attempt.body.questions;
    await client
      .post(`/attempts/${attempt.body.attemptId}/submit`)
      .send({ answers: [{ questionId: question.id, alternativeId: question.alternatives[0].id }] })
      .expect(200);

    await client.delete('/me').send({ password: 'errada' }).expect(400);
    await client.delete('/me').send({}).expect(400);
    await client.delete('/me').send({ password: 'Senha1234' }).expect(204);

    await client.get('/me').expect(401);
    expect(await Deck.findByPk(deck.body.id)).toBeNull();
    // A prova não pode sobrar sem dono: viraria uma prova de vestibular
    expect(await Exam.findByPk(exam.body.id)).toBeNull();
    expect(await Question.count({ where: { id: question.id }, paranoid: false })).toBe(0);
    expect(await CoinTransaction.count({ where: { userId: user.id } })).toBe(0);
    const [{ count }] = await sequelize.query('SELECT COUNT(*) AS count FROM attempt_answers', {
      type: sequelize.QueryTypes.SELECT,
    });
    expect(count).toBe(0);
  });
});
