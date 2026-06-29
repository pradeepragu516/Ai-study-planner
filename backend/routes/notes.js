const express = require('express');
const { summarize, getNotes, getNoteById, deleteNote } = require('../controllers/notesController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.post('/summarize', summarize);
router.get('/', getNotes);
router.get('/:id', getNoteById);
router.delete('/:id', deleteNote);

module.exports = router;
