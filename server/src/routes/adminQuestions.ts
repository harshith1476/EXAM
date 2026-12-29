import { Router } from 'express';
import multer from 'multer';
import * as XLSX from 'xlsx';
import { z } from 'zod';
import { Question } from '../models/Question.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();
router.use(requireAdmin);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const questionSchema = z.object({
  text: z.string().trim().min(1),
  options: z.tuple([
    z.string().trim().min(1),
    z.string().trim().min(1),
    z.string().trim().min(1),
    z.string().trim().min(1),
  ]),
  correctIndex: z.coerce.number().int().min(0).max(3),
  setName: z.string().trim().min(1).max(30).default('SET A').transform((s) => s.toUpperCase()),
});

function parseCorrectIndex(raw: string): number {
  const upper = raw.trim().toUpperCase();
  if (upper === 'A' || upper === '0') return 0;
  if (upper === 'B' || upper === '1') return 1;
  if (upper === 'C' || upper === '2') return 2;
  if (upper === 'D' || upper === '3') return 3;
  return -1;
}

router.get('/', async (req, res) => {
  const filter: Record<string, unknown> = {};
  if (typeof req.query.setName === 'string' && req.query.setName.trim()) {
    filter.setName = req.query.setName.trim().toUpperCase();
  }
  const questions = await Question.find(filter).sort({ createdAt: -1 }).lean();
  const sets = await Question.distinct('setName');
  res.json({ questions, sets });
});

router.post('/', async (req, res) => {
  const parsed = questionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid question payload', details: parsed.error.flatten() });
    return;
  }
  const question = await Question.create(parsed.data);
  res.status(201).json({ question });
});

router.put('/:id', async (req, res) => {
  const parsed = questionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid question payload' });
    return;
  }
  const question = await Question.findByIdAndUpdate(req.params.id, parsed.data, { new: true });
  if (!question) {
    res.status(404).json({ error: 'Question not found' });
    return;
  }
  res.json({ question });
});

router.delete('/:id', async (req, res) => {
  const deleted = await Question.findByIdAndDelete(req.params.id);
  if (!deleted) {
    res.status(404).json({ error: 'Question not found' });
    return;
  }
  res.json({ ok: true });
});

router.post('/upload', upload.single('file'), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No file uploaded' });
    return;
  }

  const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    res.status(400).json({ error: 'Empty spreadsheet' });
    return;
  }

  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[sheetName], {
    defval: '',
  });

  const validQuestions: Array<{
    text: string;
    options: [string, string, string, string];
    correctIndex: number;
    setName: string;
  }> = [];
  const defaultSetName =
    typeof req.body?.setName === 'string' && req.body.setName.trim()
      ? req.body.setName.trim().toUpperCase()
      : 'SET A';
  const errors: string[] = [];

  rawRows.forEach((row, idx) => {
    const n: Record<string, string> = {};
    for (const [k, v] of Object.entries(row)) {
      n[k.trim().toLowerCase().replace(/[^a-z0-9]/g, '')] = String(v ?? '').trim();
    }

    const correctRaw = n.correctindex || n.correct || n.answer || '';
    const correctIndex = parseCorrectIndex(correctRaw);
    const candidate = {
      text: n.text || n.question || '',
      options: [
        n.optiona || n.option1 || n.a || '',
        n.optionb || n.option2 || n.b || '',
        n.optionc || n.option3 || n.c || '',
        n.optiond || n.option4 || n.d || '',
      ],
      correctIndex,
      setName: n.setname || n.set || defaultSetName,
    };

    const parsed = questionSchema.safeParse(candidate);
    if (!parsed.success) {
      errors.push(`Row ${idx + 2}: invalid question or options`);
    } else {
      validQuestions.push(parsed.data);
    }
  });

  if (validQuestions.length === 0) {
    res.status(400).json({ error: 'No valid questions found', details: errors.slice(0, 10) });
    return;
  }

  await Question.insertMany(validQuestions);
  res.json({
    imported: validQuestions.length,
    skipped: errors.length,
    errors: errors.slice(0, 10),
  });
});

export default router;
