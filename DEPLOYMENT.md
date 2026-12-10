# Deploying PulseWorks AI

Frontend: **Vercel** · Backend: **Render** · Database: **MongoDB Atlas**
Deploy in this order: Atlas → Render → Vercel → back to Render (set `CLIENT_URL`).

## 1. MongoDB Atlas
1. Create a free **M0** cluster (pick a region near your Render region).
2. **Database Access** → add a user with a strong password (read/write on any database).
3. **Network Access** → add `0.0.0.0/0`. Render's free tier has no fixed outbound IP; access is still protected by TLS and the user password. (On a paid Render plan, use its static outbound IPs instead.)
4. **Connect → Drivers** → copy the `mongodb+srv://` string and add the database name:
   `mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/pulseworks?retryWrites=true&w=majority`
   URL-encode special characters in the password. `mongodb+srv` always uses TLS.

## 2. Render (backend)
1. Push this folder to GitHub (repo root = this folder, containing `render.yaml`).
2. Render → **New → Blueprint** → select the repo. It reads `render.yaml` (root dir `backend`, health check `/healthz`).
3. When prompted, fill the secrets: `MONGO_URI` (from step 1), `CLIENT_URL` (temporary `https://placeholder.vercel.app`; fixed in step 4), Cloudinary and OpenRouter keys. `JWT_SECRET` is generated automatically.
4. Deploy. Check `https://<service>.onrender.com/healthz` returns `{"status":"ok"}`.
   Note the free plan sleeps after inactivity; the first request can take about 50 seconds.

Manual alternative: New → Web Service, root dir `backend`, build `npm ci`, start `npm start`, and set the variables from `backend/.env.production.example`.

## 3. Vercel (frontend)
1. Vercel → **Add New → Project** → import the repo (root = this folder, framework Vite is auto-detected; `vercel.json` handles the SPA rewrites and security headers).
2. Environment variables (Production):
   - `VITE_API_BASE_URL` = `https://<service>.onrender.com/api` (must be https, or the build fails on purpose)
   - `VITE_APP_ENV` = `production`
3. Deploy and note the URL, e.g. `https://pulseworks-ai.vercel.app`.

## 4. Connect them (CORS)
In Render → Environment, set `CLIENT_URL` to the exact Vercel origin, with `https://`, no trailing slash, no wildcard:
`https://pulseworks-ai.vercel.app`
Add a custom domain with a comma: `https://pulseworks-ai.vercel.app,https://app.example.com`. Render redeploys automatically.

## What is enforced
| Concern | How |
|---|---|
| HTTPS everywhere | Render/Vercel serve TLS certificates automatically. The API 308-redirects plain-HTTP GET/HEAD and rejects other plain-HTTP methods with 426. Socket.IO handshakes over HTTP are refused. |
| HSTS | API: 1 year + includeSubDomains (helmet). Vercel: `Strict-Transport-Security` header in `vercel.json`. |
| No insecure frontend build | `vite.config.js` fails a production build unless `VITE_API_BASE_URL` is `https://`. |
| CORS | Exact-match allowlist from `CLIENT_URL`; unknown origins get 403. Credentials allowed only for listed origins. The API refuses to start in production if `CLIENT_URL` contains `http://`, wildcards or is empty. Same allowlist applies to Socket.IO. |
| Session cookie | `HttpOnly; Secure; SameSite=None` in production (needed because vercel.app and onrender.com are different sites). |
| Browser hardening | CSP, X-Frame-Options, nosniff, Referrer-Policy and Permissions-Policy on the frontend. |
| Database | Atlas TLS (`mongodb+srv`), credentials only in Render env vars. |

## Verify
```bash
curl -i http://<service>.onrender.com/healthz                       # 200 (health endpoint is exempt from the redirect)
curl -i -H "Origin: https://evil.example" https://<service>.onrender.com/    # 403 Origin not allowed by CORS
curl -i -X OPTIONS -H "Origin: https://<your-app>.vercel.app" \
  -H "Access-Control-Request-Method: POST" https://<service>.onrender.com/api/auth/login   # 204 + Access-Control-Allow-Origin
```
Then open the Vercel URL, register, log in and send a chat message (confirms cookie, CORS and WebSocket).

## Troubleshooting
- **Login works but you are logged out on refresh**: the cookie is blocked. Check `NODE_ENV=production` on Render and that you use the `onrender.com` and `vercel.app` https URLs. Safari and Brave may block third-party cookies; a custom domain for both (`app.example.com` and `api.example.com`) fixes this.
- **CORS error in the browser**: `CLIENT_URL` does not exactly match the origin (check the trailing slash and the `https`).
- **Atlas timeout**: Network Access list is missing `0.0.0.0/0`, or the password has unencoded special characters.
- **404 on page refresh**: `vercel.json` is missing from the project root.

## Fixes made to the original project while preparing this
- `package-lock.json` (frontend and backend) was out of sync with `package.json` (missing socket.io), which breaks `npm ci`. Regenerated.
- `src/pages/ChatPage.jsx` contained a literal `\n` and a duplicate `current` declaration, which failed the production build. Fixed, and incoming chat messages now only append to the open conversation.
- `src/styles/index.css`: moved the `@import` to the top (required by CSS).
- OpenRouter `HTTP-Referer` now uses `CLIENT_URL` instead of localhost.
