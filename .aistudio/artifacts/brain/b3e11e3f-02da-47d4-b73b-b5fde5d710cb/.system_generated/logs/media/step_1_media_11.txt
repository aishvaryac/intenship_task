PULSEWORKS AI - USER-SCOPED TASK MANAGEMENT

Project folders:
- backend: Express + MongoDB API
- front: React + Vite frontend

IMPORTANT SECURITY:
- The original .env files and Git history were intentionally excluded from this ZIP.
- Do not share database passwords, Cloudinary secrets, JWT secrets, or tokens.
- Copy backend/.env.example to backend/.env and fill in your own credentials locally.
- If any credentials were previously shared or committed, rotate them before use.

SETUP

1) Backend
   Open a terminal:
     cd backend
     npm install
     npm start

   Configure backend/.env first:
     MONGO_URL=your MongoDB connection string
     JWT_SECRET=a long random secret
     PORT=3000
     CLOUDINARY_* values only if using image upload

2) Frontend (open a second terminal)
     cd front
     npm install
     npm run dev

   Open the Vite URL, normally http://localhost:5173

USER TASK WORKFLOW
- Register using name, email, and password.
- Log in using that email and password.
- Create, view, update, and delete tasks.
- Every task is stored with the authenticated user's MongoDB ID.
- Task list, read, update, and delete API operations are filtered by that user ID.
- Log out and sign in as another user to see a separate task list.

API AUTHENTICATION
- This project uses JWT Bearer authentication.
- Login returns a token; the frontend stores it in localStorage and sends it in the Authorization header.
- This is a learning/demo setup. For production, use an appropriately reviewed secure session strategy.

TROUBLESHOOTING
- If MongoDB fails to connect, check Atlas cluster status, database user, network access allowlist, and MONGO_URL.
- If port 3000 is busy, change PORT in backend/.env and update the frontend API base URL in front/src/services/api.js and login/register fetch URLs.
- The frontend package lockfile was excluded because the uploaded one contained merge-conflict markers. `npm install` will create a fresh lockfile.
