const { api, closeDb, createUser, migrate } = require('../helpers/db');
const {
  CoinTransaction,
  GameMatch,
  GameProgress,
  MathExercise,
  SpellingWord,
  Subject,
  User,
  WordSearchQuestion,
} = require('../../src/models');

describe('jogos', () => {
  beforeAll(async () => {
    await migrate();
    await Subject.create({ id: 'biologia', name: 'Biologia', normalizedName: 'biologia' });
    await SpellingWord.bulkCreate([
      { id: 'p2', difficulty: 'facil', position: 2, correct: 'pesquisa', shown: 'pesqiza', firstWrong: 'pesquiza', secondWrong: 'pesqisa', meaning: 'Busca de informações.' },
      { id: 'p1', difficulty: 'facil', position: 1, correct: 'cachorro', shown: 'caxorro', firstWrong: 'cachoro', secondWrong: 'caxoro', meaning: 'O cão.' },
      { id: 'p3', difficulty: 'medio', position: 1, correct: 'exibição', shown: 'essibissao', firstWrong: 'exibizão', secondWrong: 'ezibissão', meaning: 'Apresentação.' },
    ]);
    await MathExercise.bulkCreate([
      { id: 'e2', difficulty: 'facil', position: 2, text: '3 × 4 = ?', answer: 12 },
      { id: 'e1', difficulty: 'facil', position: 1, text: '7 + 5 = ?', answer: 12 },
      { id: 'e3', difficulty: 'dificil', position: 1, text: '3x + 4 = 19', answer: 5 },
    ]);
    await WordSearchQuestion.create({
      id: 'q1',
      difficulty: 'facil',
      position: 1,
      subjectId: 'biologia',
      question: 'Qual órgão bombeia o sangue pelo corpo?',
      answer: 'coração',
    });
  });
  afterAll(closeDb);

  it('partida completa dá 1 ponto, ligado à partida, e não conta para a sequência', async () => {
    const { client, user } = await createUser('jogador1');
    const { body } = await client
      .post('/game-matches')
      .send({ gameId: 'mago-da-ciencia', difficulty: 'medio' })
      .expect(201);
    expect(body).toMatchObject({ gameId: 'mago-da-ciencia', difficulty: 'medio', pointsEarned: 1, coins: 1 });

    const second = await client.post('/game-matches').send({ gameId: 'elfo-matematico', difficulty: 'facil' }).expect(201);
    expect(second.body.coins).toBe(2);

    const saved = await User.findByPk(user.id);
    expect(saved.coins).toBe(2);
    expect(saved.streakDays).toBe(0);
    const coins = await CoinTransaction.findAll({ where: { userId: user.id } });
    expect(coins).toHaveLength(2);
    expect(coins.every((coin) => coin.reason === 'GAME_MATCH_COMPLETED' && coin.gameMatchId)).toBe(true);
    expect(await GameMatch.count({ where: { userId: user.id } })).toBe(2);
  });

  it('recusa jogo ou nível inválido, e sem token', async () => {
    const { client } = await createUser('jogador2');
    const { body } = await client.post('/game-matches').send({ gameId: 'xadrez', difficulty: 'impossivel' }).expect(400);
    expect(Object.keys(body.error.fields)).toEqual(['gameId', 'difficulty']);
    await api().post('/game-matches').send({ gameId: 'elfo-matematico', difficulty: 'facil' }).expect(401);
  });

  it('devolve as palavras do nível na ordem, com as opções erradas e o significado', async () => {
    const { client } = await createUser('jogador3');
    const { body } = await client.get('/games/spelling/words?difficulty=facil').expect(200);
    expect(body.items.map((item) => item.correct)).toEqual(['cachorro', 'pesquisa']);
    expect(body.items[0]).toEqual({
      id: 'p1',
      correct: 'cachorro',
      shown: 'caxorro',
      wrong: ['cachoro', 'caxoro'],
      meaning: 'O cão.',
    });
    await client.get('/games/spelling/words?difficulty=todas').expect(400);
  });

  it('devolve as perguntas do Mago da Ciência do nível', async () => {
    const { client } = await createUser('jogador4');
    const { body } = await client.get('/games/word-search/questions?difficulty=facil').expect(200);
    expect(body.items).toEqual([
      { id: 'q1', subject: 'biologia', question: 'Qual órgão bombeia o sangue pelo corpo?', answer: 'coração' },
    ]);
    const empty = await client.get('/games/word-search/questions?difficulty=dificil').expect(200);
    expect(empty.body.items).toEqual([]);
  });

  it('excluir a conta apaga as partidas e o progresso dela', async () => {
    const { client, user } = await createUser('jogador5');
    await client.post('/game-matches').send({ gameId: 'goblin-ortografico', difficulty: 'dificil' }).expect(201);
    await client.delete('/me').send({ password: 'Senha1234' }).expect(204);
    expect(await GameMatch.count({ where: { userId: user.id } })).toBe(0);
    expect(await GameProgress.count({ where: { userId: user.id } })).toBe(0);
  });

  it('devolve os exercícios do Elfo Matemático do nível, na ordem', async () => {
    const { client } = await createUser('jogador6');
    const { body } = await client.get('/games/math/exercises?difficulty=facil').expect(200);
    expect(body.items).toEqual([
      { id: 'e1', text: '7 + 5 = ?', answer: 12 },
      { id: 'e2', text: '3 × 4 = ?', answer: 12 },
    ]);
    const empty = await client.get('/games/math/exercises?difficulty=medio').expect(200);
    expect(empty.body.items).toEqual([]);
    await client.get('/games/math/exercises').expect(400);
    await api().get('/games/math/exercises?difficulty=facil').expect(401);
  });

  it('usuário novo está na partida 1 em todos os jogos (RN-370)', async () => {
    const { client } = await createUser('jogador7');
    const { body } = await client.get('/games/progress').expect(200);
    expect(body.items).toEqual([
      { gameId: 'elfo-matematico', currentMatch: 1 },
      { gameId: 'goblin-ortografico', currentMatch: 1 },
      { gameId: 'mago-da-ciencia', currentMatch: 1 },
    ]);
    await api().get('/games/progress').expect(401);
  });

  it('cada partida completa leva à próxima, só naquele jogo e só daquele jogador (RN-370)', async () => {
    const { client, user } = await createUser('jogador8');
    const other = await createUser('jogador9');
    const complete = (gameId, difficulty = 'facil') =>
      client.post('/game-matches').send({ gameId, difficulty }).expect(201);

    expect((await complete('elfo-matematico')).body.currentMatch).toBe(2);
    expect((await complete('elfo-matematico', 'dificil')).body.currentMatch).toBe(3);
    expect((await complete('elfo-matematico')).body.currentMatch).toBe(4);
    expect((await complete('mago-da-ciencia')).body.currentMatch).toBe(2);

    const { body } = await client.get('/games/progress').expect(200);
    expect(body.items).toEqual([
      { gameId: 'elfo-matematico', currentMatch: 4 },
      { gameId: 'goblin-ortografico', currentMatch: 1 },
      { gameId: 'mago-da-ciencia', currentMatch: 2 },
    ]);
    // Uma linha por jogo, que só sobe: não cria outra a cada partida
    expect(await GameProgress.count({ where: { userId: user.id, gameId: 'elfo-matematico' } })).toBe(1);

    const fromOther = await other.client.get('/games/progress').expect(200);
    expect(fromOther.body.items.every((item) => item.currentMatch === 1)).toBe(true);
  });

  it('partidas registradas ao mesmo tempo não se perdem (RN-370)', async () => {
    const { client } = await createUser('jogador10');
    await Promise.all(
      Array.from({ length: 5 }, () =>
        client.post('/game-matches').send({ gameId: 'goblin-ortografico', difficulty: 'medio' }).expect(201),
      ),
    );
    const { body } = await client.get('/games/progress').expect(200);
    expect(body.items.find((item) => item.gameId === 'goblin-ortografico').currentMatch).toBe(6);
  });
});
