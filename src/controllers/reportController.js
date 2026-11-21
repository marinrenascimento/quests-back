const reportService = require('../services/reportService');

async function get(req, res) {
  res.json(await reportService.getReport(req.authUser.id, req.validated.query.period));
}

module.exports = { get };
