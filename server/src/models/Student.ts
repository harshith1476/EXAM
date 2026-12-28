import mongoose, { Schema, type Document } from 'mongoose';

export interface IStudent extends Document {
  regNo: string;
  name: string;
  section: string;
  passwordHash: string;
  activeSessionId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const studentSchema = new Schema<IStudent>(
  {
    regNo: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    section: { type: String, required: true, trim: true, uppercase: true, index: true },
    passwordHash: { type: String, required: true },
    activeSessionId: { type: String, default: null },
  },
  { timestamps: true }
);

export const Student = mongoose.model<IStudent>('Student', studentSchema);
