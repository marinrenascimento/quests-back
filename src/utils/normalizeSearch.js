const ACCENTS = {
  á: 'a', à: 'a', â: 'a', ã: 'a', ä: 'a',
  é: 'e', è: 'e', ê: 'e', ë: 'e',
  í: 'i', ì: 'i', î: 'i', ï: 'i',
  ó: 'o', ò: 'o', ô: 'o', õ: 'o', ö: 'o',
  ú: 'u', ù: 'u', û: 'u', ü: 'u',
  ç: 'c', ñ: 'n',
};

/** Minúsculas, sem acentos e sem espaços nas pontas. Mesma regra de utils/normalizeSearch do front. */
function normalizeSearch(text) {
  return text
    .trim()
    .toLowerCase()
    .replace(/[áàâãäéèêëíìîïóòôõöúùûüçñ]/g, (char) => ACCENTS[char] ?? char);
}

/**
 * Chave do enunciado de uma questão, para achar questões repetidas: a mesma regra do normalizeSearch
 * e os espaços seguidos (inclusive quebras de linha) contados como um só.
 */
function statementKey(statement) {
  return normalizeSearch(statement).replace(/\s+/g, ' ');
}

module.exports = { normalizeSearch, statementKey };
