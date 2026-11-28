# Rubber Trading System — Client Deployment

Frontend for the Rubber Trading System. Requires the [Laravel API](../rubber-trading-system-api) to be running and reachable.

## Requirements

- Node.js 20 or newer (verified with Node.js 24)
- npm
- The backend API running (default `http://127.0.0.1:8000/api/v1`)

## Install

```bash
cd rubber-trading-system-client
npm install
cp .env.example .env.local
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
```

## Environment variables

Create `.env.local` (not committed) with at least:

```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api/v1
```

Optional:

```env
# Comma-separated list of dev origins allowed by Next.js (e.g. when testing
# from another device on the same network).
NEXT_ALLOWED_DEV_ORIGINS=127.0.0.1,172.20.10.2,10.10.10.120
```

When testing from another device, also configure the API's `CORS_ALLOWED_ORIGINS` and bind it to all interfaces (`php artisan serve --host=0.0.0.0 --port=8000`), then point `NEXT_PUBLIC_API_URL` at the computer's network address rather than `127.0.0.1`.

## Run

```bash
npm run dev
```

Open <http://localhost:3000>. The root redirects to `/dashboard`.

## Scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` | Start the Next.js dev server (Turbopack) |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript `--noEmit` |
| `npm test` | Vitest unit tests |
| `npm run test:e2e` | Playwright end-to-end tests |

## Production

```bash
npm run build
npm run start
```

The build output goes to `.next`. `npm run start` serves it on port 3000 by default. Set `PORT` to change it.

## End-to-end tests

`npm run test:e2e` requires the API to be running, migrated, and seeded (see the API README). The global setup signs in as the owner and verifies the API is reachable before tests run.

```bash
# In the API repo
php artisan migrate:fresh --seed
php artisan storage:link

# In the client repo
npm run test:e2e
```

## Notes

- The locale is stored in the `NEXT_LOCALE` cookie (English `en` default, Myanmar `my`).
- A `401` API response clears the stored session, shows a "session expired" toast, and redirects to `/login`.
- Windows/OneDrive: if install or build fails with `EBUSY`/`EPERM` or file-lock errors, pause OneDrive sync, exclude `node_modules` and `.next` from sync, close any running `next dev` process, and retry.
