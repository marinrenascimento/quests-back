const { buildReviewQueue } = require('../../src/services/reviewQueue');
const { addDays, currentWeek, dayKey, monthStart } = require('../../src/utils/dates');
const { levelForCoins, tierForCoins } = require('../../src/utils/level');
const { normalizeSearch } = require('../../src/utils/normalizeSearch');

const card = (id, difficulty) => ({ id, difficulty });
const ids = (queue) => queue.map((item) => item.id).join('');

describe('buildReviewQueue (RN-171)', () => {
  it('mantém a ordem da lista sem repetições', () => {
    expect(ids(buildReviewQueue([card('A'), card('B', 'FACIL'), card('C', 'MEDIO')]))).toBe('ABC');
  });

  it('dá o mesmo resultado do exemplo do front', () => {
    expect(ids(buildReviewQueue([card('A'), card('B', 'DIFICIL'), card('C')]))).toBe('ABCBB');
  });

  it('não descarta cópias: Difícil 3 vezes, Impossível 4 vezes', () => {
    const queue = buildReviewQueue([card('A', 'IMPOSSIVEL'), card('B', 'DIFICIL'), card('C')]);
    const count = (id) => queue.filter((item) => item.id === id).length;
    expect([count('A'), count('B'), count('C')]).toEqual([4, 3, 1]);
  });

  it('o primeiro card da lista sempre abre a revisão', () => {
    const queue = buildReviewQueue([card('A'), card('B', 'IMPOSSIVEL'), card('C', 'DIFICIL')]);
    expect(queue[0].id).toBe('A');
  });
});

describe('nível e faixa (RN-093)', () => {
  it.each([
    [0, 0, 'bronze'],
    [999, 0, 'bronze'],
    [1000, 1, 'bronze'],
    [3000, 3, 'prata'],
    [10000, 10, 'ametista'],
    [18000, 18, 'diamante'],
    [20000, 20, 'diamante'],
    [50000, 20, 'diamante'],
  ])('%i moedas: nível %i, faixa %s', (coins, level, tier) => {
    expect(levelForCoins(coins)).toBe(level);
    expect(tierForCoins(coins)).toBe(tier);
  });
});

describe('datas no fuso do Brasil', () => {
  it('às 2h de UTC ainda é o dia anterior no Brasil', () => {
    expect(dayKey(new Date('2026-03-10T02:00:00Z'))).toBe('2026-03-09');
  });

  it('atravessa a virada do mês', () => {
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('a semana vai de segunda a domingo, inclusive quando hoje é domingo', () => {
    const sunday = currentWeek(new Date('2026-03-15T15:00:00Z'));
    expect(sunday[0]).toBe('2026-03-09');
    expect(sunday[6]).toBe('2026-03-15');
    expect(currentWeek(new Date('2026-03-09T15:00:00Z'))[0]).toBe('2026-03-09');
  });

  it('calcula o início dos meses, inclusive na virada do ano', () => {
    const now = new Date('2026-01-15T15:00:00Z');
    expect(monthStart(0, now)).toBe('2026-01-01');
    expect(monthStart(-1, now)).toBe('2025-12-01');
    expect(monthStart(1, now)).toBe('2026-02-01');
  });
});

describe('normalizeSearch', () => {
  it('ignora maiúsculas, acentos e espaços nas pontas', () => {
    expect(normalizeSearch('  História ')).toBe('historia');
    expect(normalizeSearch('PORTUGUÊS')).toBe('portugues');
  });
});
