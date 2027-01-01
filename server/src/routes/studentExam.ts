import { Router } from 'express';
import { z } from 'zod';
import { type AuthenticatedRequest, requireStudent } from '../middleware/auth.js';
import { Student } from '../models/Student.js';
import { Exam } from '../models/Exam.js';
import { Question } from '../models/Question.js';
import { Attempt } from '../models/Attempt.js';
import { Violation } from '../models/Violation.js';
import {
  finalizeAttempt,
  formatCurrentQuestionPayload,
  GRACE_MS,
  shuffleArray,
  syncAttemptProgress,
} from '../services/examEngine.js';

const router = Router();
router.use(requireStudent);

function checkSafeExamBrowser(req: AuthenticatedRequest, requireSeb: boolean): boolean {
  if (!requireSeb) return true;
  const ua = (req.headers['user-agent'] || '').toLowerCase();
  const sebHeader = req.headers['x-safeexambrowser-configkeyhash'] || req.headers['x-safeexambrowser-requesthash'];
  return ua.includes('seb') || Boolean(sebHeader);
}

router.get('/status', async (req: AuthenticatedRequest, res) => {
  const student = await Student.findById(req.user!.sub).lean();
  if (!student) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const exam = await Exam.findOne().lean();
  if (!exam) {
    res.json({ exam: null, attempt: null });
    return;
  }

  const window = exam.sectionWindows.find((w) => w.section === student.section) || null;
  const targetSet = window?.setName || 'SET A';
  const [attempt, allAttempts] = await Promise.all([
    Attempt.findOne({ examId: exam._id, studentId: student._id, setName: targetSet })
      .select('status score correctCount wrongCount unansweredCount submitType startedAt submittedAt violationCount setName')
      .lean(),
    Attempt.find({ examId: exam._id, studentId: student._id })
      .sort({ createdAt: -1 })
      .select('status score correctCount wrongCount unansweredCount submitType startedAt submittedAt violationCount setName')
      .lean(),
  ]);

  res.json({
    serverTime: new Date().toISOString(),
    exam: {
      id: exam._id,
      title: exam.title,
      questionCount: exam.questionCount,
      marksPerQuestion: exam.marksPerQuestion,
      timePerQuestionSec: exam.timePerQuestionSec,
      violationLimit: exam.violationLimit,
      requireSafeExamBrowser: exam.requireSafeExamBrowser,
      window,
    },
    attempt,
    attempts: allAttempts,
  });
});

router.post('/start', async (req: AuthenticatedRequest, res) => {
  const student = await Student.findById(req.user!.sub);
  if (!student) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const exam = await Exam.findOne();
  if (!exam) {
    res.status(404).json({ error: 'Exam not configured' });
    return;
  }

  if (!checkSafeExamBrowser(req, exam.requireSafeExamBrowser)) {
    res.status(403).json({ error: 'Safe Exam Browser is required for this assessment' });
    return;
  }

  const window = exam.sectionWindows.find((w) => w.section === student.section);
  const now = new Date();
  if (!window || !window.isAvailable || now < window.startTime || now > window.endTime) {
    res.status(403).json({ error: 'Exam is not currently open for your section' });
    return;
  }

  const targetSet = window.setName || 'SET A';
  let attempt = await Attempt.findOne({ examId: exam._id, studentId: student._id, setName: targetSet });
  if (attempt) {
    if (attempt.status === 'submitted') {
      res.status(409).json({ error: 'You have already submitted this assessment' });
      return;
    }
    const synced = await syncAttemptProgress(attempt, exam);
    if (synced.status === 'submitted') {
      res.json({ status: 'submitted', score: synced.score });
      return;
    }
    res.json(formatCurrentQuestionPayload(synced, exam));
    return;
  }

  const allQuestions = await Question.find({ setName: targetSet }).lean();
  if (allQuestions.length < exam.questionCount) {
    res.status(400).json({ error: `Not enough questions in ${targetSet}` });
    return;
  }

  const selected = shuffleArray(allQuestions).slice(0, exam.questionCount);
  const firstDeadline = new Date(now.getTime() + exam.timePerQuestionSec * 1000);

  const items = selected.map((q, idx) => ({
    questionId: q._id,
    questionText: q.text,
    options: q.options,
    correctIndex: q.correctIndex,
    optionOrder: shuffleArray([0, 1, 2, 3]) as [number, number, number, number],
    selectedOption: null,
    deadline: idx === 0 ? firstDeadline : null,
    answeredAt: null,
  }));

  try {
    attempt = await Attempt.create({
      examId: exam._id,
      studentId: student._id,
      regNo: student.regNo,
      studentName: student.name,
      section: student.section,
      setName: targetSet,
      items,
      currentIndex: 0,
      status: 'in_progress',
      startedAt: now,
    });
  } catch (err: unknown) {
    const mongoErr = err as { code?: number };
    if (mongoErr.code === 11000) {
      attempt = await Attempt.findOne({ examId: exam._id, studentId: student._id, setName: targetSet });
      if (!attempt) {
        res.status(500).json({ error: 'Failed to initialize attempt' });
        return;
      }
      if (attempt.status === 'submitted') {
        res.status(409).json({ error: 'You have already submitted this assessment' });
        return;
      }
      const synced = await syncAttemptProgress(attempt, exam);
      if (synced.status === 'submitted') {
        res.json({ status: 'submitted', score: synced.score });
        return;
      }
      res.json(formatCurrentQuestionPayload(synced, exam));
      return;
    }
    throw err;
  }

  if (!exam.isLocked) {
    exam.isLocked = true;
    await exam.save();
  }

  res.status(201).json(formatCurrentQuestionPayload(attempt, exam));
});

router.get('/current', async (req: AuthenticatedRequest, res) => {
  const exam = await Exam.findOne();
  if (!exam) {
    res.status(404).json({ error: 'Exam not found' });
    return;
  }

  let attempt = await Attempt.findOne({
    examId: exam._id,
    studentId: req.user!.sub,
    status: 'in_progress',
  });
  if (!attempt) {
    attempt = await Attempt.findOne({ examId: exam._id, studentId: req.user!.sub }).sort({ createdAt: -1 });
  }
  if (!attempt) {
    res.status(404).json({ error: 'No active attempt' });
    return;
  }

  const synced = await syncAttemptProgress(attempt, exam);
  if (synced.status === 'submitted') {
    res.json({ status: 'submitted', score: synced.score });
    return;
  }

  res.json(formatCurrentQuestionPayload(synced, exam));
});

const answerSchema = z.object({
  questionIndex: z.number().int().min(0),
  displayOptionIndex: z.number().int().min(0).max(3),
});

router.post('/answer', async (req: AuthenticatedRequest, res) => {
  const parsed = answerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid answer payload' });
    return;
  }

  const exam = await Exam.findOne();
  if (!exam) {
    res.status(404).json({ error: 'Exam not found' });
    return;
  }

  const attempt = await Attempt.findOne({
    examId: exam._id,
    studentId: req.user!.sub,
    status: 'in_progress',
  });
  if (!attempt) {
    res.status(409).json({ error: 'Attempt is not active' });
    return;
  }

  const { questionIndex, displayOptionIndex } = parsed.data;
  if (questionIndex !== attempt.currentIndex) {
    res.status(409).json({ error: 'Question index mismatch (stale or replayed request)' });
    return;
  }

  const item = attempt.items[questionIndex];
  if (!item || !item.deadline) {
    res.status(400).json({ error: 'Invalid question state' });
    return;
  }

  const now = new Date();
  const minAllowedDeadline = new Date(now.getTime() - GRACE_MS);
  const originalOptionIndex = item.optionOrder[displayOptionIndex];

  const updated = await Attempt.findOneAndUpdate(
    {
      _id: attempt._id,
      status: 'in_progress',
      currentIndex: questionIndex,
      [`items.${questionIndex}.deadline`]: { $gte: minAllowedDeadline },
    },
    {
      $set: {
        [`items.${questionIndex}.selectedOption`]: originalOptionIndex,
        [`items.${questionIndex}.answeredAt`]: now,
      },
    },
    { new: true }
  );

  if (!updated) {
    res.status(409).json({ error: 'Answer rejected: deadline passed or question already advanced' });
    return;
  }

  res.json({ ok: true, savedAt: now.toISOString() });
});

const nextSchema = z.object({
  questionIndex: z.number().int().min(0),
});

router.post('/next', async (req: AuthenticatedRequest, res) => {
  const parsed = nextSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request' });
    return;
  }

  const exam = await Exam.findOne();
  if (!exam) {
    res.status(404).json({ error: 'Exam not found' });
    return;
  }

  const attempt = await Attempt.findOne({
    examId: exam._id,
    studentId: req.user!.sub,
    status: 'in_progress',
  });
  if (!attempt) {
    res.status(409).json({ error: 'Attempt is not active' });
    return;
  }

  const { questionIndex } = parsed.data;
  if (questionIndex !== attempt.currentIndex) {
    res.status(409).json({ error: 'Question already advanced' });
    return;
  }

  const nextIndex = questionIndex + 1;
  if (nextIndex >= attempt.items.length) {
    res.status(400).json({ error: 'Already on last question; please submit' });
    return;
  }

  const now = new Date();
  const nextDeadline = new Date(now.getTime() + exam.timePerQuestionSec * 1000);

  const updated = await Attempt.findOneAndUpdate(
    {
      _id: attempt._id,
      status: 'in_progress',
      currentIndex: questionIndex,
    },
    {
      $set: {
        currentIndex: nextIndex,
        [`items.${nextIndex}.deadline`]: nextDeadline,
      },
    },
    { new: true }
  );

  if (!updated) {
    res.status(409).json({ error: 'Failed to advance question' });
    return;
  }

  res.json(formatCurrentQuestionPayload(updated, exam));
});

router.post('/submit', async (req: AuthenticatedRequest, res) => {
  const exam = await Exam.findOne();
  if (!exam) {
    res.status(404).json({ error: 'Exam not found' });
    return;
  }

  const attempt = await Attempt.findOne({
    examId: exam._id,
    studentId: req.user!.sub,
    status: 'in_progress',
  });
  if (!attempt) {
    res.status(404).json({ error: 'Active attempt not found' });
    return;
  }

  const finalized = await finalizeAttempt(attempt, exam, 'manual');
  res.json({
    status: 'submitted',
    score: finalized.score,
    totalMarks: Number((exam.questionCount * exam.marksPerQuestion).toFixed(2)),
  });
});

const violationSchema = z.object({
  type: z.enum(['tab_switch', 'window_blur', 'fullscreen_exit', 'devtools_hint', 'other']),
  details: z.string().max(200).optional(),
});

router.post('/violation', async (req: AuthenticatedRequest, res) => {
  const parsed = violationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid violation payload' });
    return;
  }

  const exam = await Exam.findOne();
  if (!exam) {
    res.status(404).json({ error: 'Exam not found' });
    return;
  }

  const attempt = await Attempt.findOneAndUpdate(
    { examId: exam._id, studentId: req.user!.sub, status: 'in_progress' },
    { $inc: { violationCount: 1 } },
    { new: true }
  );

  if (!attempt) {
    res.status(409).json({ error: 'No active attempt' });
    return;
  }

  await Violation.create({
    attemptId: attempt._id,
    examId: exam._id,
    studentId: attempt.studentId,
    regNo: attempt.regNo,
    section: attempt.section,
    type: parsed.data.type,
    details: parsed.data.details,
  });

  if (attempt.violationCount >= exam.violationLimit) {
    const finalized = await finalizeAttempt(attempt, exam, 'violation');
    res.json({
      violationCount: finalized.violationCount,
      violationLimit: exam.violationLimit,
      autoSubmitted: true,
      score: finalized.score,
    });
    return;
  }

  res.json({
    violationCount: attempt.violationCount,
    violationLimit: exam.violationLimit,
    autoSubmitted: false,
  });
});

export default router;
