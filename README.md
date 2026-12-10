# Quests — Back (API)

## Visão geral

**Quests** é um projeto dividido em duas partes, cada uma no seu próprio repositório:

| Parte | Repositório | Papel |
|-------|-------------|-------|
| **front** | `quests-front` | App mobile em Expo / React Native (telas, navegação, interação). |
| **back** (este) | `quests-back` | API em Node.js + Express que o app chama para buscar e salvar dados. |

O back é responsável pelas regras de negócio, pela persistência dos dados e por expor rotas HTTP para o app. As regras citadas como RN-xxx estão em `quests-front/docs/REGRAS_DE_NEGOCIO.md`.

> **Estado atual:** a API está implementada e testada, inclusive os jogos, e o app já usa todas as rotas: ele não tem mais dados fictícios. Os únicos dados prontos são os do seed (as contas de teste, o histórico delas, os vestibulares e o conteúdo dos jogos). Ainda respondem `501`: a segunda etapa da autenticação em duas etapas e a exportação de dados.

## Stack

| Tecnologia | Para quê |
|------------|----------|
| Node.js `^22.12` ou `^24` | Ambiente de execução (exigência do Vitest) |
| Express 5, cors | Servidor HTTP e rotas |
| Sequelize 6, sequelize-cli, SQLite (`sqlite3`) | Models, migrations, seeders e banco em arquivo |
| PostgreSQL (`pg`, `pg-hstore`) | Banco de produção, no Neon (ver [Deploy](#deploy-render--neon)) |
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
| `npm run dev` | Sobe a API com recarregamento automático (desenvolvimento) |
| `npm start` | Roda as migrations que faltam e sobe a API. É o Start Command do Render |
| `npm test` | Roda todos os testes (cada arquivo usa um banco temporário próprio) |
| `npm run db:migrate` | Aplica as migrations |
| `npm run db:seed` | Coloca os dados iniciais |
| `npm run db:reset` | Apaga as tabelas e recria tudo com os dados iniciais (**só em desenvolvimento**) |

**Contas do seed (só para desenvolvimento):** o login é pelo usuário, e a senha de todas é `12345678`.

| Usuário | E-mail | Role | Pontos | Nível e joia | Decks e provas |
|---------|--------|------|--------|--------------|----------------|
| `eloria` | `eloria@gmail.com` | visitante | 19.000 | 19, Diamante | Biologia, Química e Artes |
| `durg` | `durg@gmail.com` | visitante | 16.000 | 16, Esmeralda | Matemática e Física |
| `edmund` | `edmund@gmail.com` | visitante | 14.000 | 14, Rubi | História |
| `maria` | `maria@gmail.com` | visitante | 9.000 | 9, Ametista | Português, Literatura e Inglês |
| `admin` | `admin@gmail.com` | admin | 0 | 0, Bronze | Nenhum: só para a gestão de usuários |

- **A senha `12345678` não segue a RN-009** (letras e números). Ela vale só porque o seed grava o hash direto. Pelo app, uma senha nova continua precisando de letras e números.
- **Cada usuário tem um histórico** dos últimos 60 dias: revisões dos próprios decks, com as dificuldades marcadas; provas entregues, das próprias e de vestibular; partidas dos jogos; a sequência de dias até hoje; e os acessos recentes. Assim, a Home, os Relatórios, o Rank e o Perfil já têm dados. As datas partem da hora em que o seed roda.
- **Os pontos de cada um são a soma do histórico de moedas.** Um saldo inicial (`SEED`) completa o que o histórico não soma.
- Quem dá o dono de cada deck e de cada prova é `src/seeders/data/seedUsers.js`. As 8 provas de vestibular não têm dono.

### Variáveis de ambiente (`.env`)

| Variável | Para quê |
|----------|----------|
| `NODE_ENV` | `development` (padrão) ou `test` usam SQLite; `production` usa PostgreSQL |
| `PORT` | Porta da API (`3000`) |
| `JWT_SECRET` | Chave que assina os tokens. **Obrigatória:** sem ela, a API não sobe. |
| `JWT_EXPIRES_IN` | Duração do token normal (`1h`) |
| `JWT_REMEMBER_EXPIRES_IN` | Duração do token com "Lembrar de Mim" (`30d`, RN-005) |
| `DB_STORAGE` | Arquivo do banco SQLite (`./database.sqlite`) |
| `DATABASE_URL` | Só em produção: a connection string do PostgreSQL (Neon). Nunca vai para arquivo do projeto |

O `.env` e o `.sqlite` ficam fora do Git. Cada pessoa do grupo tem o próprio banco, recriado pelas migrations e pelos seeders.

### Acesso pelo app (Expo Go)

- No celular, `localhost` aponta para o próprio celular. Use o **IP do PC** (`ipconfig` → "Endereço IPv4"), por exemplo `http://192.168.0.10:3000`. No emulador Android, use `http://10.0.2.2:3000`.
- O celular e o PC precisam estar **na mesma rede Wi-Fi**.
- Na primeira execução, o Windows pode pedir permissão do Firewall para o Node: **permita em redes privadas**.

## Deploy (Render + Neon)

Em produção, a API roda no **Render** (plano gratuito) e o banco é um **PostgreSQL do Neon**. Desenvolvimento e testes continuam no SQLite: só com `NODE_ENV=production` a API usa o PostgreSQL, pela variável `DATABASE_URL`, com SSL obrigatório (`src/config/database.js`).

### 1. Banco no Neon

1. Crie um projeto no Neon.
2. Em **Connect**, copie a connection string (`postgresql://...?sslmode=require`). Ela contém a senha do banco: guarde só no Render e no seu gerenciador de senhas. Nunca a coloque em arquivo do projeto, no README ou no grupo.

### 2. Serviço no Render

**New → Web Service**, ligado ao repositório `quests-back`:

| Campo | Valor |
|-------|-------|
| Runtime | Node |
| Branch | `main` |
| Build Command | `npm ci` |
| Start Command | `npm start` |
| Instance Type | Free |
| Health Check Path (em Advanced) | `/health` |

**Environment Variables:**

| Variável | Valor |
|----------|-------|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | A connection string do Neon |
| `JWT_SECRET` | Um valor longo e aleatório, **diferente** do `.env` de desenvolvimento (gere com o comando do `.env.example`) |
| `JWT_EXPIRES_IN`, `JWT_REMEMBER_EXPIRES_IN` | Opcionais (padrão `1h` e `30d`) |

`PORT` não precisa ser cadastrada: o Render define a porta, e a API escuta nela (`0.0.0.0:PORT`, com `3000` como padrão).

### 3. O que acontece em cada deploy

- `npm ci` instala o que está no `package-lock.json`. Com `NODE_ENV=production`, o npm pula as `devDependencies`. Por isso, tudo o que o servidor usa para subir, inclusive o `sequelize-cli`, o `pg` e o `pg-hstore`, fica em `dependencies`. O `sqlite3` fica em `devDependencies`: a produção não o instala nem o carrega (o binário dele já derrubou um deploy, por pedir uma versão da GLIBC que o Render não tem).
- `npm start` roda `sequelize-cli db:migrate`, que aplica só as migrations que ainda não rodaram no Neon, e depois sobe a API. Se uma migration falhar, o deploy falha, e o erro aparece nos logs do Render.
- O `/health` responde `{ "status": "ok" }` sem acessar o banco. O Render usa essa rota para saber se a API subiu.

### 4. Dados iniciais (seed): uma vez só

Os avatares, os fundos, as disciplinas, os vestibulares e o conteúdo dos jogos só existem no seed. Depois do **primeiro** deploy, quando as tabelas já existem, rode o seed uma vez do seu PC, apontando para o Neon:

```powershell
cd caminho\para\quests\back
$env:NODE_ENV = "production"
$env:DATABASE_URL = Read-Host "Cole a DATABASE_URL do Neon"   # o que é digitado no Read-Host não vai para o histórico
npm run db:seed
Remove-Item Env:DATABASE_URL, Env:NODE_ENV
```

Não rode de novo: o seed não guarda o que já rodou, e uma segunda vez falha logo no primeiro seeder, com ids repetidos.

**Contas em produção:**

- As 4 contas de teste (`eloria`, `durg`, `edmund` e `maria`) continuam com a senha `12345678`.
- A conta **`admin`** tem outra senha em produção, que não fica no README nem no Git: ela é passada ao professor separadamente. Logo depois do seed, entre no app com `admin` e a senha do seed e troque a senha pela troca de senha do app (`PUT /me/password`). A senha nova segue a RN-009: pelo menos 8 caracteres, com letras e números.

### 5. App apontando para a API

No `.env` do front, defina `EXPO_PUBLIC_API_URL=https://<nome-do-servico>.onrender.com` e reinicie o Expo.

### Plano gratuito

- O serviço gratuito do Render dorme depois de um tempo sem requisições. A primeira requisição depois disso pode levar perto de um minuto.
- O Neon também suspende o banco parado. A primeira consulta depois disso demora um pouco mais.

### SQL que roda nos dois bancos

O PostgreSQL é mais rígido que o SQLite. Em SQL escrito à mão (`sequelize.query`, `Sequelize.literal`, migrations):

- Coloque os nomes em camelCase entre **aspas duplas** (`"deckId"`), nunca entre crases. Sem aspas, o PostgreSQL procura o nome em minúsculas (`deckid`).
- Booleano é `true`/`false`, não `1`/`0`.
- `COUNT(*)` chega como texto (`"5"`) no PostgreSQL: use `CAST(COUNT(*) AS INTEGER)`.
- `STRING` vira `VARCHAR(255)`, e o PostgreSQL recusa texto maior. Para texto sem limite, use `TEXT`.
- Funções do SQLite, como `strftime`, `typeof` e `datetime`, não existem no PostgreSQL. `DATETIME` também não: o tipo é `TIMESTAMP WITH TIME ZONE`.
- `LIKE` diferencia maiúsculas no PostgreSQL. As buscas do app comparam `normalizedName`, que já é gravado em minúsculas e sem acento.

## Estrutura de pastas

```
back/
├── .sequelizerc           # onde o sequelize-cli encontra config, models, migrations e seeders
├── postman/               # collection e environment do Postman
├── src/
│   ├── server.js          # sobe a API em 0.0.0.0:PORT
│   ├── app.js             # middlewares globais e registro das rotas
│   ├── config/            # .env, banco, mapa de permissões e valores fixos
│   ├── models/            # um arquivo por model (20 tabelas)
│   ├── migrations/        # estrutura do banco
│   ├── seeders/           # dados iniciais (em data/: as contas, a cópia dos mocks do front e o conteúdo dos jogos)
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
| Jogos | `GameMatch`, `GameProgress`, `MathExercise`, `SpellingWord`, `WordSearchQuestion` |

Decisões que vale conhecer antes de mexer no banco:

- **`Exam.ownerId` vazio é prova de vestibular.** A relação com o usuário é `CASCADE`: com `SET NULL`, excluir uma conta transformaria as provas dela em vestibulares.
- **Excluir questão já usada só marca `deletedAt`** (soft delete): ela some da prova e dos sorteios, mas os Relatórios não mudam. A questão nunca usada sai de vez.
- **Excluir a prova segue a mesma regra** (RN-385): as questões nunca usadas saem de vez; as já usadas ficam com `deletedAt` e, se alguma ficou, a prova também (`Exam` é `paranoid` desde a migration `20260101000014-add-deleted-at-to-exams`). A linha da prova não pode sair nesse caso: `questions.examId` é `CASCADE`, e apagar a prova apagaria as questões e, com elas, as respostas dos Relatórios. Prova sem nenhuma questão usada sai de vez.
- **Excluir o deck apaga em cascata** os cards, as revisões de cada card (`CardReview`) e o acesso recente; a `ReviewSession` fica com `deckId` vazio (`SET NULL`), para as horas de estudo não mudarem.
- **`AttemptAnswer.isCorrect` é gravado na entrega**, para editar o gabarito depois não mudar o resultado. Questão em branco não tem linha.
- **`normalizedName`** em `Subject` e `Topic` impede "Historia" e "História" ao mesmo tempo (RN-045).
- **`User.coins` é a soma de `CoinTransaction`**, e os dois mudam na mesma transação (`coinService`).
- **O nível, a faixa, o Rank, os Relatórios e a fila da revisão são calculados**, não ficam em tabela.
- **Cada partida completa de um jogo é uma linha de `GameMatch`**, e a moeda dela aponta para ela (`CoinTransaction.gameMatchId`), como as moedas da revisão e da prova.
- **O conteúdo dos 3 jogos fica no banco**, com o nível e a ordem da lista: os exercícios do Elfo Matemático (`MathExercise`, a conta e a resposta), as palavras do Goblin Ortográfico e as perguntas do Mago da Ciência. As opções erradas do Goblin são duas colunas (`firstWrong` e `secondWrong`), e a pergunta do Mago aponta para a disciplina do catálogo (`subjectId`: biologia ou química). Tudo vem de `src/seeders/data/games.json`, conferido pelo teste `tests/unit/gameContent.test.js`. O seeder de jogos só insere o que falta: depois de acrescentar itens, `npx sequelize-cli db:seed --seed 20260101000006-games.js` atualiza um banco que já tem o seed.
- **Uma prova não tem questões repetidas, e o Estudar por Disciplina não repete enunciado.** O enunciado é comparado sem maiúsculas, acentos e espaços extras (`statementKey`, em `utils/normalizeSearch.js`): criar a prova, adicionar ou editar uma questão com o enunciado de outra da mesma prova responde `409 REPEATED_QUESTION`. No sorteio por disciplina, o mesmo enunciado entra uma vez só e as questões que o usuário nunca viu (em `AttemptQuestion`) vêm primeiro; depois, as vistas há mais tempo (RN-267).
- **O seed não tem mais questões copiadas.** O `mocks.json` copiava as mesmas 21 questões em quase todas as provas; cada cópia virou uma questão nova do mesmo conteúdo e dificuldade, com `replaces` apontando para a cópia antiga. Num banco que já tinha o seed antigo, rode `npx sequelize-cli db:seed --seed 20260101000008-replace-duplicate-questions.js`: ele exclui as cópias com a regra do app (soft delete se já foram usadas, com a posição liberada; de vez se não) e põe as novas no mesmo lugar. Num banco novo, não faz nada.
- **A partida em que o jogador parou fica em `GameProgress`** (uma linha por usuário e jogo, criada na primeira partida completa; sem linha, é a partida 1). Ela só sobe no `POST /game-matches`, na mesma transação que registra a partida (RN-370).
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
| `403` | Logado, mas sem permissão (visitante em rota de admin, prova de vestibular, avatar bloqueado; editar ou excluir o deck ou a prova de outro usuário) |
| `404` | Não existe ou é de outro usuário (para não revelar que existe). Exceção: `PATCH` e `DELETE` de `/decks/:deckId` e `/exams/:examId` respondem `403` para o deck ou a prova de outro usuário (RN-384) |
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
| `GET/POST /decks`, `GET/PATCH/DELETE /decks/:deckId` | Decks. Editar e excluir o deck: ver abaixo |
| `GET/POST /decks/:deckId/cards`, `GET/PATCH/DELETE /decks/:deckId/cards/:cardId` | Cards |
| `GET /decks/:deckId/review`, `PUT /decks/:deckId/cards/:cardId/difficulty` | Fila inicial da revisão (com as repetições das dificuldades salvas) e dificuldade marcada. Durante a revisão, o app muda a fila pelas marcações (RN-171) |
| `POST /review-sessions`, `POST /review-sessions/:sessionId/finish` | Início e fim da revisão (moedas e horas de estudo) |
| `GET /study/subjects`, `POST /study/subject` | Estudar por Disciplina (cards) |
| `GET /study/exam-subjects`, `POST /study/exam-subject` | Estudar por Disciplina (provas) |
| `GET/POST /exams`, `GET /exams/entrance`, `GET/PATCH/DELETE /exams/:examId` | Minhas Provas e Vestibulares. Editar e excluir a prova: ver abaixo |
| `GET/POST /exams/:examId/questions`, `GET/PATCH/DELETE /exams/:examId/questions/:questionId` | Questões. A lista traz só o resumo; com `?details=true` traz cada questão inteira (enunciado e alternativas com o gabarito); o app usa nas provas do próprio usuário, para abrir o Editar Questão já preenchido |
| `POST /exams/:examId/attempts`, `POST /attempts/:attemptId/submit`, `POST /attempts/:attemptId/abandon` | Realização da prova |
| `GET /ranking`, `GET /reports?period=semanal\|mensal` | Rank e Relatórios. Cada matéria de `subjects` traz `correct` (acertadas), `total` (respondidas) e `percent` (a taxa), que o app mostra no balão da barra (RN-194) |
| `POST /game-matches` | Partida completa de um jogo: `{ gameId, difficulty }` dá 1 ponto, leva o jogador à próxima partida daquele jogo e devolve o total de moedas e a partida atual (`currentMatch`) (RN-313, RN-370) |
| `GET /games/progress` | A partida em que o jogador está em cada jogo (RN-370) |
| `GET /games/math/exercises?difficulty=`, `GET /games/spelling/words?difficulty=`, `GET /games/word-search/questions?difficulty=` | Exercícios do Elfo Matemático, palavras do Goblin Ortográfico e perguntas do Mago da Ciência de um nível (`facil`, `medio` ou `dificil`) |

Exemplos de corpo de cada rota estão na collection do Postman.

### Editar e excluir o deck e a prova (RN-380 a RN-385)

Só o dono pode editar ou excluir. As 4 rotas usam a permissão de escrita (`decks:write` ou `exams:write`), que o visitante tem.

| Método e URL | Parâmetros | Corpo | Sucesso |
|--------------|------------|-------|---------|
| `PATCH /decks/:deckId` | `deckId`: id do deck | `{ "title"?: string, "description"?: string }`, pelo menos um dos dois | `200` com o deck: `{ id, title, description, cardsCount }` |
| `DELETE /decks/:deckId` | `deckId`: id do deck | sem corpo | `204`, sem corpo |
| `PATCH /exams/:examId` | `examId`: id da prova | `{ "title": string }` | `200` com a prova: `{ id, title, origin: "usuario", questionsCount }` |
| `DELETE /exams/:examId` | `examId`: id da prova | sem corpo | `204`, sem corpo |

**Validação:** é a do cadastro. `title` é obrigatório quando vem (não pode ficar vazio nem só com espaços) e não tem limite; `description` tem até 120 caracteres; os espaços das pontas são tirados. Campos que não são do deck ou da prova são ignorados: `cards` e `questions` não mudam por estas rotas (cada card e cada questão têm a própria rota).

**Erros:**

| Código | `error.code` | Quando |
|--------|--------------|--------|
| `400` | `VALIDATION_ERROR` | Nome vazio, descrição acima de 120 ou corpo sem nenhum campo. `fields` traz a mensagem (ex.: `{ "title": "Informe o Nome do Deck." }`, `{ "title": "Informe o Nome da Prova." }`, `{ "description": "A Descrição do Deck Pode Ter Até 120 Caracteres." }`) |
| `401` | `UNAUTHORIZED` | Sem token, ou token inválido ou expirado |
| `403` | `NOT_OWNER` | O deck ou a prova é de outro usuário ("Só Quem Criou o Deck Pode Alterá-lo." / "Só Quem Criou a Prova Pode Alterá-la.") |
| `403` | `EXAM_LOCKED` | Prova de vestibular ("Provas de Vestibular Não Podem Ser Alteradas") |
| `404` | `NOT_FOUND` | O deck ou a prova não existe, ou já foi excluído ("Deck Não Encontrado" / "Prova Não Encontrada") |

**O que a exclusão apaga:**
- **Deck:** o deck, os cards, as revisões de cada card (`CardReview`) e o acesso recente. A sessão de revisão fica, sem o deck, para as horas de estudo.
- **Prova:** as questões dela (cada questão é de uma prova só) e o acesso recente. A questão nunca realizada sai de vez, com as alternativas; a já realizada, nesta prova ou num Estudar por Disciplina, fica com `deletedAt`, e a prova também. As realizações (`ExamAttempt`, que guarda o nome da prova), as questões sorteadas e as respostas continuam, e os Relatórios não mudam. A prova excluída responde `404` em todas as rotas e sai das listas e dos sorteios.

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
- [x] **Pontos dos jogos (RN-313):** cada partida completa dá 1 ponto, pelo `POST /game-matches`. A API confia no app, sem limite por dia: quem tiver o token pode registrar partidas que não jogou. Os pontos dos jogos não contam para a sequência de dias (RN-288 em aberto).
- [x] **Conteúdo dos jogos (RN-289, RN-298, RN-309):** os exercícios, as palavras e as perguntas ficam no banco, gravados pelo seed. O app busca a lista do nível ao abrir o jogo. Os exercícios do Elfo deixaram de ser sorteados no app.
- [x] **Partida salva (RN-370):** cada jogador continua, em cada jogo, na partida em que parou, do início dela. Quem já tinha jogado antes começa na partida 1.
- [x] **Contas de teste:** só os 4 primeiros do Rank e um admin, todos com a senha `12345678`.
- [x] **Usuário do cadastro (RN-011):** de 5 a 15 caracteres, só letras sem acento, números e `_`, sem começar com `_` (`usernameField`, em `validators/authValidators.js`). "Joao" e "joao" são o mesmo usuário: o login não diferencia maiúsculas no usuário (a senha, sim), e o cadastro responde `409` com um usuário que só muda nas maiúsculas. O usuário fica salvo como foi digitado e não pode ser trocado: `PATCH /me` ignora o campo. O login não confere o formato, então as contas antigas fora da regra (ex.: `durg`, do seed) continuam entrando. Nos testes, `createUser` completa os nomes curtos com zeros (`bob` vira `bob00`).
- [x] **Limites dos decks e dos cards (RN-036):** a descrição do deck tem até 120 caracteres, e a frente e o verso do card, até 70 cada (`validators/deckValidators.js`), sem contar os espaços das pontas. O nome do deck não tem limite e pode repetir: dois decks com o mesmo nome são decks diferentes. Os versos do seed passavam de 70 e foram encurtados em `data/mocks.json`. Num banco que já tinha o seed antigo, rode `npx sequelize-cli db:seed --seed 20260101000009-shorten-card-backs.js`, que só troca o verso que ainda está com o texto antigo (`data/cardBacks.json`). O teste `tests/unit/seedLimits.test.js` confere o seed.
- [x] **Editar e excluir o deck e a prova (RN-037, RN-380 a RN-385):** o dono edita o nome e a descrição do deck e o nome da prova (`PATCH`), e exclui o deck ou a prova inteiros (`DELETE`). O deck sai com os cards. A prova já realizada fica no banco com `deletedAt`, para o histórico e os Relatórios não mudarem. Para quem não é dono, estas rotas respondem `403 NOT_OWNER`, a pedido do grupo, e não `404` como as outras rotas de recurso alheio.
- [x] **Repetição por dificuldade (RN-171, RN-172):** a marcação muda a revisão em andamento e as próximas, na revisão de um deck e no estudo por disciplina. A API monta só a fila inicial do deck (`GET /decks/:deckId/review`); as mudanças durante a sessão são feitas no app.
- [x] **Produção no Render com PostgreSQL do Neon (dez/2026):** desenvolvimento e testes continuam no SQLite; só `NODE_ENV=production` usa o PostgreSQL (ver [Deploy](#deploy-render--neon)). **Exceção à regra das migrations:** as migrations `20260101000006`, `20260101000010` e `20260101000012` tinham SQL que só funciona no SQLite e ganharam um desvio por banco. No SQLite, o SQL é exatamente o mesmo de antes, e quem já rodou não precisa fazer nada. A migration `20260101000015` passa a `TEXT` os textos sem limite do cadastro, só no PostgreSQL.
- [x] **Datas da revisão no seed:** o seeder de atividade grava `lastReviewedAt` como texto de data, como o Sequelize faz. Um banco criado antes disso tinha a data como número, e a lista de cards e a revisão respondiam `500`; a migration `20260101000012-fix-flashcard-review-dates` corrige esses bancos (rode `npm run db:migrate`).

### Escolhas provisórias

As perguntas abaixo seguem em aberto no `REGRAS_DE_NEGOCIO.md`. A API usa o comportamento desta lista até o grupo decidir:

| Regra | O que a API faz hoje |
|-------|----------------------|
| RN-009 | Senha com pelo menos 8 caracteres, com letras e números. A aula pede no mínimo 6: esta regra é mais rígida, então um teste com senha de 6 caracteres recebe `400`. |
| RN-099 | Empate no Rank: quem se cadastrou primeiro fica à frente. A lista mostra só os 20 primeiros (`LIMIT` na consulta; `?limit=` até 20). `me` traz a posição do usuário contada entre todos os jogadores, mesmo fora dos 20, e o avatar e o fundo de cada um vão junto (`avatarId`, `backgroundId`). O admin (`role` `admin`) fica fora do Rank e das posições; para ele, `me` vem `null`. |
| RN-118 | O acesso recente conta ao começar a revisão ou a prova. O estudo por disciplina não entra. |
| RN-160 | Pode entregar com questões em branco e pode refazer a prova. |
| RN-193 | As horas contam tudo o que foi encerrado, mesmo antes do fim. A prova largada sem sair não conta. As questões contam só as provas entregues. A semana vai de segunda a domingo. O mensal compara com o mês passado. |
| RN-257 | Sem mínimo nem máximo de alternativas: a exigência é ter exatamente uma correta. |
| RN-258 | As provas de vestibular não podem ser alteradas pela API, nem pelo admin. Só entram pelo seed. |
| RN-265 | A prova do estudo por disciplina dá moedas e entra nos Relatórios, como no estudo de decks (RN-089). |
| RN-266 | O catálogo de disciplinas e conteúdos é único para todos os usuários. |
| RN-335 | O bloqueio por nível **está ligado**: avatar ou fundo acima do nível responde `403`. O front mostra os bloqueados em cinza e não deixa escolhê-los. |
| RN-337, RN-338 | A autenticação em duas etapas só guarda a escolha. A exportação de dados responde `501`: falta definir o formato e ter um serviço de e-mail. As duas opções e a exclusão da conta saíram do Perfil do app (RN-345), mas as rotas continuam. |

### Ainda a definir

- [ ] **CORS:** hoje aceita qualquer origem (a API usa token no cabeçalho, não cookie). Restringir se a API for publicada.
- [ ] **Fila de transações em produção:** `runInTransaction` põe as transações numa fila por causa do SQLite. No PostgreSQL ela continua funcionando, só sem escritas em paralelo. Rever se a API passar a ter mais de uma instância ou muitos usuários.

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
