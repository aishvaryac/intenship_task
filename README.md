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
