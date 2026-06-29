const express = require('express');
const { body } = require('express-validator');
const { generateQuiz, submitQuiz, getHistory } = require('../controllers/quizController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.post(
  '/generate',
  [
    body('topic').trim().notEmpty().withMessage('Topic is required'),
    body('subject').trim().notEmpty().withMessage('Subject is required'),
    body('difficulty').optional().isIn(['easy', 'medium', 'hard']),
    body('count').optional().isInt({ min: 1, max: 20 }),
  ],
  validate,
  generateQuiz
);

router.post(
  '/submit',
  [
    body('quizId').notEmpty().withMessage('Quiz ID is required'),
    body('answers').isArray().withMessage('Answers must be an array'),
  ],
  validate,
  submitQuiz
);

router.get('/history', getHistory);

module.exports = router;
