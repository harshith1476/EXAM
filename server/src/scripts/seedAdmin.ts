import bcrypt from 'bcrypt';
import { connectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { Admin } from '../models/Admin.js';
import { Exam } from '../models/Exam.js';

export async function seedAdminAndDefaults(): Promise<void> {
  await connectDB();

  const existingAdmin = await Admin.findOne();
  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 12);

  if (!existingAdmin) {
    await Admin.create({
      email: env.ADMIN_EMAIL.toLowerCase(),
      passwordHash,
    });
    console.log(`Seeded admin: ${env.ADMIN_EMAIL}`);
  } else {
    existingAdmin.email = env.ADMIN_EMAIL.toLowerCase();
    existingAdmin.passwordHash = passwordHash;
    await existingAdmin.save();
    console.log(`Updated admin credentials for: ${env.ADMIN_EMAIL}`);
  }

  const existingExam = await Exam.findOne();
  if (!existingExam) {
    await Exam.create({
      title: 'Timed MCQ Assessment',
      questionCount: 40,
      marksPerQuestion: 0.5,
      timePerQuestionSec: 30,
      violationLimit: 3,
      requireSafeExamBrowser: false,
      isLocked: false,
      sectionWindows: [],
    });
    console.log('Seeded default exam configuration');
  }
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('seedAdmin.ts')) {
  seedAdminAndDefaults()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
