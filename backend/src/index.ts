import 'dotenv/config';
import path from 'node:path';
import { createBackendApp } from './app.js';
import { StateStore } from './store.js';

const port = Number(process.env.PORT || 3001);
const host = process.env.HOST || '0.0.0.0';

const dataFile = process.env.DATA_FILE
  ? path.resolve(process.env.DATA_FILE)
  : path.resolve(import.meta.dirname, '..', 'data', 'state.json');

const frontendDistDir = process.env.FRONTEND_DIST
  ? path.resolve(process.env.FRONTEND_DIST)
  : path.resolve(import.meta.dirname, '..', '..', 'frontend', 'dist');

const store = new StateStore(dataFile);
const app = createBackendApp({ store, frontendDistDir });

app.listen(port, host, () => {
  console.log(`Delta Alembic backend listening on http://${host}:${port}`);
});
