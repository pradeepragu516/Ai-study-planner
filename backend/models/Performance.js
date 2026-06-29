const mongoose = require('mongoose');

const performanceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    quizId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quiz',
    },
    topic: { type: String, required: true },
    subject: { type: String, required: true },
    totalQuestions: { type: Number, required: true },
    correctAnswers: { type: Number, required: true },
    score: { type: Number, required: true, min: 0, max: 100 },  // percentage
    weakAreas: [String],
    answers: [
      {
        questionId: mongoose.Schema.Types.ObjectId,
        selected: String,
        correct: String,
        isCorrect: Boolean,
        question: String,
      },
    ],
  },
  { timestamps: true }
);

// Index for aggregation queries
performanceSchema.index({ userId: 1, subject: 1 });
performanceSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Performance', performanceSchema);
