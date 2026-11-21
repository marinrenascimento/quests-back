const { closeDb, createTopic, createUser, migrate, questionData } = require('../helpers/db');
const { CoinTransaction, Deck, User } = require('../../src/models');

/** O total de moedas do usuário é sempre a soma do histórico */
async function expectCoinsMatchHistory(userId) {
  const user = await User.findByPk(userId);
  const history = (await CoinTransaction.sum('amount', { where: { userId } })) ?? 0;
  expect(user.coins).toBe(history);
  return user.coins;
}

describe('requisições simultâneas e paginação', () => {
  let topicId;

  beforeAll(async () => {
    await migrate();
    ({
      topic: { id: topicId },
    } = await createTopic());
  });
  afterAll(closeDb);

  it('entregas simultâneas da mesma prova só dão moedas uma vez', async () => {
    const { client, user } = await createUser('rapido');
    const { body: exam } = await client
      .post('/exams')
      .send({ title: 'P', questions: [questionData(topicId), questionData(topicId)] })
      .expect(201);
    const { body: attempt } = await client.post(`/exams/${exam.id}/attempts`).expect(201);
    const answers = attempt.questions.map((question) => ({
      questionId: question.id,
      alternativeId: question.alternatives[0].id,
    }));

    const responses = await Promise.all(
      Array.from({ length: 8 }, () => client.post(`/attempts/${attempt.attemptId}/submit`).send({ answers })),
    );
    const statuses = responses.map((response) => response.status).sort();

    expect(statuses).toEqual([200, 409, 409, 409, 409, 409, 409, 409]);
    // 2 acertos + 1 da sequência
    expect(await expectCoinsMatchHistory(user.id)).toBe(3);
  });

  it('encerrar a mesma sessão ao mesmo tempo só dá uma moeda', async () => {
    const { client, user } = await createUser('duplo');
    const { body: deck } = await client
      .post('/decks')
      .send({ title: 'D', cards: [{ topicId, front: 'f', back: 'b' }] })
      .expect(201);
    const { body: session } = await client.post('/review-sessions').send({ deckId: deck.id }).expect(201);

    const responses = await Promise.all(
      Array.from({ length: 6 }, () =>
        client.post(`/review-sessions/${session.id}/finish`).send({ completed: true }),
      ),
    );
    expect(responses.filter((response) => response.status === 200)).toHaveLength(1);
    expect(responses.filter((response) => response.status === 409)).toHaveLength(5);
    expect(await expectCoinsMatchHistory(user.id)).toBe(2);
  });

  it('adicionar cards ao mesmo tempo não repete posição', async () => {
    const { client } = await createUser('muitos');
    const { body: deck } = await client
      .post('/decks')
      .send({ title: 'D', cards: [{ topicId, front: '0', back: 'b' }] })
      .expect(201);

    const responses = await Promise.all(
      Array.from({ length: 10 }, (_, index) =>
        client.post(`/decks/${deck.id}/cards`).send({ topicId, front: `${index + 1}`, back: 'b' }),
      ),
    );
    expect(responses.every((response) => response.status === 201)).toBe(true);
    const { body } = await client.get(`/decks/${deck.id}`).expect(200);
    expect(body.cardsCount).toBe(11);
  });

  it('a lista de decks, mais novos primeiro, passa por todas as páginas sem repetir, mesmo com datas iguais', async () => {
    const { client, user } = await createUser('paginas');
    const sameDate = new Date('2026-01-01T12:00:00Z');
    await Deck.bulkCreate(
      Array.from({ length: 7 }, (_, index) => ({
        id: `empate-${index}`,
        userId: user.id,
        title: `Empate ${index}`,
        createdAt: sameDate,
        updatedAt: sameDate,
      })),
    );
    const { body: newest } = await client
      .post('/decks')
      .send({ title: 'Mais novo', cards: [{ topicId, front: 'f', back: 'b' }] })
      .expect(201);

    const seen = [];
    let cursor = null;
    do {
      const query = cursor ? `?limit=3&cursor=${cursor}` : '?limit=3';
      const { body } = await client.get(`/decks${query}`).expect(200);
      expect(body.items.length).toBeLessThanOrEqual(3);
      seen.push(...body.items.map((deck) => deck.id));
      cursor = body.nextCursor;
    } while (cursor);

    expect(seen).toHaveLength(8);
    expect(new Set(seen).size).toBe(8);
    expect(seen[0]).toBe(newest.id);
  });
});
