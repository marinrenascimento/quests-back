const { z } = require('zod');
const { GAME_DIFFICULTIES, GAME_IDS } = require('../config/enums');

const difficultyField = z.enum(GAME_DIFFICULTIES, { error: 'Nível inválido.' });

/** Uma partida completa: o jogo e o nível escolhido na preparação */
const gameMatchBody = z.object({
  gameId: z.enum(GAME_IDS, { error: 'Jogo inválido.' }),
  difficulty: difficultyField,
});

/** As palavras e as perguntas são pedidas por nível */
const gameContentQuery = z.object({ difficulty: difficultyField });

module.exports = { gameMatchBody, gameContentQuery };
