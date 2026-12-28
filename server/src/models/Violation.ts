import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type ViolationType = 'tab_switch' | 'window_blur' | 'fullscreen_exit' | 'devtools_hint' | 'other';

export interface IViolation extends Document {
  attemptId: Types.ObjectId;
  examId: Types.ObjectId;
  studentId: Types.ObjectId;
  regNo: string;
  section: string;
  type: ViolationType;
  details?: string;
  occurredAt: Date;
}

const violationSchema = new Schema<IViolation>(
  {
    attemptId: { type: Schema.Types.ObjectId, ref: 'Attempt', required: true, index: true },
    examId: { type: Schema.Types.ObjectId, ref: 'Exam', required: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
    regNo: { type: String, required: true, uppercase: true, trim: true },
    section: { type: String, required: true, uppercase: true, trim: true },
    type: {
      type: String,
      enum: ['tab_switch', 'window_blur', 'fullscreen_exit', 'devtools_hint', 'other'],
      required: true,
    },
    details: { type: String },
    occurredAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

export const Violation = mongoose.model<IViolation>('Violation', violationSchema);
