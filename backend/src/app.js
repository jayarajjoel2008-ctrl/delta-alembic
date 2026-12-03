import express from 'express';
import fs from 'node:fs';
import path from 'node:path';

export function createBackendApp(options) {
  const { store, frontendDistDir } = options;
  const app = express();

  app.use(express.json({ limit: '512kb' }));

  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'delta-alembic-backend',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/profile', (_req, res) => {
    res.json({ profile: store.getProfile() });
  });

  app.put('/api/profile', (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const result = store.saveProfile(body);
    if (!result.valid || !result.profile) {
      res.status(400).json({ errors: result.errors });
      return;
    }
    res.json({ profile: result.profile });
  });

  app.delete('/api/profile', (_req, res) => {
    res.json({ profile: store.clearProfile() });
  });

  app.get('/api/progress', (_req, res) => {
    res.json({ progress: store.getProgress() });
  });

  app.put('/api/progress', (req, res) => {
    const progress = store.replaceOrMergeProgress(req.body);
    res.json({ progress });
  });

  app.post('/api/progress/clear', (req, res) => {
    const stageIdx = Number(req.body?.stageIdx);
    const clearTime = Number(req.body?.clearTime);
    const rawScore = req.body?.score;
    const score = rawScore === undefined || rawScore === null ? null : Number(rawScore);
    const result = store.recordStageCleared(stageIdx, clearTime, score);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ progress: result.progress });
  });

  app.post('/api/progress/attempt', (req, res) => {
    const score = Number(req.body?.score);
    const result = store.recordAttemptScore(score);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ progress: result.progress });
  });

  if (frontendDistDir && fs.existsSync(frontendDistDir)) {
    const indexHtml = path.join(frontendDistDir, 'index.html');
    app.use(express.static(frontendDistDir));
    app.get(/^\/(?!api(?:\/|$)).*/, (_req, res) => {
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
        return;
      }
      res.status(404).json({ error: 'Frontend build not found.' });
    });
  }

  app.use((err, _req, res, _next) => {
    const message = err instanceof Error ? err.message : 'Internal server error';
    res.status(500).json({ error: message });
  });

  return app;
}
