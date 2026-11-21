const reviewSessionService = require('../services/reviewSessionService');

async function start(req, res) {
  res.status(201).json(await reviewSessionService.startSession(req.authUser.id, req.validated.body));
}

async function finish(req, res) {
  res.json(await reviewSessionService.finishSession(req.params.sessionId, req.authUser.id, req.validated.body));
}

module.exports = { start, finish };
