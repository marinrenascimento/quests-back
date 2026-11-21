// "Hoje" e os períodos são os do Brasil, não os de UTC. O Brasil não tem horário de verão desde 2019.
const TIME_ZONE = 'America/Sao_Paulo';
const BRAZIL_OFFSET = '-03:00';

const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Dia ('YYYY-MM-DD') de um instante, no fuso do Brasil */
function dayKey(date = new Date()) {
  return formatter.format(date);
}

/** Soma dias a um dia ('YYYY-MM-DD') */
function addDays(key, days) {
  const date = new Date(`${key}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Instante em que o dia começa no Brasil */
function startOfDay(key) {
  return new Date(`${key}T00:00:00${BRAZIL_OFFSET}`);
}

/** Dias da semana atual, de segunda a domingo */
function currentWeek(now = new Date()) {
  const today = dayKey(now);
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
  const monday = addDays(today, weekday === 0 ? -6 : 1 - weekday);
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

/** Primeiro dia de um mês: 0 é o mês atual, -1 é o anterior e 1 é o seguinte */
function monthStart(offset = 0, now = new Date()) {
  const [year, month] = dayKey(now).split('-').map(Number);
  return new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 10);
}

module.exports = { dayKey, addDays, startOfDay, currentWeek, monthStart };
