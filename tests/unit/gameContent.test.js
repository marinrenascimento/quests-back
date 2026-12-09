const { mathExercises, spellingWords, wordSearchQuestions } = require('../../src/seeders/data/games.json');
const { GAME_DIFFICULTIES } = require('../../src/config/enums');
const { normalizeSearch } = require('../../src/utils/normalizeSearch');

/** Lado da grade do Mago da Ciência em cada nível (WORD_SEARCH_LEVELS do app) */
const GRID_SIZE = { facil: 8, medio: 10, dificil: 12 };
/** Palavras do Goblin que cabem no botão sem a fonte diminuir muito (docs/JOGOS.md do app) */
const MAX_SPELLING_LETTERS = 14;

const byLevel = (items, level) => items.filter((item) => item.difficulty === level);
const repeated = (values) => values.filter((value, index) => values.indexOf(value) !== index);

/**
 * Resolve a conta de novo, sem usar o gerador: ×, ÷ e parênteses de prioridade como na matemática.
 * Devolve null se a conta não for exata (divisão com resto, raiz não exata).
 */
function solve(text) {
  let match = text.match(/^(\d+)x ([+-]) (\d+) = (\d+)$/);
  if (match) {
    const [a, b, c] = [match[1], match[3], match[4]].map(Number);
    // ax + b = c  =>  x = (c - b) / a;   ax - b = c  =>  x = (c + b) / a
    const x = (match[2] === '+' ? c - b : c + b) / a;
    return Number.isInteger(x) ? x : null;
  }
  match = text.match(/^(\d+)([²³]) = \?$/);
  if (match) return Number(match[1]) ** (match[2] === '²' ? 2 : 3);
  match = text.match(/^(³?)√(\d+) = \?$/);
  if (match) {
    const root = match[1] ? Math.round(Math.cbrt(Number(match[2]))) : Math.round(Math.sqrt(Number(match[2])));
    return root ** (match[1] ? 3 : 2) === Number(match[2]) ? root : null;
  }
  match = text.match(/^([\d +\-×÷]+) = \?$/);
  if (!match) return null;
  // Soma os termos; cada termo é um número ou uma sequência de × e ÷, resolvida da esquerda para a direita
  const tokens = match[1].split(' ');
  let total = 0;
  let sign = 1;
  let term = Number(tokens[0]);
  for (let index = 1; index < tokens.length; index += 2) {
    const operator = tokens[index];
    const value = Number(tokens[index + 1]);
    if (operator === '×') term *= value;
    else if (operator === '÷') {
      if (term % value !== 0) return null;
      term /= value;
    } else {
      total += sign * term;
      sign = operator === '+' ? 1 : -1;
      term = value;
    }
  }
  return total + sign * term;
}

describe('conteúdo dos jogos (games.json)', () => {
  it('cada jogo tem itens nos 3 níveis, sem ids nem posições repetidos', () => {
    for (const list of [mathExercises, spellingWords, wordSearchQuestions]) {
      expect(repeated(list.map((item) => item.id))).toEqual([]);
      for (const level of GAME_DIFFICULTIES) {
        const items = byLevel(list, level);
        expect(items.length).toBeGreaterThanOrEqual(13);
        expect(repeated(items.map((item) => item.position))).toEqual([]);
      }
    }
  });

  it('Elfo Matemático: toda resposta está certa, é inteira e não negativa, e nada se repete', () => {
    for (const exercise of mathExercises) {
      expect({ text: exercise.text, answer: solve(exercise.text) }).toEqual({
        text: exercise.text,
        answer: exercise.answer,
      });
      expect(Number.isInteger(exercise.answer) && exercise.answer >= 0).toBe(true);
    }
    expect(repeated(mathExercises.map((item) => `${item.difficulty}:${item.text}`))).toEqual([]);
  });

  it('Elfo Matemático: cada nível só tem os tipos de conta dele (RN-277)', () => {
    for (const { text } of byLevel(mathExercises, 'facil')) {
      expect(text).toMatch(/^\d+ [+\-×] \d+ = \?$/);
    }
    for (const { text } of byLevel(mathExercises, 'medio')) {
      expect(text).toMatch(/^\d+( [+\-×÷] \d+){1,3} = \?$/);
    }
    for (const { text } of byLevel(mathExercises, 'dificil')) {
      expect(text).toMatch(/^(\d+x [+-] \d+ = \d+|\d+[²³] = \?|³?√\d+ = \?)$/);
    }
  });

  it('Goblin Ortográfico: 4 formas diferentes, sem repetir palavra e sem entregar a resposta', () => {
    expect(repeated(spellingWords.map((word) => normalizeSearch(word.correct)))).toEqual([]);
    for (const word of spellingWords) {
      const forms = [word.correct, word.shown, ...word.wrong];
      expect(word.wrong).toHaveLength(2);
      expect(new Set(forms).size).toBe(4);
      for (const form of forms) {
        expect(form).toBe(form.toLowerCase());
        expect(form.length).toBeLessThanOrEqual(MAX_SPELLING_LETTERS);
      }
      expect(normalizeSearch(word.meaning)).not.toContain(normalizeSearch(word.correct));
    }
  });

  it('Mago da Ciência: resposta de uma palavra, que cabe na grade e não está dentro de outra', () => {
    const letters = (answer) => normalizeSearch(answer).toUpperCase();
    expect(repeated(wordSearchQuestions.map((item) => letters(item.answer)))).toEqual([]);
    for (const level of GAME_DIFFICULTIES) {
      const questions = byLevel(wordSearchQuestions, level);
      for (const item of questions) {
        expect(item.answer).toMatch(/^[^\s-]+$/);
        expect(['biologia', 'quimica']).toContain(item.subjectId);
        expect(letters(item.answer).length).toBeLessThanOrEqual(GRID_SIZE[level]);
        expect(normalizeSearch(item.question)).not.toContain(normalizeSearch(item.answer));
        const inside = questions.filter(
          (other) => other !== item && letters(other.answer).includes(letters(item.answer)),
        );
        expect({ answer: item.answer, inside: inside.map((other) => other.answer) }).toEqual({
          answer: item.answer,
          inside: [],
        });
      }
    }
  });
});
