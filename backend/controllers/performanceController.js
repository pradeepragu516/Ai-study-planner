const Performance = require('../models/Performance');
const { analyzeWeakTopics } = require('../services/aiService');
const logger = require('../utils/logger');

// ── GET /api/performance ──────────────────────────────────────
exports.getSummary = async (req, res) => {
  const records = await Performance.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .limit(100);

  if (records.length === 0) {
    return res.json({
      overallAccuracy: 0,
      totalQuizzesTaken: 0,
      averageScore: 0,
      bestSubject: 'N/A',
      worstSubject: 'N/A',
      weeklyProgress: [],
      subjectBreakdown: [],
      recentRecords: [],
    });
  }

  const totalQuizzesTaken = records.length;
  const averageScore = Math.round(records.reduce((s, r) => s + r.score, 0) / totalQuizzesTaken);
  const overallAccuracy = averageScore;

  // Subject breakdown
  const subjectMap = {};
  for (const r of records) {
    if (!subjectMap[r.subject]) subjectMap[r.subject] = { total: 0, count: 0 };
    subjectMap[r.subject].total += r.score;
    subjectMap[r.subject].count++;
  }
  const CHART_COLORS = ['#6C63FF', '#FF6584', '#00D4AA', '#FFB946', '#38BDF8'];
  const subjectBreakdown = Object.entries(subjectMap).map(([subject, data], i) => ({
    subject,
    score: Math.round(data.total / data.count),
    color: CHART_COLORS[i % CHART_COLORS.length],
  }));

  subjectBreakdown.sort((a, b) => b.score - a.score);
  const bestSubject = subjectBreakdown[0]?.subject || 'N/A';
  const worstSubject = subjectBreakdown[subjectBreakdown.length - 1]?.subject || 'N/A';

  // Last 7 days progress
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  const recentByDay = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return { day: DAYS[d.getDay()], score: 0, count: 0 };
  });

  for (const r of records) {
    const created = new Date(r.createdAt);
    if (created >= sevenDaysAgo) {
      const dayIndex = Math.floor((created - sevenDaysAgo) / (1000 * 60 * 60 * 24));
      if (dayIndex >= 0 && dayIndex < 7) {
        recentByDay[dayIndex].score += r.score;
        recentByDay[dayIndex].count++;
      }
    }
  }
  const weeklyProgress = recentByDay.map(({ day, score, count }) => ({
    day,
    score: count > 0 ? Math.round(score / count) : 0,
  }));

  res.json({
    overallAccuracy,
    totalQuizzesTaken,
    averageScore,
    bestSubject,
    worstSubject,
    weeklyProgress,
    subjectBreakdown,
    recentRecords: records.slice(0, 10),
  });
};

// ── GET /api/performance/weak-topics ─────────────────────────
exports.getWeakTopics = async (req, res) => {
  // Aggregate average scores per topic
  const topicAgg = await Performance.aggregate([
    { $match: { userId: req.user._id } },
    {
      $group: {
        _id: { topic: '$topic', subject: '$subject' },
        averageScore: { $avg: '$score' },
        attempts: { $sum: 1 },
      },
    },
    { $match: { averageScore: { $lt: 75 } } },
    { $sort: { averageScore: 1 } },
    { $limit: 10 },
  ]);

  const weakTopics = topicAgg.map((t) => ({
    topic: t._id.topic,
    subject: t._id.subject,
    averageScore: Math.round(t.averageScore),
    attempts: t.attempts,
    suggestion: `Review ${t._id.topic} fundamentals and practice more problems`,
  }));

  // Enrich with AI suggestions
  const withSuggestions = await analyzeWeakTopics(weakTopics);
  const enriched = weakTopics.map((t, i) => ({
    ...t,
    suggestion: withSuggestions[i]?.reason || t.suggestion,
  }));

  res.json(enriched);
};

// ── GET /api/performance/suggestions ─────────────────────────
exports.getAISuggestions = async (req, res) => {
  const topicAgg = await Performance.aggregate([
    { $match: { userId: req.user._id } },
    {
      $group: {
        _id: { topic: '$topic', subject: '$subject' },
        averageScore: { $avg: '$score' },
        attempts: { $sum: 1 },
      },
    },
    { $sort: { averageScore: 1 } },
    { $limit: 8 },
  ]);

  const weakTopics = topicAgg.map((t) => ({
    topic: t._id.topic,
    subject: t._id.subject,
    averageScore: Math.round(t.averageScore),
    attempts: t.attempts,
  }));

  const suggestions = await analyzeWeakTopics(weakTopics);
  res.json(suggestions);
};

// ── GET /api/performance/history ──────────────────────────────
exports.getHistory = async (req, res) => {
  const records = await Performance.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .select('-answers')
    .limit(50);
  res.json(records);
};
