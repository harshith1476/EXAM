import express from 'express';
import cookieParser from 'cookie-parser';
import {
  corsMiddleware,
  csrfProtection,
  helmetMiddleware,
  noSqlSanitizer,
} from './middleware/security.js';
import adminAuthRoutes from './routes/adminAuth.js';
import studentAuthRoutes from './routes/studentAuth.js';
import adminSectionsRoutes from './routes/adminSections.js';
import adminRosterRoutes from './routes/adminRoster.js';
import adminQuestionsRoutes from './routes/adminQuestions.js';
import adminExamRoutes from './routes/adminExam.js';
import adminMonitorRoutes from './routes/adminMonitor.js';
import adminReportsRoutes from './routes/adminReports.js';
import studentExamRoutes from './routes/studentExam.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmetMiddleware);
  app.use(corsMiddleware);
  app.use(express.json({ limit: '5mb' }));
  app.use(cookieParser());
  app.use(noSqlSanitizer);
  app.use(csrfProtection);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, serverTime: new Date().toISOString() });
  });

  app.use('/api/admin/auth', adminAuthRoutes);
  app.use('/api/admin/sections', adminSectionsRoutes);
  app.use('/api/admin/roster', adminRosterRoutes);
  app.use('/api/admin/questions', adminQuestionsRoutes);
  app.use('/api/admin/exam', adminExamRoutes);
  app.use('/api/admin/monitor', adminMonitorRoutes);
  app.use('/api/admin/reports', adminReportsRoutes);
  app.use('/api/student/auth', studentAuthRoutes);
  app.use('/api/student/exam', studentExamRoutes);

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
