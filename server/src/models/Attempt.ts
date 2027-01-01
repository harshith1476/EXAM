import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IAttemptItem {
  questionId: Types.ObjectId;
  questionText: string;
  options: [string, string, string, string];
  correctIndex: number;
  optionOrder: [number, number, number, number];
  selectedOption: number | null;
  deadline: Date | null;
  answeredAt: Date | null;
}

export type AttemptStatus = 'in_progress' | 'submitted';
export type SubmitType = 'manual' | 'timeout' | 'violation' | 'abandoned';

export interface IAttempt extends Document {
  examId: Types.ObjectId;
  studentId: Types.ObjectId;
  regNo: string;
  studentName: string;
  section: string;
  setName: string;
  items: IAttemptItem[];
  currentIndex: number;
  status: AttemptStatus;
  submitType?: SubmitType;
  score: number;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  violationCount: number;
  startedAt: Date;
  submittedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const attemptItemSchema = new Schema<IAttemptItem>(
  {
    questionId: { type: Schema.Types.ObjectId, ref: 'Question', required: true },
    questionText: { type: String, required: true },
    options: { type: [String], required: true },
    correctIndex: { type: Number, required: true, min: 0, max: 3 },
    optionOrder: { type: [Number], required: true },
    selectedOption: { type: Number, default: null },
    deadline: { type: Date, default: null },
    answeredAt: { type: Date, default: null },
  },
  { _id: false }
);

const attemptSchema = new Schema<IAttempt>(
  {
    examId: { type: Schema.Types.ObjectId, ref: 'Exam', required: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
    regNo: { type: String, required: true, uppercase: true, trim: true },
    studentName: { type: String, required: true, trim: true },
    section: { type: String, required: true, uppercase: true, trim: true },
    setName: { type: String, default: 'SET A', uppercase: true, trim: true },
    items: { type: [attemptItemSchema], required: true },
    currentIndex: { type: Number, required: true, default: 0, min: 0 },
    status: { type: String, enum: ['in_progress', 'submitted'], default: 'in_progress' },
    submitType: { type: String, enum: ['manual', 'timeout', 'violation', 'abandoned'] },
    score: { type: Number, default: 0 },
    correctCount: { type: Number, default: 0 },
    wrongCount: { type: Number, default: 0 },
    unansweredCount: { type: Number, default: 0 },
    violationCount: { type: Number, default: 0 },
    startedAt: { type: Date, required: true, default: Date.now },
    submittedAt: { type: Date },
  },
  { timestamps: true }
);

attemptSchema.index({ examId: 1, studentId: 1, setName: 1 }, { unique: true });
attemptSchema.index({ examId: 1, section: 1 });
attemptSchema.index({ status: 1 });

export const Attempt = mongoose.model<IAttempt>('Attempt', attemptSchema);
