import mongoose, { Schema, type Document } from 'mongoose';

export interface IRoster extends Document {
  regNo: string;
  name: string;
  section: string;
  createdAt: Date;
  updatedAt: Date;
}

const rosterSchema = new Schema<IRoster>(
  {
    regNo: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    section: { type: String, required: true, trim: true, uppercase: true, index: true },
  },
  { timestamps: true }
);

export const Roster = mongoose.model<IRoster>('Roster', rosterSchema);
