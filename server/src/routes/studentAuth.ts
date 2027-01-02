import { Router } from 'express';
import bcrypt from 'bcrypt';
import crypto from 'node:crypto';
import { z } from 'zod';
import { Roster } from '../models/Roster.js';
import { Section } from '../models/Section.js';
import { Student } from '../models/Student.js';
import {
  type AuthenticatedRequest,
  cookieOptions,
  requireStudent,
  signToken,
  STUDENT_COOKIE,
} from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/security.js';

const router = Router();

const registerSchema = z.object({
  regNo: z.string().trim().min(2).max(50),
  name: z.string().trim().min(2).max(100),
  section: z
    .string()
    .trim()
    .regex(/^\d+$/, 'Section must contain digits only (e.g. 9)'),
  password: z.string().min(6).max(100),
});

const loginSchema = z.object({
  regNo: z.string().trim().min(1),
  password: z.string().min(1),
});

router.post('/register', authRateLimiter, async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid registration details', details: parsed.error.flatten() });
    return;
  }

  const regNo = parsed.data.regNo.toUpperCase();
  const section = parsed.data.section.toUpperCase();
  const { name, password } = parsed.data;

  await Section.updateOne({ name: section }, { $setOnInsert: { name: section } }, { upsert: true });
  await Roster.updateOne(
    { regNo },
    { $setOnInsert: { regNo, name, section } },
    { upsert: true }
  );

  const existing = await Student.findOne({ regNo }).lean();
  if (existing) {
    res.status(409).json({ error: 'Student is already registered' });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const sessionId = crypto.randomUUID();

  const student = await Student.create({
    regNo,
    name,
    section,
    passwordHash,
    activeSessionId: sessionId,
  });

  const token = signToken({ sub: String(student._id), role: 'student', sessionId });
  res.cookie(STUDENT_COOKIE, token, cookieOptions());
  res.status(201).json({
    token,
    student: {
      id: student._id,
      regNo: student.regNo,
      name: student.name,
      section: student.section,
    },
  });
});

router.post('/login', authRateLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid registration number or password' });
    return;
  }

  const regNo = parsed.data.regNo.toUpperCase();
  const { password } = parsed.data;

  const student = await Student.findOne({ regNo });
  if (!student) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const valid = await bcrypt.compare(password, student.passwordHash);
  if (!valid) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  // Enforce single active session
  const sessionId = crypto.randomUUID();
  student.activeSessionId = sessionId;
  await student.save();

  const token = signToken({ sub: String(student._id), role: 'student', sessionId });
  res.cookie(STUDENT_COOKIE, token, cookieOptions());
  res.json({
    token,
    student: {
      id: student._id,
      regNo: student.regNo,
      name: student.name,
      section: student.section,
    },
  });
});

router.post('/logout', requireStudent, async (req: AuthenticatedRequest, res) => {
  await Student.findByIdAndUpdate(req.user!.sub, { activeSessionId: null });
  res.clearCookie(STUDENT_COOKIE, { path: '/' });
  res.json({ ok: true });
});

router.get('/me', requireStudent, async (req: AuthenticatedRequest, res) => {
  const student = await Student.findById(req.user!.sub)
    .select('regNo name section')
    .lean();
  if (!student) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  res.json({
    student: {
      id: student._id,
      regNo: student.regNo,
      name: student.name,
      section: student.section,
    },
  });
});

export default router;
