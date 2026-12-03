/**
 * Uma pergunta do Mago da Ciência (RN-305, RN-306). A resposta é uma palavra só e precisa caber na
 * grade do nível (até 8, 10 ou 12 letras); o app esconde ela na grade.
 */
module.exports = (sequelize, DataTypes) => {
  const WordSearchQuestion = sequelize.define(
    'WordSearchQuestion',
    {
      id: { type: DataTypes.STRING, primaryKey: true },
      difficulty: { type: DataTypes.STRING, allowNull: false },
      position: { type: DataTypes.INTEGER, allowNull: false },
      subjectId: { type: DataTypes.STRING, allowNull: false },
      question: { type: DataTypes.STRING, allowNull: false },
      /** Como é escrita, com acentos (ex.: "coração"); na grade fica CORACAO */
      answer: { type: DataTypes.STRING, allowNull: false },
    },
    {
      tableName: 'word_search_questions',
      indexes: [
        { unique: true, fields: ['difficulty', 'position'] },
        { unique: true, fields: ['difficulty', 'answer'] },
      ],
    },
  );

  WordSearchQuestion.associate = (models) => {
    WordSearchQuestion.belongsTo(models.Subject, { foreignKey: 'subjectId', onDelete: 'CASCADE' });
  };

  return WordSearchQuestion;
};
