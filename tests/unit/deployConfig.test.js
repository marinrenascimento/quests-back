const request = require('supertest');
const app = require('../../src/app');
const { sequelize } = require('../../src/models');
const config = require('../../src/config/database');

describe('deploy (Render + Neon)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('GET /health responde ok sem token e sem acessar o banco', async () => {
    const query = vi.spyOn(sequelize, 'query');

    const { status, body } = await request(app).get('/health');

    expect(status).toBe(200);
    expect(body).toEqual({ status: 'ok' });
    expect(query).not.toHaveBeenCalled();
  });

  it('desenvolvimento e testes continuam no SQLite', () => {
    expect(config.development.dialect).toBe('sqlite');
    expect(config.test.dialect).toBe('sqlite');
  });

  it('produção usa o PostgreSQL da DATABASE_URL, com SSL obrigatório', () => {
    expect(config.production).toMatchObject({
      use_env_variable: 'DATABASE_URL',
      dialect: 'postgres',
      dialectOptions: { ssl: { require: true } },
    });
    expect(config.production).not.toHaveProperty('storage');
  });
});
