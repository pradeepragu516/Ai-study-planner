const StudyPlan = require('../models/StudyPlan');
const { generateStudyPlan } = require('../services/aiService');
const logger = require('../utils/logger');

// ── POST /api/study/generate-plan ────────────────────────────
exports.generatePlan = async (req, res) => {
  const { subjects, examDate, hoursPerDay, goal } = req.body;

  logger.info(`Generating study plan for user ${req.user._id} — ${subjects.join(', ')}`);

  // Call AI
  const schedule = await generateStudyPlan({ subjects, examDate, hoursPerDay, goal });

  // Save to DB
  const plan = await StudyPlan.create({
    userId: req.user._id,
    subjects,
    examDate,
    hoursPerDay,
    goal,
    schedule,
  });

  logger.info(`Study plan created: ${plan._id}`);
  res.status(201).json(plan);
};

// ── GET /api/study/latest-plan ───────────────────────────────
exports.getLatestPlan = async (req, res) => {
  const plan = await StudyPlan.findOne({ userId: req.user._id, isActive: true })
    .sort({ createdAt: -1 });
  res.json(plan || null);
};

// ── GET /api/study/plans ─────────────────────────────────────
exports.getAllPlans = async (req, res) => {
  const plans = await StudyPlan.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .limit(10);
  res.json(plans);
};
