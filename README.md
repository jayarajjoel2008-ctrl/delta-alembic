# Delta Alembic

A condense-driven 2D platformer set inside braided delta aqueducts. Condense vapor fractions through confluent-canal alembic arrays to isolate pure elixirs without overheating your flask while navigating red, amber, and cyan phase barriers and silted floodgate locks.

## Project Structure

- `frontend/` — React, TypeScript, Tailwind CSS, and Vite web application (`http://localhost:3000`)
- `backend/` — Express and TypeScript REST API & static asset server (`http://localhost:3001`)
- `scripts/` — Root development runner

## Getting Started

**Prerequisites:** Node.js 20+

1. Install dependencies for both `frontend` and `backend`:
   ```bash
   npm run install:all
   ```
2. Start both the backend API server and frontend Vite dev server:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:3000` (proxies `/api/*` to `http://localhost:3001`)
   - Backend API: `http://localhost:3001/api/health`

## Scripts

- `npm run dev` — Run frontend and backend concurrently in development mode
- `npm run lint` — Type-check both `frontend` and `backend`
- `npm test` — Run all unit and API integration tests
- `npm run build` — Build both `frontend/dist` and `backend/dist`
- `npm start` — Run the production backend server (serves API and `frontend/dist`)
