const rankingService = require('../services/rankingService');

async function get(req, res) {
  res.json(await rankingService.getRanking(req.authUser.id, req.validated.query));
}

module.exports = { get };
