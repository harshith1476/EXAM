import { Router } from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { Admin } from '../models/Admin.js';
import {
  ADMIN_COOKIE,
  type AuthenticatedRequest,
  cookieOptions,
  requireAdmin,
  signToken,
} from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/security.js';

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post('/login', authRateLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid email or password format' });
    return;
  }

  const { email, password } = parsed.data;
  const admin = await Admin.findOne({ email: email.toLowerCase() });
  if (!admin) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const valid = await bcrypt.compare(password, admin.passwordHash);
  if (!valid) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const token = signToken({ sub: String(admin._id), role: 'admin' });
  res.cookie(ADMIN_COOKIE, token, cookieOptions());
  res.json({ admin: { id: admin._id, email: admin.email } });
});

router.post('/logout', (_req, res) => {
  res.clearCookie(ADMIN_COOKIE, { path: '/' });
  res.json({ ok: true });
});

router.get('/me', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const admin = await Admin.findById(req.user!.sub).select('email').lean();
  if (!admin) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  res.json({ admin: { id: admin._id, email: admin.email } });
});

export default router;
