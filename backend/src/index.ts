import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './lib/env';
import { requireAuth } from './middleware/auth';
import { errorHandler } from './middleware/error';
import { startScheduler } from './lib/scheduler';
import auth from './routes/auth';
import patients from './routes/patients';
import medical from './routes/medical';
import appointments from './routes/appointments';
import sessions from './routes/sessions';
import plans from './routes/plans';
import packages from './routes/packages';
import tasks from './routes/tasks';
import exercises from './routes/exercises';
import notifications from './routes/notifications';
import dashboard from './routes/dashboard';
import routePlanner from './routes/routePlanner';
import files from './routes/files';

export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
// CSP is off because in single-service hosting the same server also serves the Next.js pages (inline scripts, map tiles, YouTube).
app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'same-site' }, crossOriginEmbedderPolicy: false }));
app.use(cors({ origin: env.corsOrigin.split(','), credentials: false }));
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', auth);
app.use('/api/files', files); // signed URLs, no bearer token needed

app.use('/api', requireAuth);
app.use('/api/patients', patients); // must precede the sub-router so /patients/options is not read as an id
app.use('/api/patients/:patientId', medical);
app.use('/api/appointments', appointments);
app.use('/api/sessions', sessions);
app.use('/api/plans', plans);
app.use('/api/packages', packages);
app.use('/api/tasks', tasks);
app.use('/api/exercises', exercises);
app.use('/api/notifications', notifications);
app.use('/api/dashboard', dashboard);
app.use('/api/route-planner', routePlanner);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
app.use(errorHandler);

if (require.main === module) {
  app.listen(env.port, () => console.log(`API listening on http://localhost:${env.port}`));
  startScheduler();
}
