import { Router } from 'express';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { z } from 'zod';
import { type AuthenticatedRequest, requireAdmin } from '../middleware/auth.js';
import { Roster } from '../models/Roster.js';
import { Student } from '../models/Student.js';
import { Exam } from '../models/Exam.js';
import { Attempt } from '../models/Attempt.js';
import { Violation } from '../models/Violation.js';
import { AuditLog } from '../models/AuditLog.js';

const router = Router();
router.use(requireAdmin);

router.get('/', async (req, res) => {
  const section =
    typeof req.query.section === 'string' && req.query.section.trim()
      ? req.query.section.trim().toUpperCase()
      : undefined;

  const exam = await Exam.findOne().lean();
  const rosterFilter = section ? { section } : {};
  const roster = await Roster.find(rosterFilter).sort({ section: 1, regNo: 1 }).lean();

  const attemptFilter: Record<string, unknown> = exam ? { examId: exam._id } : {};
  if (section) attemptFilter.section = section;
  const attempts = await Attempt.find(attemptFilter)
    .select('regNo status currentIndex violationCount score submitType startedAt submittedAt')
    .lean();

  const attemptMap = new Map(attempts.map((a) => [a.regNo, a]));

  const rows = roster.map((r) => {
    const a = attemptMap.get(r.regNo);
    return {
      regNo: r.regNo,
      name: r.name,
      section: r.section,
      status: a ? a.status : 'not_started',
      currentIndex: a ? a.currentIndex : null,
      violationCount: a ? a.violationCount : 0,
      score: a?.status === 'submitted' ? a.score : null,
      submitType: a?.submitType ?? null,
    };
  });

  const summary = {
    total: rows.length,
    notStarted: rows.filter((r) => r.status === 'not_started').length,
    inProgress: rows.filter((r) => r.status === 'in_progress').length,
    submitted: rows.filter((r) => r.status === 'submitted').length,
    totalViolations: rows.reduce((acc, r) => acc + r.violationCount, 0),
  };

  res.json({ summary, rows });
});

const resetPasswordSchema = z.object({
  regNo: z.string().trim().min(1),
  newPassword: z.string().min(6),
  reason: z.string().trim().min(3).max(300),
});

router.post('/reset-password', async (req: AuthenticatedRequest, res) => {
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid reset-password payload' });
    return;
  }

  const regNo = parsed.data.regNo.toUpperCase();
  const student = await Student.findOne({ regNo });
  if (!student) {
    res.status(404).json({ error: 'Student not registered yet' });
    return;
  }

  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
  student.passwordHash = passwordHash;
  student.activeSessionId = null;
  await student.save();

  await AuditLog.create({
    adminId: req.user!.sub,
    action: 'reset_password',
    targetStudentId: student._id,
    targetRegNo: student.regNo,
    reason: parsed.data.reason,
  });

  res.json({ ok: true });
});

const resetAttemptSchema = z.object({
  regNo: z.string().trim().min(1),
  reason: z.string().trim().min(3).max(300),
});

router.post('/reset-attempt', async (req: AuthenticatedRequest, res) => {
  const parsed = resetAttemptSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid reset-attempt payload' });
    return;
  }

  const regNo = parsed.data.regNo.toUpperCase();
  const student = await Student.findOne({ regNo });
  if (!student) {
    res.status(404).json({ error: 'Student not found' });
    return;
  }

  const exam = await Exam.findOne().lean();
  if (!exam) {
    res.status(404).json({ error: 'Exam not found' });
    return;
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const attempt = await Attempt.findOne({ examId: exam._id, studentId: student._id }).session(session);
      if (attempt) {
        await Violation.deleteMany({ attemptId: attempt._id }).session(session);
        await Attempt.deleteOne({ _id: attempt._id }).session(session);
      }
      await AuditLog.create(
        [
          {
            adminId: req.user!.sub,
            action: 'reset_attempt',
            targetStudentId: student._id,
            targetRegNo: student.regNo,
            reason: parsed.data.reason,
          },
        ],
        { session }
      );
    });
  } finally {
    await session.endSession();
  }

  res.json({ ok: true });
});

export default router;
