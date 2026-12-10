# FindIt Development Guide

## 1. Prerequisites

- **Node.js** 18+ (tested with Node.js 22)
- **npm** 9+
- **MongoDB Atlas** cluster (for running the development/production server)
- **Local `mongod` binary** (MongoDB Community Server 7.0/8.0 in `PATH` or default Program Files path) or `MONGO_URI_TEST` for running the isolated Vitest integration suite

## 2. Environment Setup

1. Copy environment templates (never commit `.env` files or put live credentials in `.env.example`):
   ```bash
   cp client/.env.example client/.env
   cp server/.env.example server/.env
   ```
2. Populate `server/.env`:
   - `PORT=5000`
   - `NODE_ENV=development`
   - `MONGO_URI=<your-mongodb-atlas-connection-string>`
   - `JWT_SECRET=<strong-random-secret>`
   - `JWT_EXPIRES_IN=1d`
   - `CLIENT_URL=http://localhost:5173`
3. Set `client/.env`:
   - `VITE_API_URL=http://localhost:5000`

## 3. Useful Scripts

From the root directory:
- `npm run dev` — Starts both the Express API (`:5000`) and Vite React client (`:5173`) concurrently.
- `npm run server` — Starts only the backend with `nodemon`.
- `npm run client` — Starts only the Vite frontend.

From `server/`:
- `npm test` — Runs the Vitest + Supertest suite against an isolated temporary local `mongod` (`findit_test` database in `os.tmpdir()`).
- `npm run test:watch` — Runs Vitest in watch mode.

From `client/`:
- `npm run build` — Generates a production bundle in `client/dist/`.
- `npm run preview` — Previews the production Vite build locally.
