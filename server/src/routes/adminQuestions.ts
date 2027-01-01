import { Router } from 'express';
import multer from 'multer';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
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

/**
 * Parses MCQ blocks from plain text extracted from Word (.docx) or PDF (.pdf).
 * Supports format:
 *   1. Question text
 *   A) Option 1
 *   B) Option 2
 *   C) Option 3
 *   D) Option 4
 *   Answer: B
 */
function parseQuestionsFromText(
  rawText: string,
  defaultSetName: string
): Array<{
  text: string;
  options: [string, string, string, string];
  correctIndex: number;
  setName: string;
}> {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const results: Array<{
    text: string;
    options: [string, string, string, string];
    correctIndex: number;
    setName: string;
  }> = [];

  let qText = '';
  let opts: string[] = [];
  let correctIndex = -1;

  const flush = () => {
    if (qText && opts.length === 4 && correctIndex >= 0 && correctIndex <= 3) {
      results.push({
        text: qText.trim(),
        options: [opts[0].trim(), opts[1].trim(), opts[2].trim(), opts[3].trim()],
        correctIndex,
        setName: defaultSetName,
      });
    }
    qText = '';
    opts = [];
    correctIndex = -1;
  };

  for (const line of lines) {
    const ansMatch = line.match(/^(?:answer|ans|correct(?:\s*answer|\s*option)?)\s*[:\-]\s*([A-Da-d0-3])\b/i);
    if (ansMatch) {
      correctIndex = parseCorrectIndex(ansMatch[1]);
      flush();
      continue;
    }

    const optMatch = line.match(/^\(?([A-Da-d])[\)\.\:]\s+(.+)$/);
    if (optMatch && opts.length < 4) {
      opts.push(optMatch[2]);
      continue;
    }

    if (opts.length === 0) {
      const cleaned = line.replace(/^(?:Q\s*)?\d+[\)\.\:]\s*/i, '');
      qText = qText ? `${qText} ${cleaned}` : cleaned;
    }
  }
  flush();

  return results;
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

router.delete('/set/:setName', async (req, res) => {
  const setName = decodeURIComponent(req.params.setName).trim().toUpperCase();
  if (!setName) {
    res.status(400).json({ error: 'Set name is required' });
    return;
  }
  const result = await Question.deleteMany({ setName });
  res.json({ ok: true, setName, deletedCount: result.deletedCount });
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

  const defaultSetName =
    typeof req.body?.setName === 'string' && req.body.setName.trim()
      ? req.body.setName.trim().toUpperCase()
      : 'SET A';

  const ext = (req.file.originalname.split('.').pop() || '').toLowerCase();

  let validQuestions: Array<{
    text: string;
    options: [string, string, string, string];
    correctIndex: number;
    setName: string;
  }> = [];
  const errors: string[] = [];

  if (ext === 'docx' || ext === 'doc') {
    const result = await mammoth.extractRawText({ buffer: req.file.buffer });
    validQuestions = parseQuestionsFromText(result.value, defaultSetName);
  } else if (ext === 'pdf') {
    const pdfParseMod = (await import('pdf-parse')) as unknown as {
      default?: (buf: Buffer) => Promise<{ text: string }>;
      PDFParse?: new (opts: { data: Buffer }) => { getText: () => Promise<{ text: string }> };
    };
    let extractedText = '';
    if (typeof pdfParseMod.default === 'function') {
      const data = await pdfParseMod.default(req.file.buffer);
      extractedText = data.text;
    } else if (pdfParseMod.PDFParse) {
      const parser = new pdfParseMod.PDFParse({ data: req.file.buffer });
      const data = await parser.getText();
      extractedText = data.text;
    }
    validQuestions = parseQuestionsFromText(extractedText, defaultSetName);
  } else {
    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) {
      res.status(400).json({ error: 'Empty spreadsheet' });
      return;
    }

    const matrix = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheetName], {
      header: 1,
      defval: '',
    });

    const norm = (v: unknown) =>
      String(v ?? '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');

    // Auto-detect header row (handles title/merged rows above the real header)
    let headerRowIdx = 0;
    for (let i = 0; i < Math.min(matrix.length, 15); i++) {
      const cells = (matrix[i] || []).map(norm);
      const hasQuestion = cells.includes('question') || cells.includes('text');
      const hasOption = cells.includes('optiona') || cells.includes('option1') || cells.includes('a');
      if (hasQuestion && hasOption) {
        headerRowIdx = i;
        break;
      }
    }

    const headerKeys = (matrix[headerRowIdx] || []).map(norm);

    for (let i = headerRowIdx + 1; i < matrix.length; i++) {
      const rowArr = matrix[i] || [];
      if (rowArr.every((c) => String(c ?? '').trim() === '')) continue;

      const n: Record<string, string> = {};
      headerKeys.forEach((key, colIdx) => {
        if (key) {
          n[key] = String(rowArr[colIdx] ?? '').trim();
        }
      });

      const correctRaw =
        n.correctanswer || n.correctoption || n.correctindex || n.correct || n.answer || n.ans || '';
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
        errors.push(`Row ${i + 1}: invalid question or options`);
      } else {
        validQuestions.push(parsed.data);
      }
    }
  }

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
