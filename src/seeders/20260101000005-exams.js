const { entranceExams, userExams } = require('./data/mocks.json');

const OWNER_ID = 'user-cavaleiro';
const MINUTE = 60000;

function examRows(exams, extra, base) {
  return exams.map(({ id, title, institution = null, year = null }, index) => {
    const date = new Date(base - index * MINUTE);
    return { id, title, institution, year, ...extra, createdAt: date, updatedAt: date };
  });
}

function questionRows(exams, now) {
  const timestamps = { createdAt: now, updatedAt: now };
  const questions = [];
  const alternatives = [];
  for (const exam of exams) {
    exam.questions.forEach((question, index) => {
      questions.push({
        id: question.id,
        examId: exam.id,
        position: index + 1,
        topicId: question.topicId,
        title: question.title,
        statement: question.statement,
        difficulty: question.difficulty.toUpperCase(),
        ...timestamps,
      });
      question.alternatives.forEach((alternative, position) => {
        alternatives.push({
          id: alternative.id,
          questionId: question.id,
          position,
          text: alternative.text,
          isCorrect: alternative.isCorrect,
          ...timestamps,
        });
      });
    });
  }
  return { questions, alternatives };
}

module.exports = {
  async up(queryInterface) {
    const base = Date.now();
    const now = new Date(base);
    await queryInterface.bulkInsert('exams', [
      ...examRows(userExams, { ownerId: OWNER_ID }, base),
      ...examRows(entranceExams, { ownerId: null }, base),
    ]);
    const { questions, alternatives } = questionRows([...userExams, ...entranceExams], now);
    await queryInterface.bulkInsert('questions', questions);
    await queryInterface.bulkInsert('alternatives', alternatives);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('exams', { id: [...userExams, ...entranceExams].map((exam) => exam.id) }, {});
  },
};
