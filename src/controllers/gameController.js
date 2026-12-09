const gameService = require('../services/gameService');

async function recordMatch(req, res) {
  res.status(201).json(await gameService.recordMatch(req.authUser.id, req.validated.body));
}

async function getProgress(req, res) {
  res.json({ items: await gameService.getProgress(req.authUser.id) });
}

async function listMathExercises(req, res) {
  res.json({ items: await gameService.listMathExercises(req.validated.query.difficulty) });
}

async function listSpellingWords(req, res) {
  res.json({ items: await gameService.listSpellingWords(req.validated.query.difficulty) });
}

async function listWordSearchQuestions(req, res) {
  res.json({ items: await gameService.listWordSearchQuestions(req.validated.query.difficulty) });
}

module.exports = {
  recordMatch,
  getProgress,
  listMathExercises,
  listSpellingWords,
  listWordSearchQuestions,
};
