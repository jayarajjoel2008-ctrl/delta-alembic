import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createBackendApp } from './app.js';
import { StateStore } from './store.js';

async function requestJson(baseUrl, method, route, body) {
  const response = await fetch(`${baseUrl}${route}`, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  return { status: response.status, data };
}

test('backend health, profile validation & persistence, and sequential stage progression API', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'delta-alembic-backend-'));
  const dataFile = path.join(tmpDir, 'state.json');

  const store = new StateStore(dataFile);
  const app = createBackendApp({ store });
  const server = http.createServer(app);

  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Health endpoint
    const health = await requestJson(baseUrl, 'GET', '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.ok, true);
    assert.equal(health.data.service, 'delta-alembic-backend');

    // 2. Profile starts null, rejects invalid draft, saves valid profile, and preserves createdAt on edit
    const initialProfile = await requestJson(baseUrl, 'GET', '/api/profile');
    assert.equal(initialProfile.status, 200);
    assert.equal(initialProfile.data.profile, null);

    const invalidProfile = await requestJson(baseUrl, 'PUT', '/api/profile', {
      fullName: 'A',
      nickname: 'bad!nick',
      affinityPhase: 'cyan',
      experience: 'Apprentice',
      bio: '',
    });
    assert.equal(invalidProfile.status, 400);

    const createdProfile = await requestJson(baseUrl, 'PUT', '/api/profile', {
      fullName: 'Lyra Vance',
      nickname: 'Lyra_01',
      affinityPhase: 'amber',
      experience: 'Journeyman',
      bio: 'Delta navigator',
      avatar: { kind: 'preset', id: 'kitsune-yori' },
    });
    assert.equal(createdProfile.status, 200);
    const saved = createdProfile.data.profile;
    assert.equal(saved.nickname, 'Lyra_01');
    assert.deepEqual(saved.avatar, { kind: 'preset', id: 'kitsune-yori' });

    const updatedProfile = await requestJson(baseUrl, 'PUT', '/api/profile', {
      fullName: 'Lyra Vance',
      nickname: 'Lyra_Prime',
      affinityPhase: 'red',
      experience: 'Master',
      bio: 'Apex alchemist',
    });
    assert.equal(updatedProfile.status, 200);
    const updated = updatedProfile.data.profile;
    assert.equal(updated.nickname, 'Lyra_Prime');
    assert.equal(updated.createdAt, saved.createdAt);
    assert.deepEqual(updated.avatar, { kind: 'preset', id: 'kitsune-yori' });

    // 3. Stage progression rejects locked stage 2 before stage 1 clear, accepts sequential clears, keeps faster time & higher score
    const lockedAttempt = await requestJson(baseUrl, 'POST', '/api/progress/clear', {
      stageIdx: 1,
      clearTime: 18.5,
      score: 2100,
    });
    assert.equal(lockedAttempt.status, 400);

    const clear0 = await requestJson(baseUrl, 'POST', '/api/progress/clear', {
      stageIdx: 0,
      clearTime: 24.2,
      score: 1980,
    });
    assert.equal(clear0.status, 200);
    const prog0 = clear0.data.progress;
    assert.deepEqual(prog0.clearedStages, [0]);
    assert.equal(prog0.bestTimes['0'], 24.2);
    assert.equal(prog0.bestScores['0'], 1980);
    assert.equal(prog0.lastScore, 1980);

    const clear0Faster = await requestJson(baseUrl, 'POST', '/api/progress/clear', {
      stageIdx: 0,
      clearTime: 19.7,
      score: 2450,
    });
    assert.equal(clear0Faster.status, 200);
    const prog0Faster = clear0Faster.data.progress;
    assert.equal(prog0Faster.bestTimes['0'], 19.7);
    assert.equal(prog0Faster.bestScores['0'], 2450);
    assert.equal(prog0Faster.lastScore, 2450);

    const attempt = await requestJson(baseUrl, 'POST', '/api/progress/attempt', {
      score: 320,
    });
    assert.equal(attempt.status, 200);
    assert.equal(attempt.data.progress.lastScore, 320);
    assert.equal(attempt.data.progress.bestScores['0'], 2450);

    // 4. Reloading StateStore from disk restores persisted profile, avatar, and scores
    const reloaded = new StateStore(dataFile);
    assert.equal(reloaded.getProfile()?.nickname, 'Lyra_Prime');
    assert.deepEqual(reloaded.getProfile()?.avatar, { kind: 'preset', id: 'kitsune-yori' });
    assert.deepEqual(reloaded.getProgress().clearedStages, [0]);
    assert.equal(reloaded.getProgress().bestTimes[0], 19.7);
    assert.equal(reloaded.getProgress().bestScores[0], 2450);
    assert.equal(reloaded.getProgress().lastScore, 320);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
