const attemptService = require('../services/attemptService');
const deckService = require('../services/deckService');
const subjectService = require('../services/subjectService');

async function listSubjects(req, res) {
  res.json({ items: await subjectService.listStudySubjects(req.authUser.id) });
}

async function listExamSubjects(req, res) {
  res.json({ items: await subjectService.listExamStudySubjects(req.authUser.id) });
}

async function studySubject(req, res) {
  res.json(await deckService.studySubject(req.authUser.id, req.validated.body));
}

async function studyExamSubject(req, res) {
  res.status(201).json(await attemptService.startSubjectAttempt(req.authUser.id, req.validated.body));
}

module.exports = { listSubjects, listExamSubjects, studySubject, studyExamSubject };
