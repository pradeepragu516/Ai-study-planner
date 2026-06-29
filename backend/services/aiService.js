const Groq = require('groq-sdk');
const logger = require('../utils/logger');

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const MODEL = process.env.GROQ_MODEL || 'llama3-8b-8192';

/**
 * Core helper — calls Groq and returns the response text.
 * @param {string} systemPrompt
 * @param {string} userPrompt
 * @param {number} maxTokens
 */
async function callGroq(systemPrompt, userPrompt, maxTokens = 2000) {
  const completion = await groq.chat.completions.create({
    model: MODEL,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    max_tokens: maxTokens,
    temperature: 0.7,
  });
  return completion.choices[0]?.message?.content ?? '';
}

/**
 * Safe JSON parse — returns null if AI response cannot be parsed.
 */
function safeParseJSON(text) {
  // Strip markdown code fences if present
  const cleaned = text.replace(/```json\n?/gi, '').replace(/```\n?/gi, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    // Try to extract JSON object/array from a wider text block
    const match = cleaned.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
    if (match) {
      try { return JSON.parse(match[1]); } catch { /* ignore */ }
    }
    logger.warn('AI JSON parse failed. Raw response:\n' + text.substring(0, 400));
    return null;
  }
}

// ─────────────────────────────────────────────────────────────────
//  1. STUDY PLAN GENERATION
// ─────────────────────────────────────────────────────────────────
/**
 * Generates a day-by-day study schedule.
 * @param {{ subjects: string[], examDate: string, hoursPerDay: number, goal?: string }} params
 * @returns {Array<{ date: string, day: string, sessions: Array<{subject, duration, topics}> }>}
 */
async function generateStudyPlan({ subjects, examDate, hoursPerDay, goal }) {
  const today = new Date().toISOString().split('T')[0];
  const daysLeft = Math.max(
    1,
    Math.ceil((new Date(examDate) - new Date(today)) / (1000 * 60 * 60 * 24))
  );
  const planDays = Math.min(daysLeft, 14); // generate max 14-day plan

  const systemPrompt = `You are an expert academic study planner AI. 
You create structured, realistic study timetables in valid JSON only.
Never include any text outside the JSON array.`;

  const userPrompt = `Create a ${planDays}-day study plan.

Student details:
- Subjects: ${subjects.join(', ')}
- Exam date: ${examDate}
- Available study hours per day: ${hoursPerDay}
- Goal: ${goal || 'Perform well in the exam'}
- Start date: ${today}

Return ONLY a JSON array with this exact structure:
[
  {
    "date": "YYYY-MM-DD",
    "day": "Monday",
    "sessions": [
      {
        "subject": "Mathematics",
        "duration": 2,
        "topics": ["Algebra", "Quadratic Equations"]
      }
    ]
  }
]

Rules:
- Distribute subjects evenly based on exam proximity
- Total session hours per day must equal ${hoursPerDay}
- Include 2-4 specific topics per session
- Vary subjects across days for optimal retention
- Prioritize subjects equally unless it's close to exam date`;

  const raw = await callGroq(systemPrompt, userPrompt, 3000);
  const schedule = safeParseJSON(raw);

  if (!Array.isArray(schedule)) {
    logger.error('Study plan AI returned invalid format');
    throw new Error('AI could not generate a valid study plan. Please try again.');
  }
  return schedule;
}

// ─────────────────────────────────────────────────────────────────
//  2. NOTES SUMMARIZATION
// ─────────────────────────────────────────────────────────────────
/**
 * Summarizes input text into summary + key points + keywords.
 * @param {string} text
 * @returns {{ summary: string, keyPoints: string[], keywords: string[] }}
 */
async function summarizeNotes(text) {
  const systemPrompt = `You are an expert academic tutor and summarizer.
You produce clear, concise, student-friendly summaries.
Always respond with valid JSON only — no markdown, no explanations outside JSON.`;

  const userPrompt = `Analyze and summarize the following academic text.

TEXT:
"""
${text.substring(0, 8000)}
"""

Return ONLY this JSON structure:
{
  "summary": "A comprehensive 3-5 sentence summary of the key concepts",
  "keyPoints": [
    "Key point 1",
    "Key point 2",
    "Key point 3",
    "Key point 4",
    "Key point 5"
  ],
  "keywords": ["keyword1", "keyword2", "keyword3", "keyword4", "keyword5", "keyword6"]
}

Rules:
- Summary should capture the most important concepts
- Key points should be actionable and memorable
- Keywords should be technical terms a student must remember`;

  const raw = await callGroq(systemPrompt, userPrompt, 1500);
  const result = safeParseJSON(raw);

  if (!result || !result.summary) {
    throw new Error('AI could not generate summary. Please try again.');
  }
  return result;
}

// ─────────────────────────────────────────────────────────────────
//  3. QUIZ GENERATION
// ─────────────────────────────────────────────────────────────────
/**
 * Generates MCQ questions for a given topic.
 * @param {{ topic: string, subject: string, difficulty: string, count: number }} params
 * @returns {Array<{ question, options, correctOption, explanation }>}
 */
async function generateQuizQuestions({ topic, subject, difficulty, count = 5 }) {
  const systemPrompt = `You are an expert quiz generator for academic subjects.
You create clear, unambiguous multiple-choice questions.
Always respond with valid JSON only.`;

  const userPrompt = `Generate ${count} high-quality MCQ questions.

Topic: ${topic}
Subject: ${subject}
Difficulty: ${difficulty} (easy = recall/understanding, medium = application, hard = analysis/evaluation)

Return ONLY this JSON array:
[
  {
    "question": "Clear, specific question text?",
    "options": [
      { "label": "A", "text": "Option text" },
      { "label": "B", "text": "Option text" },
      { "label": "C", "text": "Option text" },
      { "label": "D", "text": "Option text" }
    ],
    "correctOption": "A",
    "explanation": "Brief explanation of why this answer is correct"
  }
]

Rules:
- All 4 options must be plausible (no obviously wrong answers)
- Only ONE correct answer per question
- Vary question types (definitions, applications, comparisons)
- Questions must be relevant and factually accurate
- Never repeat similar questions`;

  const raw = await callGroq(systemPrompt, userPrompt, 2500);
  const questions = safeParseJSON(raw);

  if (!Array.isArray(questions) || questions.length === 0) {
    throw new Error('AI could not generate quiz questions. Please try again.');
  }
  return questions.slice(0, count);
}

// ─────────────────────────────────────────────────────────────────
//  4. WEAK TOPIC ANALYSIS & SUGGESTIONS
// ─────────────────────────────────────────────────────────────────
/**
 * Analyses performance data and returns personalised study suggestions.
 * @param {Array<{ topic, subject, score, attempts }>} weakTopics
 * @returns {Array<{ topic, subject, priority, reason, estimatedTime, resources }>}
 */
async function analyzeWeakTopics(weakTopics) {
  if (weakTopics.length === 0) return [];

  const systemPrompt = `You are an expert academic advisor and learning coach.
You provide personalised, actionable study recommendations.
Always respond with valid JSON only.`;

  const userPrompt = `A student has the following weak areas in their quiz performance:

${JSON.stringify(weakTopics, null, 2)}

Return ONLY this JSON array with improvement suggestions:
[
  {
    "topic": "Topic name",
    "subject": "Subject name",
    "priority": "high",
    "reason": "Specific reason why this needs attention based on their score",
    "estimatedTime": 45,
    "resources": [
      "Specific chapter or resource name",
      "Practice exercise recommendation"
    ]
  }
]

Priority levels: "high" (score < 50%), "medium" (50-65%), "low" (65-75%)
estimatedTime is in minutes.
Provide concrete, actionable resources for each topic.`;

  const raw = await callGroq(systemPrompt, userPrompt, 2000);
  const suggestions = safeParseJSON(raw);
  return Array.isArray(suggestions) ? suggestions : [];
}

module.exports = {
  generateStudyPlan,
  summarizeNotes,
  generateQuizQuestions,
  analyzeWeakTopics,
};
