import { connectDB } from '../config/db.js';
import { Roster } from '../models/Roster.js';
import { Student } from '../models/Student.js';
import { Section } from '../models/Section.js';
import { Question } from '../models/Question.js';
import { Attempt } from '../models/Attempt.js';
import { Violation } from '../models/Violation.js';
import { AuditLog } from '../models/AuditLog.js';
import { Exam } from '../models/Exam.js';

async function clearDb() {
  await connectDB();

  const results = await Promise.all([
    Roster.deleteMany({}),
    Student.deleteMany({}),
    Section.deleteMany({}),
    Question.deleteMany({}),
    Attempt.deleteMany({}),
    Violation.deleteMany({}),
    AuditLog.deleteMany({}),
    Exam.deleteMany({}),
  ]);

  console.log('Cleared database collections (Admin account preserved):');
  console.log({
    roster: results[0].deletedCount,
    students: results[1].deletedCount,
    sections: results[2].deletedCount,
    questions: results[3].deletedCount,
    attempts: results[4].deletedCount,
    violations: results[5].deletedCount,
    auditLogs: results[6].deletedCount,
    exams: results[7].deletedCount,
  });

  process.exit(0);
}

clearDb().catch((err) => {
  console.error('Failed to clear DB:', err);
  process.exit(1);
});
