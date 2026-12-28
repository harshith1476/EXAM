import mongoose, { Schema, type Document } from 'mongoose';

export interface ISection extends Document {
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

const sectionSchema = new Schema<ISection>(
  {
    name: { type: String, required: true, unique: true, trim: true, uppercase: true },
  },
  { timestamps: true }
);

export const Section = mongoose.model<ISection>('Section', sectionSchema);
