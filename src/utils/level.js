const COINS_PER_LEVEL = 1000;
const MAX_LEVEL = 20;
const LEVELS_PER_TIER = 3;
const TIERS = ['bronze', 'prata', 'ouro', 'ametista', 'rubi', 'esmeralda', 'diamante'];

/** Nível de 0 a 20 (RN-093). Acima de 20.000 moedas, o nível fica em 20. */
function levelForCoins(coins) {
  return Math.min(MAX_LEVEL, Math.max(0, Math.floor(coins / COINS_PER_LEVEL)));
}

function tierForCoins(coins) {
  return TIERS[Math.floor(levelForCoins(coins) / LEVELS_PER_TIER)];
}

module.exports = { levelForCoins, tierForCoins };
