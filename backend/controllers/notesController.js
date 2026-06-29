const pdfParse = require('pdf-parse');
const Note = require('../models/Note');
const { summarizeNotes } = require('../services/aiService');
const logger = require('../utils/logger');

// ── POST /api/notes/summarize ─────────────────────────────────
exports.summarize = async (req, res) => {
  const { text, base64Pdf, filename } = req.body;

  let rawText = '';
  let sourceType = 'text';

  if (base64Pdf) {
    // Decode base64 PDF and extract text
    const pdfBuffer = Buffer.from(base64Pdf, 'base64');
    const parsed = await pdfParse(pdfBuffer);
    rawText = parsed.text;
    sourceType = 'pdf';
    logger.info(`PDF parsed: ${filename} — ${rawText.length} chars`);
  } else if (text) {
    rawText = text;
  } else {
    return res.status(400).json({ message: 'Provide either text or base64Pdf' });
  }

  if (rawText.trim().length < 50) {
    return res.status(400).json({ message: 'Content too short to summarize (min 50 chars)' });
  }

  const { summary, keyPoints, keywords } = await summarizeNotes(rawText);

  const note = await Note.create({
    userId: req.user._id,
    filename: filename || undefined,
    originalContent: rawText.substring(0, 50000),
    summary,
    keyPoints,
    keywords,
    sourceType,
  });

  logger.info(`Note created: ${note._id}`);
  res.status(201).json(note);
};

// ── GET /api/notes ────────────────────────────────────────────
exports.getNotes = async (req, res) => {
  const notes = await Note.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .select('-originalContent')
    .limit(50);
  res.json(notes);
};

// ── GET /api/notes/:id ────────────────────────────────────────
exports.getNoteById = async (req, res) => {
  const note = await Note.findOne({ _id: req.params.id, userId: req.user._id });
  if (!note) return res.status(404).json({ message: 'Note not found' });
  res.json(note);
};

// ── DELETE /api/notes/:id ─────────────────────────────────────
exports.deleteNote = async (req, res) => {
  const note = await Note.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!note) return res.status(404).json({ message: 'Note not found' });
  res.json({ message: 'Note deleted successfully' });
};
