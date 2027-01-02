import { Router } from 'express';
import { z } from 'zod';
import { Exam } from '../models/Exam.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();
router.use(requireAdmin);

const sectionWindowSchema = z.object({
  section: z.string().trim().min(1).transform((s) => s.toUpperCase()),
  setName: z.string().trim().min(1).default('SET A').transform((s) => s.toUpperCase()),
  startTime: z.string().datetime(),
  endTime: z.string().datetime(),
  isAvailable: z.boolean(),
});

const examPayloadSchema = z.object({
  title: z.string().trim().min(1, 'Exam title is required').max(150),
  subjectName: z.string().trim().min(1, 'Subject is required').max(100),
  questionCount: z.coerce.number().int().min(1).max(200),
  marksPerQuestion: z.coerce.number().min(0.25).max(100),
  timePerQuestionSec: z.coerce.number().int().min(5).max(600),
  violationLimit: z.coerce.number().int().min(1).max(20),
  requireSafeExamBrowser: z.boolean(),
  sectionWindows: z.array(sectionWindowSchema),
});

function validateWindows(windows: Array<{ startTime: string; endTime: string }>): string | null {
  for (const w of windows) {
    if (new Date(w.endTime).getTime() <= new Date(w.startTime).getTime()) {
      return 'End time must be after start time for every section window.';
    }
  }
  return null;
}

// Fetch all published exams (newest first) + latest exam for compatibility
router.get('/', async (_req, res) => {
  const exams = await Exam.find().sort({ createdAt: -1 }).lean();
  res.json({ exam: exams[0] || null, exams });
});

// Fetch single exam by ID
router.get('/:id', async (req, res) => {
  const exam = await Exam.findById(req.params.id).lean();
  if (!exam) {
    res.status(404).json({ error: 'Exam not found' });
    return;
  }
  res.json({ exam });
});

// Create and publish a NEW exam record (never overwrites existing exams)
router.post('/', async (req, res) => {
  const parsed = examPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid exam settings', details: parsed.error.flatten() });
    return;
  }

  const winErr = validateWindows(parsed.data.sectionWindows);
  if (winErr) {
    res.status(400).json({ error: winErr });
    return;
  }

  const exam = await Exam.create({
    title: parsed.data.title,
    subjectName: parsed.data.subjectName,
    questionCount: parsed.data.questionCount,
    marksPerQuestion: parsed.data.marksPerQuestion,
    timePerQuestionSec: parsed.data.timePerQuestionSec,
    violationLimit: parsed.data.violationLimit,
    requireSafeExamBrowser: parsed.data.requireSafeExamBrowser,
    isLocked: false,
    sectionWindows: parsed.data.sectionWindows.map((w) => ({
      section: w.section,
      setName: w.setName || 'SET A',
      startTime: new Date(w.startTime),
      endTime: new Date(w.endTime),
      isAvailable: w.isAvailable,
    })),
  });

  res.status(201).json({ exam });
});

// Legacy PUT / also creates a new exam so saving never overwrites previous exams
router.put('/', async (req, res) => {
  const parsed = examPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid exam settings', details: parsed.error.flatten() });
    return;
  }

  const winErr = validateWindows(parsed.data.sectionWindows);
  if (winErr) {
    res.status(400).json({ error: winErr });
    return;
  }

  const exam = await Exam.create({
    title: parsed.data.title,
    subjectName: parsed.data.subjectName,
    questionCount: parsed.data.questionCount,
    marksPerQuestion: parsed.data.marksPerQuestion,
    timePerQuestionSec: parsed.data.timePerQuestionSec,
    violationLimit: parsed.data.violationLimit,
    requireSafeExamBrowser: parsed.data.requireSafeExamBrowser,
    isLocked: false,
    sectionWindows: parsed.data.sectionWindows.map((w) => ({
      section: w.section,
      setName: w.setName || 'SET A',
      startTime: new Date(w.startTime),
      endTime: new Date(w.endTime),
      isAvailable: w.isAvailable,
    })),
  });

  res.status(201).json({ exam });
});

// Update a SPECIFIC existing exam by ID
router.put('/:id', async (req, res) => {
  const parsed = examPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid exam settings', details: parsed.error.flatten() });
    return;
  }

  const winErr = validateWindows(parsed.data.sectionWindows);
  if (winErr) {
    res.status(400).json({ error: winErr });
    return;
  }

  const exam = await Exam.findById(req.params.id);
  if (!exam) {
    res.status(404).json({ error: 'Exam not found' });
    return;
  }

  exam.title = parsed.data.title;
  exam.subjectName = parsed.data.subjectName;
  exam.questionCount = parsed.data.questionCount;
  exam.marksPerQuestion = parsed.data.marksPerQuestion;
  exam.timePerQuestionSec = parsed.data.timePerQuestionSec;
  exam.violationLimit = parsed.data.violationLimit;
  exam.requireSafeExamBrowser = parsed.data.requireSafeExamBrowser;
  exam.sectionWindows = parsed.data.sectionWindows.map((w) => ({
    section: w.section,
    setName: w.setName || 'SET A',
    startTime: new Date(w.startTime),
    endTime: new Date(w.endTime),
    isAvailable: w.isAvailable,
  }));

  await exam.save();
  res.json({ exam });
});

// Delete a specific exam by ID
router.delete('/:id', async (req, res) => {
  const deleted = await Exam.findByIdAndDelete(req.params.id);
  if (!deleted) {
    res.status(404).json({ error: 'Exam not found' });
    return;
  }
  res.json({ ok: true, id: req.params.id });
});

export default router;
