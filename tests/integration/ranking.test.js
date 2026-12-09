const { closeDb, createUser, migrate } = require('../helpers/db');
const { User } = require('../../src/models');
const { ROLES } = require('../../src/config/permissions');
const { RANKING_SIZE } = require('../../src/validators/reportValidators');

describe('Rank: só os 20 primeiros (RN-099)', () => {
  const players = [];
  let admin;

  beforeAll(async () => {
    await migrate();
    // 25 jogadores com moedas diferentes: o jogador i tem (25 - i) * 10 moedas, então fica em i + 1º
    for (let index = 0; index < 25; index += 1) {
      const player = await createUser(`jogador${index}`);
      await User.update({ coins: (25 - index) * 10 }, { where: { id: player.user.id } });
      players.push(player);
    }
    // O admin, com mais moedas que todos, não pode ocupar uma das 20 vagas
    admin = await createUser('chefe');
    await User.update({ role: ROLES.ADMIN, coins: 99999 }, { where: { id: admin.user.id } });
  });
  afterAll(closeDb);

  it('a lista para no 20º, sem o admin', async () => {
    const { body } = await players[0].client.get('/ranking').expect(200);
    expect(body.items).toHaveLength(RANKING_SIZE);
    expect(body.items.map((item) => item.position)).toEqual(
      Array.from({ length: RANKING_SIZE }, (_, index) => index + 1),
    );
    expect(body.items.map((item) => item.id)).not.toContain(admin.user.id);
    expect(body.items[RANKING_SIZE - 1].id).toBe(players[RANKING_SIZE - 1].user.id);
  });

  it('quem está fora dos 20 não aparece na lista, mas o cartão traz a posição real', async () => {
    const last = players[24];
    const { body } = await last.client.get('/ranking').expect(200);
    expect(body.items.map((item) => item.id)).not.toContain(last.user.id);
    expect(body.me).toMatchObject({ id: last.user.id, position: 25, points: 10 });
  });

  it('quem está entre os 20 aparece na lista e no cartão, na mesma posição', async () => {
    const fifth = players[4];
    const { body } = await fifth.client.get('/ranking').expect(200);
    expect(body.items.find((item) => item.id === fifth.user.id).position).toBe(5);
    expect(body.me.position).toBe(5);
  });

  it('não aceita pedir mais que 20', async () => {
    await players[0].client.get(`/ranking?limit=${RANKING_SIZE + 1}`).expect(400);
  });
});
