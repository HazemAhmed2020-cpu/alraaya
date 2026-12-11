import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

import authRoutes from './routes/auth.js';
import linksRoutes from './routes/links.js';
import medicationsRoutes from './routes/medications.js';
import dosesRoutes from './routes/doses.js';
import dialysisRoutes from './routes/dialysis.js';
import labsRoutes from './routes/labs.js';
import mealsRoutes from './routes/meals.js';
import checkinsRoutes from './routes/checkins.js';
import alertsRoutes, { escalateOverdueAlerts } from './routes/alerts.js';
import rulesRoutes from './routes/rules.js';
import targetsRoutes from './routes/targets.js';
import auditRoutes from './routes/audit.js';
import aiRoutes from './routes/ai.js';
import usersRoutes from './routes/users.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors({
  origin: true,
  credentials: true,
}));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Health
app.get('/api/health', (req, res) => {
  res.json({ ok: true, name: 'renal-compass-api', time: new Date().toISOString() });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/links', linksRoutes);
app.use('/api/medications', medicationsRoutes);
app.use('/api/doses', dosesRoutes);
app.use('/api/dialysis-sessions', dialysisRoutes);
app.use('/api/labs', labsRoutes);
app.use('/api/meals', mealsRoutes);
app.use('/api/checkins', checkinsRoutes);
app.use('/api/alerts', alertsRoutes);
app.use('/api/rules', rulesRoutes);
app.use('/api/targets', targetsRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/users', usersRoutes);

// Convenience aliases
app.use('/api/food', mealsRoutes); // /api/food/food-table, /api/food/calculate

// Serve doctor console (built) at /console
const consoleDist = path.resolve(__dirname, '../../console/dist');
app.use('/console', express.static(consoleDist));
app.get('/console/*', (req, res) => {
  res.sendFile(path.join(consoleDist, 'index.html'));
});

// Serve mobile web build at /app
const mobileDist = path.resolve(__dirname, '../../mobile/dist');
app.use('/_expo', express.static(path.join(mobileDist, '_expo')));
app.use('/app', express.static(mobileDist));
app.get('/app/*', (req, res) => {
  res.sendFile(path.join(mobileDist, 'index.html'));
});
app.get('/favicon.ico', (req, res) => res.sendFile(path.join(mobileDist, 'favicon.ico')));

// Root
app.get('/', (req, res) => {
  res.json({
    name: 'Renal Compass API',
    ok: true,
    console: '/console',
    app: '/app',
    docs: '/api/health',
    endpoints: [
      '/api/auth', '/api/links', '/api/medications', '/api/doses',
      '/api/dialysis-sessions', '/api/labs', '/api/meals', '/api/checkins',
      '/api/alerts', '/api/rules', '/api/targets', '/api/audit', '/api/ai'
    ]
  });
});

// Error handler
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message || 'Internal server error' } });
});

// Background escalation check (demo-friendly)
setInterval(() => {
  escalateOverdueAlerts().catch((e) => console.error('escalation check failed', e.message));
}, 60 * 1000);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Renal Compass API listening on http://0.0.0.0:${PORT}`);
});
