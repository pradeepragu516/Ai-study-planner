const Quiz = require('../models/Quiz');
const Performance = require('../models/Performance');
const { generateQuizQuestions } = require('../services/aiService');
const logger = require('../utils/logger');

// ── POST /api/quiz/generate ───────────────────────────────────
exports.generateQuiz = async (req, res) => {
  const { topic, subject, difficulty = 'medium', count = 5 } = req.body;

  logger.info(`Generating quiz: ${topic} (${subject}) — ${difficulty} — ${count} questions`);

  const questions = await generateQuizQuestions({ topic, subject, difficulty, count });

  const quiz = await Quiz.create({
    userId: req.user._id,
    topic,
    subject,
    difficulty,
    questions,
  });

  logger.info(`Quiz created: ${quiz._id}`);
  res.status(201).json(quiz);
};

// ── POST /api/quiz/submit ─────────────────────────────────────
exports.submitQuiz = async (req, res) => {
  const { quizId, answers } = req.body;
  // answers: [{ questionId: string, selected: 'A'|'B'|'C'|'D' }]

  const quiz = await Quiz.findOne({ _id: quizId, userId: req.user._id });
  if (!quiz) return res.status(404).json({ message: 'Quiz not found' });

  // Grade answers
  let correctCount = 0;
  const details = quiz.questions.map((q, i) => {
    const userAnswer = answers.find((a) => String(a.questionId) === String(q._id || i));
    const selected = userAnswer?.selected ?? '';
    const isCorrect = selected === q.correctOption;
    if (isCorrect) correctCount++;
    return {
      question: q.question,
      selected,
      correct: q.correctOption,
      isCorrect,
    };
  });

  const score = Math.round((correctCount / quiz.questions.length) * 100);
  const weakAreas = details
    .filter((d) => !d.isCorrect)
    .map((d) => d.question.substring(0, 80))
    .slice(0, 5);

  // Save performance record
  const perf = await Performance.create({
    userId: req.user._id,
    quizId: quiz._id,
    topic: quiz.topic,
    subject: quiz.subject,
    totalQuestions: quiz.questions.length,
    correctAnswers: correctCount,
    score,
    weakAreas,
    answers: details.map((d, i) => ({
      questionId: quiz.questions[i]._id,
      selected: d.selected,
      correct: d.correct,
      isCorrect: d.isCorrect,
      question: d.question,
    })),
  });

  // Increment quiz attempt count
  await Quiz.findByIdAndUpdate(quizId, { $inc: { attemptCount: 1 } });

  logger.info(`Quiz submitted: ${quizId} — score ${score}%`);
  res.json({
    quizId,
    topic: quiz.topic,
    subject: quiz.subject,
    totalQuestions: quiz.questions.length,
    correctAnswers: correctCount,
    score,
    weakAreas,
    details,
    performanceId: perf._id,
  });
};

// ── GET /api/quiz/history ─────────────────────────────────────
exports.getHistory = async (req, res) => {
  const quizzes = await Quiz.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .select('-questions')
    .limit(20);
  res.json(quizzes);
};
