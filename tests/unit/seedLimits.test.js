const { decks } = require('../../src/seeders/data/mocks.json');
const cardBacks = require('../../src/seeders/data/cardBacks.json');

describe('o seed respeita os limites dos decks e dos cards (RN-036)', () => {
  const cards = decks.flatMap((deck) => deck.cards);

  it('descrição do deck com até 120 caracteres, frente e verso do card com até 70', () => {
    expect(decks.filter((deck) => (deck.description ?? '').length > 120)).toEqual([]);
    expect(cards.filter((card) => card.front.length > 70 || card.back.length > 70)).toEqual([]);
  });

  it('cada verso encurtado do seeder 20260101000009 é o verso atual do seed', () => {
    const byId = new Map(cards.map((card) => [card.id, card]));
    for (const { id, from, to } of cardBacks) {
      expect(byId.get(id)?.back).toBe(to);
      expect(from.length).toBeGreaterThan(70);
    }
  });
});
