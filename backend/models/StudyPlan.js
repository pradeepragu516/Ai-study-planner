const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema({
  subject: { type: String, required: true },
  duration: { type: Number, required: true },  // hours
  topics: [String],
});

const planDaySchema = new mongoose.Schema({
  date: String,
  day: String,
  sessions: [sessionSchema],
});

const studyPlanSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    subjects: [String],
    examDate: { type: String, required: true },
    hoursPerDay: { type: Number, required: true },
    goal: String,
    schedule: [planDaySchema],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, toJSON: { virtuals: true } }
);

// Virtual: total days
studyPlanSchema.virtual('totalDays').get(function () {
  return this.schedule?.length ?? 0;
});

module.exports = mongoose.model('StudyPlan', studyPlanSchema);
