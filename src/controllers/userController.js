const userService = require('../services/userService');

async function list(req, res) {
  res.json(await userService.listUsers(req.validated.query));
}

async function setRole(req, res) {
  res.json(await userService.setRole(req.authUser.id, req.params.userId, req.validated.body.role));
}

module.exports = { list, setRole };
