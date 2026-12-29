import mongoose, { Schema, type Document } from 'mongoose';

export interface IQuestion extends Document {
  text: string;
  options: [string, string, string, string];
  correctIndex: number;
  setName: string;
  createdAt: Date;
  updatedAt: Date;
}

const questionSchema = new Schema<IQuestion>(
  {
    text: { type: String, required: true, trim: true },
    options: {
      type: [String],
      required: true,
      validate: {
        validator: (v: string[]) => Array.isArray(v) && v.length === 4 && v.every((o) => o.trim().length > 0),
        message: 'Question must have exactly 4 non-empty options',
      },
    },
    correctIndex: { type: Number, required: true, min: 0, max: 3 },
    setName: { type: String, default: 'SET A', trim: true, uppercase: true, index: true },
  },
  { timestamps: true }
);

export const Question = mongoose.model<IQuestion>('Question', questionSchema);
