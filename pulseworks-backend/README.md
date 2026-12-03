# pulseworks-backend

Express + MongoDB REST API for PulseWorks AI.

## Run
```bash
cd pulseworks-backend
npm install
cp .env.example .env      # set MONGODB_URI and CORS_ORIGINS
npm run dev               # http://localhost:4000/api/health
npm test                  # sanitiser unit tests (no database needed)
```

## Security layers (request order)
| # | Layer | File |
|---|-------|------|
| 1 | Request id (`X-Request-Id`) | `middleware/security.js` |
| 2 | **Helmet**: strict `default-src 'none'` CSP, no-referrer, HSTS (prod), nosniff, frameguard, no `X-Powered-By` | `middleware/security.js` |
| 3 | **CORS allowlist** from `CORS_ORIGINS` (no `*`), methods/headers restricted, no credentials; others get 403 | `middleware/security.js` |
| 4 | `Cache-Control: no-store`, global + tighter write rate limit | `middleware/security.js` |
| 5 | JSON-only writes (415 otherwise), 10 kb body limit | `app.js` |
| 6 | **Sanitiser**: strips `$operator`, dotted and `__proto__` keys, null bytes, deep nesting | `middleware/sanitize.js` |
| 7 | **Zod validation** per route: strict schemas (unknown fields = 400), HTML tags/control chars stripped, lengths, enums, real calendar dates, ObjectId params | `validators/` |
| 8 | Mongoose `sanitizeFilter` + `strictQuery`, filters built only from validated fields, escaped regex search | `config/db.js`, `controllers/` |
| 9 | **Global error middleware**: one JSON error shape, Zod/Mongoose/duplicate-key/bad-JSON mapped to 4xx, 5xx hide internals in production | `middleware/errorHandler.js` |

Error shape: `{ "error": { "code", "message", "details"?, "requestId" } }`

## Endpoints (`/api`)
| Method | Path | Notes |
|---|---|---|
| GET | `/health` | 200 when MongoDB is connected, else 503 |
| GET | `/tasks` | `page, limit(≤100), status, priority, assignee, q, sort` |
| POST | `/tasks` | body: `title, assignee, dueDate` + optional `description, assigneeId, priority, status, tags[]` |
| GET / PATCH / DELETE | `/tasks/:id` | PATCH is partial |
| GET | `/users` | `page, limit, q, role, sort` |
| POST | `/users` | body: `name, email, password, jobTitle?` (password is bcrypt-hashed, never returned) |
| GET / PATCH / DELETE | `/users/:id` | PATCH accepts `name, email, jobTitle` |

```bash
curl -X POST localhost:4000/api/tasks -H 'Content-Type: application/json' \
  -d '{"title":"Set up CI","assignee":"Asha Rao","dueDate":"2026-12-20","priority":"high","tags":["devops"]}'
curl 'localhost:4000/api/tasks?status=todo&q=ci&sort=dueDate'
curl -X PATCH localhost:4000/api/tasks/<id> -H 'Content-Type: application/json' -d '{"status":"done"}'
```
Task JSON matches the frontend model (`id, title, description, assignee, priority, status, dueDate, tags`).

## AI Task Auto-Summarizer
`POST /api/ai/summarize` with `{ today, tasks: [{ title, description?, status, priority, dueDate }] }` (1-20 tasks). Set `AI_API_URL`, `AI_API_KEY`, `AI_MODEL` in `.env`. Limits: 5/min per IP and 100/hour overall, on top of the global write limit. Task text is sent to the AI provider.

## Known limits (planned for the auth day)
- **No authentication yet**: every endpoint is open. `role`/`isActive` and password changes are deliberately not writable through the API until JWT auth + RBAC exist.
- Add `Authorization` to CORS `allowedHeaders` when JWT is introduced.
