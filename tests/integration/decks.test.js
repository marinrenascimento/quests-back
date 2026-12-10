const { api, closeDb, createTopic, createUser, migrate } = require('../helpers/db');
const { CardReview, Deck, Flashcard, RecentAccess, ReviewSession, Subject } = require('../../src/models');

const card = (topicId, front = 'Frente') => ({ topicId, front, back: 'Verso' });

describe('disciplinas, decks e revisão', () => {
  let owner;
  let other;
  let topicId;

  beforeAll(async () => {
    await migrate();
    owner = await createUser('dono');
    other = await createUser('outro');
    const created = await createTopic();
    topicId = created.topic.id;
  });
  afterAll(closeDb);

  const createDeck = (fronts = ['A', 'B'], client = owner.client) =>
    client
      .post('/decks')
      .send({ title: 'Deck', description: 'Desc', cards: fronts.map((front) => card(topicId, front)) })
      .expect(201);

  it('busca e cria disciplinas sem diferenciar maiúsculas nem acentos', async () => {
    const search = await owner.client.get('/subjects?search=HISTOR').expect(200);
    expect(search.body.items.map((item) => item.name)).toContain('História');

    const { body } = await owner.client.post('/subjects').send({ name: 'Artes' }).expect(201);
    await owner.client.post('/subjects').send({ name: ' ÁRTES ' }).expect(409);
    await owner.client.post('/subjects').send({ name: '' }).expect(400);

    await owner.client.post(`/subjects/${body.id}/topics`).send({ name: 'Renascimento' }).expect(201);
    await owner.client.post(`/subjects/${body.id}/topics`).send({ name: 'RENASCIMENTO' }).expect(409);
    await owner.client.post('/subjects/nao-existe/topics').send({ name: 'X' }).expect(404);

    const topics = await owner.client.get(`/subjects/${body.id}/topics?search=rena`).expect(200);
    expect(topics.body.items).toHaveLength(1);
    expect((await Subject.findByPk(body.id)).createdById).toBe(owner.user.id);
  });

  it('cria o deck com os cards e calcula a quantidade', async () => {
    const { body } = await createDeck(['A', 'B', 'C']);
    expect(body).toMatchObject({ title: 'Deck', description: 'Desc', cardsCount: 3 });
    const list = await owner.client.get('/decks').expect(200);
    expect(list.body.items[0]).toMatchObject({ id: body.id, cardsCount: 3 });
  });

  it('recusa deck sem cards, sem título ou com conteúdo inexistente, sem salvar nada', async () => {
    const before = await Deck.count();
    await owner.client.post('/decks').send({ title: 'D', cards: [] }).expect(400);
    await owner.client.post('/decks').send({ cards: [card(topicId)] }).expect(400);
    await owner.client.post('/decks').send({ title: 'D', cards: [card('nao-existe')] }).expect(400);
    expect(await Deck.count()).toBe(before);
  });

  it('limita a descrição do deck a 120 e a frente e o verso do card a 70 caracteres (RN-036)', async () => {
    const text = (length) => 'x'.repeat(length);
    const deckWith = (description, cards = [card(topicId)]) =>
      owner.client.post('/decks').send({ title: 'Limites', description, cards });

    const before = await Deck.count();
    const longDescription = await deckWith(text(121)).expect(400);
    expect(longDescription.body.error.fields.description).toBeDefined();
    await deckWith('d', [{ topicId, front: text(71), back: 'v' }]).expect(400);
    await deckWith('d', [{ topicId, front: 'f', back: text(71) }]).expect(400);
    expect(await Deck.count()).toBe(before);

    // No limite, passa (espaços nas pontas não contam)
    const { body } = await deckWith(` ${text(120)} `, [{ topicId, front: text(70), back: text(70) }]).expect(201);
    expect(body.description).toHaveLength(120);

    const cards = await owner.client.get(`/decks/${body.id}/cards`).expect(200);
    const url = `/decks/${body.id}/cards/${cards.body.items[0].id}`;
    await owner.client.post(`/decks/${body.id}/cards`).send({ topicId, front: text(71), back: 'v' }).expect(400);
    await owner.client.patch(url).send({ back: text(71) }).expect(400);
    await owner.client.patch(url).send({ front: text(71) }).expect(400);
    await owner.client.patch(url).send({ back: text(69) }).expect(200);
  });

  it('dois decks do mesmo usuário podem ter o mesmo nome (RN-036)', async () => {
    const first = await createDeck(['A']);
    const second = await createDeck(['B']);
    expect(first.body.title).toBe(second.body.title);
    expect(first.body.id).not.toBe(second.body.id);
  });

  it('não mostra nem altera o deck de outro usuário (404)', async () => {
    const { body } = await createDeck();
    await other.client.get(`/decks/${body.id}`).expect(404);
    await other.client.get(`/decks/${body.id}/cards`).expect(404);
    await other.client.get(`/decks/${body.id}/review`).expect(404);
    await other.client.post(`/decks/${body.id}/cards`).send(card(topicId)).expect(404);
    const cards = await owner.client.get(`/decks/${body.id}/cards`).expect(200);
    const url = `/decks/${body.id}/cards/${cards.body.items[0].id}`;
    await other.client.patch(url).send({ front: 'x' }).expect(404);
    await other.client.delete(url).expect(404);
    await other.client.put(`${url}/difficulty`).send({ difficulty: 'FACIL' }).expect(404);
  });

  it('adiciona no fim, edita mantendo a posição e a dificuldade e pagina sem repetir', async () => {
    const { body } = await createDeck(['A', 'B']);
    await owner.client.post(`/decks/${body.id}/cards`).send(card(topicId, 'C')).expect(201);

    const first = await owner.client.get(`/decks/${body.id}/cards?limit=2`).expect(200);
    expect(first.body.items.map((item) => item.front)).toEqual(['A', 'B']);
    const second = await owner.client.get(`/decks/${body.id}/cards?limit=2&cursor=${first.body.nextCursor}`).expect(200);
    expect(second.body.items.map((item) => item.front)).toEqual(['C']);
    expect(second.body.nextCursor).toBeNull();
    await owner.client.get(`/decks/${body.id}/cards?cursor=nao-existe`).expect(400);

    const [cardA] = first.body.items;
    const url = `/decks/${body.id}/cards/${cardA.id}`;
    await owner.client.put(`${url}/difficulty`).send({ difficulty: 'DIFICIL' }).expect(200);
    const edited = await owner.client.patch(url).send({ front: 'A2' }).expect(200);
    expect(edited.body).toMatchObject({ front: 'A2', difficulty: 'DIFICIL' });
    expect(edited.body.subject.name).toBe('História');

    const again = await owner.client.get(`/decks/${body.id}/cards`).expect(200);
    expect(again.body.items[0].front).toBe('A2');
  });

  it('excluir o último card exclui o deck e os acessos recentes', async () => {
    const { body } = await createDeck(['A', 'B']);
    await owner.client.get(`/decks/${body.id}/review`).expect(200);
    const cards = await owner.client.get(`/decks/${body.id}/cards`).expect(200);
    const [a, b] = cards.body.items;

    const first = await owner.client.delete(`/decks/${body.id}/cards/${a.id}`).expect(200);
    expect(first.body.deckDeleted).toBe(false);
    const last = await owner.client.delete(`/decks/${body.id}/cards/${b.id}`).expect(200);
    expect(last.body.deckDeleted).toBe(true);

    await owner.client.get(`/decks/${body.id}`).expect(404);
    expect(await RecentAccess.count({ where: { deckId: body.id } })).toBe(0);
  });

  it('responder um card leva o deck ao topo dos recentes, com descrição e quantidade, sem duplicar', async () => {
    const student = await createUser('recentes-deck');
    const { body: first } = await createDeck(['A'], student.client);
    const { body: second } = await createDeck(['A', 'B'], student.client);
    const answer = async (deckId) => {
      const cards = await student.client.get(`/decks/${deckId}/cards`).expect(200);
      await student.client
        .put(`/decks/${deckId}/cards/${cards.body.items[0].id}/difficulty`)
        .send({ difficulty: 'FACIL' })
        .expect(200);
    };

    // Só abrir a revisão não conta
    await student.client.get(`/decks/${first.id}/review`).expect(200);
    expect((await student.client.get('/me/recent').expect(200)).body.items).toHaveLength(0);

    await answer(first.id);
    await answer(second.id);
    await answer(first.id);
    const { body } = await student.client.get('/me/recent').expect(200);
    expect(body.items).toEqual([
      expect.objectContaining({ type: 'deck', id: first.id, name: 'Deck', description: 'Desc', count: 1 }),
      expect.objectContaining({ type: 'deck', id: second.id, count: 2 }),
    ]);

    // Excluído (último card removido), sai dos recentes
    const cards = await student.client.get(`/decks/${first.id}/cards`).expect(200);
    await student.client.delete(`/decks/${first.id}/cards/${cards.body.items[0].id}`).expect(200);
    const after = await student.client.get('/me/recent').expect(200);
    expect(after.body.items.map((item) => item.id)).toEqual([second.id]);
  });

  it('a fila da revisão repete os cards difíceis e responder registra o acesso recente', async () => {
    const { body } = await createDeck(['A', 'B', 'C']);
    const cards = await owner.client.get(`/decks/${body.id}/cards`).expect(200);
    const b = cards.body.items[1];
    await owner.client.put(`/decks/${body.id}/cards/${b.id}/difficulty`).send({ difficulty: 'DIFICIL' }).expect(200);
    await owner.client.put(`/decks/${body.id}/cards/${b.id}/difficulty`).send({ difficulty: 'INVALIDA' }).expect(400);

    const { body: review } = await owner.client.get(`/decks/${body.id}/review`).expect(200);
    expect(review.queue.map((item) => item.front).join('')).toBe('ABCBB');

    const recent = await owner.client.get('/me/recent').expect(200);
    expect(recent.body.items[0]).toMatchObject({ type: 'deck', id: body.id });
  });

  it('o banco recusa acesso recente sem alvo ou com os dois alvos', async () => {
    const { body } = await createDeck();
    await expect(RecentAccess.create({ userId: owner.user.id, accessedAt: new Date() })).rejects.toThrow();
    await expect(
      RecentAccess.create({ userId: owner.user.id, deckId: body.id, examId: 'x', accessedAt: new Date() }),
    ).rejects.toThrow();
  });

  it('a revisão concluída dá moeda e sobe a sequência uma vez por dia', async () => {
    const student = await createUser('estudante');
    const { body: deck } = await createDeck(['A'], student.client);
    const start = await student.client.post('/review-sessions').send({ deckId: deck.id }).expect(201);

    const { body: first } = await student.client
      .post(`/review-sessions/${start.body.id}/finish`)
      .send({ completed: true })
      .expect(200);
    // 1 da revisão + 1 do primeiro dia da sequência
    expect(first).toMatchObject({ coinsEarned: 2, coins: 2 });
    await student.client.post(`/review-sessions/${start.body.id}/finish`).send({ completed: true }).expect(409);

    const again = await student.client.post('/review-sessions').send({ deckId: deck.id }).expect(201);
    const { body: second } = await student.client
      .post(`/review-sessions/${again.body.id}/finish`)
      .send({ completed: true })
      .expect(200);
    expect(second).toMatchObject({ coinsEarned: 1, coins: 3 });

    const me = await student.client.get('/me').expect(200);
    expect(me.body.streakDays).toBe(1);
  });

  it('encerrar a revisão antes do fim não dá moeda', async () => {
    const student = await createUser('desistente');
    const { body: deck } = await createDeck(['A'], student.client);
    const start = await student.client.post('/review-sessions').send({ deckId: deck.id }).expect(201);
    const { body } = await student.client
      .post(`/review-sessions/${start.body.id}/finish`)
      .send({ completed: false })
      .expect(200);
    expect(body.coinsEarned).toBe(0);
    expect(body.session.completed).toBe(false);
  });

  it('o histórico de marcações fica na sessão, e sessão alheia responde 404', async () => {
    const { body: deck } = await createDeck(['A']);
    const cards = await owner.client.get(`/decks/${deck.id}/cards`).expect(200);
    const url = `/decks/${deck.id}/cards/${cards.body.items[0].id}/difficulty`;
    const session = await owner.client.post('/review-sessions').send({ deckId: deck.id }).expect(201);
    await owner.client.put(url).send({ difficulty: 'FACIL', sessionId: session.body.id }).expect(200);
    await owner.client.put(url).send({ difficulty: 'MEDIO', sessionId: session.body.id }).expect(200);
    expect(await CardReview.count({ where: { sessionId: session.body.id } })).toBe(2);

    const { body: otherDeck } = await createDeck(['A'], other.client);
    const otherSession = await other.client.post('/review-sessions').send({ deckId: otherDeck.id }).expect(201);
    await owner.client.put(url).send({ difficulty: 'FACIL', sessionId: otherSession.body.id }).expect(404);
    await other.client.post(`/review-sessions/${session.body.id}/finish`).send({ completed: true }).expect(404);
    await other.client.post('/review-sessions').send({ deckId: deck.id }).expect(404);
  });

  it('excluir o deck mantém a sessão para os Relatórios', async () => {
    const { body: deck } = await createDeck(['A']);
    const session = await owner.client.post('/review-sessions').send({ deckId: deck.id }).expect(201);
    const cards = await owner.client.get(`/decks/${deck.id}/cards`).expect(200);
    await owner.client.delete(`/decks/${deck.id}/cards/${cards.body.items[0].id}`).expect(200);
    const saved = await ReviewSession.findByPk(session.body.id);
    expect(saved.deckId).toBeNull();
  });

  it('o estudo por disciplina sorteia só nos decks do usuário, sem criar deck e sem repetir', async () => {
    const student = await createUser('sorteio');
    const { subject, topic } = await createTopic('Física', 'Ondas');
    const other2 = await createTopic('Física', 'Óptica');
    await student.client
      .post('/decks')
      .send({
        title: 'Física',
        cards: [
          card(topic.id, 'F1'),
          card(topic.id, 'F2'),
          card(other2.topic.id, 'F3'),
          card(topicId, 'H1'),
        ],
      })
      .expect(201);
    await other.client.post('/decks').send({ title: 'Alheio', cards: [card(topic.id, 'ALHEIO')] }).expect(201);
    const decksBefore = await Deck.count();

    const { body } = await student.client
      .post('/study/subject')
      .send({ subjectId: subject.id, quantity: 30 })
      .expect(200);
    expect(body.title).toBe('Física');
    expect(body.cards.map((item) => item.front).sort()).toEqual(['F1', 'F2', 'F3']);
    expect(body.cards[0].deckId).toBeDefined();

    const withTopic = await student.client
      .post('/study/subject')
      .send({ subjectId: subject.id, topicId: topic.id, quantity: 1 })
      .expect(200);
    expect(withTopic.body.title).toBe('Física - Ondas');
    expect(withTopic.body.cards).toHaveLength(1);

    expect(await Deck.count()).toBe(decksBefore);

    const options = await student.client.get('/study/subjects').expect(200);
    const fisica = options.body.items.find((item) => item.id === subject.id);
    expect(fisica.topics.map((item) => item.name)).toEqual(['Ondas', 'Óptica']);
  });

  it('o dono edita o nome e a descrição do deck, com as validações do cadastro (RN-380)', async () => {
    const { body: deck } = await createDeck(['A', 'B']);
    const { body } = await owner.client
      .patch(`/decks/${deck.id}`)
      .send({ title: '  Deck Novo  ', description: 'Outra descrição' })
      .expect(200);
    expect(body).toEqual({ id: deck.id, title: 'Deck Novo', description: 'Outra descrição', cardsCount: 2 });

    const list = await owner.client.get('/decks').expect(200);
    expect(list.body.items.find((item) => item.id === deck.id).title).toBe('Deck Novo');

    // Só a descrição: o nome continua
    const onlyDescription = await owner.client.patch(`/decks/${deck.id}`).send({ description: '' }).expect(200);
    expect(onlyDescription.body).toMatchObject({ title: 'Deck Novo', description: '' });

    const empty = await owner.client.patch(`/decks/${deck.id}`).send({ title: '   ' }).expect(400);
    expect(empty.body.error.fields.title).toBe('Informe o Nome do Deck.');
    const long = await owner.client.patch(`/decks/${deck.id}`).send({ description: 'x'.repeat(121) }).expect(400);
    expect(long.body.error.fields.description).toBe('A Descrição do Deck Pode Ter Até 120 Caracteres.');
    await owner.client.patch(`/decks/${deck.id}`).send({}).expect(400);
    // Os cards não mudam por esta rota
    await owner.client.patch(`/decks/${deck.id}`).send({ cards: [] }).expect(400);
    expect(await Flashcard.count({ where: { deckId: deck.id } })).toBe(2);
  });

  it('excluir o deck apaga os cards, as revisões deles e o acesso recente, e mantém a sessão (RN-381)', async () => {
    const { body: deck } = await createDeck(['A', 'B', 'C']);
    const { body: keep } = await createDeck(['X']);
    const cards = await owner.client.get(`/decks/${deck.id}/cards`).expect(200);
    const session = await owner.client.post('/review-sessions').send({ deckId: deck.id }).expect(201);
    await owner.client
      .put(`/decks/${deck.id}/cards/${cards.body.items[0].id}/difficulty`)
      .send({ difficulty: 'DIFICIL', sessionId: session.body.id })
      .expect(200);
    expect(await RecentAccess.count({ where: { deckId: deck.id } })).toBe(1);

    await owner.client.delete(`/decks/${deck.id}`).expect(204);

    await owner.client.get(`/decks/${deck.id}`).expect(404);
    expect(await Deck.count({ where: { id: deck.id } })).toBe(0);
    expect(await Flashcard.count({ where: { deckId: deck.id } })).toBe(0);
    expect(await CardReview.count({ where: { sessionId: session.body.id } })).toBe(0);
    expect(await RecentAccess.count({ where: { deckId: deck.id } })).toBe(0);
    expect((await ReviewSession.findByPk(session.body.id)).deckId).toBeNull();
    const list = await owner.client.get('/decks').expect(200);
    expect(list.body.items.map((item) => item.id)).not.toContain(deck.id);
    // O outro deck não perde nada
    expect(await Flashcard.count({ where: { deckId: keep.id } })).toBe(1);

    await owner.client.delete(`/decks/${deck.id}`).expect(404);
  });

  it('outro usuário não edita nem exclui o deck (403); o inexistente responde 404 (RN-384)', async () => {
    const { body: deck } = await createDeck(['A']);
    const patch = await other.client.patch(`/decks/${deck.id}`).send({ title: 'Invasor' }).expect(403);
    expect(patch.body.error.code).toBe('NOT_OWNER');
    const del = await other.client.delete(`/decks/${deck.id}`).expect(403);
    expect(del.body.error.code).toBe('NOT_OWNER');
    const saved = await Deck.findByPk(deck.id);
    expect(saved.title).toBe('Deck');
    expect(await Flashcard.count({ where: { deckId: deck.id } })).toBe(1);

    await owner.client.patch('/decks/nao-existe').send({ title: 'X' }).expect(404);
    await owner.client.delete('/decks/nao-existe').expect(404);
    await api().delete(`/decks/${deck.id}`).expect(401);
  });

  it('a rota inexistente responde 404 no formato padrão', async () => {
    const { body } = await api().get('/nao-existe').expect(404);
    expect(body.error.code).toBe('NOT_FOUND');
  });
});
