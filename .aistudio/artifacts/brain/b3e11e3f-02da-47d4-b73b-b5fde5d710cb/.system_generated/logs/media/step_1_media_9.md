# PulseWorks AI – Full-Stack Task Management

This project contains a React/Vite frontend (`front/`) and an Express backend (`backend/`).

## Requirements
- Node.js 20+ (Node.js 22 LTS recommended) and npm
- MongoDB Atlas or a local MongoDB server
- Optional: Cloudinary credentials for image uploads
- OpenRouter API key for the AI chat endpoint
- OpenAI API key for PDF embeddings and semantic PDF search

## 1. Configure the backend

Open PowerShell in the project folder:

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Open `backend/.env` and set at least:

```env
PORT=3000
CLIENT_URL=http://localhost:5173
MONGO_URL=your_mongodb_connection_string
JWT_SECRET=your_long_random_secret
OPENROUTER_API_KEY=your_openrouter_key
```

For PDF upload + semantic search, also set:

```env
OPENAI_API_KEY=your_openai_api_key
OPENAI_EMBEDDING_MODEL=text-embedding-3-small
OPENAI_EMBEDDING_DIMENSIONS=1536
```

For Cloudinary image uploads, set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`.

Start the backend **once**:

```powershell
npm start
```

Keep this terminal open. The backend listens at `http://localhost:3000`.
Do not run `npm start` repeatedly in the same port. If you see `EADDRINUSE`, check the actual listener with:

```powershell
netstat -ano | findstr :3000
```

Only stop a PID on a line showing `LISTENING`; use the PID shown at the end of that line:

```powershell
taskkill /PID <PID_FROM_LISTENING_LINE> /F
```

If there is no `LISTENING` line, do not run `taskkill`; simply start the backend.

## 2. Configure and start the frontend

Open a **second** PowerShell terminal in the project folder:

```powershell
cd front
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`).

The frontend defaults to `http://localhost:3000` for API and Socket.IO in development. If needed, copy `front/.env.example` to `front/.env.local` and edit `VITE_API_URL` / `VITE_SOCKET_URL`.

## 3. Verify the backend

Open:

- Health: `http://localhost:3000/api/health`
- Root: `http://localhost:3000/`

The health endpoint reports whether MongoDB is connected. Auth and task endpoints may use the project's local fallback store when Atlas is unavailable; PDF document storage and vector search require MongoDB Atlas.

## 4. PDF semantic search setup

PDF upload endpoints require login. The flow:
1. Extract selectable text from the PDF.
2. Create embeddings using the OpenAI Embeddings API.
3. Store chunks and vectors in MongoDB Atlas.
4. Retrieve relevant chunks with Atlas Vector Search.
5. Generate the answer using OpenRouter.

Create an Atlas Vector Search index named `pdf_vector_index` on the `pdf_chunks` collection:

```json
{
  "fields": [
    { "type": "vector", "path": "embedding", "numDimensions": 1536, "similarity": "cosine" },
    { "type": "filter", "path": "documentId" },
    { "type": "filter", "path": "ownerId" }
  ]
}
```

If `OPENAI_EMBEDDING_DIMENSIONS` changes, update `numDimensions` to the same value. Scanned/image-only PDFs need OCR before upload. If a PDF produces a `bad XRef entry`/parse error, re-save it using a PDF viewer's **Print to PDF** or **Save As** option and upload the repaired file.

## 5. Task CRUD API

| Action | Method | URL |
|---|---|---|
| Create task | POST | `http://localhost:3000/tasks/create` |
| Get tasks | GET | `http://localhost:3000/tasks/getTask` |
| Get one task | GET | `http://localhost:3000/tasks/getTask/TASK_ID` |
| Update task | PUT | `http://localhost:3000/tasks/update/TASK_ID` |
| Delete task | DELETE | `http://localhost:3000/tasks/delete/TASK_ID` |

## Security notes
- Never commit or share `.env` files, API keys, MongoDB credentials, JWT secrets, or Cloudinary secrets.
- Rotate credentials if they were previously included in a shared ZIP, source file, screenshot, or Git commit.
- Do not use `npm audit fix --force` without reviewing the breaking changes first.
