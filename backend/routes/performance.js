const express = require('express');
const {
  getSummary,
  getWeakTopics,
  getAISuggestions,
  getHistory,
} = require('../controllers/performanceController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/', getSummary);
router.get('/weak-topics', getWeakTopics);
router.get('/suggestions', getAISuggestions);
router.get('/history', getHistory);

module.exports = router;
