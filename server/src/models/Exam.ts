import mongoose, { Schema, type Document } from 'mongoose';

export interface ISectionWindow {
  section: string;
  setName: string;
  startTime: Date;
  endTime: Date;
  isAvailable: boolean;
}

export interface IExam extends Document {
  title: string;
  subjectName: string;
  questionCount: number;
  marksPerQuestion: number;
  timePerQuestionSec: number;
  violationLimit: number;
  requireSafeExamBrowser: boolean;
  isLocked: boolean;
  sectionWindows: ISectionWindow[];
  createdAt: Date;
  updatedAt: Date;
}

const sectionWindowSchema = new Schema<ISectionWindow>(
  {
    section: { type: String, required: true, trim: true, uppercase: true },
    setName: { type: String, default: 'SET A', trim: true, uppercase: true },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    isAvailable: { type: Boolean, default: true },
  },
  { _id: false }
);

const examSchema = new Schema<IExam>(
  {
    title: { type: String, required: true, trim: true, default: 'Timed MCQ Assessment' },
    subjectName: { type: String, required: true, trim: true, default: 'General' },
    questionCount: { type: Number, required: true, default: 40, min: 1 },
    marksPerQuestion: { type: Number, required: true, default: 0.5, min: 0.25 },
    timePerQuestionSec: { type: Number, required: true, default: 30, min: 5 },
    violationLimit: { type: Number, required: true, default: 3, min: 1 },
    requireSafeExamBrowser: { type: Boolean, default: false },
    isLocked: { type: Boolean, default: false },
    sectionWindows: { type: [sectionWindowSchema], default: [] },
  },
  { timestamps: true }
);

export const Exam = mongoose.model<IExam>('Exam', examSchema);
