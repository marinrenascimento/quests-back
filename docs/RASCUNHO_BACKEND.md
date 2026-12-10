# Rascunho do back — Quests

> **Status: proposta original, já implementada com mudanças.** O `README.md` é a referência do que existe hoje. Este documento fica como histórico e como explicação das regras. O que mudou em relação ao texto abaixo:
>
> | Assunto | Aqui no rascunho | O que foi implementado |
> |---------|------------------|------------------------|
> | Stack (seções 1 a 4) | TypeScript, ES modules, Prisma, PostgreSQL no Docker | CommonJS, Sequelize e SQLite, conforme o material da disciplina. Porta `3000`. |
> | Fases (seção 5) | `Avatar`, `Background`, `ReviewSession`, `CardReview` e `CoinTransaction` na fase 2 | Tudo junto, porque moedas e horas não registradas não podem ser recuperadas depois |
> | Provas (seção 5.1) | `ExamQuestion` (N-N) e `Question.createdById` | `Question.examId` e `position`: a questão é de uma prova só, e o dono vem pela prova |
> | Exclusão de questão | A questão usada continua no banco | Igual, mas com `deletedAt`, para sair também dos sorteios |
> | Respostas (seção 5.1) | `isCorrect` lido da `Alternative`; `ExamAttempt.score` | `AttemptAnswer.isCorrect` gravado na entrega; sem `score` |
> | Disciplinas (seção 5.1) | `name` único | `normalizedName` único, para valer sem acentos e maiúsculas |
> | Usuário (seção 6) | Sem perfis | `role` (`admin` ou `visitante`) e permissões por rota |
> | Realização (seção 7.6) | Respostas uma a uma e `GET /attempts/:id` | Todas na entrega: não dá para retomar a prova (RN-159) |
> | Sorteio de provas (seção 7.5) | Todas as questões do sistema | Só as de vestibular e as do próprio usuário (RN-250) |
> | Jogos (seção 7.8) | `POST /game-matches` e `GAME_MATCH_COMPLETED` | Como proposto, com a tabela `GameMatch` e `CoinTransaction.gameMatchId`. As tabelas `SpellingWord` (opções erradas em `firstWrong` e `secondWrong`) e `WordSearchQuestion` (com `subjectId`) e as rotas `GET /games/spelling/words` e `GET /games/word-search/questions` também existem. Sem limite de pontos por dia. |
> | Seed (seção 9) | Um usuário de teste, dono de tudo | 4 usuários do Rank e um admin, cada um com os próprios decks, provas e histórico (README) |
>
> Texto original:
>
> Este documento descreve **como o back deve funcionar** para atender às telas que já existem no front. Ele não substitui o `README.md` deste repositório.
>
> Fontes: proposta de stack do grupo, telas e mocks do front (`quests-front`) e as regras de negócio em `quests-front/docs/REGRAS_DE_NEGOCIO.md` (citadas aqui como RN-xxx).

---

## 1. Decisões que precisam ser tomadas antes de começar

| # | Decisão | Por quê | Proposta |
|---|---------|---------|----------|
| D1 | **TypeScript + ES modules** no lugar de CommonJS | O README e o `CLAUDE.md` mandam usar CommonJS (`require`) e o `package.json` está com `"type": "commonjs"`. O Prisma 7 é distribuído como ES module e pede `"type": "module"`. | Adotar TypeScript com ES modules e atualizar o README e o `CLAUDE.md`. |
| D2 | **Postgres no Docker** para todo o grupo | No Windows, o Docker Desktop precisa de WSL2 ou virtualização ligada. | Confirmar que todos conseguem rodar. Se alguém não conseguir, usar um Postgres gratuito hospedado (só para desenvolvimento). |
| D3 | **Versão do Node** | O Prisma 7 exige Node 20.19 ou mais novo. | Fixar uma versão LTS para o grupo (ex.: 22) e registrar no README. |
| D4 | **Corrigir o `.gitignore`** | Ele está em UTF-16, então o Git não o lê. Por isso o `node_modules/` foi commitado, e o `.env` não está ignorado. | Fazer **antes** de existir o `.env` com a senha do banco e a chave do JWT (passos no README, seção "Problema conhecido"). Incluir também a pasta do cliente gerado pelo Prisma. |

---

## 2. Tecnologias

| Camada | Tecnologia | Papel |
|--------|------------|-------|
| Linguagem | Node.js LTS + TypeScript (`strict`) | Mesma linguagem do front. |
| Servidor | Express 5 (já instalado: `^5.3.0`) | Rotas HTTP. Atenção à API da v5 (rotas assíncronas, sintaxe de caminhos). |
| ORM | Prisma 7 + `@prisma/adapter-pg` | Models tipados, migrations e seed. Usa `prisma.config.ts`. |
| Banco | PostgreSQL (Docker) | Relacional e gratuito. Todo o grupo sobe o mesmo banco com `docker compose up`. |
| Validação | Zod | Valida corpo, parâmetros e query antes do controller. |
| Autenticação | JWT (`jsonwebtoken`) + `bcrypt` | Login com token; a senha fica salva só como hash. |
| Apoio | `cors` (já instalado), `dotenv`, `tsx` | O Prisma 7 não lê o `.env` sozinho. O `tsx` roda o TypeScript em desenvolvimento, com reload. |
| Consulta ao banco | DataGrip (gratuito para uso não comercial) | Só para **ver** dados e testar consultas. Mudança de estrutura vai **sempre** por migration. |

> Confirmar as versões na hora de instalar (o Prisma e o Express podem ter versões mais novas).

---

## 3. Estrutura de pastas

```
back/
├── docker-compose.yml       # Postgres para desenvolvimento
├── prisma.config.ts         # caminho do schema, migrations, seed e URL do banco
├── prisma/
│   ├── schema.prisma        # os models (um model = uma tabela)
│   ├── migrations/          # geradas por `npx prisma migrate dev` (vão para o Git)
│   └── seed.ts              # dados iniciais (cópia dos mocks do front)
├── src/
│   ├── server.ts            # sobe o Express em 0.0.0.0:PORT
│   ├── app.ts               # middlewares globais + registro das rotas
│   ├── config/              # variáveis de ambiente (validadas) e cliente do Prisma
│   ├── routes/              # liga URL → middlewares → controller (ex.: deck.routes.ts)
│   ├── controllers/         # lê a requisição, chama o service, devolve a resposta
│   ├── services/            # regras de negócio (RN-xxx) e consultas ao Prisma
│   ├── validators/          # schemas Zod de cada rota
│   ├── middlewares/         # autenticação (JWT), validação, tratamento de erros
│   └── utils/               # funções pequenas (ex.: normalizar texto de busca)
├── docs/
│   └── RASCUNHO_BACKEND.md  # este arquivo
├── .env.example             # variáveis necessárias, sem valores secretos
└── .env                     # valores reais (NUNCA no Git)
```

**Caminho de uma requisição:** route → middleware (autenticação, validação) → controller → service → Prisma → Postgres.

Os models ficam no `schema.prisma`, não numa pasta `src/models/`. Se a disciplina exigir uma pasta `models/` com um arquivo por classe, a troca seria para o Sequelize; o resto da estrutura continua igual.

---

## 4. Ambiente

### 4.1 `.env.example` (proposta)

```
# Banco (o mesmo usuário/senha do docker-compose.yml)
DATABASE_URL="postgresql://quests:quests@localhost:5432/quests"

# Servidor
PORT=3333

# Autenticação
JWT_SECRET="troque-por-um-valor-longo-e-aleatorio"
JWT_EXPIRES_IN="1d"            # sessão sem "Lembrar de Mim"
JWT_REMEMBER_EXPIRES_IN="30d"  # sessão com "Lembrar de Mim" (RN-005)
```

### 4.2 Scripts do `package.json` (proposta)

| Script | Comando | Para quê |
|--------|---------|----------|
| `dev` | `tsx watch src/server.ts` | Desenvolvimento com reload. |
| `build` | `tsc` | Compila para `dist/`. |
| `start` | `node dist/server.js` | Roda a versão compilada. |
| `db:migrate` | `prisma migrate dev` | Cria e aplica migrations. |
| `db:seed` | `prisma db seed` | Popula o banco com os dados iniciais. |
| `db:reset` | `prisma migrate reset` | Apaga e recria o banco (só em desenvolvimento). |

### 4.3 Rede (app no celular)

- O servidor escuta em `0.0.0.0`, para o celular acessar pelo **IP do PC** na mesma Wi-Fi (`http://<IP-do-PC>:3333`). `localhost` não funciona no Expo Go.
- O Windows pode pedir permissão do Firewall para o Node: permitir em redes privadas.
- **CORS** só faz diferença quando o app roda no navegador (Expo web). O app nativo não passa por CORS. Liberar a origem do Expo web em desenvolvimento.

---

## 5. Banco de dados

Ids em `uuid` (texto), que combinam com os ids em string que o front já usa nas rotas. Datas em UTC. Todas as tabelas principais têm `createdAt` (e `updatedAt` quando podem ser editadas).

### 5.1 Fase 1 — substitui os mocks que o front usa hoje

**Conta**

| Model | Campos | Observações |
|-------|--------|-------------|
| `User` | id, name, **username** (único), email (único), passwordHash, avatarId?, backgroundId?, twoFactorEnabled, coins, streakDays, lastStreakDate? | O login é por `username` (RN-003). `name` e `email` podem ser alterados no Perfil, e trocar o e-mail pede a senha (RN-332). `twoFactorEnabled` guarda a escolha do Perfil (RN-337); o método da segunda etapa está em aberto (RN-341). `coins` são as moedas, que também são os pontos do Rank; **não existe XP** (RN-092). `coins` é um cache do histórico de moedas (fase 2). `streakDays` e `lastStreakDate` controlam a sequência de dias (RN-096 a RN-098). O nível não é guardado: é calculado pelas moedas (seção 5.4). `backgroundId` é o fundo escolhido pelo usuário no Perfil (RN-100, RN-336); vazio, o avatar aparece sem fundo. `avatarId` vazio equivale ao avatar do nível 0 (RN-334). |

**Catálogo de disciplinas** (usado por cards e questões)

| Model | Campos | Observações |
|-------|--------|-------------|
| `Subject` | id, name (único), createdById? | Disciplina. O catálogo é um só para cards e questões (RN-047). A busca não diferencia maiúsculas nem acentos (RN-045). |
| `Topic` | id, subjectId, name; único (subjectId, name) | O "Conteúdo" de uma disciplina (RN-046). |

**Decks**

| Model | Campos | Observações |
|-------|--------|-------------|
| `Deck` | id, userId, title, description? | Descrição opcional (RN-022). **O deck não tem disciplina** (RN-029): cada card tem a sua, e um deck pode misturar várias. A quantidade de cards é calculada (RN-021). Não existe deck sem cards: excluir o último card exclui o deck (RN-034). |
| `Flashcard` | id, deckId, topicId, front, back, position, difficulty?, lastReviewedAt?; único (deckId, position) | **Sem título** (RN-052): onde o app mostra "o nome" do card, mostra a frente. A disciplina vem pelo conteúdo (`topicId`), então não fica guardada duas vezes. `position` mantém a ordem (RN-053, RN-061). `difficulty` (`ReviewDifficulty`) é a última dificuldade marcada na revisão, que define quantas vezes o card aparece (RN-170, RN-171). |

**Provas**

| Model | Campos | Observações |
|-------|--------|-------------|
| `Exam` | id, title, ownerId?, institution?, year?, deletedAt? | Com `ownerId`: prova do usuário, em Minhas Provas (RN-130). Sem `ownerId`: prova de vestibular, em Vestibulares (RN-248), com `institution` (ex.: "ENEM") e `year`, e que não pode ser alterada (RN-258). A quantidade de questões, as disciplinas e os conteúdos não são guardados: saem das questões (RN-139, RN-253). A prova do usuário não fica sem questões (RN-259). `deletedAt`: prova excluída depois de realizada, que fica no banco para o histórico (RN-385). |
| `Question` | id, topicId, title, statement, difficulty, createdById? | Todas de assinalar (RN-141). `title` é o nome na grade e `statement` é o enunciado (RN-138, RN-244). `difficulty`: FACIL, MEDIO ou DIFICIL, escolhida por quem cria (RN-140, RN-236). A disciplina vem pelo conteúdo, como nos cards. `createdById` serve para a regra de quem edita (RN-146). |
| `Alternative` | id, questionId, position, text, isCorrect; único (questionId, position) | A quantidade é definida por quem cria a questão (RN-141, RN-237; mínimo e máximo em aberto na RN-257). A letra vem da posição (0 = A, 1 = B...), como no front. Exatamente uma correta por questão (garantido no service, RN-238). **`isCorrect` nunca vai para o app durante a prova**, só no Visualizar e no Editar Questão (RN-244, RN-245). |
| `ExamQuestion` | examId, questionId, position; chave (examId, questionId); único (examId, position) | `position` é a ordem em Questões da Prova e o "QUESTÃO N". As questões de uma prova do usuário são só dela: editar ou excluir uma não pode alterar outra prova (RN-245, RN-246). O vínculo N-N serve para as provas de vestibular reaproveitarem questões. Excluir uma questão remove o vínculo; a `Question` continua se tiver respostas, para os Relatórios não mudarem. |

**Realização da prova**

| Model | Campos | Observações |
|-------|--------|-------------|
| `ExamAttempt` | id, userId, examId?, title, status, startedAt, endedAt?, correctCount?, score? | `status`: IN_PROGRESS, SUBMITTED ou ABANDONED. Cada realização é uma linha nova. **Sem `examId`:** a prova temporária do Estudar por Disciplina, que não vira um `Exam` e não aparece em Minhas Provas (RN-251, RN-261); `title` guarda o nome mostrado ("Disciplina - Conteúdo"). `endedAt` é o momento da entrega ou do abandono: de `startedAt` a `endedAt` é o tempo de estudo que entra nos Relatórios (se o abandono conta, depende da RN-193). |
| `AttemptQuestion` | attemptId, questionId, position; chave (attemptId, questionId) | As questões da realização, na ordem. Guarda o sorteio da prova temporária (RN-251) e mantém a lista mesmo que a prova mude depois. |
| `AttemptAnswer` | attemptId, questionId, alternativeId; chave (attemptId, questionId) | Uma resposta por questão, guardada pela alternativa, não pela letra (RN-151). **Sem linha = em branco.** O service confere que a alternativa pertence à questão. |

**Home**

| Model | Campos | Observações |
|-------|--------|-------------|
| `RecentAccess` | id, userId, deckId?, examId?, accessedAt; único (userId, deckId) e (userId, examId) | Últimos decks e provas acessados, para os 2 quadrados da Home (RN-112). Um acesso novo ao mesmo item só atualiza `accessedAt`. Exatamente um entre `deckId` e `examId` é preenchido. **Registrado pelo próprio back** ao estudar um deck (`GET /decks/:deckId/review`) e ao fazer uma prova (`POST /exams/:examId/attempts`), não ao só abrir as telas (RN-117). Excluir o deck ou a prova apaga o acesso (cascata). |

**Condicionais** (entram só se o grupo decidir a regra)

| Model | Campos | Quando |
|-------|--------|--------|
| `AttemptHighlight` | attemptId, questionId, wordIndex, color; chave (attemptId, questionId, wordIndex) | Se retomar a prova (RN-159) incluir as marcações do texto (RN-155). |

### 5.2 Fase 2 — telas e regras ainda em aberto

| Model | Campos | Telas e regras |
|-------|--------|----------------|
| `ReviewSession` | id, userId, deckId?, subjectId?, topicId?, startedAt, endedAt? | Revisão de um deck (`deckId`) ou estudo por disciplina (sem deck, RN-077: `subjectId` e, se escolhido, `topicId`). As duas contam para os Relatórios e para as moedas (RN-089). Início e fim alimentam as "horas de estudo". |
| `CardReview` | sessionId, flashcardId, difficulty?, reviewedAt | Histórico de cada marcação, para os Relatórios. A dificuldade **atual** do card fica em `Flashcard.difficulty` (fase 1). Sem chave única por card: com as repetições (RN-171), o mesmo card pode ser marcado mais de uma vez na sessão. |
| `CoinTransaction` | id, userId, amount, reason, reviewSessionId?, attemptId?, createdAt | Histórico de moedas ganhas (RN-096), inclusive as das partidas dos jogos (RN-313). É a fonte da verdade de `User.coins`: os dois são atualizados na mesma transação. `reason`: `CoinReason`. |
| `Avatar` | id, imageKey, name, upgraded, requiredLevel (único) | Os 14 avatares de `assets/images/avatares`, cada um com o nível que o libera (RN-094). Sem tabela de desbloqueio: o usuário tem todos os avatares com `requiredLevel` menor ou igual ao nível dele. Escolher um avatar (`User.avatarId`) só é aceito se ele estiver liberado. **Para testes, o Perfil do front hoje deixa escolher todos (RN-335):** ao ligar o back, combinar se a validação entra junto. |
| `Background` | id, imageKey, name, character (único), requiredLevel (único) | Os 7 fundos de `assets/images/cenarios` dos níveis 14 a 20, um para cada personagem (RN-100). Mesma lógica do `Avatar`: sem tabela de desbloqueio, o usuário tem todos os fundos com `requiredLevel` até o nível dele, e escolher um fundo (`User.backgroundId`) só é aceito se ele estiver liberado (a mesma observação de teste do `Avatar`, RN-335). Se o fundo só vale com o avatar do mesmo personagem (RN-099), a escolha também confere `character`. Por enquanto, vale com qualquer avatar. |

**Fora do plano por decisão do grupo:**
- **Recuperação de senha:** quem esqueceu a senha fala com o suporte, por e-mail (RN-008). Não há tabela de token nem rota. Quem está logado troca a senha no Perfil (`PUT /me/password`, RN-333).
- **Feedback e suporte:** a tela de Feedback orienta o usuário a escrever para o e-mail de suporte, e o "Falar com o Suporte" abre um modal com esse e-mail (RN-210); não há formulário no app. Uma tabela de feedback só entra se isso mudar.
- **Jogos:** as equações continuam sendo sorteadas no front. O back registra as partidas e os pontos e guarda as palavras e as perguntas (seção 7.8).

### 5.3 Enums

| Enum | Valores |
|------|---------|
| `QuestionDifficulty` | FACIL, MEDIO, DIFICIL |
| `ReviewDifficulty` | FACIL, MEDIO, DIFICIL, IMPOSSIVEL |
| `AttemptStatus` | IN_PROGRESS, SUBMITTED, ABANDONED |
| `MarkerColor` | BLUE, YELLOW, RED |
| `CoinReason` | REVIEW_COMPLETED, STUDY_COMPLETED, EXAM_CORRECT_ANSWERS, STREAK_DAY, GAME_MATCH_COMPLETED |

### 5.4 O que não vira tabela (é calculado)

- Quantidade de cards de um deck e de questões de uma prova: contagem.
- Fila de uma revisão (cards e repetições, RN-171): montada na hora a partir de `Flashcard.difficulty` (seção 7.4).
- Relatórios (RN-190, RN-192): calculados na hora, para a semana ou o mês. Vêm de `ReviewSession` e `ExamAttempt` (horas), de `AttemptAnswer` com o gabarito (`Alternative.isCorrect`) e o conteúdo da questão (acertos e desempenho por matéria) e de `User.streakDays` (sequência). Detalhes na seção 7.7.
- Rank: usuários ordenados por `User.coins` (sem período).
- **Nível** (RN-093): `nível = mínimo(20, moedas ÷ 1.000, arredondado para baixo)`. A faixa sai do nível: 0 a 2 Bronze, 3 a 5 Prata, 6 a 8 Ouro, 9 a 11 Ametista, 12 a 14 Rubi, 15 a 17 Esmeralda, 18 a 20 Diamante. Como os limites são fixos, ficam numa constante do código, e não numa tabela. As moedas são cumulativas e nunca são gastas (RN-097): `User.coins` é o total ganho, e acima de 20.000 o nível fica em 20 enquanto as moedas continuam somando.
- Avatares e fundos liberados: os de `requiredLevel` até o nível atual.

### 5.5 Ligações

```
User 1─N Deck 1─N Flashcard N─1 Topic N─1 Subject
User 1─N Exam (só as provas do usuário; as de vestibular não têm dono)
User 1─N ExamAttempt 1─N AttemptAnswer ─> Question, Alternative
ExamAttempt 1─N AttemptQuestion ─> Question
ExamAttempt N─1 Exam (opcional: a prova temporária não tem Exam)
Exam N─N Question (via ExamQuestion, com position)
Question 1─N Alternative
Question N─1 Topic
```

---

## 6. Autenticação

- **Cadastro** (`POST /auth/register`): name, username, email e password, todos obrigatórios (RN-006). O e-mail precisa ter formato válido. A senha precisa ter **pelo menos 8 caracteres, com letras e números (RN-009, validada aqui no back)**. `username` e `email` únicos: se já existirem, a resposta é `409`, indicando o campo. O "repetir senha" é conferido só no front. Ao criar a conta, devolve sucesso e o app volta para o login (RN-007).
- **Login** (`POST /auth/login`): username e password (RN-003). O username é comparado sem os espaços das pontas. Usuário ou senha errados devolvem a mesma mensagem genérica (não revelar qual dos dois errou). Sucesso devolve o token e os dados básicos do usuário (RN-004).
- **Token:** JWT no cabeçalho `Authorization: Bearer <token>`. Com "Lembrar de Mim" marcado (o padrão, RN-005), o token dura mais (`JWT_REMEMBER_EXPIRES_IN`) e o app o guarda no aparelho para abrir direto na Home (RN-002). Sem a opção, o token dura menos e não é guardado.
  - No front, guardar o token exige uma lib nova (ex.: `expo-secure-store`, que funciona no Expo Go). Instalar com `npx expo install`.
- **Senha:** só o hash (`bcrypt`) vai para o banco. Nunca devolver `passwordHash` em nenhuma resposta.
- **Sair da conta (RN-342):** não tem rota. O JWT não fica guardado no servidor: o app só apaga o token do aparelho, e ele continua válido até expirar. Se o grupo quiser invalidar o token na hora, é preciso uma lista de tokens revogados.
- **Troca de senha** (`PUT /me/password`): `{ currentPassword, newPassword }`. Confere a senha atual com o hash (errada: `400` no campo `currentPassword`) e aplica à nova a regra da RN-009, que também precisa ser diferente da atual (RN-333). O "repetir senha" é conferido só no front.
- **Recuperação de senha:** não existe no back (RN-008). O app mostra um modal com o e-mail do suporte.

---

## 7. Rotas da API (proposta)

Todas as rotas, exceto as de `/auth`, exigem token. "Dono" = o recurso pertence ao usuário do token; se não pertencer, a resposta é `404` (para não revelar que existe). As provas de vestibular são a exceção: todos podem ler, e ninguém altera pelo app (`403`, RN-258).

### 7.1 Conta e usuário

| Método | Rota | Para quê | Telas e regras |
|--------|------|----------|----------------|
| POST | `/auth/register` | Criar conta | Cadastro (RN-006, RN-007, RN-009) |
| POST | `/auth/login` | Entrar | Login (RN-003, RN-004, RN-005) |
| GET | `/me` | Nome, usuário, e-mail, moedas, nível, faixa, avatar, fundo, sequência de dias e `twoFactorEnabled` | TopBar em todas as telas (RN-090), Perfil (RN-331), início do app (RN-002) |
| PATCH | `/me` | Alterar `{ name?, email?, password? }`. Nome não vazio; e-mail com formato válido e único (`409` no campo `email`). Com `email`, `password` é obrigatória e conferida com o hash (errada: `400` no campo `password`) | Perfil (RN-332) |
| PUT | `/me/password` | Trocar a senha (seção 6) | Perfil (RN-333) |
| PATCH | `/me/two-factor` | Ligar ou desligar `{ enabled }`. O método da segunda etapa e a mudança no login dependem da RN-341 | Perfil (RN-337) |
| POST | `/me/data-export` | Pedir a exportação dos dados, enviada ao e-mail da conta. Formato em aberto (RN-341) | Perfil (RN-338) |
| DELETE | `/me` | Excluir a conta e os dados dela, com `{ password }` no corpo, conferida com o hash (errada: `400` no campo `password`). Ter prazo para desistir depende da RN-341 | Perfil (RN-339) |
| GET | `/me/recent` | Os 2 últimos decks ou provas estudados (tipo, id, nome). Usuário novo: lista vazia. | Home (RN-112, RN-117) |
| GET | `/me/avatars` | Avatares, com quais estão liberados | Perfil, Rank (RN-094, RN-334) — fase 2 |
| PATCH | `/me/avatar` | Escolher o avatar `{ avatarId }` (só um liberado) | Perfil (RN-094, RN-334, RN-335) — fase 2 |
| GET | `/me/backgrounds` | Fundos, com quais estão liberados e qual está em uso | Perfil (RN-100, RN-336) — fase 2 |
| PATCH | `/me/background` | Escolher o fundo `{ backgroundId }` (só um liberado) ou tirar o fundo (`null`) | Perfil (RN-100, RN-335, RN-336) — fase 2 |

### 7.2 Disciplinas e conteúdos

| Método | Rota | Para quê | Telas e regras |
|--------|------|----------|----------------|
| GET | `/subjects?search=` | Listar e buscar disciplinas | Novo/Editar Flashcard, Adicionar/Editar Questão (RN-045, RN-235) |
| POST | `/subjects` | Criar disciplina | Novo/Editar Flashcard, Adicionar/Editar Questão (RN-045, RN-047) |
| GET | `/subjects/:subjectId/topics?search=` | Conteúdos de uma disciplina | Novo/Editar Flashcard, Adicionar/Editar Questão (RN-046, RN-235) |
| POST | `/subjects/:subjectId/topics` | Criar conteúdo | Novo/Editar Flashcard, Adicionar/Editar Questão (RN-046, RN-047) |
| GET | `/study/subjects` | Disciplinas e conteúdos **com cards** | Configurar Deck por Disciplina (RN-079) |
| GET | `/study/exam-subjects` | Disciplinas e conteúdos **com questões**, considerando todas as questões do sistema | Configurar Prova por Disciplina (RN-250) |

O catálogo de disciplinas e conteúdos é **um só** para cards e questões, com as mesmas regras de busca e criação (RN-047). A criação recusa um nome que já existe (sem diferenciar maiúsculas nem acentos) com `409`.

### 7.3 Decks e cards

| Método | Rota | Para quê | Telas e regras |
|--------|------|----------|----------------|
| GET | `/decks?cursor=&limit=` | Meus Decks (título, descrição, quantidade de cards) | Meus Decks (RN-020, RN-021) |
| POST | `/decks` | Criar deck **com os cards vinculados**, numa transação só | Cadastro de deck (RN-022, RN-025) |
| GET | `/decks/:deckId` | Dados do deck | Cards do Deck (RN-032: `404` = "Deck Não Encontrado") |
| GET | `/decks/:deckId/cards?cursor=&limit=` | Cards do deck, na ordem, cada um com a própria disciplina e o próprio conteúdo | Cards do Deck (RN-040, RN-055) |
| POST | `/decks/:deckId/cards` | Adicionar card no fim do deck | "Adicionar Card" (RN-053) |
| GET | `/decks/:deckId/cards/:cardId` | Um card | Visualizar Card (RN-063 a RN-067, RN-360), Editar Flashcard |
| PATCH | `/decks/:deckId/cards/:cardId` | Editar card, mantendo a posição | Editar Flashcard (RN-059 a RN-061) |
| DELETE | `/decks/:deckId/cards/:cardId` | Excluir card. Se era o último, exclui o deck na mesma transação e responde `{ "deckDeleted": true }`, e o app volta para Meus Decks. O aviso antes de excluir é o mesmo de qualquer card. | Cards do Deck, Visualizar Card (RN-041, RN-034, RN-035, RN-360) |

**Validação do card** (no `POST /decks`, no `POST` e no `PATCH` dos cards): disciplina e conteúdo são obrigatórios, por decisão do grupo (RN-043, RN-060, RN-255), assim como frente e verso. Como `Flashcard.topicId` não aceita vazio, o conteúdo sempre existe.

### 7.4 Revisão e estudo por disciplina

| Método | Rota | Para quê | Telas e regras |
|--------|------|----------|----------------|
| GET | `/decks/:deckId/review` | Monta a fila da revisão do deck, com as repetições por dificuldade | Revisão (RN-070, RN-171) |
| PUT | `/decks/:deckId/cards/:cardId/difficulty` | Salva a dificuldade marcada `{ difficulty }` no card (vale a última). O app chama ao sair do card (avançar, encerrar ou trocar de aba), só se houver marcação. | Revisão (RN-072, RN-076, RN-170) |
| POST | `/study/subject` | Estudo por disciplina: `{ subjectId, topicId?, quantity }`. Sem `topicId`, usa os cards de todos os conteúdos da disciplina. Sorteia `quantity` cards sem repetir entre os decks do usuário; se houver menos, devolve todos (ex.: 30 pedidos e 14 disponíveis: 14). Cada card vem com o `deckId`, para salvar a dificuldade. Não cria deck. | Configurar Deck por Disciplina (RN-077, RN-082 a RN-085) |
| POST | `/review-sessions` e `/review-sessions/:sessionId/finish` | Registrar início e fim da sessão, para os Relatórios | Relatórios — fase 2 |

**Montagem da fila (RN-171):** é o que o front já faz com os dados em memória, em `utils/reviewQueue.ts`. Quando esta rota existir, o front passa a receber a fila pronta e essa função sai de lá.
1. Cada card entra 1 vez. Card salvo como Difícil entra mais 2 vezes (3 no total). Card salvo como Impossível entra mais 3 vezes (4 no total).
2. A ordem base é a da lista, e as repetições ficam espalhadas pela revisão inteira: cada aparição recebe uma posição relativa `(cópia + (índice na lista + 0,5) ÷ total de cards) ÷ total de cópias do card`, e a fila sai ordenada por ela. Os cards que aparecem uma vez mantêm a ordem da lista.
3. O primeiro card da lista sempre abre a revisão (RN-070).
4. A cópia que ficou logo depois de outra igual muda para o primeiro lugar entre dois outros cards, procurando primeiro à frente e depois para trás.
5. Quando não houver outro card para intercalar, a cópia vai para o fim e o card vem seguido: **nenhuma cópia é descartada**.

Pendentes na RN-172, com o que o front faz por enquanto: a marcação feita durante a revisão só muda as próximas revisões (acrescentar cópias na revisão em andamento exigiria o front reorganizar a fila restante, ou pedir ao back uma fila nova); card sem dificuldade aparece 1 vez; a ordem base é a da lista; as repetições valem só na revisão de um deck, sem entrar no `POST /study/subject`, mas a marcação feita no estudo por disciplina fica salva no card.

**Moedas da revisão (RN-096):** `POST /review-sessions/:sessionId/finish` com `{ completed: true }` (chegou ao "Revisão Concluída!") dá 1 moeda; encerrar antes (`completed: false`) não dá. Vale para deck e estudo por disciplina (RN-089), e toda revisão completa dá moeda, mesmo repetindo o deck no mesmo dia (RN-097).

**Sequência de dias (RN-096, RN-097)** — tratada no service de moedas, na mesma transação de cada moeda ganha por revisão, estudo ou prova:
1. Se `lastStreakDate` já é hoje, nada muda.
2. Senão, o dia é novo e vale para a sequência: se `lastStreakDate` é ontem, `streakDays` soma 1; se é mais antigo (perdeu pelo menos um dia) ou vazio, a sequência recomeça em `streakDays = 1`. Nos dois casos, `lastStreakDate` vira hoje e o usuário ganha 1 moeda de sequência (`STREAK_DAY`), inclusive no primeiro dia (RN-098).
3. A moeda de sequência não conta para validar o dia (só as de revisão, estudo ou prova).
4. Ao **mostrar** a sequência (`/me`, Relatórios), se `lastStreakDate` for anterior a ontem, ela é exibida como 0, mesmo que o banco ainda guarde o valor antigo.

"Hoje" e "ontem" no fuso do Brasil, como nos Relatórios. Várias revisões no mesmo dia dão moeda toda vez, mas a sequência só sobe uma vez por dia (RN-097).

### 7.5 Provas e questões

| Método | Rota | Para quê | Telas e regras |
|--------|------|----------|----------------|
| GET | `/exams?cursor=&limit=` | Minhas Provas: só as provas do usuário (título e quantidade de questões), as mais novas primeiro | Minhas Provas (RN-130, RN-131, RN-133) |
| POST | `/exams` | Criar a prova **com as questões adicionadas**, numa transação só `{ title, questions: [...] }`. Precisa de pelo menos 1 questão. | Criar Nova Prova (RN-231, RN-254, RN-259) |
| GET | `/exams/entrance?cursor=&limit=` | Provas de vestibular (título, `institution`, `year` e quantidade de questões) | Vestibulares (RN-248) |
| GET | `/exams/:examId` | Dados da prova, com a origem (do usuário ou de vestibular) | Questões da Prova (RN-142: `404` = "Prova Não Encontrada"; a origem decide os botões, RN-249) |
| GET | `/exams/:examId/questions?cursor=&limit=` | Questões da prova na ordem: "Disciplina - Conteúdo", título e dificuldade (o enunciado fica no Visualizar) | Questões da Prova (RN-137, RN-138, RN-147) |
| POST | `/exams/:examId/questions` | Adicionar questão no fim da prova | Adicionar Questão (RN-235 a RN-242) |
| GET | `/exams/:examId/questions/:questionId` | Uma questão completa, **com o gabarito** (`isCorrect`) | Visualizar Questão (RN-244, RN-247), Editar Questão |
| PATCH | `/exams/:examId/questions/:questionId` | Editar questão, mantendo a posição | Editar Questão (RN-245) |
| DELETE | `/exams/:examId/questions/:questionId` | Excluir questão. Se for a única da prova, não exclui e responde `409`, e o app mostra "A Prova Precisa de Pelo Menos 1 Questão." | Questões da Prova, Visualizar Questão (RN-246, RN-259) |

`/exams/entrance` é uma rota fixa: no Express, ela precisa ser registrada antes de `/exams/:examId`.

**Validação da questão** (no `POST /exams`, no `POST` e no `PATCH` das questões): disciplina e conteúdo obrigatórios, por decisão do grupo (RN-255), além de título, enunciado e dificuldade; cada alternativa com texto (RN-256); exatamente uma correta (RN-141, RN-238). Nas provas de vestibular, o `POST`, o `PATCH` e o `DELETE` respondem `403` (RN-247, RN-258).

**Estudar por Disciplina (RN-250 a RN-252, RN-262, RN-263):** `POST /study/exam-subject` com `{ subjectId, topicId?, difficulty?, quantity }` (o conteúdo é opcional por decisão do grupo, RN-263) sorteia as questões, sem repetir, entre todas as do sistema, inclusive as de vestibular. Com menos questões do que a quantidade, entram todas. Cria um `ExamAttempt` sem `examId` e devolve o mesmo formato do `POST /exams/:examId/attempts`, com o nome "Disciplina - Conteúdo" (sem conteúdo, só a disciplina, RN-173). Combinação sem nenhuma questão: `400` com erro no campo `difficulty` ("Nenhuma Questão com Esse Nível de Dificuldade."). Se essa prova dá moedas e entra nos Relatórios depende da RN-265.

### 7.6 Realização da prova

| Método | Rota | Para quê | Telas e regras |
|--------|------|----------|----------------|
| POST | `/exams/:examId/attempts` | Começar: cria a realização e devolve as questões com as alternativas, **sem o gabarito** | Realização da Prova (RN-150) |
| GET | `/attempts/:attemptId` | Retomar uma realização em andamento | Depende da RN-159 |
| PUT | `/attempts/:attemptId/answers/:questionId` | Escolher ou trocar a resposta `{ alternativeId }` | RN-151 |
| DELETE | `/attempts/:attemptId/answers/:questionId` | Desmarcar (volta a "em branco") | RN-151 |
| POST | `/attempts/:attemptId/submit` | Entregar: corrige pelo gabarito, grava `correctCount` e `score`, dá 1 moeda por acerto (`EXAM_CORRECT_ANSWERS`) e devolve o resumo | RN-152, RN-096 (refazer a prova dá moedas de novo, RN-097) |
| POST | `/attempts/:attemptId/abandon` | Sair sem entregar | RN-153 |

> Alternativa a avaliar: o app pode enviar todas as respostas de uma vez na entrega (`POST /attempts/:attemptId/submit` com a lista), em vez de uma requisição por toque. Gera menos tráfego, mas só funciona se o grupo **não** quiser retomar a prova (RN-159).

### 7.7 Rank e Relatórios (fase 2)

| Método | Rota | Para quê | Telas e regras |
|--------|------|----------|----------------|
| GET | `/ranking` | Pódio, lista e o cartão do usuário (posição, moedas, nível e faixa), por total de moedas | Rank (RN-091 a RN-093) |
| GET | `/reports?period=semanal\|mensal` | Indicadores do período (abaixo) | Relatórios (RN-114, RN-190, RN-192) |

**Cálculo dos relatórios (RN-190, RN-192)** — o mesmo para a semana e o mês, só muda o período:

| Indicador | Cálculo |
|-----------|---------|
| Horas de estudo | Soma da duração (`startedAt` a `endedAt`) das revisões, dos estudos por disciplina e das provas do período. |
| Questões acertadas | Respostas certas das provas **entregues** no período. |
| Taxa de acerto | Acertadas ÷ respondidas (questões em branco não entram na conta). |
| Sequência | `User.streakDays` (RN-096, RN-097). |
| Horas por dia | As horas de estudo separadas por dia (no semanal, de segunda a domingo). |
| Desempenho por matéria | Para cada disciplina das questões respondidas: acertadas ÷ respondidas. |

Pendentes na RN-193: se só as provas entregues contam; se revisão encerrada antes do fim e prova abandonada contam tempo; o início da semana e do mês; e se o mensal mostra a sequência de dias e as horas por dia (como o semanal) ou continua com a "Sequência de Meses" e o gráfico "Este Mês × Mês Passado". Os dias e meses são calculados no fuso do Brasil, não em UTC.

### 7.8 Jogos

A tela Jogos, o Elfo Matemático, o Goblin Ortográfico e o Mago da Ciência (RN-270 a RN-313) funcionam no front: as equações são sorteadas no app, as palavras e as perguntas ficam em listas no app, uma por nível, as grades são geradas no app e o andamento fica na memória da tela. O código está explicado em `quests-front/docs/JOGOS.md`.

**O que o back precisa:** no Elfo Matemático e no Goblin Ortográfico, cada 6 acertos formam 1 partida, e no Mago da Ciência cada caça-palavras é uma partida. Cada partida dá 1 ponto, e os pontos somam às moedas do usuário e ao Rank (RN-313). **Implementado**, com a tabela `GameMatch` e sem limite por dia (decisão do grupo):

| Método | Rota | Para quê | Telas e regras |
|--------|------|----------|----------------|
| POST | `/game-matches` | Registrar uma partida completa `{ gameId, difficulty }`: soma 1 moeda numa `CoinTransaction` com o motivo `GAME_MATCH_COMPLETED` e devolve o total de moedas | Elfo Matemático, Goblin Ortográfico, Mago da Ciência (RN-313) |

O número da partida não é guardado: ele recomeça a cada jogo, e os pontos ganhos ficam nas moedas. Por enquanto os jogos não contam para a sequência de dias nem para os Relatórios (RN-288). No Mago da Ciência, cada caça-palavras completo é uma partida e também dá 1 ponto.

As respostas a estas perguntas mudam isso:

| Se o grupo decidir que... | Pergunta | O back precisaria de |
|---------------------------|----------|----------------------|
| O jogo conta para a sequência de dias ou entra nos Relatórios | RN-288 | Tabela `GameSession` (id, userId, gameId, difficulty, score, startedAt, endedAt) e `POST /game-sessions` ao terminar o jogo. Nos Relatórios, a duração entraria nas horas de estudo. Na sequência de dias, `GAME_MATCH_COMPLETED` passaria a validar o dia. |
| Existe recorde por nível | RN-288, RN-299, RN-310 | A mesma `GameSession` e `GET /game-sessions/best?gameId=&difficulty=`, com o maior `score`. |
| As equações vêm do banco ou das questões de Matemática | RN-289 | `GET /games/:gameId/rounds?difficulty=`, devolvendo as equações com as opções. O `Question` atual tem título e enunciado longos, então precisaria de uma forma curta para caber em cima do monstro. No Difícil, as equações incluem potências e raízes (`5²`, `√49`, `³√27`), e a fonte pixel do jogo não tem o sinal `∛` (RN-278, RN-279). |
| As palavras do Goblin Ortográfico vêm do banco | RN-298 | Tabela `SpellingWord` (id, difficulty, correct, shown, wrongOptions, meaning; `correct` único; `meaning` é o significado mostrado ao lado do goblin, RN-315), com as listas de `constants/mockSpellingWords.ts` no seed, e `GET /games/spelling/words?difficulty=`, que devolve a lista inteira do nível: as respostas certas chegam ao app, como já acontece hoje. Se o jogo der moedas, a conferência precisaria passar para o back, como no aviso abaixo. |
| As perguntas do Mago da Ciência vêm do banco | RN-309 | Tabela `WordSearchQuestion` (id, difficulty, topicId, question, answer), com as listas de `constants/mockWordSearchQuestions.ts` no seed, e `GET /games/word-search/questions?difficulty=`. `topicId` liga ao catálogo de disciplinas e conteúdos, se o grupo quiser (as perguntas são de ciências da natureza, e hoje o app só guarda "biologia" ou "química"). A grade continua sendo gerada no app: o back só entrega as perguntas. A resposta precisa ser uma palavra só e caber na grade do nível (até 8, 10 ou 12 letras), o que os validadores teriam que conferir. |

**Atenção:** quem sabe o resultado é só o app, então o back confia em cada `POST /game-matches`, e isso pode ser forjado para subir no Rank. O grupo decidiu aceitar o risco, sem limite por dia. Se isso mudar, as opções são um limite de pontos por dia ou mover a conferência das respostas para o back.

**Também implementado:** as palavras do Goblin Ortográfico (RN-298) e as perguntas do Mago da Ciência (RN-309) estão no banco, nas tabelas `SpellingWord` e `WordSearchQuestion`, com `GET /games/spelling/words?difficulty=` e `GET /games/word-search/questions?difficulty=`. O app ainda usa as listas dele até a integração.

---

## 8. Padrões da API

- **Validação:** Zod em `validators/`. Erro de validação devolve `400` com o campo, para o front mostrar a mensagem **abaixo do campo**, no padrão que as telas já usam.
- **Formato de erro** (igual em todas as rotas):

  ```json
  { "error": { "code": "VALIDATION_ERROR", "message": "Dados inválidos.", "fields": { "password": "A senha precisa ter pelo menos 8 caracteres, com letras e números." } } }
  ```

  Códigos: `400` validação, `401` sem token ou token inválido, `403` alteração proibida (prova de vestibular, RN-258), `404` não encontrado (ou não é do usuário), `409` conflito (username, e-mail ou disciplina já usados; excluir a única questão da prova, RN-259), `500` erro inesperado (sem detalhes internos na resposta).
- **Paginação** (as listas do front têm o TODO "carregar mais ao rolar"): `?cursor=<id>&limit=<n>`, com resposta `{ "items": [...], "nextCursor": "<id> | null" }`.
- **Textos** (mensagens de erro e rótulos) em português, como no app.
- **Busca** por "contém", sem diferenciar maiúsculas nem acentos: "arte" encontra "Artes" (RN-045, RN-048, RN-078).

---

## 9. Seed (dados iniciais)

Os mocks estão no repositório do **front**, que é separado; o seed precisa de uma **cópia** dos dados.

- **Usuários de teste:** implementado com os 4 primeiros do Rank (Eloria, Durg, Edmund e Maria) e um admin, com a senha `12345678`, cada um dono de uma parte dos decks e das provas e com um histórico de estudo (README).
- **Avatares:** os 14 da RN-094, com o nível de cada um (0 a 6 sem upgrade, 7 a 13 com upgrade) e o nome da imagem da RN-095 (ex.: nível 8 `com-upgrade/goblinTerno.png`, nível 13 `com-upgrade/elfoMantoBranco.png`).
- **Fundos:** os 7 da RN-100, com o nível e o personagem de cada um e o nome da imagem em `cenarios/`: 14 Cavaleiro `cenarioCavaleiro.png`, 15 Goblin `cenarioGoblin.png`, 16 Mago `cenarioMago.png`, 17 Fada `cenarioFada.png`, 18 Esqueleto `cenarioEsqueleto.png`, 19 Elfo `cenarioElfo.png` e 20 Rei `cenarioRei.png`. Cada personagem tem um único fundo.
- **Disciplinas e conteúdos:** os do catálogo fictício do front (`constants/mockSubjects.ts`).
- **Decks e cards:** os 15 decks fictícios (`mockDecks.ts`) e os cards-base de cada um (`mockDeckCards.ts`), **sem** as repetições que o front gera para encher os decks grandes. No mock, a disciplina dos cards gerados fica guardada junto do deck, só para gerá-los; no seed, ela vai para cada card (conteúdo = tema do deck), seguindo a RN-029.
- **Provas e questões:** as 18 provas do usuário de teste (`mockExams.ts`) e as 8 de vestibular (`mockEntranceExams.ts`, com `institution` e `year`; uma delas fica sem questões, para testar o estado vazio, RN-142). As questões são as cerca de 30 únicas do front (as 21 da lista-base e as 9 do Simulado de Matemática), já com título, 5 alternativas e o gabarito (RN-141). As 1.235 questões do front são repetições geradas ("... (2)") e não precisam virar linhas no banco. Cada prova do usuário de teste recebe cópias próprias das questões, para editar uma não alterar outra prova; as de vestibular podem compartilhar.

---

## 10. Integração com o front

- **URL da API:** proposta de usar a variável `EXPO_PUBLIC_API_URL` (lida pelo Expo) num arquivo `.env.local` do front, com o IP do PC (ex.: `http://192.168.0.15:3333`).
  - **Atenção:** o `.gitignore` do front ignora `.env*.local`, mas **não** ignora `.env`. Usar `.env.local`.
- **Onde trocar os mocks:** os pontos estão marcados no front com `// TODO: substituir pelos dados do back`. Os principais são o `UserProvider` (`hooks/useUser.tsx`, com `constants/mockUser.ts`), o `DecksProvider` (`hooks/useDecks.tsx`), o `ExamsProvider` (`hooks/useExams.tsx`), o `SubjectsProvider` (`hooks/useSubjects.tsx`), `mockRanking.ts` e `mockReports.ts`. O TopBar, o Rank e o Perfil já leem o usuário de um lugar só, o `useUser`.
- **O que o front calcula hoje e passa a vir do back:** a fila da revisão (`utils/reviewQueue.ts`, RN-171), o sorteio dos estudos por disciplina (RN-085, RN-251) e a montagem das opções de disciplina e conteúdo desses estudos (RN-079, RN-250).
- **Gabarito:** hoje o front tem as questões com a alternativa correta em memória, inclusive na realização da prova, onde ela não aparece. Com o back, a realização recebe as questões sem `isCorrect` (seção 7.6).
- **Perfil (RN-330 a RN-341):** a tela já existe no front, em memória. Os formulários chamam `saveAccount` e `savePassword` em `hooks/useProfileForm.ts`; a exportação e a exclusão, `app/perfil.tsx`. Hoje qualquer senha atual é aceita e nada é exportado nem apagado.
- **Acessos recentes (RN-112, RN-117):** os 2 quadrados da Home continuam vazios até o `GET /me/recent` existir.
- **Jogos (RN-270 a RN-315):** `hooks/useGameMatches.ts` chama `addCoins`; com o back, chama `POST /game-matches`. As palavras (`constants/mockSpellingWords.ts`) e as perguntas (`constants/mockWordSearchQuestions.ts`) passam a vir de `GET /games/spelling/words` e `GET /games/word-search/questions`, no mesmo formato. As equações continuam em `utils/mathEquation.ts`.
- **Contrato:** front e back estão em repositórios separados e não compartilham tipos automaticamente. O formato de cada rota (corpo e resposta) é combinado e registrado antes de implementar.

---

## 11. Ordem sugerida de implementação

1. Decisões D1 a D4 (seção 1) e atualização do README e do `CLAUDE.md`.
2. Esqueleto: `docker-compose.yml`, `prisma.config.ts`, `server.ts`, `app.ts` e uma rota de verificação (`GET /health`).
3. `schema.prisma` da fase 1, a primeira migration e o seed.
4. Autenticação (`/auth/register`, `/auth/login`, `/me`, `PATCH /me` e `PUT /me/password`) e a ligação com o login, o cadastro e o Perfil do front.
5. Disciplinas, decks e cards (as telas de decks já estão prontas no front), incluindo a dificuldade salva no card e a fila da revisão com repetições (RN-170, RN-171).
6. Provas e questões (criar, adicionar, editar e excluir), Vestibulares, estudo por disciplina das provas e realização da prova (as telas já estão prontas no front).
7. Fase 2: sessões de revisão para os Relatórios, pontos, Rank, avatares e fundos.

---

## 12. Decisões de negócio que mudam o back

Respostas pendentes no `REGRAS_DE_NEGOCIO.md` do front que alteram tabelas ou rotas:

| Regra | Pergunta | O que muda |
|-------|----------|------------|
| RN-266 | Disciplinas e conteúdos criados no app são de todos ou só do usuário? | `Subject.createdById` e quem vê o quê |
| RN-172 | Efeito da marcação na revisão em andamento, card sem dificuldade, ordem base, estudo por disciplina | `GET /decks/:deckId/review` e `POST /study/subject` |
| RN-173 | Nome do estudo por disciplina sem conteúdo escolhido | `POST /study/subject`, `POST /study/exam-subject`, `ExamAttempt.title` |
| RN-011 | Regras do "Usuário": tamanho, caracteres, maiúsculas, se pode trocar | Validação do cadastro e do login, índice único de `username` |
| RN-211 | Funções citadas na ajuda que não existem (filtros de questões, explicação na correção) | Se a explicação entrar, um campo em `Question` |
| RN-341 | Trocar o usuário; trocar o e-mail pede confirmação no e-mail novo; método do 2FA; formato da exportação; prazo para desistir de excluir a conta | `PATCH /me`, `PATCH /me/two-factor`, `POST /auth/login`, `POST /me/data-export`, `DELETE /me` |
| RN-036 | Tamanho máximo dos textos; nomes de deck repetidos | Validadores Zod, regras de unicidade |
| RN-037 | Editar ou excluir o deck inteiro (implementado, com a prova: RN-380 a RN-385) | `PATCH` e `DELETE /decks/:deckId`, `PATCH` e `DELETE /exams/:examId` |
| RN-099 | Desempate e tamanho do Rank; fundo preso ao avatar do mesmo personagem; fundo novo passa a ser usado ao ser liberado | `GET /ranking`, `PATCH /me/avatar`, `PATCH /me/background` (conferir `Background.character`), atualizar `User.backgroundId` ao subir de nível |
| RN-118 | Acesso recente ao começar ou ao concluir; estudo por disciplina nos recentes | Onde o `RecentAccess` é gravado |
| RN-193 | O que entra nas horas e nas questões dos Relatórios; início da semana e do mês; formato do mensal | `GET /reports` |
| RN-156, RN-264 | Escala das estrelas; relação da dificuldade da questão com a da revisão | `Question.difficulty` |
| RN-146, RN-258 | Quem pode editar ou excluir questões; se as provas de vestibular podem ser alteradas | `createdById`, as regras dos services e o `403` |
| RN-147 | Ordem das questões de uma prova | `ExamQuestion.position` |
| RN-254, RN-255, RN-256, RN-257 | Campos obrigatórios da prova e da questão (disciplina e conteúdo já decididos: obrigatórios); alternativa vazia; mínimo e máximo de alternativas | Validadores Zod |
| RN-259 | Pode excluir a última questão de uma prova? | `DELETE` da questão (`409`) |
| RN-261, RN-262, RN-263, RN-265 | Estudo por disciplina das provas: fica salvo? Quantidade, sorteio e dificuldade opcional (o conteúdo já é opcional); dá moedas e entra nos Relatórios? | `POST /study/exam-subject`, `ExamAttempt` sem `examId`, `POST /attempts/:attemptId/submit`, `GET /reports` |
| RN-158 | A prova tem tempo limite? | `ExamAttempt` (prazo) |
| RN-159 | Dá para sair e retomar a prova? | `ExamAttempt` em andamento, `AttemptHighlight`, `GET /attempts/:id` |
| RN-160 | Pode entregar em branco? Pode refazer? | Validação do `submit`, várias realizações |
| RN-288, RN-289, RN-298, RN-299, RN-309, RN-310 | Os jogos contam para a sequência ou para os Relatórios? Têm recorde? As equações, as palavras e as perguntas vêm do banco? | Seção 7.8: `GameSession`, `POST /game-sessions`, `SpellingWord`, `WordSearchQuestion` e rotas de equações, palavras e perguntas |
