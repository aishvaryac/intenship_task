PulseWorks AI - fixed AI Ask integration

WHAT WAS FIXED
- Added /ai route to front/src/App.jsx.
- Added an always-visible AI Ask button to front/src/components/ui/Navbar.jsx.
- Connected front/src/Pages/AIChat.jsx to the actual backend endpoint POST http://localhost:3000/ai/ask.
- AI response reads the backend's `answer` field.
- AI Chat page can be opened without logging in. My Tasks remains protected.
- Removed the uploaded backend .env file from this copy for security. Use backend/.env.example to create your own backend/.env.

RUN THE PROJECT (from this PulseWorks_AI_Task_CRUD folder)
1. Open terminal here and run: npm install
2. Install frontend packages: npm --prefix front install
3. Install backend packages: npm --prefix backend install
4. Copy backend/.env.example to backend/.env and fill in your own MongoDB, Cloudinary, JWT, and OpenRouter values. Do not share .env publicly.
5. Terminal 1: npm run server
6. Terminal 2: npm run dev
7. Open http://localhost:5173 and click the yellow AI Ask button, or open http://localhost:5173/ai directly.

NOTES
- The AI endpoint is /ai/ask (not /api/ai).
- Backend runs on port 3000 by default. Frontend runs on port 5173.
- If you previously shared real API keys/passwords, rotate them in the relevant services and update your local backend/.env.
