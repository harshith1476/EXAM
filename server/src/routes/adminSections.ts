import { Router } from 'express';
import { z } from 'zod';
import { Section } from '../models/Section.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();
router.use(requireAdmin);

const sectionSchema = z.object({
  name: z
    .string()
    .trim()
    .regex(/^\d+$/, 'Section name must contain digits only (e.g. 9)'),
});

router.get('/', async (_req, res) => {
  const sections = await Section.find().sort({ name: 1 }).lean();
  res.json({ sections });
});

router.post('/', async (req, res) => {
  const parsed = sectionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid section name' });
    return;
  }
  const name = parsed.data.name.toUpperCase();
  const existing = await Section.findOne({ name }).lean();
  if (existing) {
    res.status(409).json({ error: 'Section already exists' });
    return;
  }
  const section = await Section.create({ name });
  res.status(201).json({ section });
});

router.delete('/:id', async (req, res) => {
  const deleted = await Section.findByIdAndDelete(req.params.id);
  if (!deleted) {
    res.status(404).json({ error: 'Section not found' });
    return;
  }
  res.json({ ok: true });
});

export default router;
