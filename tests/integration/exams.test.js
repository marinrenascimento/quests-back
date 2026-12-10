const { closeDb, createTopic, createUser, migrate, questionData } = require('../helpers/db');
const { Alternative, AttemptAnswer, AttemptQuestion, Exam, ExamAttempt, Question, RecentAccess } = require('../../src/models');

const correctAnswer = (attemptQuestion, saved) => {
  const correct = saved.find((alternative) => alternative.isCorrect);
  return { questionId: attemptQuestion.id, alternativeId: correct.id };
};

describe('provas, questões e realização', () => {
  let owner;
  let other;
  let topicId;
  let subjectId;
  let entrance;
  let entranceQuestion;

  beforeAll(async () => {
    await migrate();
    owner = await createUser('dono');
    other = await createUser('outro');
    const created = await createTopic('Matemática', 'Geometria');
    topicId = created.topic.id;
    subjectId = created.subject.id;

    entrance = await Exam.create({ title: 'ENEM 2023', institution: 'ENEM', year: 2023 });
    entranceQuestion = await Question.create({
      examId: entrance.id,
      position: 1,
      topicId,
      title: 'Vestibular 1',
      statement: 'Enunciado',
      difficulty: 'DIFICIL',
    });
    await Alternative.bulkCreate([
      { questionId: entranceQuestion.id, position: 0, text: 'Certa', isCorrect: true },
      { questionId: entranceQuestion.id, position: 1, text: 'Errada', isCorrect: false },
    ]);
  });
  afterAll(closeDb);

  const createExam = (client = owner.client, questions = [questionData(topicId)], title = 'Prova') =>
    client.post('/exams').send({ title, questions }).expect(201);

  it('cria a prova com as questões, e ela só aparece em Minhas Provas do dono', async () => {
    const { body } = await createExam(owner.client, [questionData(topicId), questionData(topicId)]);
    expect(body).toMatchObject({ origin: 'usuario', questionsCount: 2 });
    const mine = await owner.client.get('/exams').expect(200);
    expect(mine.body.items.map((item) => item.id)).toContain(body.id);
    const others = await other.client.get('/exams').expect(200);
    expect(others.body.items.map((item) => item.id)).not.toContain(body.id);
    await other.client.get(`/exams/${body.id}`).expect(404);
    await other.client.post(`/exams/${body.id}/attempts`).expect(404);
  });

  it('valida a prova e a questão, sem salvar pela metade', async () => {
    const before = await Exam.count();
    await owner.client.post('/exams').send({ title: 'P', questions: [] }).expect(400);
    await owner.client.post('/exams').send({ questions: [questionData(topicId)] }).expect(400);
    const noCorrect = questionData(topicId, {
      alternatives: [{ text: 'A', isCorrect: false }],
    });
    const twoCorrect = questionData(topicId, {
      alternatives: [{ text: 'A', isCorrect: true }, { text: 'B', isCorrect: true }],
    });
    const emptyText = questionData(topicId, { alternatives: [{ text: ' ', isCorrect: true }] });
    for (const question of [noCorrect, twoCorrect, emptyText, questionData(topicId, { title: '' })]) {
      await owner.client.post('/exams').send({ title: 'P', questions: [question] }).expect(400);
    }
    await owner.client
      .post('/exams')
      .send({ title: 'P', questions: [questionData(topicId), questionData('nao-existe')] })
      .expect(400);
    expect(await Exam.count()).toBe(before);
  });

  it('o banco garante no máximo uma alternativa correta', async () => {
    await expect(
      Alternative.create({ questionId: entranceQuestion.id, position: 9, text: 'Outra', isCorrect: true }),
    ).rejects.toThrow();
  });

  it('as provas de vestibular são lidas por todos e ninguém altera (403)', async () => {
    const list = await other.client.get('/exams/entrance').expect(200);
    expect(list.body.items[0]).toMatchObject({
      origin: 'vestibular',
      entranceExam: { name: 'ENEM', year: 2023 },
      questionsCount: 1,
    });
    const exam = await other.client.get(`/exams/${entrance.id}`).expect(200);
    expect(exam.body.origin).toBe('vestibular');

    const url = `/exams/${entrance.id}/questions`;
    await other.client.post(url).send(questionData(topicId)).expect(403);
    await other.client.patch(`${url}/${entranceQuestion.id}`).send({ title: 'X' }).expect(403);
    await other.client.delete(`${url}/${entranceQuestion.id}`).expect(403);
  });

  it('com ?details=true, a lista traz cada questão completa, com as alternativas em ordem', async () => {
    const { body: exam } = await createExam(owner.client, [
      questionData(topicId, { title: 'Primeira' }, 2),
      questionData(topicId, { title: 'Segunda' }, 0),
    ]);
    const url = `/exams/${exam.id}/questions`;

    const { body } = await owner.client.get(`${url}?details=true&limit=1`).expect(200);
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({ title: 'Primeira', statement: expect.stringMatching(/^Enunciado da questão \d+$/) });
    expect(body.items[0].alternatives.map((item) => [item.text, item.isCorrect])).toEqual([
      ['A', false],
      ['B', false],
      ['C', true],
    ]);

    const next = await owner.client.get(`${url}?details=true&cursor=${body.nextCursor}`).expect(200);
    expect(next.body.items.map((item) => item.title)).toEqual(['Segunda']);
    expect(next.body.items[0].alternatives[0]).toMatchObject({ text: 'A', isCorrect: true });

    await owner.client.get(`${url}?details=talvez`).expect(400);
    await other.client.get(`${url}?details=true`).expect(404);
  });

  it('adiciona no fim, edita mantendo os ids das alternativas e a posição', async () => {
    const { body: exam } = await createExam();
    const url = `/exams/${exam.id}/questions`;
    const added = await owner.client.post(url).send(questionData(topicId, { title: 'Segunda' })).expect(201);

    const list = await owner.client.get(url).expect(200);
    expect(list.body.items.map((item) => item.title)).toEqual(['Questão de teste', 'Segunda']);
    expect(list.body.items[0].statement).toBeUndefined();

    const { alternatives } = added.body;
    const edited = await owner.client
      .patch(`${url}/${added.body.id}`)
      .send({
        title: 'Editada',
        // B passa a ser a primeira e a correta, C sai e entra uma nova
        alternatives: [
          { id: alternatives[1].id, text: 'B2', isCorrect: true },
          { id: alternatives[0].id, text: 'A2', isCorrect: false },
          { text: 'Nova', isCorrect: false },
        ],
      })
      .expect(200);
    expect(edited.body.title).toBe('Editada');
    expect(edited.body.alternatives.map((item) => item.text)).toEqual(['B2', 'A2', 'Nova']);
    expect(edited.body.alternatives[0]).toMatchObject({ id: alternatives[1].id, isCorrect: true });
    expect(await Alternative.findByPk(alternatives[2].id)).toBeNull();

    const again = await owner.client.get(url).expect(200);
    expect(again.body.items[1].title).toBe('Editada');

    await owner.client
      .patch(`${url}/${added.body.id}`)
      .send({ alternatives: [{ id: 'de-outra-questao', text: 'X', isCorrect: true }] })
      .expect(400);
    await other.client.patch(`${url}/${added.body.id}`).send({ title: 'Y' }).expect(404);
  });

  it('não exclui a única questão da prova (409)', async () => {
    const { body: exam } = await createExam();
    const { body: list } = await owner.client.get(`/exams/${exam.id}/questions`).expect(200);
    await owner.client.delete(`/exams/${exam.id}/questions/${list.items[0].id}`).expect(409);
  });

  it('a realização nunca envia o gabarito', async () => {
    const { body: exam } = await createExam();
    const { body: attempt } = await owner.client.post(`/exams/${exam.id}/attempts`).expect(201);
    expect(JSON.stringify(attempt)).not.toContain('isCorrect');
    expect(attempt.questions[0]).toMatchObject({ position: 1 });
    expect(attempt.questions[0].statement).toBeDefined();

    const { body: study } = await owner.client
      .post('/study/exam-subject')
      .send({ subjectId, quantity: 5 })
      .expect(201);
    expect(JSON.stringify(study)).not.toContain('isCorrect');

    // Em Visualizar Questão o gabarito aparece
    const { body: view } = await owner.client
      .get(`/exams/${exam.id}/questions/${attempt.questions[0].id}`)
      .expect(200);
    expect(view.alternatives.some((item) => item.isCorrect)).toBe(true);
  });

  it('a entrega corrige, dá 1 moeda por acerto e a sequência, e aceita questões em branco', async () => {
    const student = await createUser('aluno');
    const { body: exam } = await createExam(student.client, [
      questionData(topicId),
      questionData(topicId),
      questionData(topicId),
    ]);
    const { body: attempt } = await student.client.post(`/exams/${exam.id}/attempts`).expect(201);
    const [q1, q2] = attempt.questions;
    const right = await Alternative.findAll({ where: { questionId: q1.id } });
    const wrong = (await Alternative.findAll({ where: { questionId: q2.id } })).find((item) => !item.isCorrect);

    const { body } = await student.client
      .post(`/attempts/${attempt.attemptId}/submit`)
      .send({ answers: [correctAnswer(q1, right), { questionId: q2.id, alternativeId: wrong.id }] })
      .expect(200);
    // 1 acerto + 1 do primeiro dia da sequência; a 3ª questão ficou em branco
    expect(body).toMatchObject({ status: 'SUBMITTED', total: 3, answered: 2, correctCount: 1, coinsEarned: 2, coins: 2 });
    expect(await AttemptAnswer.count({ where: { attemptId: attempt.attemptId } })).toBe(2);

    await student.client.post(`/attempts/${attempt.attemptId}/submit`).send({ answers: [] }).expect(409);
    await student.client.post(`/attempts/${attempt.attemptId}/abandon`).expect(409);

    // Refazer dá moedas de novo, mas a sequência só sobe uma vez por dia
    const { body: redo } = await student.client.post(`/exams/${exam.id}/attempts`).expect(201);
    const { body: second } = await student.client
      .post(`/attempts/${redo.attemptId}/submit`)
      .send({ answers: [correctAnswer(redo.questions[0], await Alternative.findAll({ where: { questionId: redo.questions[0].id } }))] })
      .expect(200);
    expect(second).toMatchObject({ coinsEarned: 1, coins: 3 });
  });

  it('o resultado da entrega (modal) bate com o Relatório: em branco não é erro nem acerto', async () => {
    const student = await createUser('resultado');
    const { body: exam } = await createExam(
      student.client,
      Array.from({ length: 5 }, (_, index) => questionData(topicId, { title: `Q${index + 1}` })),
    );
    // Uma realização largada no meio não conta em nada
    const { body: dropped } = await student.client.post(`/exams/${exam.id}/attempts`).expect(201);
    await student.client.post(`/attempts/${dropped.attemptId}/abandon`).expect(204);

    const { body: attempt } = await student.client.post(`/exams/${exam.id}/attempts`).expect(201);
    const [q1, q2, q3, q4] = attempt.questions;
    const alternativesOf = (question) => Alternative.findAll({ where: { questionId: question.id } });
    const wrongAnswer = async (question) => ({
      questionId: question.id,
      alternativeId: (await alternativesOf(question)).find((item) => !item.isCorrect).id,
    });
    const answers = [
      correctAnswer(q1, await alternativesOf(q1)),
      correctAnswer(q2, await alternativesOf(q2)),
      await wrongAnswer(q3),
      await wrongAnswer(q4),
    ];
    const { body: result } = await student.client
      .post(`/attempts/${attempt.attemptId}/submit`)
      .send({ answers })
      .expect(200);
    expect(result).toMatchObject({
      total: 5,
      answered: 4,
      correctCount: 2,
      wrongCount: 2,
      blankCount: 1,
    });

    for (const period of ['semanal', 'mensal']) {
      const { body: report } = await student.client.get(`/reports?period=${period}`).expect(200);
      expect(report).toMatchObject({
        correctQuestions: result.correctCount,
        answeredQuestions: result.correctCount + result.wrongCount,
        accuracyPercent: 50,
      });
    }
  });

  it('o desempenho por matéria traz acertadas e total, e a taxa (a barra) sai deles (RN-194)', async () => {
    const student = await createUser('materias');
    const physics = await createTopic('Física', 'Ótica');
    const { body: exam } = await createExam(student.client, [
      ...Array.from({ length: 3 }, (_, index) => questionData(topicId, { title: `M${index + 1}` })),
      ...Array.from({ length: 4 }, (_, index) => questionData(physics.topic.id, { title: `F${index + 1}` })),
    ]);
    const { body: attempt } = await student.client.post(`/exams/${exam.id}/attempts`).expect(201);
    const byTitle = Object.fromEntries(attempt.questions.map((question) => [question.title, question]));
    const answer = async (title, right) => {
      const question = byTitle[title];
      const saved = await Alternative.findAll({ where: { questionId: question.id } });
      return { questionId: question.id, alternativeId: saved.find((item) => item.isCorrect === right).id };
    };
    // Matemática: 2 de 3 certas. Física: 1 certa, 2 erradas e 1 em branco (não conta no total).
    const answers = [
      await answer('M1', true),
      await answer('M2', true),
      await answer('M3', false),
      await answer('F1', true),
      await answer('F2', false),
      await answer('F3', false),
    ];
    await student.client.post(`/attempts/${attempt.attemptId}/submit`).send({ answers }).expect(200);

    const { body: report } = await student.client.get('/reports?period=semanal').expect(200);
    expect(report.subjects).toEqual([
      { id: physics.subject.id, subject: 'Física', correct: 1, total: 3, percent: 33 },
      { id: subjectId, subject: 'Matemática', correct: 2, total: 3, percent: 67 },
    ]);
    const correct = report.subjects.reduce((sum, item) => sum + item.correct, 0);
    const total = report.subjects.reduce((sum, item) => sum + item.total, 0);
    expect({ correct, total }).toEqual({
      correct: report.correctQuestions,
      total: report.answeredQuestions,
    });
  });

  it('entregar sem acertos não dá moeda nem conta para a sequência', async () => {
    const student = await createUser('zerado');
    const { body: exam } = await createExam(student.client);
    const { body: attempt } = await student.client.post(`/exams/${exam.id}/attempts`).expect(201);
    const { body } = await student.client
      .post(`/attempts/${attempt.attemptId}/submit`)
      .send({ answers: [] })
      .expect(200);
    expect(body).toMatchObject({ answered: 0, correctCount: 0, coinsEarned: 0, coins: 0 });
    const me = await student.client.get('/me').expect(200);
    expect(me.body.streakDays).toBe(0);
  });

  it('recusa resposta de outra questão, de questão fora da prova e repetida', async () => {
    const { body: exam } = await createExam(owner.client, [questionData(topicId), questionData(topicId)]);
    const { body: attempt } = await owner.client.post(`/exams/${exam.id}/attempts`).expect(201);
    const [q1, q2] = attempt.questions;
    const submit = (answers) => owner.client.post(`/attempts/${attempt.attemptId}/submit`).send({ answers });

    await submit([{ questionId: q1.id, alternativeId: q2.alternatives[0].id }]).expect(400);
    await submit([{ questionId: entranceQuestion.id, alternativeId: q1.alternatives[0].id }]).expect(400);
    await submit([
      { questionId: q1.id, alternativeId: q1.alternatives[0].id },
      { questionId: q1.id, alternativeId: q1.alternatives[1].id },
    ]).expect(400);
    await other.client.post(`/attempts/${attempt.attemptId}/submit`).send({ answers: [] }).expect(404);
  });

  it('não dá para retomar: começar outra prova abandona a que ficou em andamento', async () => {
    const student = await createUser('fechou');
    const { body: exam } = await createExam(student.client);
    const { body: first } = await student.client.post(`/exams/${exam.id}/attempts`).expect(201);
    await student.client.get(`/attempts/${first.attemptId}`).expect(404);

    const { body: second } = await student.client.post(`/exams/${exam.id}/attempts`).expect(201);
    const old = await ExamAttempt.findByPk(first.attemptId);
    expect(old.status).toBe('ABANDONED');
    expect(old.endedAt).toBeNull();
    await student.client.post(`/attempts/${first.attemptId}/submit`).send({ answers: [] }).expect(409);

    await student.client.post(`/attempts/${second.attemptId}/abandon`).expect(204);
    const closed = await ExamAttempt.findByPk(second.attemptId);
    expect(closed.status).toBe('ABANDONED');
    expect(closed.endedAt).not.toBeNull();
  });

  it('o sorteio por disciplina usa só as questões de vestibular e as do próprio usuário', async () => {
    const { topic, subject } = await createTopic('Química', 'Soluções');
    const alice = await createUser('alice');
    const bob = await createUser('bob');
    const entranceChem = await Exam.create({ title: 'Vestibular Química', institution: 'UEL', year: 2023 });
    const question = await Question.create({
      examId: entranceChem.id,
      position: 1,
      topicId: topic.id,
      title: 'Do vestibular',
      statement: 'E',
      difficulty: 'MEDIO',
    });
    await Alternative.create({ questionId: question.id, position: 0, text: 'A', isCorrect: true });
    await createExam(alice.client, [questionData(topic.id, { title: 'Da Alice', difficulty: 'FACIL' })]);
    await createExam(bob.client, [questionData(topic.id, { title: 'Do Bob', difficulty: 'DIFICIL' })]);

    const draw = async (client, extra = {}) => {
      const { body } = await client
        .post('/study/exam-subject')
        .send({ subjectId: subject.id, quantity: 30, ...extra })
        .expect(201);
      return body;
    };

    const forAlice = await draw(alice.client);
    expect(forAlice.title).toBe('Química');
    expect(forAlice.examId).toBeNull();
    expect(forAlice.questions.map((item) => item.title).sort()).toEqual(['Da Alice', 'Do vestibular']);
    expect(forAlice.questions.map((item) => item.position).sort()).toEqual([1, 2]);

    const forBob = await draw(bob.client);
    expect(forBob.questions.map((item) => item.title).sort()).toEqual(['Do Bob', 'Do vestibular']);

    const withTopic = await draw(alice.client, { topicId: topic.id, difficulty: 'FACIL' });
    expect(withTopic.title).toBe('Química - Soluções');
    expect(withTopic.questions.map((item) => item.title)).toEqual(['Da Alice']);

    // A questão do Bob não abre para a Alice: nível só com questão dele é "sem questão"
    const { body: empty } = await alice.client
      .post('/study/exam-subject')
      .send({ subjectId: subject.id, difficulty: 'DIFICIL', quantity: 5 })
      .expect(400);
    expect(empty.error.fields.difficulty).toBeDefined();

    const options = await alice.client.get('/study/exam-subjects').expect(200);
    const chemistry = options.body.items.find((item) => item.id === subject.id);
    expect(chemistry.topics[0].difficulties.sort()).toEqual(['FACIL', 'MEDIO']);

    // Sorteio não aparece em Minhas Provas nem nos recentes
    const mine = await alice.client.get('/exams').expect(200);
    expect(mine.body.items).toHaveLength(1);
    const recent = await alice.client.get('/me/recent').expect(200);
    expect(recent.body.items).toHaveLength(0);
  });

  it('excluída depois de usada, a questão sai da prova e dos sorteios, e o Relatório não muda', async () => {
    const { topic, subject } = await createTopic('Biologia', 'Genética');
    const student = await createUser('relatorio');
    const { body: exam } = await createExam(student.client, [
      questionData(topic.id, { title: 'Usada' }),
      questionData(topic.id, { title: 'Fica' }),
    ]);
    const { body: attempt } = await student.client.post(`/exams/${exam.id}/attempts`).expect(201);
    const used = attempt.questions[0];
    const saved = await Alternative.findAll({ where: { questionId: used.id } });
    await student.client
      .post(`/attempts/${attempt.attemptId}/submit`)
      .send({ answers: [correctAnswer(used, saved)] })
      .expect(200);

    const reportBefore = await student.client.get('/reports?period=semanal').expect(200);
    expect(reportBefore.body).toMatchObject({ correctQuestions: 1, answeredQuestions: 1, accuracyPercent: 100 });

    // Trocar o gabarito depois da entrega não muda o resultado
    const wrong = saved.find((item) => !item.isCorrect);
    await student.client
      .patch(`/exams/${exam.id}/questions/${used.id}`)
      .send({ alternatives: [{ id: wrong.id, text: 'Agora certa', isCorrect: true }] })
      .expect(200);
    const reportEdited = await student.client.get('/reports?period=semanal').expect(200);
    expect(reportEdited.body.correctQuestions).toBe(1);

    await student.client.delete(`/exams/${exam.id}/questions/${used.id}`).expect(204);
    expect(await Question.findByPk(used.id)).toBeNull();
    expect(await Question.findByPk(used.id, { paranoid: false })).not.toBeNull();

    const list = await student.client.get(`/exams/${exam.id}/questions`).expect(200);
    expect(list.body.items.map((item) => item.title)).toEqual(['Fica']);
    const { body: examNow } = await student.client.get(`/exams/${exam.id}`).expect(200);
    expect(examNow.questionsCount).toBe(1);
    await student.client.get(`/exams/${exam.id}/questions/${used.id}`).expect(404);

    const { body: draw } = await student.client
      .post('/study/exam-subject')
      .send({ subjectId: subject.id, quantity: 30 })
      .expect(201);
    expect(draw.questions.map((item) => item.title)).toEqual(['Fica']);

    const report = await student.client.get('/reports?period=mensal').expect(200);
    expect(report.body).toMatchObject({ correctQuestions: 1, accuracyPercent: 100 });
    expect(report.body.subjects).toEqual([
      { id: subject.id, subject: 'Biologia', correct: 1, total: 1, percent: 100 },
    ]);
    expect(report.body.hoursComparison).toHaveLength(2);

    // A posição nova não colide com a da questão excluída, que continua no banco
    const added = await student.client
      .post(`/exams/${exam.id}/questions`)
      .send(questionData(topic.id, { title: 'Nova' }))
      .expect(201);
    expect(added.body.title).toBe('Nova');
  });

  it('o relatório semanal traz os 7 dias, e a questão sem uso sai de vez ao excluir', async () => {
    const student = await createUser('semana');
    const { body: report } = await student.client.get('/reports').expect(200);
    expect(report.period).toBe('semanal');
    expect(report.dailyHours.map((day) => day.label)).toEqual(['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']);
    await student.client.get('/reports?period=anual').expect(400);

    const { body: exam } = await createExam(student.client, [questionData(topicId), questionData(topicId)]);
    const { body: list } = await student.client.get(`/exams/${exam.id}/questions`).expect(200);
    const unused = list.items[0].id;
    await student.client.delete(`/exams/${exam.id}/questions/${unused}`).expect(204);
    expect(await Question.findByPk(unused, { paranoid: false })).toBeNull();
  });

  it('o Rank ordena pelas moedas e mostra o cartão do usuário', async () => {
    const { body } = await owner.client.get('/ranking').expect(200);
    const points = body.items.map((item) => item.points);
    expect(points).toEqual([...points].sort((a, b) => b - a));
    expect(body.items[0].position).toBe(1);
    expect(body.me.id).toBe(owner.user.id);
    expect(body.items[body.me.position - 1].id).toBe(owner.user.id);
    expect(body.me).toMatchObject({ tier: 'bronze', avatarId: 'cavaleiro' });
    expect(JSON.stringify(body)).not.toContain('email');
  });

  /** Começa e entrega a prova (sem respostas: entregar já conta como responder) */
  const answerExam = async (client, examId) => {
    const { body: attempt } = await client.post(`/exams/${examId}/attempts`).expect(201);
    await client.post(`/attempts/${attempt.attemptId}/submit`).send({ answers: [] }).expect(200);
  };

  it('entregar a prova entra nos acessos recentes, no máximo 2, e os de vestibular também', async () => {
    const student = await createUser('recentes');
    const { body: a } = await createExam(student.client, [questionData(topicId)], 'A');
    const { body: b } = await createExam(student.client, [questionData(topicId)], 'B');
    await answerExam(student.client, a.id);
    await answerExam(student.client, b.id);
    await answerExam(student.client, entrance.id);
    const { body } = await student.client.get('/me/recent').expect(200);
    expect(body.items.map((item) => item.name)).toEqual(['ENEM 2023', 'B']);
    expect(body.items[1]).toMatchObject({ type: 'exam', id: b.id, count: 1 });
    expect(body.items[1].description).toBeUndefined();
  });

  it('só começar ou sair sem entregar não conta; responder de novo só sobe a prova', async () => {
    const student = await createUser('recentes-entrega');
    const { body: a } = await createExam(student.client, [questionData(topicId)], 'A');
    const { body: b } = await createExam(student.client, [questionData(topicId)], 'B');

    const { body: started } = await student.client.post(`/exams/${a.id}/attempts`).expect(201);
    expect((await student.client.get('/me/recent').expect(200)).body.items).toHaveLength(0);
    await student.client.post(`/attempts/${started.attemptId}/abandon`).expect(204);
    expect((await student.client.get('/me/recent').expect(200)).body.items).toHaveLength(0);

    await answerExam(student.client, a.id);
    await answerExam(student.client, b.id);
    await answerExam(student.client, a.id);
    const { body } = await student.client.get('/me/recent').expect(200);
    expect(body.items.map((item) => item.name)).toEqual(['A', 'B']);
  });

  it('prova de vestibular sem questões responde 409 ao começar', async () => {
    const empty = await Exam.create({ title: 'UEL 2023', institution: 'UEL', year: 2023 });
    const { body } = await owner.client.post(`/exams/${empty.id}/attempts`).expect(409);
    expect(body.error.code).toBe('EXAM_EMPTY');
    const { body: exam } = await owner.client.get(`/exams/${empty.id}`).expect(200);
    expect(exam.questionsCount).toBe(0);
  });
  it('uma prova não aceita duas questões com o mesmo enunciado (RN-267)', async () => {
    const { topic } = await createTopic('Física', 'Ondas');
    const author = await createUser('sem-repetir');
    const same = (statement) => questionData(topic.id, { statement });

    // Na criação: maiúsculas, acentos e espaços não contam
    const { body: refused } = await author.client
      .post('/exams')
      .send({ title: 'P', questions: [same('O que é uma onda?'), same('  o que É  uma ONDA? ')] })
      .expect(409);
    expect(refused.error.code).toBe('REPEATED_QUESTION');

    const { body: exam } = await createExam(author.client, [same('Qual é a unidade de frequência?')]);
    const url = `/exams/${exam.id}/questions`;
    await author.client.post(url).send(same('qual e a unidade de frequencia?')).expect(409);
    const { body: added } = await author.client.post(url).send(same('O que é amplitude?')).expect(201);

    // Na edição: não pode virar outra questão da prova, mas pode manter o próprio enunciado
    await author.client.patch(`${url}/${added.id}`).send({ statement: 'Qual é a unidade de frequência?' }).expect(409);
    await author.client.patch(`${url}/${added.id}`).send({ statement: 'O que é amplitude?', title: 'Nova' }).expect(200);

    // Em provas diferentes, o mesmo enunciado é permitido
    await createExam(author.client, [same('Qual é a unidade de frequência?')]);
  });

  it('estudar por disciplina não repete enunciado na prova e prefere as questões ainda não vistas (RN-267)', async () => {
    const { topic, subject } = await createTopic('Artes', 'Barroco');
    const student = await createUser('sorteio');
    const statements = ['Barroco 1', 'Barroco 2', 'Barroco 3', 'Barroco 4'];
    // Cada enunciado aparece em três provas: a do aluno e duas de vestibular, como as cópias do seed antigo
    await createExam(student.client, statements.map((statement) => questionData(topic.id, { statement })));
    for (const year of [2022, 2023]) {
      const entranceExam = await Exam.create({ title: `Artes ${year}`, institution: 'UEL', year });
      for (const [index, statement] of statements.entries()) {
        const copy = await Question.create({
          examId: entranceExam.id,
          position: index + 1,
          topicId: topic.id,
          title: 'Cópia',
          statement: statement.toUpperCase(),
          difficulty: 'FACIL',
        });
        await Alternative.create({ questionId: copy.id, position: 0, text: 'A', isCorrect: true });
      }
    }
    const draw = async (quantity) => {
      const { body } = await student.client
        .post('/study/exam-subject')
        .send({ subjectId: subject.id, quantity })
        .expect(201);
      await student.client.post(`/attempts/${body.attemptId}/abandon`).expect(204);
      return body.questions.map((question) => question.statement.toLowerCase());
    };

    // 12 questões no banco, mas só 4 enunciados: a prova traz cada um uma vez
    const all = await draw(30);
    expect(all).toHaveLength(4);
    expect(new Set(all).size).toBe(4);

    // Depois de ver todas, os próximos sorteios trazem primeiro as vistas há mais tempo
    const first = await draw(2);
    const second = await draw(2);
    expect(new Set([...first, ...second]).size).toBe(4);
    const third = await draw(2);
    expect(third.sort()).toEqual([...first].sort());
  });

  it('o dono edita o nome da prova, com a validação do cadastro (RN-382)', async () => {
    const { body: exam } = await createExam(owner.client, [questionData(topicId), questionData(topicId)]);
    const { body } = await owner.client.patch(`/exams/${exam.id}`).send({ title: '  Prova Nova ' }).expect(200);
    expect(body).toMatchObject({ id: exam.id, title: 'Prova Nova', origin: 'usuario', questionsCount: 2 });
    const mine = await owner.client.get('/exams').expect(200);
    expect(mine.body.items.find((item) => item.id === exam.id).title).toBe('Prova Nova');

    const empty = await owner.client.patch(`/exams/${exam.id}`).send({ title: ' ' }).expect(400);
    expect(empty.body.error.fields.title).toBe('Informe o Nome da Prova.');
    await owner.client.patch(`/exams/${exam.id}`).send({}).expect(400);
    // As questões não mudam por esta rota
    await owner.client.patch(`/exams/${exam.id}`).send({ title: 'Outra', questions: [] }).expect(200);
    expect(await Question.count({ where: { examId: exam.id } })).toBe(2);
  });

  it('excluir a prova nunca realizada apaga a prova, as questões e as alternativas (RN-383)', async () => {
    const { body: exam } = await createExam(owner.client, [questionData(topicId), questionData(topicId)]);
    const { body: keep } = await createExam(owner.client, [questionData(topicId)]);
    const ids = (await Question.findAll({ where: { examId: exam.id } })).map((question) => question.id);
    const entranceBefore = await Question.count({ where: { examId: entrance.id } });

    await owner.client.delete(`/exams/${exam.id}`).expect(204);

    expect(await Exam.findByPk(exam.id, { paranoid: false })).toBeNull();
    expect(await Question.count({ where: { id: ids }, paranoid: false })).toBe(0);
    expect(await Alternative.count({ where: { questionId: ids } })).toBe(0);
    await owner.client.get(`/exams/${exam.id}`).expect(404);
    const mine = await owner.client.get('/exams').expect(200);
    expect(mine.body.items.map((item) => item.id)).not.toContain(exam.id);
    // A outra prova e o banco de vestibulares continuam iguais
    expect((await owner.client.get(`/exams/${keep.id}`).expect(200)).body.questionsCount).toBe(1);
    expect(await Question.count({ where: { examId: entrance.id } })).toBe(entranceBefore);
    await owner.client.delete(`/exams/${exam.id}`).expect(404);
  });

  it('excluir a prova já realizada mantém o histórico e o Relatório (RN-383, RN-385)', async () => {
    const { topic, subject } = await createTopic('Química', 'Ligações');
    const student = await createUser('excluiprova');
    const { body: exam } = await createExam(student.client, [
      questionData(topic.id, { title: 'Usada' }),
      questionData(topic.id, { title: 'Usada 2' }),
    ]);
    const { body: kept } = await createExam(student.client, [questionData(topic.id, { title: 'Outra' })]);
    const { body: attempt } = await student.client.post(`/exams/${exam.id}/attempts`).expect(201);
    const [first, second] = attempt.questions;
    const firstSaved = await Alternative.findAll({ where: { questionId: first.id } });
    const secondSaved = await Alternative.findAll({ where: { questionId: second.id } });
    const wrong = secondSaved.find((item) => !item.isCorrect);
    await student.client
      .post(`/attempts/${attempt.attemptId}/submit`)
      .send({ answers: [correctAnswer(first, firstSaved), { questionId: second.id, alternativeId: wrong.id }] })
      .expect(200);
    // Uma questão nova, nunca realizada, entra depois da entrega
    const { body: fresh } = await student.client
      .post(`/exams/${exam.id}/questions`)
      .send(questionData(topic.id, { title: 'Nunca usada' }))
      .expect(201);

    const reportBefore = await student.client.get('/reports?period=mensal').expect(200);
    const recentBefore = await student.client.get('/me/recent').expect(200);
    expect(recentBefore.body.items.map((item) => item.id)).toContain(exam.id);

    await student.client.delete(`/exams/${exam.id}`).expect(204);

    // Some das listas, dos recentes, da leitura e dos sorteios
    await student.client.get(`/exams/${exam.id}`).expect(404);
    await student.client.get(`/exams/${exam.id}/questions`).expect(404);
    await student.client.post(`/exams/${exam.id}/attempts`).expect(404);
    const mine = await student.client.get('/exams').expect(200);
    expect(mine.body.items.map((item) => item.id)).toEqual([kept.id]);
    const recent = await student.client.get('/me/recent').expect(200);
    expect(recent.body.items.map((item) => item.id)).not.toContain(exam.id);
    expect(await RecentAccess.count({ where: { examId: exam.id } })).toBe(0);
    const { body: draw } = await student.client
      .post('/study/exam-subject')
      .send({ subjectId: subject.id, quantity: 30 })
      .expect(201);
    const drawn = draw.questions.map((item) => item.title);
    expect(drawn).toContain('Outra');
    expect(drawn.filter((title) => title.startsWith('Usada') || title === 'Nunca usada')).toEqual([]);

    // O histórico continua no banco: a realização, as questões dela e as respostas
    const savedAttempt = await ExamAttempt.findByPk(attempt.attemptId);
    expect(savedAttempt).toMatchObject({ status: 'SUBMITTED', correctCount: 1, examId: exam.id });
    expect(await AttemptQuestion.count({ where: { attemptId: attempt.attemptId } })).toBe(2);
    expect(await AttemptAnswer.count({ where: { attemptId: attempt.attemptId } })).toBe(2);
    expect(await Question.count({ where: { id: [first.id, second.id] }, paranoid: false })).toBe(2);
    // A questão nunca realizada sai de vez
    expect(await Question.findByPk(fresh.id, { paranoid: false })).toBeNull();

    // O Relatório não muda: acertos, erros e desempenho por matéria
    const reportAfter = await student.client.get('/reports?period=mensal').expect(200);
    expect(reportAfter.body).toEqual(reportBefore.body);
    expect(reportAfter.body).toMatchObject({ correctQuestions: 1, answeredQuestions: 2 });
    expect(reportAfter.body.subjects).toEqual([
      { id: subject.id, subject: 'Química', correct: 1, total: 2, percent: 50 },
    ]);
  });

  it('a prova excluída durante a realização não volta aos recentes ao entregar', async () => {
    const student = await createUser('emandamento');
    const { body: exam } = await createExam(student.client, [questionData(topicId)]);
    const { body: attempt } = await student.client.post(`/exams/${exam.id}/attempts`).expect(201);
    await student.client.delete(`/exams/${exam.id}`).expect(204);
    await student.client.post(`/attempts/${attempt.attemptId}/submit`).send({ answers: [] }).expect(200);
    expect(await RecentAccess.count({ where: { examId: exam.id } })).toBe(0);
  });

  it('outro usuário não edita nem exclui a prova (403), nem a de vestibular; a inexistente responde 404 (RN-384)', async () => {
    const { body: exam } = await createExam(owner.client, [questionData(topicId)], 'Minha');
    const patch = await other.client.patch(`/exams/${exam.id}`).send({ title: 'Invasor' }).expect(403);
    expect(patch.body.error.code).toBe('NOT_OWNER');
    const del = await other.client.delete(`/exams/${exam.id}`).expect(403);
    expect(del.body.error.code).toBe('NOT_OWNER');
    expect((await Exam.findByPk(exam.id)).title).toBe('Minha');
    expect(await Question.count({ where: { examId: exam.id } })).toBe(1);

    const lockedPatch = await owner.client.patch(`/exams/${entrance.id}`).send({ title: 'X' }).expect(403);
    expect(lockedPatch.body.error.code).toBe('EXAM_LOCKED');
    await owner.client.delete(`/exams/${entrance.id}`).expect(403);
    expect(await Exam.findByPk(entrance.id)).not.toBeNull();

    await owner.client.patch('/exams/nao-existe').send({ title: 'X' }).expect(404);
    await owner.client.delete('/exams/nao-existe').expect(404);
  });
});
