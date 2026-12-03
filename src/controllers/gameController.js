const gameService = require('../services/gameService');

async function recordMatch(req, res) {
  res.status(201).json(await gameService.recordMatch(req.authUser.id, req.validated.body));
}

async function listSpellingWords(req, res) {
  res.json({ items: await gameService.listSpellingWords(req.validated.query.difficulty) });
}

async function listWordSearchQuestions(req, res) {
  res.json({ items: await gameService.listWordSearchQuestions(req.validated.query.difficulty) });
}

module.exports = { recordMatch, listSpellingWords, listWordSearchQuestions };
