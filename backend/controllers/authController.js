const jwt = require('jsonwebtoken');
const User = require('../models/User');
const logger = require('../utils/logger');

const signToken = (userId) =>
  jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '30d',
  });

// ── POST /api/auth/register ───────────────────────────────────
exports.register = async (req, res) => {
  const { name, email, password, subjects, studyHoursPerDay } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    return res.status(409).json({ message: 'An account with this email already exists' });
  }

  const user = await User.create({ name, email, password, subjects, studyHoursPerDay });
  const token = signToken(user._id);

  logger.info(`New user registered: ${email}`);
  res.status(201).json({ token, user });
};

// ── POST /api/auth/login ──────────────────────────────────────
exports.login = async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  const token = signToken(user._id);

  logger.info(`User logged in: ${email}`);
  // Don't send password in response
  const { password: _, ...safeUser } = user.toJSON();
  res.json({ token, user: safeUser });
};

// ── GET /api/auth/me ──────────────────────────────────────────
exports.getMe = async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json(user);
};

// ── PATCH /api/auth/profile ────────────────────────────────────
exports.updateProfile = async (req, res) => {
  const { name, subjects, studyHoursPerDay } = req.body;

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { name, subjects, studyHoursPerDay },
    { new: true, runValidators: true }
  );

  if (!user) return res.status(404).json({ message: 'User not found' });

  const token = signToken(user._id);
  logger.info(`User profile updated: ${user.email}`);
  res.json({ token, user });
};
