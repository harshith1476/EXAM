import { Router } from 'express';
import { z } from 'zod';
import { Exam } from '../models/Exam.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();
router.use(requireAdmin);

const sectionWindowSchema = z.object({
  section: z.string().trim().min(1).transform((s) => s.toUpperCase()),
  startTime: z.string().datetime(),
  endTime: z.string().datetime(),
  isAvailable: z.boolean(),
});

const examUpdateSchema = z.object({
  title: z.string().trim().min(1).max(150),
  questionCount: z.coerce.number().int().min(1).max(200),
  marksPerQuestion: z.coerce.number().min(0.25).max(100),
  timePerQuestionSec: z.coerce.number().int().min(5).max(600),
  violationLimit: z.coerce.number().int().min(1).max(20),
  requireSafeExamBrowser: z.boolean(),
  sectionWindows: z.array(sectionWindowSchema),
});

router.get('/', async (_req, res) => {
  let exam = await Exam.findOne();
  if (!exam) {
    exam = await Exam.create({});
  }
  res.json({ exam });
});

router.put('/', async (req, res) => {
  const parsed = examUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid exam settings', details: parsed.error.flatten() });
    return;
  }

  const exam = await Exam.findOne();
  if (!exam) {
    res.status(404).json({ error: 'Exam configuration not found' });
    return;
  }

  if (exam.isLocked) {
    res.status(409).json({
      error: 'Exam settings are locked because at least one attempt has already started.',
    });
    return;
  }

  exam.title = parsed.data.title;
  exam.questionCount = parsed.data.questionCount;
  exam.marksPerQuestion = parsed.data.marksPerQuestion;
  exam.timePerQuestionSec = parsed.data.timePerQuestionSec;
  exam.violationLimit = parsed.data.violationLimit;
  exam.requireSafeExamBrowser = parsed.data.requireSafeExamBrowser;
  exam.sectionWindows = parsed.data.sectionWindows.map((w) => ({
    section: w.section,
    startTime: new Date(w.startTime),
    endTime: new Date(w.endTime),
    isAvailable: w.isAvailable,
  }));

  await exam.save();
  res.json({ exam });
});

export default router;
