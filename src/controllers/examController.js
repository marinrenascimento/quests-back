const examService = require('../services/examService');
const attemptService = require('../services/attemptService');

async function listMine(req, res) {
  res.json(await examService.listMyExams(req.authUser.id, req.validated.query));
}

async function listEntrance(req, res) {
  res.json(await examService.listEntranceExams(req.validated.query));
}

async function create(req, res) {
  res.status(201).json(await examService.createExam(req.authUser.id, req.validated.body));
}

async function get(req, res) {
  res.json(await examService.getExam(req.params.examId, req.authUser.id));
}

async function update(req, res) {
  res.json(await examService.updateExam(req.params.examId, req.authUser.id, req.validated.body));
}

async function remove(req, res) {
  await examService.deleteExam(req.params.examId, req.authUser.id);
  res.status(204).end();
}

async function listQuestions(req, res) {
  res.json(await examService.listQuestions(req.params.examId, req.authUser.id, req.validated.query));
}

async function addQuestion(req, res) {
  res.status(201).json(await examService.addQuestion(req.params.examId, req.authUser.id, req.validated.body));
}

async function getQuestion(req, res) {
  res.json(await examService.getQuestion(req.params.examId, req.params.questionId, req.authUser.id));
}

async function updateQuestion(req, res) {
  const { examId, questionId } = req.params;
  res.json(await examService.updateQuestion(examId, questionId, req.authUser.id, req.validated.body));
}

async function deleteQuestion(req, res) {
  await examService.deleteQuestion(req.params.examId, req.params.questionId, req.authUser.id);
  res.status(204).end();
}

async function startAttempt(req, res) {
  res.status(201).json(await attemptService.startExamAttempt(req.params.examId, req.authUser.id));
}

module.exports = {
  listMine,
  listEntrance,
  create,
  get,
  update,
  remove,
  listQuestions,
  addQuestion,
  getQuestion,
  updateQuestion,
  deleteQuestion,
  startAttempt,
};
