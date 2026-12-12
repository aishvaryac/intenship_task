PULSEWORKS AI — FIXED DEPLOYMENT PACKAGE
=======================================

Project structure
- front/: React + Vite frontend (deploy to Vercel)
- backend/: Express + Socket.IO API (deploy to Render)
- MongoDB Atlas: persistent database

LOCAL DEVELOPMENT (Windows PowerShell)
1. Terminal 1:
   cd backend
   Copy-Item .env.example .env
   # Edit backend/.env and set MONGO_URL and JWT_SECRET. Add optional AI/Cloudinary keys only if used.
   npm install
   npm start

2. Terminal 2:
   cd front
   npm install
   npm run dev

3. Open http://localhost:5173

API PATHS (these are the actual routes in this project)
- POST /auth/register
- POST /auth/login
- POST /auth/logout
- GET  /auth/current (Bearer token)
- POST /tasks/create (Bearer token)
- GET  /tasks/getTask (Bearer token)
- GET  /tasks/getTask/:id (Bearer token)
- PUT  /tasks/update/:id (Bearer token)
- DELETE /tasks/delete/:id (Bearer token)
- GET  /api/health
- Socket.IO uses the backend origin at /socket.io

DEPLOYMENT
A. Backend on Render
1. Push this project to GitHub.
2. In Render, create a Blueprint from the repository (render.yaml is included), or create a Web Service manually.
3. If creating manually, set Root Directory = backend, Build Command = npm ci, Start Command = npm start.
4. Set these Render environment variables:
   NODE_ENV=production
   CLIENT_URL=https://sece-lyart.vercel.app
   MONGO_URL=<your MongoDB Atlas connection string>
   JWT_SECRET=<long random secret>
   Add OPENROUTER_API_KEY and CLOUDINARY values only if those features are used.
5. In MongoDB Atlas > Network Access, allow the Render service's outbound access as appropriate. For a quick test, Atlas allows 0.0.0.0/0, but this broad rule is less restrictive; use it only if you understand the exposure and secure the database user with a strong password.
6. After deploy, open https://YOUR-BACKEND.onrender.com/api/health. It should return server running and mongodb connected.

B. Frontend on Vercel
1. Import the GitHub repository into Vercel.
2. Set Root Directory = front.
3. Framework = Vite; Build Command = npm run build; Output Directory = dist.
4. In Vercel > Settings > Environment Variables, set BOTH variables for Production (and Preview if needed):
   VITE_API_URL=https://YOUR-BACKEND.onrender.com
   VITE_SOCKET_URL=https://YOUR-BACKEND.onrender.com
5. Redeploy after setting the variables. Vite embeds these values at build time.

IMPORTANT
- Replace YOUR-BACKEND with the exact Render service hostname; do not include /auth or /socket.io in the base URL.
- CLIENT_URL on Render must exactly match the deployed Vercel origin (no trailing slash). For multiple frontend origins, separate them with commas.
- Login/register paths are /auth/login and /auth/register, not /api/auth/... .
- Never commit backend/.env. This fixed archive deliberately excludes the uploaded .env file and generated build output.
- Do not rely on the local JSON fallback for production persistence. A Render restart can discard local filesystem data; connect MongoDB Atlas and verify /api/health reports mongodb: connected.
- The frontend's Docker/Vite dev container is for local development. It does not host your persistent Socket.IO backend.
