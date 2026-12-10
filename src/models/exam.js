const { randomUUID } = require('crypto');

module.exports = (sequelize, DataTypes) => {
  const Exam = sequelize.define(
    'Exam',
    {
      id: { type: DataTypes.STRING, primaryKey: true, defaultValue: () => randomUUID() },
      // Vazio: prova de vestibular, que todos leem e ninguém altera (RN-248, RN-258)
      ownerId: DataTypes.STRING,
      title: { type: DataTypes.STRING, allowNull: false },
      institution: DataTypes.STRING,
      year: DataTypes.INTEGER,
    },
    {
      tableName: 'exams',
      // Excluída depois de realizada, a prova fica no banco (deletedAt) para o histórico e os
      // Relatórios não mudarem, mas some das listas, das buscas e dos sorteios (RN-383, RN-385)
      paranoid: true,
    },
  );

  Exam.associate = (models) => {
    // CASCADE, e não o padrão SET NULL: sem dono, a prova de quem excluiu a conta viraria vestibular
    Exam.belongsTo(models.User, { foreignKey: 'ownerId', as: 'owner', onDelete: 'CASCADE' });
    Exam.hasMany(models.Question, { foreignKey: 'examId', onDelete: 'CASCADE' });
    Exam.hasMany(models.RecentAccess, { foreignKey: 'examId', onDelete: 'CASCADE' });
  };

  return Exam;
};
