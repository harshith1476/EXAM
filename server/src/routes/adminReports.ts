import { Router } from 'express';
import * as XLSX from 'xlsx';
import { requireAdmin } from '../middleware/auth.js';
import { Exam } from '../models/Exam.js';
import { Roster } from '../models/Roster.js';
import { Attempt } from '../models/Attempt.js';

const router = Router();
router.use(requireAdmin);

async function buildSectionReport(section?: string, examId?: string) {
  const exam = examId
    ? await Exam.findById(examId).lean()
    : await Exam.findOne().sort({ createdAt: -1 }).lean();

  if (!exam) {
    return {
      violationLimit: 3,
      rows: [],
      absentees: [],
      summary: { count: 0, average: 0, highest: 0, lowest: 0, absenteeCount: 0 },
      perQuestion: [],
    };
  }

  const violationLimit = exam.violationLimit || 3;

  const matchStage: Record<string, unknown> = {
    examId: exam._id,
    status: 'submitted',
  };
  if (section) {
    matchStage.section = section;
  }

  // Deduplicate by regNo (keep latest submitted attempt per student for this exam)
  const submittedAttempts = await Attempt.aggregate([
    { $match: matchStage },
    { $sort: { submittedAt: -1, createdAt: -1 } },
    {
      $group: {
        _id: '$regNo',
        doc: { $first: '$$ROOT' },
      },
    },
    { $replaceRoot: { newRoot: '$doc' } },
    {
      $project: {
        regNo: 1,
        name: '$studentName',
        section: 1,
        score: 1,
        correct: '$correctCount',
        wrong: '$wrongCount',
        violations: '$violationCount',
        submitType: 1,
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
    const isMalpractice = r.submitType === 'violation' || r.violations >= violationLimit;
    return {
      ...r,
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

  return { violationLimit, rows, absentees, summary, perQuestion };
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

  const report = await buildSectionReport(section, examId);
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
  const format = req.query.format === 'csv' ? 'csv' : 'xlsx';

  const report = await buildSectionReport(section, examId);
  const sheetData = report.rows.map((r) => ({
    Rank: r.rank,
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

  if (format === 'csv') {
    const csv = XLSX.utils.sheet_to_csv(ws);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="report-${section || 'all'}.csv"`);
    res.send(csv);
    return;
  }

  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', `attachment; filename="report-${section || 'all'}.xlsx"`);
  res.send(buf);
});

export default router;
