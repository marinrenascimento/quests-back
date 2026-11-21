const { sequelize } = require('../models');

// O SQLite só aceita uma escrita por vez. Com transações simultâneas, ele responderia
// "database is locked", então elas entram numa fila e rodam uma de cada vez.
let queue = Promise.resolve();

/** Roda o trabalho numa transação, na vez dele. Não chame de dentro de outra transação. */
function runInTransaction(work) {
  const result = queue.then(() => sequelize.transaction(work));
  queue = result.catch(() => {});
  return result;
}

module.exports = { runInTransaction };
