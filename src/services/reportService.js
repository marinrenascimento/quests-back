const { Op } = require('sequelize');
const { AttemptAnswer, ExamAttempt, Question, ReviewSession, Subject, Topic, User } = require('../models');
const { ATTEMPT_STATUS } = require('../config/enums');
const { addDays, currentWeek, dayKey, monthStart, startOfDay } = require('../utils/dates');
const { displayedStreak } = require('../utils/sanitizeUser');

const WEEKDAY_LABELS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const MS_PER_HOUR = 3600000;

const roundHours = (hours) => Math.round(hours * 10) / 10;
const toPercent = (part, total) => (total === 0 ? 0 : Math.round((part / total) * 100));

/**
 * Tempo de estudo que terminou no período: revisões, estudos por disciplina e provas. Conta também o
 * que foi encerrado antes do fim, e a prova largada sem sair (sem endedAt) não conta (em aberto na RN-193).
 */
async function loadStudyPeriods(userId, start, end) {
  const where = { userId, endedAt: { [Op.gte]: start, [Op.lt]: end } };
  const attributes = ['startedAt', 'endedAt'];
  const [sessions, attempts] = await Promise.all([
    ReviewSession.findAll({ where, attributes }),
    ExamAttempt.findAll({ where, attributes }),
  ]);
  return [...sessions, ...attempts];
}

const hoursOf = (period) => (period.endedAt - period.startedAt) / MS_PER_HOUR;
const totalHours = (periods) => periods.reduce((sum, period) => sum + hoursOf(period), 0);

/** Só as provas entregues contam, e questão em branco não tem linha (RN-190, em aberto na RN-193) */
async function loadAnswers(userId, start, end) {
  return AttemptAnswer.findAll({
    attributes: ['isCorrect'],
    include: [
      {
        model: ExamAttempt,
        attributes: [],
        required: true,
        where: { userId, status: ATTEMPT_STATUS.SUBMITTED, endedAt: { [Op.gte]: start, [Op.lt]: end } },
      },
      {
        // paranoid: false mantém as questões excluídas depois da entrega
        model: Question,
        attributes: ['id'],
        paranoid: false,
        required: true,
        include: [
          {
            model: Topic,
            attributes: ['id'],
            required: true,
            include: [{ model: Subject, attributes: ['id', 'name'], required: true }],
          },
        ],
      },
    ],
  });
}

/**
 * Desempenho por matéria: acertadas, respondidas (o total da matéria) e a taxa, que é o tamanho da
 * barra. O app mostra "acertadas/total" ao tocar na barra (RN-194).
 */
function subjectScores(answers) {
  const subjects = new Map();
  for (const answer of answers) {
    const subject = answer.Question.Topic.Subject;
    const score = subjects.get(subject.id) ?? { id: subject.id, subject: subject.name, correct: 0, total: 0 };
    score.total += 1;
    score.correct += answer.isCorrect ? 1 : 0;
    subjects.set(subject.id, score);
  }
  return [...subjects.values()]
    .map(({ id, subject, correct, total }) => ({
      id,
      subject,
      correct,
      total,
      percent: toPercent(correct, total),
    }))
    .sort((a, b) => a.subject.localeCompare(b.subject, 'pt-BR'));
}

function dailyHours(days, periods) {
  const totals = new Map(days.map((day) => [day, 0]));
  for (const period of periods) {
    const day = dayKey(period.endedAt);
    totals.set(day, (totals.get(day) ?? 0) + hoursOf(period));
  }
  return days.map((day, index) => ({
    id: day,
    label: WEEKDAY_LABELS[index],
    value: roundHours(totals.get(day)),
  }));
}

/** Indicadores da RN-192: mesmos cálculos na semana e no mês, só muda o período */
async function getReport(userId, period) {
  const user = await User.findByPk(userId);
  const weekly = period === 'semanal';
  const days = currentWeek();
  const start = startOfDay(weekly ? days[0] : monthStart(0));
  const end = startOfDay(weekly ? addDays(days[6], 1) : monthStart(1));

  const [periods, answers] = await Promise.all([
    loadStudyPeriods(userId, start, end),
    loadAnswers(userId, start, end),
  ]);
  const correct = answers.filter((answer) => answer.isCorrect).length;
  const hours = totalHours(periods);

  const report = {
    period,
    hours: roundHours(hours),
    correctQuestions: correct,
    answeredQuestions: answers.length,
    accuracyPercent: toPercent(correct, answers.length),
    streakDays: displayedStreak(user),
    subjects: subjectScores(answers),
  };

  if (weekly) {
    return { ...report, dailyHours: dailyHours(days, periods) };
  }
  // O mensal segue o mock atual do front (Este Mês x Mês Passado), em aberto na RN-193
  const previous = await loadStudyPeriods(userId, startOfDay(monthStart(-1)), start);
  return {
    ...report,
    hoursComparison: [
      { id: 'este-mes', label: 'Este Mês', hours: roundHours(hours) },
      { id: 'mes-passado', label: 'Mês Passado', hours: roundHours(totalHours(previous)) },
    ],
  };
}

module.exports = { getReport };
