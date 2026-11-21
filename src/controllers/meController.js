const meService = require('../services/meService');

async function getMe(req, res) {
  res.json(await meService.getMe(req.authUser.id));
}

async function updateMe(req, res) {
  res.json(await meService.updateMe(req.authUser.id, req.validated.body));
}

async function changePassword(req, res) {
  await meService.changePassword(req.authUser.id, req.validated.body);
  res.status(204).end();
}

async function setTwoFactor(req, res) {
  res.json(await meService.setTwoFactor(req.authUser.id, req.validated.body.enabled));
}

function requestDataExport() {
  meService.requestDataExport();
}

async function deleteMe(req, res) {
  await meService.deleteMe(req.authUser.id, req.validated.body.password);
  res.status(204).end();
}

async function listRecent(req, res) {
  res.json({ items: await meService.listRecent(req.authUser.id) });
}

async function listAvatars(req, res) {
  res.json({ items: await meService.listAvatars(req.authUser.id) });
}

async function selectAvatar(req, res) {
  res.json(await meService.selectAvatar(req.authUser.id, req.validated.body.avatarId));
}

async function listBackgrounds(req, res) {
  res.json({ items: await meService.listBackgrounds(req.authUser.id) });
}

async function selectBackground(req, res) {
  res.json(await meService.selectBackground(req.authUser.id, req.validated.body.backgroundId));
}

module.exports = {
  getMe,
  updateMe,
  changePassword,
  setTwoFactor,
  requestDataExport,
  deleteMe,
  listRecent,
  listAvatars,
  selectAvatar,
  listBackgrounds,
  selectBackground,
};
