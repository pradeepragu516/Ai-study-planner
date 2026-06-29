const express = require('express');
const { body } = require('express-validator');
const { register, login, getMe, updateProfile } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.post(
  '/register',
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be 6+ characters'),
    body('subjects').isArray().withMessage('Subjects must be an array'),
    body('studyHoursPerDay').optional().isFloat({ min: 1, max: 16 }),
  ],
  validate,
  register
);

router.post(
  '/login',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty(),
  ],
  validate,
  login
);

router.get('/me', protect, getMe);

router.patch(
  '/profile',
  protect,
  [
    body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
    body('subjects').optional().isArray().withMessage('Subjects must be an array'),
    body('studyHoursPerDay').optional().isFloat({ min: 1, max: 16 }),
  ],
  validate,
  updateProfile
);

module.exports = router;
