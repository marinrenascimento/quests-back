/** Uma palavra do Goblin Ortográfico (RN-292, RN-301, RN-315). As 4 formas são diferentes entre si. */
module.exports = (sequelize, DataTypes) => {
  const SpellingWord = sequelize.define(
    'SpellingWord',
    {
      id: { type: DataTypes.STRING, primaryKey: true },
      difficulty: { type: DataTypes.STRING, allowNull: false },
      position: { type: DataTypes.INTEGER, allowNull: false },
      /** A escrita correta */
      correct: { type: DataTypes.STRING, allowNull: false, unique: true },
      /** A versão errada, mostrada no meio da tela */
      shown: { type: DataTypes.STRING, allowNull: false },
      /** As 2 opções erradas, mostradas junto com a correta */
      firstWrong: { type: DataTypes.STRING, allowNull: false },
      secondWrong: { type: DataTypes.STRING, allowNull: false },
      /** O significado, mostrado ao lado do goblin, sem a palavra */
      meaning: { type: DataTypes.STRING, allowNull: false },
    },
    {
      tableName: 'spelling_words',
      indexes: [{ unique: true, fields: ['difficulty', 'position'] }],
    },
  );

  return SpellingWord;
};
