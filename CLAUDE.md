# CLAUDE.md — quests (back)

Node.js (`^22.12` ou `^24`) + Express 5 + Sequelize 6 + SQLite, em CommonJS. Leia também o `README.md`, que traz as decisões do grupo. `docs/RASCUNHO_BACKEND.md` é a proposta original: serve de referência para as regras, mas a stack dele foi substituída.

## Regras

- Camadas: `routes` → `middlewares` → `controllers` → `services` → `models`. Regra de negócio fica em `services/`. Controller só lê a requisição e devolve a resposta.
- Use CommonJS (`require` / `module.exports`), não ES modules.
- Express 5: confira a API da versão 5 (não a da v4). Erros de funções assíncronas chegam sozinhos ao `errorHandler`: basta lançar um `HttpError` (`utils/httpError.js`).
- Toda rota, exceto `/auth` e `/health`, passa por `requireAuth` e `requirePermission` (`requireRole` nas exclusivas de admin). Permissão nova vai no mapa de `config/permissions.js`.
- Recurso de outro usuário responde `404`, para não revelar que existe. Prova de vestibular responde `403` ao ser alterada. Exceção (pedido do grupo, RN-384): `PATCH` e `DELETE` de `/decks/:deckId` e `/exams/:examId` respondem `403 NOT_OWNER` para o deck ou a prova de outro usuário.
- Valide a entrada com Zod em `validators/` e leia de `req.validated`, não de `req.body`.
- Nunca devolva `passwordHash`: use `sanitizeUser`. Na realização da prova, nunca devolva `isCorrect`.
- Banco: mudança de estrutura só por **migration nova**. Não edite uma migration que outra pessoa já rodou, nem altere tabelas pelo DataGrip.
- Produção (Render) usa PostgreSQL do Neon; desenvolvimento e testes, SQLite. SQL escrito à mão precisa rodar nos dois bancos: veja "SQL que roda nos dois bancos", no README.
- Declare `onDelete` em toda relação opcional, nos models e nas migrations. Com `SET NULL`, excluir uma conta transformaria as provas dela em vestibulares (`Exam.ownerId` vazio).
- Transações: use `runInTransaction` (`utils/transaction.js`), nunca `sequelize.transaction` direto, e passe `{ transaction }` em todas as consultas dentro dela. Não chame `runInTransaction` de dentro de outra transação.
- Moedas: só pelo `coinService.awardCoins`, dentro de uma transação, para `User.coins` continuar igual à soma de `CoinTransaction`. Cada partida completa de um jogo dá 1 moeda (`POST /game-matches`), que não conta para a sequência de dias.
- Seed: as contas, os donos dos decks e das provas e o histórico ficam em `src/seeders/data/seedUsers.js` e no seeder de atividade. O teste `tests/integration/seed.test.js` roda o seed inteiro: mudou o seed, rode `npm test`.
- Toda regra nova precisa de teste. Antes de concluir: `npm test`.
- Segredos só em `.env`, nunca no código nem no Git.
- O app (Expo Go) acessa a API pelo IP do PC na rede local, não por `localhost`.
- Ao tomar uma decisão com o grupo, atualize o README (seção "Decisões do grupo"). Regra de negócio é registrada em `quests-front/docs/REGRAS_DE_NEGOCIO.md`.
- Nunca commitar `node_modules/`, `.env` nem `*.sqlite`. Commits pequenos e com mensagens claras.
- Problema conhecido: `node_modules/` ainda está rastreado no Git (ver README). Só corrija se o usuário pedir.
