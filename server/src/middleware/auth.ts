import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Student } from '../models/Student.js';
import { Admin } from '../models/Admin.js';

export interface AuthPayload {
  sub: string;
  role: 'admin' | 'student';
  sessionId?: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthPayload;
}

export const ADMIN_COOKIE = 'admin_token';
export const STUDENT_COOKIE = 'student_token';

export function signToken(payload: AuthPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: '12h' });
}

export function cookieOptions() {
  const isProd = env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: (isProd ? 'none' : 'lax') as 'none' | 'lax',
    path: '/',
    maxAge: 12 * 60 * 60 * 1000,
  };
}

function extractToken(req: Request, cookieName: string): string | undefined {
  const cookieToken = req.cookies?.[cookieName];
  if (cookieToken) return cookieToken;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return undefined;
}

export async function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractToken(req, ADMIN_COOKIE);
  if (!token) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as AuthPayload;
    if (decoded.role !== 'admin') {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    const admin = await Admin.findById(decoded.sub).select('_id').lean();
    if (!admin) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session' });
  }
}

export async function requireStudent(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractToken(req, STUDENT_COOKIE);
  if (!token) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as AuthPayload;
    if (decoded.role !== 'student' || !decoded.sessionId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    const student = await Student.findById(decoded.sub)
      .select('activeSessionId')
      .lean();
    if (!student || student.activeSessionId !== decoded.sessionId) {
      res.status(401).json({ error: 'Session invalidated by another login' });
      return;
    }
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session' });
  }
}
