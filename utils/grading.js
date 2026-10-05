// Single place that decides how totals, averages and rankings are calculated.
// public/script.js mirrors these thresholds for the live preview; the server
// value is the one that gets saved.

function rankingFor(average) {
  if (average >= 70) return 'First Class';
  if (average >= 60) return 'Second Class Upper';
  if (average >= 50) return 'Second Class Lower';
  if (average >= 40) return 'Third Class';
  return 'Fail';
}

// subjects: [{ name, score }]  -> { totalScore, average, ranking }
function summarize(subjects = []) {
  const scores = subjects.map(s => Number(s.score)).filter(Number.isFinite);
  if (scores.length === 0) return { totalScore: 0, average: 0, ranking: 'Pending' };

  const totalScore = scores.reduce((sum, n) => sum + n, 0);
  const average = Math.round((totalScore / scores.length) * 100) / 100;
  return { totalScore, average, ranking: rankingFor(average) };
}

module.exports = { summarize, rankingFor };
