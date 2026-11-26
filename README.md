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
npm run dev        # Start the development server
npm run build      # Production build
npm run start      # Serve the production build
npm run lint       # ESLint
npm run typecheck  # TypeScript with --noEmit
```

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
