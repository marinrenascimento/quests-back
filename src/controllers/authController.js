const authService = require('../services/authService');

async function register(req, res) {
  const user = await authService.register(req.validated.body);
  res.status(201).json({ user });
}

async function login(req, res) {
  res.json(await authService.login(req.validated.body));
}

module.exports = { register, login };
