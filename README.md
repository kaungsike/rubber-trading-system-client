# Rubber Trading System — Client

Next.js frontend foundation for the Rubber Trading System. This phase contains
only the application shell, routing, localization, API client, and empty
placeholder pages. No business features are implemented yet.

## Requirements

- Node.js 20 or newer (verified with Node.js 24)
- npm
- The backend API running at `http://127.0.0.1:8000/api/v1` when API calls are
  added later

## Install

```bash
cd rubber-trading-system-client
npm install
cp .env.example .env.local
```

On Windows PowerShell, use:

```powershell
Copy-Item .env.example .env.local
```

`.env.local` contains:

```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api/v1
```

## Run

```bash
npm run dev
```

Open <http://localhost:3000>. The root URL redirects to `/dashboard`.

Useful routes:

- `/login` — public sign-in placeholder
- `/dashboard`
- `/purchases`
- `/stock`
- `/sales`
- `/sellers`
- `/buyers`
- `/prices`
- `/expenses`
- `/reports`
- `/settings`

## Scripts

```bash
npm run dev           # Start the development server (port 3000)
npm run build         # Production build
npm run start         # Serve the production build
npm run lint          # ESLint
npm run typecheck     # TypeScript with --noEmit
npm run test:e2e      # Run all Playwright tests (core + audit)
npm run test:e2e:core # Run core tests (form-flow, help)
npm run test:e2e:audit # Run mobile/tablet audit tests
npm run test:e2e:clean # Run read-only clean-data tests against e2e API
npm run test:e2e:clean-write # Run write tests (resets e2e DB first)
npm run test:e2e:hydration # Dev-mode hydration-warning check (port 3002)
```

## End-to-end (clean-data) testing

The **clean-data** Playwright project tests the client against a **read-only, fixed e2e dataset** provided by the API. It does not modify the database.

### Prerequisites (run once)

1. Create the e2e database in MySQL:
   ```bash
   mysql -u root -p -e "CREATE DATABASE rubber_shop_e2e CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
   ```

2. In the API directory, copy the example env, generate a key, and reset the dataset:
   ```bash
   cd ../rubber-trading-system-api
   cp .env.e2e.example .env.e2e
   php artisan key:generate --env=e2e
   php artisan e2e:reset --env=e2e
   ```

3. Start the e2e API (keep it running):
   ```bash
   php artisan serve --env=e2e --port=8001
   ```
   The API runs on `http://127.0.0.1:8001` with `APP_ENV=e2e` and connects to `rubber_shop_e2e`.

### Running the clean-data tests

```bash
cd ../rubber-trading-system-client
npm run test:e2e:clean
```

This uses a **separate production build** on **port 3001**: the specs ensure it themselves via `tests/support/e2e-server.ts`, which runs `next build` into the separate `.next-e2e` distDir (`NEXT_DIST_DIR=.next-e2e`) with `NEXT_PUBLIC_API_URL=http://127.0.0.1:8001/api/v1` baked in at build time, then `next start -p 3001`. It never starts `next dev`, so a normal dev server can keep running alongside. The first build may take up to 180s; an already-running server on port 3001 is reused. The `.env.local` file is **not** modified.

To build or start the e2e client manually (rebuild after code changes, then restart it):

```bash
npm run test:e2e:build   # cross-env NEXT_DIST_DIR=.next-e2e NEXT_PUBLIC_API_URL=http://127.0.0.1:8001/api/v1 next build
npm run test:e2e:start   # cross-env NEXT_DIST_DIR=.next-e2e next start -p 3001
```

The test suite verifies the exact known dataset:
- Sale **S-2026-0001**: revenue 22,500, cost 22,500, shrinkage 0.5 lb, gross profit 0, net profit -2,000
- Profit report (today): revenue 22,500, COGS 22,500, shrinkage 0.5 lb, gross profit 0, net profit -2,000
- Loss-making sales tab lists S-2026-0001
- Stock page shows only the unsold 2.00 lb RSS1 lot from P-2026-0002
- Staff tab shows correct counts per user
- Sale voucher (JSON and print) shows no cost and no profit fields
- All assertions pass in both English and Myanmar
- Dashboard today figures match the dataset

If the global setup fails, it prints a clear message telling you to run `php artisan e2e:reset --env=e2e` and start the API with `php artisan serve --env=e2e --port=8001`.

### Write tests (`clean-data-write`)

Some tests must create data (for example a purchase with two items of the same rubber type). They run in a **separate** `clean-data-write` Playwright project so they never pollute the read-only dataset:

```bash
cd ../rubber-trading-system-client
npm run test:e2e:clean-write
```

This project runs `php artisan e2e:reset --env=e2e --no-interaction` itself in `beforeAll` via the shared helper in `tests/support/e2e-reset.ts` (stdin closed, 60s timeout, output shown on failure; the API command itself refuses unless the database name ends in `_e2e` and `APP_ENV=e2e`) before creating any data, and fails with a clear message if the reset command errors.

The write project contains:
- `tests/voucher-keys.spec.ts` – distinct React keys for repeated rubber types.
- `tests/stage2-prices-write.spec.ts` – sets today's prices on the prices page, saves, and checks the success state (Buy rubber / Home buttons) and the purchase-form missing-price guard; resets the database afterwards.
- `tests/print-voucher.spec.ts` – the printed voucher (A4 and 80 mm receipt, English and Myanmar) must contain every item row (rubber type, weights, price per lb, amount), the totals once, and the table header repeated on every page of a multi-page voucher. Sale vouchers must never print cost or profit. These tests generate PDFs with `page.pdf({ preferCSSPageSize: true })` and assert on the extracted PDF text, so they cannot pass while the items table is hidden.

**Ordering rule:** run the read-only suite first, and run write tests only against a freshly reset database. After any write test, run `php artisan e2e:reset --env=e2e` again before re-running the read-only suite:

```bash
# 1. read-only (expects the fixed dataset)
php artisan e2e:reset --env=e2e
npm run test:e2e:clean

# 2. write (resets first, then mutates)
npm run test:e2e:clean-write

# 3. restore, then read-only again
php artisan e2e:reset --env=e2e
npm run test:e2e:clean
```

The write tests are **never** part of `test:e2e:core`, `test:e2e:audit`, or `test:e2e:clean`.

### Hydration tests (dev mode)

Hydration warnings are only printed by the development React build, so they cannot be caught by the production-build suites above. The `hydration` project runs against a separate **`next dev` server on port 3002** with its own `.next-dev-hydration` distDir (via `NEXT_DIST_DIR`), so it never collides with a normal dev server on port 3000 or the production e2e client on port 3001. The API is the e2e API on port 8001 (e2e database only); the spec resets that database itself and ensures the dev server via `tests/support/dev-server.ts` (an already-running server on port 3002 is reused).

```bash
npm run test:e2e:hydration
```

`tests/hydration.spec.ts` visits `/login`, Home, Buy (`/purchases/new`), Prices, More, a purchase detail page and a voucher print page in both languages (`en`/`my` via the `NEXT_LOCALE` cookie), logged out and logged in, at 390px and 1280px, and fails if any console message contains `hydrat` or `didn't match`. Add `http://localhost:3002` to the API's `CORS_ALLOWED_ORIGINS` in `.env.e2e` if you also want data calls to succeed from the dev client; the hydration assertions themselves do not depend on API data.

### Important notes

- The existing `test:e2e:core` and `test:e2e:audit` projects run against the **local development API** (port 8000) and are **never** run against the e2e API.
- The `clean-data` tests are read-only and run first, against a freshly reset dataset. Write tests (`clean-data-write`) run only after a reset, and you must run `php artisan e2e:reset --env=e2e` after any write test before re-running the read-only suite.
- The e2e API CORS origins include `http://localhost:3001` (configured in `.env.e2e.example`).
- The API README documents two different stock shapes: the dedicated `GET /stock/summary`, `/stock/valuation`, and `/stock/lots` endpoints (used by the **Stock** screen) return `data.items` / `data.grand_total` and lots keyed by `voucher_no` / `age_in_days`; the `GET /reports/stock` endpoint (used by the **Reports → Stock** tab) returns `data.summary` / `data.grand_total` / `data.items` with lots keyed by `purchase_voucher` / `age_days`. Do not interchange them.

## Project structure

```text
messages/                 English and Myanmar translation files
src/app/                  App Router routes
src/app/(app)/            Authenticated application shell and pages
src/app/login/            Public login page
src/components/layout/    Sidebar, header, language switcher, user menu
src/components/ui/        shadcn/ui components
src/config/navigation.ts  Role-aware navigation configuration
src/i18n/                 next-intl configuration and request setup
src/lib/api.ts            Axios instance and API response handling
src/lib/auth-store.ts     Minimal token/user store and hooks
src/lib/format.ts         Kyat, pound, and date formatters
```

## Localization

The locale is stored in the `NEXT_LOCALE` cookie, not in the URL. Supported
locales are English (`en`, default) and Myanmar (`my`). The language switcher in
the header updates the cookie and refreshes the current route.

All UI text must come from `messages/en.json` and `messages/my.json`. Do not add
hardcoded UI strings to components.

## Authentication

The auth store is intentionally minimal. It keeps a token, a placeholder user,
and a placeholder role (`owner` or `accountant`) in local storage. Login and
logout API calls will be wired up after the backend exposes auth endpoints.

The sidebar filters menu items by role. The accountant role does not see
Settings; the owner role sees every item.

## API client

`src/lib/api.ts` uses `NEXT_PUBLIC_API_URL`, attaches the stored Bearer token,
sends `Accept-Language` from the current locale, and unwraps the backend
`{ success, message, data, errors }` envelope. API failures are shown as Sonner
toasts. A `401` response clears the stored token and redirects to `/login`.

## Windows and OneDrive notes

This project is inside a OneDrive folder. OneDrive can lock `node_modules` or
`.next` during installs and builds. If a command fails with `EBUSY`, `EPERM`, or
a file-lock error:

1. Pause OneDrive syncing temporarily.
2. Exclude `node_modules` and `.next` from OneDrive sync.
3. Close any running `next dev` process and retry.

Deep folder paths can also exceed Windows limits. Keep the project close to the
drive root if long-path errors appear.

## Tooling note

The shadcn/ui registry host (`ui.shadcn.com`) was unreachable from the setup
network. The official shadcn component sources were copied from the
`shadcn-ui/ui` GitHub repository and adapted to use `@/lib/utils`. The
`components.json` file is present, so future shadcn commands can be used once
the registry is reachable.
