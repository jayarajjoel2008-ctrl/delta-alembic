import express, { Express, Request, Response, NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { StateStore } from './store.js';

export interface BackendAppOptions {
  store: StateStore;
  frontendDistDir?: string;
}

export function createBackendApp(options: BackendAppOptions): Express {
  const { store, frontendDistDir } = options;
  const app = express();

  app.use(express.json({ limit: '64kb' }));

  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'delta-alembic-backend',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/profile', (_req: Request, res: Response) => {
    res.json({ profile: store.getProfile() });
  });

  app.put('/api/profile', (req: Request, res: Response) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const result = store.saveProfile(body);
    if (!result.valid || !result.profile) {
      res.status(400).json({ errors: result.errors });
      return;
    }
    res.json({ profile: result.profile });
  });

  app.delete('/api/profile', (_req: Request, res: Response) => {
    res.json({ profile: store.clearProfile() });
  });

  app.get('/api/progress', (_req: Request, res: Response) => {
    res.json({ progress: store.getProgress() });
  });

  app.put('/api/progress', (req: Request, res: Response) => {
    const progress = store.replaceOrMergeProgress(req.body);
    res.json({ progress });
  });

  app.post('/api/progress/clear', (req: Request, res: Response) => {
    const stageIdx = Number(req.body?.stageIdx);
    const clearTime = Number(req.body?.clearTime);
    const result = store.recordStageCleared(stageIdx, clearTime);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ progress: result.progress });
  });

  if (frontendDistDir && fs.existsSync(frontendDistDir)) {
    const indexHtml = path.join(frontendDistDir, 'index.html');
    app.use(express.static(frontendDistDir));
    app.get(/^\/(?!api(?:\/|$)).*/, (_req: Request, res: Response) => {
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
        return;
      }
      res.status(404).json({ error: 'Frontend build not found.' });
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Internal server error';
    res.status(500).json({ error: message });
  });

  return app;
}
