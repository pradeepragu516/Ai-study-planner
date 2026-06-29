const express = require('express');
const { body } = require('express-validator');
const { generatePlan, getLatestPlan, getAllPlans } = require('../controllers/studyController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.post(
  '/generate-plan',
  [
    body('subjects').isArray({ min: 1 }).withMessage('Subjects must be a non-empty array'),
    body('examDate').notEmpty().withMessage('Exam date is required'),
    body('hoursPerDay').isFloat({ min: 1, max: 16 }).withMessage('Hours per day must be between 1 and 16'),
  ],
  validate,
  generatePlan
);

router.get('/latest-plan', getLatestPlan);
router.get('/plans', getAllPlans);

module.exports = router;
