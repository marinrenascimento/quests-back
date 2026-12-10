/** Quantas vezes o card aparece pela dificuldade salva. Sem ela ou nas outras: 1 vez (RN-171). */
const REVIEW_APPEARANCES = { DIFICIL: 3, IMPOSSIVEL: 4 };

const appearances = (card) => REVIEW_APPEARANCES[card.difficulty] ?? 1;

/**
 * Posição onde a cópia entra sem ficar ao lado de outra igual: a primeira depois de `from` ou, se
 * não houver, a mais próxima antes. A posição 0 é sempre do primeiro card. Sem nenhuma: -1.
 */
function findGap(queue, cardId, from) {
  const fits = (position) => queue[position - 1].id !== cardId && queue[position]?.id !== cardId;
  for (let position = from + 1; position <= queue.length; position += 1) {
    if (fits(position)) {
      return position;
    }
  }
  for (let position = from; position >= 1; position -= 1) {
    if (fits(position)) {
      return position;
    }
  }
  return -1;
}

/**
 * Fila inicial da revisão (RN-171), o mesmo algoritmo de utils/reviewQueue.ts do front (que também
 * monta a do estudo por disciplina e muda a fila quando o usuário marca uma dificuldade). A ordem base é a da
 * lista, as repetições ficam espalhadas e o primeiro card da lista abre a revisão (RN-070). Sem lugar
 * para intercalar, a cópia vai para o fim: nenhuma é descartada. Ex.: A, B (Difícil), C -> A, B, C, B, B.
 */
function buildReviewQueue(cards) {
  if (cards.every((card) => appearances(card) === 1)) {
    return cards;
  }

  const queue = cards
    .flatMap((card, listIndex) => {
      const total = appearances(card);
      return Array.from({ length: total }, (_, copy) => ({
        card,
        position: listIndex === 0 && copy === 0 ? -1 : (copy + (listIndex + 0.5) / cards.length) / total,
      }));
    })
    .sort((a, b) => a.position - b.position)
    .map((item) => item.card);

  for (let index = 1; index < queue.length; index += 1) {
    if (queue[index].id === queue[index - 1].id) {
      const [copy] = queue.splice(index, 1);
      const gap = findGap(queue, copy.id, index);
      queue.splice(gap === -1 ? queue.length : gap, 0, copy);
      if (gap !== -1) {
        index -= 1;
      }
    }
  }
  return queue;
}

module.exports = { buildReviewQueue };
