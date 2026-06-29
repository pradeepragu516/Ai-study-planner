const mongoose = require('mongoose');

const noteSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    filename: String,
    originalContent: {
      type: String,
      required: true,
      maxlength: 50000,
    },
    summary: {
      type: String,
      required: true,
    },
    keyPoints: [String],
    keywords: [String],
    subject: String,
    sourceType: {
      type: String,
      enum: ['text', 'pdf'],
      default: 'text',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Note', noteSchema);
