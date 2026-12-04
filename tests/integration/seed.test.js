const fs = require('fs');
const path = require('path');
const { Sequelize } = require('sequelize');
const { api, closeDb, migrate } = require('../helpers/db');
const { CoinTransaction, User, sequelize } = require('../../src/models');
const { SEED_PASSWORD, SEED_USERS } = require('../../src/seeders/data/seedUsers');
const { mathExercises, spellingWords, wordSearchQuestions } = require('../../src/seeders/data/games.json');

const byLevel = (items, difficulty) => items.filter((item) => item.difficulty === difficulty).length;

const SEEDERS = path.join(__dirname, '..', '..', 'src', 'seeders');

/** Roda os seeders de verdade, os mesmos do npm run db:seed */
async function seed() {
  const queryInterface = sequelize.getQueryInterface();
  for (const file of fs.readdirSync(SEEDERS).filter((name) => name.endsWith('.js')).sort()) {
    await require(path.join(SEEDERS, file)).up(queryInterface, Sequelize);
  }
}

async function login(username) {
  const { body } = await api().post('/auth/login').send({ username, password: SEED_PASSWORD }).expect(200);
  return (method, url) => api()[method](url).set('Authorization', `Bearer ${body.accessToken}`);
}

describe('seed', () => {
  beforeAll(async () => {
    await migrate();
    await seed();
  });
  afterAll(closeDb);

  it('tem só as contas do seed, com e-mail @gmail.com e a mesma senha', async () => {
    const users = await User.findAll({ order: [['username', 'ASC']] });
    expect(users.map((user) => user.username)).toEqual(['admin', 'durg', 'edmund', 'eloria', 'maria']);
    expect(users.find((user) => user.username === 'eloria').email).toBe('eloria@gmail.com');
    for (const user of SEED_USERS) {
      await login(user.username);
    }
  });

  it('os pontos de cada usuário são a soma do histórico de moedas', async () => {
    for (const user of await User.findAll()) {
      const total = (await CoinTransaction.sum('amount', { where: { userId: user.id } })) ?? 0;
      expect(total).toBe(user.coins);
    }
  });

  it('o Rank segue os pontos, com o nível e a joia de cada um', async () => {
    const request = await login('maria');
    const { body } = await request('get', '/ranking').expect(200);
    expect(body.items.map(({ name, points, level, tier }) => ({ name, points, level, tier }))).toEqual([
      { name: 'Eloria', points: 19000, level: 19, tier: 'diamante' },
      { name: 'Durg', points: 16000, level: 16, tier: 'esmeralda' },
      { name: 'Edmund', points: 14000, level: 14, tier: 'rubi' },
      { name: 'Maria', points: 9000, level: 9, tier: 'ametista' },
    ]);
    expect(body.me).toMatchObject({ name: 'Maria', position: 4 });
  });

  it('o admin fica fora do Rank: não aparece na lista, não conta na posição e não tem cartão', async () => {
    const admin = await login('admin');
    const { body } = await admin('get', '/ranking').expect(200);
    expect(body.items.map((item) => item.name)).not.toContain('Administrador');
    expect(body.items.map((item) => item.position)).toEqual([1, 2, 3, 4]);
    expect(body.me).toBeNull();

    // Mesmo com mais moedas que todos, o admin não empurra ninguém para baixo
    await User.update({ coins: 50000 }, { where: { username: 'admin' } });
    try {
      const maria = await login('maria');
      const ranking = await maria('get', '/ranking').expect(200);
      expect(ranking.body.items[0].name).toBe('Eloria');
      expect(ranking.body.me.position).toBe(4);
    } finally {
      await User.update({ coins: 0 }, { where: { username: 'admin' } });
    }
  });

  it('cada usuário tem decks, provas, sequência e os 2 acessos recentes', async () => {
    for (const user of SEED_USERS.filter((item) => item.activity)) {
      const request = await login(user.username);
      const decks = await request('get', '/decks').expect(200);
      const exams = await request('get', '/exams').expect(200);
      expect(decks.body.items.length).toBeGreaterThan(0);
      expect(exams.body.items.length).toBeGreaterThan(0);

      const recent = await request('get', '/me/recent').expect(200);
      expect(recent.body.items).toHaveLength(2);

      const me = await request('get', '/me').expect(200);
      expect(me.body.streakDays).toBeGreaterThan(0);
      await request('get', '/reports?period=mensal').expect(200);
    }
  });

  it('os cards revisados no histórico abrem na lista e na revisão, com a data da última marcação', async () => {
    for (const user of SEED_USERS.filter((item) => item.activity)) {
      const request = await login(user.username);
      const { body } = await request('get', '/decks').expect(200);
      for (const deck of body.items) {
        const cards = await request('get', `/decks/${deck.id}/cards?limit=100`).expect(200);
        expect(cards.body.items).toHaveLength(deck.cardsCount);
        await request('get', `/decks/${deck.id}/review`).expect(200);
        for (const card of cards.body.items.filter((item) => item.lastReviewedAt)) {
          expect(Number.isNaN(Date.parse(card.lastReviewedAt))).toBe(false);
        }
      }
    }
  });

  it('os decks são só do dono: os de outro usuário respondem 404', async () => {
    const eloria = await login('eloria');
    const durg = await login('durg');
    await eloria('get', '/decks/sistema-nervoso').expect(200);
    await durg('get', '/decks/sistema-nervoso').expect(404);
  });

  it('tem o conteúdo dos jogos nos 3 níveis', async () => {
    const request = await login('durg');
    for (const difficulty of ['facil', 'medio', 'dificil']) {
      const exercises = await request('get', `/games/math/exercises?difficulty=${difficulty}`).expect(200);
      const words = await request('get', `/games/spelling/words?difficulty=${difficulty}`).expect(200);
      const questions = await request('get', `/games/word-search/questions?difficulty=${difficulty}`).expect(200);
      expect(exercises.body.items).toHaveLength(byLevel(mathExercises, difficulty));
      expect(words.body.items).toHaveLength(byLevel(spellingWords, difficulty));
      expect(questions.body.items).toHaveLength(byLevel(wordSearchQuestions, difficulty));
    }
  });

  it('rodar o seed de jogos de novo só insere os itens que faltam, sem duplicar', async () => {
    const queryInterface = sequelize.getQueryInterface();
    const games = require(path.join(SEEDERS, '20260101000006-games.js'));
    await queryInterface.bulkDelete('math_exercises', { id: mathExercises[0].id });
    await games.up(queryInterface, Sequelize);
    const [[{ total }]] = await sequelize.query('SELECT COUNT(*) AS total FROM math_exercises');
    expect(total).toBe(mathExercises.length);
  });
});
