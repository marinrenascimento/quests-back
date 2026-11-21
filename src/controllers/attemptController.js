const attemptService = require('../services/attemptService');

async function submit(req, res) {
  res.json(await attemptService.submitAttempt(req.params.attemptId, req.authUser.id, req.validated.body));
}

async function abandon(req, res) {
  await attemptService.abandonAttempt(req.params.attemptId, req.authUser.id);
  res.status(204).end();
}

module.exports = { submit, abandon };
