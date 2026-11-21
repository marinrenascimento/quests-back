# Quests — Back (API)

## Visão geral

**Quests** é um projeto dividido em duas partes, cada uma no seu próprio repositório:

| Parte | Repositório | Papel |
|-------|-------------|-------|
| **front** | `quests-front` | App mobile em Expo / React Native (telas, navegação, interação). |
| **back** (este) | `quests-back` | API em Node.js + Express que o app chama para buscar e salvar dados. |

O back é responsável pelas regras de negócio, pela persistência dos dados e por expor rotas HTTP para o app. As regras citadas como RN-xxx estão em `quests-front/docs/REGRAS_DE_NEGOCIO.md`.

> **Estado atual:** a API está implementada e testada, mas o app ainda usa os dados fictícios: a integração com o front é o próximo passo.

## Stack

| Tecnologia | Para quê |
|------------|----------|
| Node.js `^22.12` ou `^24` | Ambiente de execução (exigência do Vitest) |
| Express 5, cors | Servidor HTTP e rotas |
| Sequelize 6, sequelize-cli, SQLite (`sqlite3`) | Models, migrations, seeders e banco em arquivo |
| jsonwebtoken, bcryptjs, dotenv | Login com JWT, hash da senha e variáveis de ambiente |
| Zod | Validação do corpo, da query e dos parâmetros |
| Vitest, supertest | Testes unitários e de integração |

O projeto usa **CommonJS** (`require` / `module.exports`).

## Como rodar (Windows / PowerShell)

```powershell
cd caminho\para\quests\back
npm install
copy .env.example .env      # depois troque o JWT_SECRET (o comando está no próprio arquivo)
npm run db:migrate          # cria as tabelas
npm run db:seed             # coloca os dados iniciais
npm run dev                 # API em http://localhost:3000, com recarregamento automático
```

| Script | Para quê |
|--------|----------|
| `npm run dev` / `npm start` | Sobe a API, com ou sem recarregamento |
| `npm test` | Roda todos os testes (cada arquivo usa um banco temporário próprio) |
| `npm run db:migrate` | Aplica as migrations |
| `npm run db:seed` | Coloca os dados iniciais |
| `npm run db:reset` | Apaga as tabelas e recria tudo com os dados iniciais (**só em desenvolvimento**) |

**Contas do seed (só para desenvolvimento):**

| Usuário | Senha | Role | Moedas |
|---------|-------|------|--------|
| `admin` | `Admin1234` | admin | 0 |
| `sr.cavaleiro` | `Quests123` | visitante | 10.000. É o dono dos decks e das provas do seed. |
| `eloria`, `durg`, `edmund`, `maria` | `Quests123` | visitante | Para preencher o Rank |

### Variáveis de ambiente (`.env`)

| Variável | Para quê |
|----------|----------|
| `PORT` | Porta da API (`3000`) |
| `JWT_SECRET` | Chave que assina os tokens. **Obrigatória:** sem ela, a API não sobe. |
| `JWT_EXPIRES_IN` | Duração do token normal (`1h`) |
| `JWT_REMEMBER_EXPIRES_IN` | Duração do token com "Lembrar de Mim" (`30d`, RN-005) |
| `DB_STORAGE` | Arquivo do banco (`./database.sqlite`) |

O `.env` e o `.sqlite` ficam fora do Git. Cada pessoa do grupo tem o próprio banco, recriado pelas migrations e pelos seeders.

### Acesso pelo app (Expo Go)

- No celular, `localhost` aponta para o próprio celular. Use o **IP do PC** (`ipconfig` → "Endereço IPv4"), por exemplo `http://192.168.0.10:3000`. No emulador Android, use `http://10.0.2.2:3000`.
- O celular e o PC precisam estar **na mesma rede Wi-Fi**.
- Na primeira execução, o Windows pode pedir permissão do Firewall para o Node: **permita em redes privadas**.

## Estrutura de pastas

```
back/
├── .sequelizerc           # onde o sequelize-cli encontra config, models, migrations e seeders
├── postman/               # collection e environment do Postman
├── src/
│   ├── server.js          # sobe a API em 0.0.0.0:PORT
│   ├── app.js             # middlewares globais e registro das rotas
│   ├── config/            # .env, banco, mapa de permissões e valores fixos
│   ├── models/            # um arquivo por model (17 tabelas)
│   ├── migrations/        # estrutura do banco
│   ├── seeders/           # dados iniciais (data/mocks.json é a cópia dos mocks do front)
│   ├── routes/            # liga URL → middlewares → controller
│   ├── controllers/       # lê a requisição, chama o service e devolve a resposta
│   ├── services/          # regras de negócio e consultas ao banco
│   ├── validators/        # schemas Zod de cada rota
│   ├── middlewares/       # requireAuth, requireRole, requirePermission, validate, erros
│   └── utils/             # funções pequenas (datas, nível, paginação, transação)
└── tests/
    ├── unit/              # serviço JWT, middlewares de autenticação e autorização, regras
    └── integration/       # rotas de verdade, com o banco criado pelas migrations
```

**Caminho de uma requisição:** route → middlewares (autenticação, permissão, validação) → controller → service → model → SQLite.

## Banco de dados

| Grupo | Models |
|-------|--------|
| Conta | `User`, `Avatar`, `Background` |
| Catálogo | `Subject`, `Topic` |
| Decks | `Deck`, `Flashcard` |
| Provas | `Exam`, `Question`, `Alternative` |
| Realização | `ExamAttempt`, `AttemptQuestion`, `AttemptAnswer` |
| Progresso | `ReviewSession`, `CardReview`, `CoinTransaction` |
| Home | `RecentAccess` |

Decisões que vale conhecer antes de mexer no banco:

- **`Exam.ownerId` vazio é prova de vestibular.** A relação com o usuário é `CASCADE`: com `SET NULL`, excluir uma conta transformaria as provas dela em vestibulares.
- **Excluir questão já usada só marca `deletedAt`** (soft delete): ela some da prova e dos sorteios, mas os Relatórios não mudam. A questão nunca usada sai de vez.
- **`AttemptAnswer.isCorrect` é gravado na entrega**, para editar o gabarito depois não mudar o resultado. Questão em branco não tem linha.
- **`normalizedName`** em `Subject` e `Topic` impede "Historia" e "História" ao mesmo tempo (RN-045).
- **`User.coins` é a soma de `CoinTransaction`**, e os dois mudam na mesma transação (`coinService`).
- **O nível, a faixa, o Rank, os Relatórios e a fila da revisão são calculados**, não ficam em tabela.
- **Transações passam por `runInTransaction`** (`utils/transaction.js`), que as coloca numa fila: o SQLite só aceita uma escrita por vez e, sem a fila, requisições simultâneas falhavam com `database is locked`.

### DataGrip

Aponte o DataGrip para o arquivo `database.sqlite`. É útil para ver as tabelas e conferir, por exemplo, se o `passwordHash` está salvo como hash e se o `role` está certo.

**Não crie nem altere tabelas por ele:** mudança de estrutura vai sempre por migration, para o grupo e o professor recriarem o banco com `npm run db:migrate`.

## API

Todas as rotas, exceto `/auth` e `/health`, exigem `Authorization: Bearer <token>` e passam por `requirePermission`.

**Erros** têm sempre o formato `{ "error": { "code", "message", "fields"? } }`:

| Código | Quando |
|--------|--------|
| `400` | Dados faltando ou inválidos (`fields` traz a mensagem de cada campo) |
| `401` | Credenciais erradas; token ausente, inválido ou expirado |
| `403` | Logado, mas sem permissão (visitante em rota de admin, prova de vestibular, avatar bloqueado) |
| `404` | Não existe ou é de outro usuário (para não revelar que existe) |
| `409` | Conflito (e-mail, usuário ou disciplina repetidos; excluir a única questão da prova) |
| `501` | Ainda não disponível (exportação de dados) |

**Listas** usam `?cursor=<id>&limit=<n>` (padrão 20, máximo 100) e respondem `{ "items": [...], "nextCursor": "<id> | null" }`.

| Rotas | Para quê |
|-------|----------|
| `POST /auth/register`, `POST /auth/login` | Cadastro e login. O login recebe `{ username, password, remember? }` e devolve `{ accessToken, tokenType: 'Bearer', user }`. |
| `GET/PATCH/DELETE /me`, `PUT /me/password`, `PATCH /me/two-factor`, `POST /me/data-export` | Perfil |
| `GET /me/recent`, `GET /me/avatars`, `PATCH /me/avatar`, `GET /me/backgrounds`, `PATCH /me/background` | Home e aparência |
| `GET /users` (admin), `PATCH /users/:userId/role` (admin) | Gestão de usuários |
| `GET/POST /subjects`, `GET/POST /subjects/:subjectId/topics` | Catálogo de disciplinas e conteúdos |
| `GET/POST /decks`, `GET /decks/:deckId` | Decks |
| `GET/POST /decks/:deckId/cards`, `GET/PATCH/DELETE /decks/:deckId/cards/:cardId` | Cards |
| `GET /decks/:deckId/review`, `PUT /decks/:deckId/cards/:cardId/difficulty` | Fila da revisão e dificuldade marcada |
| `POST /review-sessions`, `POST /review-sessions/:sessionId/finish` | Início e fim da revisão (moedas e horas de estudo) |
| `GET /study/subjects`, `POST /study/subject` | Estudar por Disciplina (cards) |
| `GET /study/exam-subjects`, `POST /study/exam-subject` | Estudar por Disciplina (provas) |
| `GET/POST /exams`, `GET /exams/entrance`, `GET /exams/:examId` | Minhas Provas e Vestibulares |
| `GET/POST /exams/:examId/questions`, `GET/PATCH/DELETE /exams/:examId/questions/:questionId` | Questões |
| `POST /exams/:examId/attempts`, `POST /attempts/:attemptId/submit`, `POST /attempts/:attemptId/abandon` | Realização da prova |
| `GET /ranking`, `GET /reports?period=semanal\|mensal` | Rank e Relatórios |

Exemplos de corpo de cada rota estão na collection do Postman.

### Autenticação e permissões

- O JWT tem `sub` = id do usuário, `email` e expiração.
- `requireAuth` valida o token, busca o usuário no banco e coloca `{ id, email, role }` em `req.authUser`. Por buscar no banco, uma mudança de role vale na hora, e o token de uma conta excluída deixa de valer.
- `requireRole` e `requirePermission` usam o mapa de `config/permissions.js` e a função `hasPermission`.
- **O cadastro não aceita `role`:** toda conta nova é `visitante`. O admin vem do seed ou é promovido por outro admin. Isso fecha o furo do exemplo da aula, em que qualquer pessoa podia se cadastrar como admin.

### Postman

1. Importe os dois arquivos de `postman/`.
2. Selecione o environment **Quests Local**.
3. Rode `npm run db:reset` e `npm run dev`.
4. Execute a collection: o login salva o token sozinho, e as outras requisições usam `{{token}}`.

Para ver o **token expirado (401)**: coloque `JWT_EXPIRES_IN=10s` no `.env`, reinicie, faça login, espere 10 segundos e chame `GET /me`.

## Decisões do grupo

- [x] **Stack:** Express, Sequelize e SQLite, conforme o material da disciplina (no lugar do Prisma com PostgreSQL do rascunho)
- [x] **Entrada e porta:** `src/server.js`, porta `3000`
- [x] **Retomar a prova (RN-159):** não é possível. As respostas são enviadas todas na entrega. Começar outra prova abandona a que ficou em andamento.
- [x] **Sorteio de provas por disciplina (RN-250):** só questões de vestibular e as criadas pelo próprio usuário
- [x] **Pontos dos jogos (RN-313):** não contam por enquanto, e não há rota para eles. Só revisão, estudo por disciplina, provas e sequência de dias dão moedas.

### Escolhas provisórias

As perguntas abaixo seguem em aberto no `REGRAS_DE_NEGOCIO.md`. A API usa o comportamento desta lista até o grupo decidir:

| Regra | O que a API faz hoje |
|-------|----------------------|
| RN-009 | Senha com pelo menos 8 caracteres, com letras e números. A aula pede no mínimo 6: esta regra é mais rígida, então um teste com senha de 6 caracteres recebe `400`. |
| RN-011 | "Joao" e "joao" são usuários diferentes. O usuário não pode ser trocado. |
| RN-099 | Empate no Rank: quem se cadastrou primeiro fica à frente. A lista mostra os 100 primeiros (`?limit=` até 500). |
| RN-118 | O acesso recente conta ao começar a revisão ou a prova. O estudo por disciplina não entra. |
| RN-160 | Pode entregar com questões em branco e pode refazer a prova. |
| RN-172 | A marcação só muda as próximas revisões. As repetições valem só na revisão de um deck. |
| RN-193 | As horas contam tudo o que foi encerrado, mesmo antes do fim. A prova largada sem sair não conta. As questões contam só as provas entregues. A semana vai de segunda a domingo. O mensal compara com o mês passado. |
| RN-257 | Sem mínimo nem máximo de alternativas: a exigência é ter exatamente uma correta. |
| RN-258 | As provas de vestibular não podem ser alteradas pela API, nem pelo admin. Só entram pelo seed. |
| RN-265 | A prova do estudo por disciplina dá moedas e entra nos Relatórios, como no estudo de decks (RN-089). |
| RN-266 | O catálogo de disciplinas e conteúdos é único para todos os usuários. |
| RN-335 | O bloqueio por nível **está ligado**: avatar ou fundo acima do nível responde `403`. O front hoje deixa escolher todos, para testes. |
| RN-337, RN-338 | A autenticação em duas etapas só guarda a escolha. A exportação de dados responde `501`: falta definir o formato e ter um serviço de e-mail. |

### Ainda a definir

- [ ] **CORS:** hoje aceita qualquer origem (a API usa token no cabeçalho, não cookie). Restringir se a API for publicada.
- [ ] **Hospedagem:** o SQLite atende ao desenvolvimento e à disciplina. Para vários servidores ou muitos usuários, a troca seria para PostgreSQL ou MySQL (o Sequelize suporta, mas a fila de transações e os trechos de SQL direto das migrations precisariam de revisão).

## Fluxo de Git

- **Um repositório para o front e outro para o back.**
  - Back: `https://github.com/marinrenascimento/quests-back.git`
  - Front: `https://github.com/marinrenascimento/quests-front.git`
- **Commits pequenos e frequentes**, cada um com uma mudança só, com mensagens claras.
- **Nunca commitar:** `node_modules/`, `.env` e `*.sqlite`.
- Antes de commitar, confira o que vai entrar:

  ```powershell
  git status
  git diff
  ```

> **Problema conhecido:** a pasta `node_modules/` foi commitada no primeiro commit, quando o `.gitignore` estava em UTF-16 (o Git não lia). O `.gitignore` já foi corrigido, mas os arquivos antigos continuam rastreados. Para removê-los do Git sem apagar do disco (combinem antes quem faz):
> ```powershell
> git rm -r --cached node_modules
> ```
> Depois, commitem a remoção.

## Checklist: antes de criar uma funcionalidade nova

- [ ] Fiz `git pull` para pegar a versão mais recente.
- [ ] Combinei com quem cuida do front o **formato da rota** (método, URL, corpo e resposta).
- [ ] A regra está no `REGRAS_DE_NEGOCIO.md`, e a decisão nova está registrada neste README.
- [ ] Usei `require` / `module.exports` (CommonJS).
- [ ] Mudança de estrutura do banco foi por **migration nova**, sem editar uma que outra pessoa já rodou.
- [ ] A rota nova passa por `requireAuth` e `requirePermission`.
- [ ] Nenhuma senha ou chave está no código. Tudo sensível está no `.env`.
- [ ] Se instalei pacote novo, `package.json` e `package-lock.json` estão no commit.
- [ ] `npm test` passa, e a regra nova tem teste.
- [ ] Commits pequenos, com mensagens claras, sem `node_modules`, `.env` nem `.sqlite`.
