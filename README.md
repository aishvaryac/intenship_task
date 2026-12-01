# PulseWorks AI - Secure Enterprise Workspace

Production-grade SaaS workspace built incrementally: task tracking, cloud attachments,
role-based auth, real-time collaboration and RAG document AI.

## Day 1 scope
- Repository + `.env.example` configuration
- Dynamic system banner (env driven, offline-aware, live clock, dismissible)
- Responsive dashboard shell: Navbar, Sidebar, Task Card
- Task creation form validated client-side with Zod (via react-hook-form)

## Day 2 scope
- Multi-page workspace with a dependency-free hash router: `#/dashboard`, `#/tasks`, `#/analytics`, `#/settings`
- **Tasks**: filter by status/priority, sort, search (navbar search is wired in), create, delete, **Import from API**
- **Analytics**: completion %, overdue / due-soon, breakdowns by status, priority, assignee (pure CSS charts)
- **Settings**: validated preferences (name, default priority, import size, compact cards), API connection test, data reset
- **Safe external API consumption** (`src/services/apiClient.js`): https-only host allowlist, no cookies/credentials,
  timeout + cancel, bounded retries with backoff (GET, 5xx/429/network only), no redirects, content-type and size checks,
  Zod validation of every response, user-safe error messages, 60s cache

<<<<<<< HEAD
=======
<<<<<<< HEAD
>>>>>>> c47381f9020c06bf4acc2fe0f4fccc16a2a032a2
## Day 2 hardening (review pass)
- API client now enforces the 1 MB cap **while streaming** (byte-counted, stream cancelled), not after the whole body is buffered
- Errors that occur mid-download (timeout / dropped connection / cancel) map to friendly messages
- Tasks loaded from `localStorage` are re-validated with Zod; corrupt entries are dropped instead of crashing the Tasks page
- "Today", overdue and the due-date check use the user's **local** date (`src/lib/dates.js`) instead of UTC

<<<<<<< HEAD
=======
=======
>>>>>>> 7bd719004e245725aa4bbc4199b6e91fbab56221
>>>>>>> c47381f9020c06bf4acc2fe0f4fccc16a2a032a2
## Run
```bash
git init
npm install
cp .env.example .env
npm run dev
```

## Structure
```
src/
  config/env.js            validated env variables (incl. external API allowlist)
  services/                apiClient (hardened fetch), externalTasks (API -> tasks mapping)
  pages/                   Dashboard, Tasks, Analytics, Settings
  lib/stats.js             analytics calculations
<<<<<<< HEAD
  lib/dates.js             local-date helpers
=======
<<<<<<< HEAD
  lib/dates.js             local-date helpers
=======
>>>>>>> 7bd719004e245725aa4bbc4199b6e91fbab56221
>>>>>>> c47381f9020c06bf4acc2fe0f4fccc16a2a032a2
  schemas/settingsSchema.js
  schemas/taskSchema.js    Zod task schema
  hooks/                   useTasks, useSettings, useRoute, useAsync, useSystemStatus
  components/              SystemBanner, Navbar, Sidebar, TaskCard, TaskForm, DashboardLayout
  styles/global.css
```

## Changing the external API
Edit `.env`: set `VITE_EXTERNAL_API_URL` and add its hostname to `VITE_EXTERNAL_API_ALLOWED_HOSTS`.
Requests to any host not on that list are blocked before they leave the browser. If the API needs a key,
call it through your own backend (never put secrets in `VITE_` variables).

## First commit
```bash
git add .
git commit -m "feat: init pulseworks-ai with banner, dashboard shell and zod task form"
```
<<<<<<< HEAD

## Backend (`pulseworks-backend/`)
Express API with Helmet, an origin-restricted CORS allowlist, request sanitisation, Zod validation,
global error middleware and Mongoose `Task` / `User` models with CRUD routes (`/api/tasks`, `/api/users`).
See [`pulseworks-backend/README.md`](pulseworks-backend/README.md). The frontend's `VITE_API_BASE_URL`
already points at `http://localhost:4000/api`.
=======
>>>>>>> c47381f9020c06bf4acc2fe0f4fccc16a2a032a2
