import { Router } from 'express';
import * as XLSX from 'xlsx';
import mongoose from 'mongoose';
import { requireAdmin } from '../middleware/auth.js';
import { Exam } from '../models/Exam.js';
import { Roster } from '../models/Roster.js';
import { Attempt } from '../models/Attempt.js';
import { Violation } from '../models/Violation.js';

const router = Router();
router.use(requireAdmin);

async function buildSectionReport(section?: string, examId?: string, setName?: string) {
  const exams = await Exam.find().sort({ createdAt: -1 }).lean();
  const examMap = new Map(exams.map((e) => [String(e._id), e]));

  const matchStage: Record<string, unknown> = {
    status: 'submitted',
  };
  if (examId && mongoose.isValidObjectId(examId)) {
    matchStage.examId = new mongoose.Types.ObjectId(examId);
  }
  if (section) {
    matchStage.section = section;
  }
  if (setName) {
    matchStage.setName = setName;
  }

  // Deduplicate by (examId, regNo) so each student appears once per exam
  const submittedAttempts = await Attempt.aggregate([
    { $match: matchStage },
    { $sort: { submittedAt: -1, createdAt: -1 } },
    {
      $group: {
        _id: { examId: '$examId', regNo: '$regNo' },
        doc: { $first: '$$ROOT' },
      },
    },
    { $replaceRoot: { newRoot: '$doc' } },
    {
      $project: {
        examId: 1,
        regNo: 1,
        name: '$studentName',
        section: 1,
        setName: { $ifNull: ['$setName', 'SET A'] },
        score: 1,
        correct: '$correctCount',
        wrong: '$wrongCount',
        violations: '$violationCount',
        submitType: 1,
        submittedAt: 1,
        timeTakenSec: {
          $round: [{ $divide: [{ $subtract: ['$submittedAt', '$startedAt'] }, 1000] }, 0],
        },
      },
    },
    { $sort: { score: -1, timeTakenSec: 1, regNo: 1 } },
  ]);

  let currentRank = 0;
  let prevScore: number | null = null;
  const rows = submittedAttempts.map((r, idx) => {
    if (prevScore === null || r.score < prevScore) {
      currentRank = idx + 1;
      prevScore = r.score;
    }
    const examDoc = examMap.get(String(r.examId));
    const violationLimit = examDoc?.violationLimit || 3;
    const isMalpractice = r.submitType === 'violation' || r.violations >= violationLimit;
    return {
      ...r,
      examId: String(r.examId),
      examTitle: examDoc?.title || 'Deleted Exam',
      rank: currentRank,
      violationLimit,
      violationsDisplay: `${r.violations}/${violationLimit}`,
      resultType: isMalpractice ? 'Malpractice' : 'Success',
    };
  });

  const rosterFilter = section ? { section } : {};
  const roster = await Roster.find(rosterFilter).sort({ regNo: 1 }).lean();
  const submittedRegNos = new Set(rows.map((r) => r.regNo));
  const absentees = roster
    .filter((r) => !submittedRegNos.has(r.regNo))
    .map((r) => ({ regNo: r.regNo, name: r.name, section: r.section }));

  const scores = rows.map((r) => r.score as number);
  const summary = {
    count: rows.length,
    average: scores.length
      ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2))
      : 0,
    highest: scores.length ? Math.max(...scores) : 0,
    lowest: scores.length ? Math.min(...scores) : 0,
    absenteeCount: absentees.length,
  };

  const perQuestion = await Attempt.aggregate([
    { $match: matchStage },
    { $unwind: '$items' },
    {
      $group: {
        _id: '$items.questionId',
        questionText: { $first: '$items.questionText' },
        total: { $sum: 1 },
        correct: {
          $sum: {
            $cond: [{ $eq: ['$items.selectedOption', '$items.correctIndex'] }, 1, 0],
          },
        },
      },
    },
    {
      $project: {
        _id: 0,
        questionId: '$_id',
        questionText: 1,
        total: 1,
        correct: 1,
        percentCorrect: {
          $round: [{ $multiply: [{ $divide: ['$correct', '$total'] }, 100] }, 1],
        },
      },
    },
    { $sort: { percentCorrect: 1 } },
  ]);

  const distinctSets = await Attempt.distinct('setName', { status: 'submitted' });
  const distinctSections = await Roster.distinct('section');

  return {
    exams: exams.map((e) => ({ _id: String(e._id), title: e.title })),
    availableSets: distinctSets.filter(Boolean).sort(),
    availableSections: distinctSections.filter(Boolean).sort(),
    rows,
    absentees,
    summary,
    perQuestion,
  };
}

router.get('/', async (req, res) => {
  const section =
    typeof req.query.section === 'string' && req.query.section.trim()
      ? req.query.section.trim().toUpperCase()
      : undefined;
  const examId =
    typeof req.query.examId === 'string' && req.query.examId.trim()
      ? req.query.examId.trim()
      : undefined;
  const setName =
    typeof req.query.setName === 'string' && req.query.setName.trim()
      ? req.query.setName.trim().toUpperCase()
      : undefined;

  const report = await buildSectionReport(section, examId, setName);
  res.json(report);
});

router.get('/export', async (req, res) => {
  const section =
    typeof req.query.section === 'string' && req.query.section.trim()
      ? req.query.section.trim().toUpperCase()
      : undefined;
  const examId =
    typeof req.query.examId === 'string' && req.query.examId.trim()
      ? req.query.examId.trim()
      : undefined;
  const setName =
    typeof req.query.setName === 'string' && req.query.setName.trim()
      ? req.query.setName.trim().toUpperCase()
      : undefined;
  const format = req.query.format === 'csv' ? 'csv' : 'xlsx';

  const report = await buildSectionReport(section, examId, setName);
  const sheetData = report.rows.map((r) => ({
    Rank: r.rank,
    Exam: r.examTitle,
    Set: r.setName,
    RegNo: r.regNo,
    Name: r.name,
    Section: r.section,
    Score: r.score,
    Correct: r.correct,
    Wrong: r.wrong,
    Violations: r.violationsDisplay,
    TimeTakenSec: r.timeTakenSec,
    Type: r.resultType,
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sheetData);
  XLSX.utils.book_append_sheet(wb, ws, 'Results');

  const suffix = [examId || 'all-exams', section || 'all-sec', setName || 'all-sets'].join('-');
  if (format === 'csv') {
    const csv = XLSX.utils.sheet_to_csv(ws);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="report-${suffix}.csv"`);
    res.send(csv);
    return;
  }

  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', `attachment; filename="report-${suffix}.xlsx"`);
  res.send(buf);
});

router.delete('/clear', async (req, res) => {
  const scope = typeof req.body?.scope === 'string' ? req.body.scope : 'attempts';
  const examId =
    typeof req.body?.examId === 'string' && mongoose.isValidObjectId(req.body.examId)
      ? new mongoose.Types.ObjectId(req.body.examId)
      : undefined;

  const attemptFilter: Record<string, unknown> = examId ? { examId } : {};

  if (scope === 'abandoned') {
    attemptFilter.submitType = 'abandoned';
  }

  const deleted: Record<string, number> = {};

  if (scope === 'attempts' || scope === 'abandoned' || scope === 'all') {
    const aRes = await Attempt.deleteMany(attemptFilter);
    deleted.attempts = aRes.deletedCount;
  }
  if (scope === 'violations' || scope === 'all') {
    const vRes = await Violation.deleteMany(examId ? { examId } : {});
    deleted.violations = vRes.deletedCount;
  }

  res.json({ ok: true, scope, deleted });
});

export default router;
