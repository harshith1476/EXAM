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
  const sebHeader =
    req.headers['x-safeexambrowser-configkeyhash'] || req.headers['x-safeexambrowser-requesthash'];
  return ua.includes('seb') || Boolean(sebHeader);
}

// Return ALL published exams for the student's section along with attempt state
router.get('/status', async (req: AuthenticatedRequest, res) => {
  const student = await Student.findById(req.user!.sub).lean();
  if (!student) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const now = new Date();
  const [exams, attempts] = await Promise.all([
    Exam.find().sort({ createdAt: -1 }).lean(),
    Attempt.find({ studentId: student._id })
      .sort({ createdAt: -1 })
      .select(
        'examId status score correctCount wrongCount unansweredCount submitType startedAt submittedAt violationCount setName'
      )
      .lean(),
  ]);

  const attemptByExam = new Map<string, (typeof attempts)[number]>();
  for (const a of attempts) {
    const key = String(a.examId);
    if (!attemptByExam.has(key)) {
      attemptByExam.set(key, a);
    }
  }

  const examList = exams.map((exam) => {
    const window = exam.sectionWindows.find((w) => w.section === student.section) || null;
    const attempt = attemptByExam.get(String(exam._id)) || null;

    let availabilityState: 'open' | 'upcoming' | 'expired' | 'unavailable' | 'unscheduled' =
      'unscheduled';
    if (window) {
      if (!window.isAvailable) {
        availabilityState = 'unavailable';
      } else if (now < new Date(window.startTime)) {
        availabilityState = 'upcoming';
      } else if (now > new Date(window.endTime)) {
        availabilityState = 'expired';
      } else {
        availabilityState = 'open';
      }
    }

    const allWindowsClosed =
      exam.sectionWindows.length > 0 &&
      exam.sectionWindows.every((w) => now > new Date(w.endTime));

    return {
      id: exam._id,
      title: exam.title,
      questionCount: exam.questionCount,
      marksPerQuestion: exam.marksPerQuestion,
      timePerQuestionSec: exam.timePerQuestionSec,
      violationLimit: exam.violationLimit,
      requireSafeExamBrowser: exam.requireSafeExamBrowser,
      createdAt: exam.createdAt,
      window,
      availabilityState,
      canReview: Boolean(attempt?.status === 'submitted' && allWindowsClosed),
      attempt,
    };
  });

  const activeAttempt = attempts.find((a) => a.status === 'in_progress') || null;

  res.json({
    serverTime: now.toISOString(),
    exams: examList,
    exam: examList[0] || null,
    attempt: activeAttempt || examList[0]?.attempt || null,
    attempts,
  });
});

router.post('/start', async (req: AuthenticatedRequest, res) => {
  const student = await Student.findById(req.user!.sub);
  if (!student) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const requestedExamId =
    typeof req.body?.examId === 'string' && req.body.examId.trim()
      ? req.body.examId.trim()
      : null;

  const exam = requestedExamId
    ? await Exam.findById(requestedExamId)
    : await Exam.findOne().sort({ createdAt: -1 });

  if (!exam) {
    res.status(404).json({ error: 'Exam not found' });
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
  // Enforce only ONE attempt per registration number for each exam
  let attempt = await Attempt.findOne({
    examId: exam._id,
    regNo: student.regNo,
  });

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
    res.json({ ...formatCurrentQuestionPayload(synced, exam), examId: exam._id });
    return;
  }

  const allQuestions = await Question.find({ setName: targetSet }).lean();
  if (allQuestions.length < exam.questionCount) {
    res.status(400).json({
      error: `Not enough questions in ${targetSet} (${allQuestions.length} found, ${exam.questionCount} required)`,
    });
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
      attempt = await Attempt.findOne({
        examId: exam._id,
        studentId: student._id,
        setName: targetSet,
      });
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
      res.json({ ...formatCurrentQuestionPayload(synced, exam), examId: exam._id });
      return;
    }
    throw err;
  }

  if (!exam.isLocked) {
    exam.isLocked = true;
    await exam.save();
  }

  res.status(201).json({ ...formatCurrentQuestionPayload(attempt, exam), examId: exam._id });
});

router.get('/current', async (req: AuthenticatedRequest, res) => {
  let attempt = await Attempt.findOne({
    studentId: req.user!.sub,
    status: 'in_progress',
  }).sort({ createdAt: -1 });

  if (!attempt) {
    attempt = await Attempt.findOne({ studentId: req.user!.sub }).sort({ createdAt: -1 });
  }
  if (!attempt) {
    res.status(404).json({ error: 'No active attempt' });
    return;
  }

  const exam = await Exam.findById(attempt.examId);
  if (!exam) {
    res.status(404).json({ error: 'Exam not found' });
    return;
  }

  const synced = await syncAttemptProgress(attempt, exam);
  if (synced.status === 'submitted') {
    res.json({ status: 'submitted', score: synced.score });
    return;
  }

  res.json({ ...formatCurrentQuestionPayload(synced, exam), examId: exam._id });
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

  const attempt = await Attempt.findOne({
    studentId: req.user!.sub,
    status: 'in_progress',
  }).sort({ createdAt: -1 });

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

  const attempt = await Attempt.findOne({
    studentId: req.user!.sub,
    status: 'in_progress',
  }).sort({ createdAt: -1 });

  if (!attempt) {
    res.status(409).json({ error: 'Attempt is not active' });
    return;
  }

  const exam = await Exam.findById(attempt.examId);
  if (!exam) {
    res.status(404).json({ error: 'Exam not found' });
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

  res.json({ ...formatCurrentQuestionPayload(updated, exam), examId: exam._id });
});

router.post('/submit', async (req: AuthenticatedRequest, res) => {
  const attempt = await Attempt.findOne({
    studentId: req.user!.sub,
    status: 'in_progress',
  }).sort({ createdAt: -1 });

  if (!attempt) {
    res.status(404).json({ error: 'Active attempt not found' });
    return;
  }

  const exam = await Exam.findById(attempt.examId);
  if (!exam) {
    res.status(404).json({ error: 'Exam not found' });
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

  const attempt = await Attempt.findOneAndUpdate(
    { studentId: req.user!.sub, status: 'in_progress' },
    { $inc: { violationCount: 1 } },
    { new: true, sort: { createdAt: -1 } }
  );

  if (!attempt) {
    res.status(409).json({ error: 'No active attempt' });
    return;
  }

  const exam = await Exam.findById(attempt.examId);
  if (!exam) {
    res.status(404).json({ error: 'Exam not found' });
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

// Answer Review: only available AFTER all section windows for the exam have closed
router.get('/:examId/review', async (req: AuthenticatedRequest, res) => {
  const exam = await Exam.findById(req.params.examId).lean();
  if (!exam) {
    res.status(404).json({ error: 'Exam not found' });
    return;
  }

  const now = new Date();
  const allWindowsClosed =
    exam.sectionWindows.length > 0 &&
    exam.sectionWindows.every((w) => now > new Date(w.endTime));

  if (!allWindowsClosed) {
    res.status(403).json({
      error: 'Answer review is locked until the exam window closes for all students.',
    });
    return;
  }

  const attempt = await Attempt.findOne({
    examId: exam._id,
    studentId: req.user!.sub,
    status: 'submitted',
  })
    .sort({ submittedAt: -1 })
    .lean();

  if (!attempt) {
    res.status(404).json({ error: 'No submitted attempt found for this exam.' });
    return;
  }

  const items = attempt.items.map((item, idx) => {
    const isAnswered = item.selectedOption !== null && item.selectedOption !== undefined;
    const isCorrect = isAnswered && item.selectedOption === item.correctIndex;
    return {
      number: idx + 1,
      questionText: item.questionText,
      options: item.options,
      selectedOption: isAnswered ? item.selectedOption : null,
      correctIndex: item.correctIndex,
      isCorrect,
    };
  });

  res.json({
    examTitle: exam.title,
    score: attempt.score,
    totalMarks: Number((exam.questionCount * exam.marksPerQuestion).toFixed(2)),
    correctCount: attempt.correctCount,
    wrongCount: attempt.wrongCount,
    violationCount: attempt.violationCount,
    violationLimit: exam.violationLimit,
    resultType:
      attempt.submitType === 'violation' || attempt.violationCount >= exam.violationLimit
        ? 'Malpractice'
        : 'Success',
    items,
  });
});

export default router;
