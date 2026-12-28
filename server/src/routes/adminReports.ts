import { Router } from 'express';
import * as XLSX from 'xlsx';
import { requireAdmin } from '../middleware/auth.js';
import { Exam } from '../models/Exam.js';
import { Roster } from '../models/Roster.js';
import { Attempt } from '../models/Attempt.js';

const router = Router();
router.use(requireAdmin);

async function buildSectionReport(section?: string) {
  const exam = await Exam.findOne().lean();
  if (!exam) {
    return {
      rows: [],
      absentees: [],
      summary: { count: 0, average: 0, highest: 0, lowest: 0, absenteeCount: 0 },
      perQuestion: [],
    };
  }

  const matchStage: Record<string, unknown> = {
    examId: exam._id,
    status: 'submitted',
  };
  if (section) {
    matchStage.section = section;
  }

  const submittedAttempts = await Attempt.aggregate([
    { $match: matchStage },
    {
      $project: {
        regNo: 1,
        name: '$studentName',
        section: 1,
        score: 1,
        correct: '$correctCount',
        wrong: '$wrongCount',
        unanswered: '$unansweredCount',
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
    return { ...r, rank: currentRank };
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

  return { rows, absentees, summary, perQuestion };
}

router.get('/', async (req, res) => {
  const section =
    typeof req.query.section === 'string' && req.query.section.trim()
      ? req.query.section.trim().toUpperCase()
      : undefined;

  const report = await buildSectionReport(section);
  res.json(report);
});

router.get('/export', async (req, res) => {
  const section =
    typeof req.query.section === 'string' && req.query.section.trim()
      ? req.query.section.trim().toUpperCase()
      : undefined;
  const format = req.query.format === 'csv' ? 'csv' : 'xlsx';

  const report = await buildSectionReport(section);
  const sheetData = report.rows.map((r) => ({
    Rank: r.rank,
    RegNo: r.regNo,
    Name: r.name,
    Section: r.section,
    Score: r.score,
    Correct: r.correct,
    Wrong: r.wrong,
    Unanswered: r.unanswered,
    Violations: r.violations,
    TimeTakenSec: r.timeTakenSec,
    SubmitType: r.submitType,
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
