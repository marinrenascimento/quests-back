// Roda antes de cada arquivo de teste: cada um usa o próprio banco temporário.
const os = require('os');
const path = require('path');
const crypto = require('crypto');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'segredo-apenas-para-os-testes';
process.env.JWT_EXPIRES_IN = '1h';
process.env.JWT_REMEMBER_EXPIRES_IN = '30d';
process.env.DB_STORAGE = path.join(os.tmpdir(), `quests-test-${crypto.randomUUID()}.sqlite`);
