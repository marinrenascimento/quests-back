const { addDays, dayKey } = require('./dates');
const { levelForCoins, tierForCoins } = require('./level');

/** Quem nunca escolheu usa o avatar do nível 0 (RN-334) */
const DEFAULT_AVATAR_ID = 'cavaleiro';

/** Sequência mostrada: zera se o usuário perdeu um dia, mesmo com o valor antigo no banco (RN-097) */
function displayedStreak(user) {
  const yesterday = addDays(dayKey(), -1);
  return user.lastStreakDate && user.lastStreakDate >= yesterday ? user.streakDays : 0;
}

/** Dados do usuário que podem sair da API. Nunca inclui o passwordHash. */
function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    role: user.role,
    coins: user.coins,
    level: levelForCoins(user.coins),
    tier: tierForCoins(user.coins),
    avatarId: user.avatarId ?? DEFAULT_AVATAR_ID,
    backgroundId: user.backgroundId ?? null,
    streakDays: displayedStreak(user),
    twoFactorEnabled: user.twoFactorEnabled,
  };
}

module.exports = { sanitizeUser, displayedStreak };
