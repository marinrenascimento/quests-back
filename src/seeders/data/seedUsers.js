// Contas do seed, só para desenvolvimento e testes. Nunca use estas senhas em produção.
//
// A senha "12345678" foi pedida pelo grupo para todas as contas de teste. Ela não segue a RN-009
// (letras e números): o seed grava o hash direto, sem passar pela validação do cadastro. Pelo app,
// uma senha nova continua precisando de letras e números.
const SEED_PASSWORD = '12345678';

/**
 * Os 4 primeiros do Rank e o admin. `coins` é o total de pontos: o histórico gerado pelo seed
 * (revisões, provas, sequência e jogos) mais um saldo inicial (`SEED`) que completa o valor.
 * O nível e a joia saem dos pontos (RN-093): 19.000 = nível 19, Diamante; 16.000 = nível 16,
 * Esmeralda; 14.000 = nível 14, Rubi; 9.000 = nível 9, Ametista.
 *
 * `activity` controla o histórico: dias seguidos até hoje (a sequência), outros dias de estudo nos
 * últimos 60 dias, revisões por dia, chance de fazer uma prova no dia, chance de acertar cada questão
 * e partidas de jogos por dia.
 */
const SEED_USERS = [
  {
    id: 'user-eloria',
    name: 'Eloria',
    username: 'eloria',
    role: 'visitante',
    coins: 19000,
    avatarId: 'fada-flores',
    backgroundId: 'fundo-fada',
    activity: { streak: 12, extraDays: 14, reviewsPerDay: [1, 3], examChance: 0.5, accuracy: 0.85, matchesPerDay: [0, 3] },
  },
  {
    id: 'user-durg',
    name: 'Durg',
    username: 'durg',
    role: 'visitante',
    coins: 16000,
    avatarId: 'goblin-terno',
    backgroundId: 'fundo-goblin',
    activity: { streak: 7, extraDays: 12, reviewsPerDay: [1, 2], examChance: 0.45, accuracy: 0.75, matchesPerDay: [0, 4] },
  },
  {
    id: 'user-edmund',
    name: 'Edmund',
    username: 'edmund',
    role: 'visitante',
    coins: 14000,
    avatarId: 'rei-roupa-nova',
    backgroundId: null,
    activity: { streak: 4, extraDays: 10, reviewsPerDay: [1, 2], examChance: 0.4, accuracy: 0.7, matchesPerDay: [0, 2] },
  },
  {
    id: 'user-maria',
    name: 'Maria',
    username: 'maria',
    role: 'visitante',
    coins: 9000,
    avatarId: 'mago',
    backgroundId: null,
    activity: { streak: 2, extraDays: 6, reviewsPerDay: [1, 2], examChance: 0.35, accuracy: 0.6, matchesPerDay: [0, 2] },
  },
  // Fora do Rank na prática (0 pontos): só para as rotas de gestão de usuários
  {
    id: 'user-admin',
    name: 'Administrador',
    username: 'admin',
    role: 'admin',
    coins: 0,
    avatarId: null,
    backgroundId: null,
    activity: null,
  },
];

/** O e-mail é o usuário seguido de @gmail.com (ex.: eloria@gmail.com) */
const emailOf = (user) => `${user.username}@gmail.com`;

/** Dono de cada deck do mock, por afinidade com o personagem */
const DECK_OWNERS = {
  'user-eloria': ['sistema-nervoso', 'ecologia', 'tabela-periodica', 'renascimento'],
  'user-durg': ['radiciacao-potenciacao', 'funcoes-primeiro-grau', 'geometria-plana', 'leis-de-newton'],
  'user-edmund': ['primeira-guerra', 'guerra-fria', 'brasil-colonia', 'revolucao-industrial'],
  'user-maria': ['substantivos-adjetivos', 'modernismo', 'verb-tenses'],
};

/** Dono de cada prova do mock (as de vestibular não têm dono) */
const EXAM_OWNERS = {
  'user-eloria': ['sistema-nervoso', 'ecologia', 'tabela-periodica', 'estequiometria', 'renascimento'],
  'user-durg': ['radiciacao-potenciacao', 'simulado-matematica', 'funcoes-primeiro-grau', 'geometria-plana', 'leis-de-newton'],
  'user-edmund': ['primeira-guerra', 'guerra-fria', 'brasil-colonia', 'revolucao-industrial'],
  'user-maria': ['substantivos-adjetivos', 'interpretacao-textos', 'modernismo', 'verb-tenses'],
};

function ownerOf(owners, itemId) {
  const entry = Object.entries(owners).find(([, ids]) => ids.includes(itemId));
  if (!entry) {
    throw new Error(`Seed: "${itemId}" não tem dono em seedUsers.js`);
  }
  return entry[0];
}

module.exports = { SEED_PASSWORD, SEED_USERS, emailOf, DECK_OWNERS, EXAM_OWNERS, ownerOf };
