import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IAuditLog extends Document {
  adminId: Types.ObjectId;
  action: 'reset_password' | 'reset_attempt';
  targetStudentId: Types.ObjectId;
  targetRegNo: string;
  reason: string;
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    adminId: { type: Schema.Types.ObjectId, ref: 'Admin', required: true },
    action: { type: String, enum: ['reset_password', 'reset_attempt'], required: true },
    targetStudentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
    targetRegNo: { type: String, required: true, uppercase: true, trim: true },
    reason: { type: String, required: true, trim: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
