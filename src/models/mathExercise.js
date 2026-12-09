/**
 * Um exercício do Elfo Matemático (RN-277, RN-289): a conta que aparece em cima do monstro e a
 * resposta. As opções erradas são montadas no app, perto da resposta.
 */
module.exports = (sequelize, DataTypes) => {
  const MathExercise = sequelize.define(
    'MathExercise',
    {
      id: { type: DataTypes.STRING, primaryKey: true },
      difficulty: { type: DataTypes.STRING, allowNull: false },
      position: { type: DataTypes.INTEGER, allowNull: false },
      /** Ex.: "7 + 5 = ?", "3 + 4 × 2 - 1 = ?", "3x + 4 = 19" ou "√49 = ?" */
      text: { type: DataTypes.STRING, allowNull: false },
      /** Número inteiro e não negativo (na equação com x, o valor de x) */
      answer: { type: DataTypes.INTEGER, allowNull: false },
    },
    {
      tableName: 'math_exercises',
      indexes: [
        { unique: true, fields: ['difficulty', 'position'] },
        { unique: true, fields: ['difficulty', 'text'] },
      ],
    },
  );

  return MathExercise;
};
