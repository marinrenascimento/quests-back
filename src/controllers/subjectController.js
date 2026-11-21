const subjectService = require('../services/subjectService');

async function listSubjects(req, res) {
  res.json({ items: await subjectService.listSubjects(req.validated.query.search) });
}

async function createSubject(req, res) {
  res.status(201).json(await subjectService.createSubject(req.validated.body.name, req.authUser.id));
}

async function listTopics(req, res) {
  res.json({ items: await subjectService.listTopics(req.params.subjectId, req.validated.query.search) });
}

async function createTopic(req, res) {
  res.status(201).json(await subjectService.createTopic(req.params.subjectId, req.validated.body.name));
}

module.exports = { listSubjects, createSubject, listTopics, createTopic };
