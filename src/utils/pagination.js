const { Op } = require('sequelize');
const { invalidField } = require('./httpError');

/**
 * Página por cursor: { items, nextCursor }. O cursor é o id do último item recebido. A ordem é por
 * `orderBy` e, em caso de empate, pelo id, então a lista não repete nem pula itens.
 */
async function paginate(model, { where = {}, orderBy, direction = 'ASC', cursor, limit, ...options }) {
  const compare = direction === 'ASC' ? Op.gt : Op.lt;
  let pageWhere = where;

  if (cursor) {
    const last = await model.findOne({ where: { ...where, id: cursor }, attributes: ['id', orderBy] });
    if (!last) {
      throw invalidField('cursor', 'Cursor inválido.');
    }
    pageWhere = {
      [Op.and]: [
        where,
        {
          [Op.or]: [
            { [orderBy]: { [compare]: last[orderBy] } },
            { [orderBy]: last[orderBy], id: { [compare]: last.id } },
          ],
        },
      ],
    };
  }

  const rows = await model.findAll({
    ...options,
    where: pageWhere,
    order: [[orderBy, direction], ['id', direction]],
    limit: limit + 1,
  });
  const items = rows.slice(0, limit);
  return { items, nextCursor: rows.length > limit ? items[items.length - 1].id : null };
}

module.exports = { paginate };
