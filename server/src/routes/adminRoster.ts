import { Router } from 'express';
import multer from 'multer';
import * as XLSX from 'xlsx';
import { z } from 'zod';
import { Roster } from '../models/Roster.js';
import { Section } from '../models/Section.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();
router.use(requireAdmin);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const rosterRowSchema = z.object({
  regNo: z.string().trim().min(2).max(50),
  name: z.string().trim().min(1).max(100),
  section: z.string().trim().min(1).max(30),
});

router.get('/', async (req, res) => {
  const filter: Record<string, unknown> = {};
  if (typeof req.query.section === 'string' && req.query.section.trim()) {
    filter.section = req.query.section.trim().toUpperCase();
  }
  if (typeof req.query.q === 'string' && req.query.q.trim()) {
    const q = req.query.q.trim();
    filter.$or = [
      { regNo: { $regex: q, $options: 'i' } },
      { name: { $regex: q, $options: 'i' } },
    ];
  }
  const roster = await Roster.find(filter).sort({ section: 1, regNo: 1 }).lean();
  res.json({ roster });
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

  const validRows: Array<{ regNo: string; name: string; section: string }> = [];
  const errors: string[] = [];

  rawRows.forEach((row, idx) => {
    const normalized: Record<string, string> = {};
    for (const [k, v] of Object.entries(row)) {
      normalized[k.trim().toLowerCase().replace(/[^a-z0-9]/g, '')] = String(v ?? '').trim();
    }
    const candidate = {
      regNo: normalized.regno || normalized.registrationnumber || normalized.rollno || '',
      name: normalized.name || normalized.studentname || '',
      section: normalized.section || normalized.sec || '',
    };
    const parsed = rosterRowSchema.safeParse(candidate);
    if (!parsed.success) {
      errors.push(`Row ${idx + 2}: invalid regNo, name, or section`);
    } else {
      validRows.push({
        regNo: parsed.data.regNo.toUpperCase(),
        name: parsed.data.name,
        section: parsed.data.section.toUpperCase(),
      });
    }
  });

  if (validRows.length === 0) {
    res.status(400).json({ error: 'No valid rows found', details: errors.slice(0, 10) });
    return;
  }

  const uniqueSections = [...new Set(validRows.map((r) => r.section))];
  await Promise.all(
    uniqueSections.map((name) =>
      Section.updateOne({ name }, { $setOnInsert: { name } }, { upsert: true })
    )
  );

  const ops = validRows.map((r) => ({
    updateOne: {
      filter: { regNo: r.regNo },
      update: { $set: { name: r.name, section: r.section } },
      upsert: true,
    },
  }));
  await Roster.bulkWrite(ops);

  res.json({
    imported: validRows.length,
    skipped: errors.length,
    errors: errors.slice(0, 10),
  });
});

router.delete('/:id', async (req, res) => {
  const deleted = await Roster.findByIdAndDelete(req.params.id);
  if (!deleted) {
    res.status(404).json({ error: 'Roster entry not found' });
    return;
  }
  res.json({ ok: true });
});

export default router;
