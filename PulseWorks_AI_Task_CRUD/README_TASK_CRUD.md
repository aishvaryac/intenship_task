# PulseWorks AI – Task CRUD setup

This project includes a React/Vite frontend and an Express/MongoDB backend. The Tasks page supports **Create (POST), Read (GET), Update (PUT), and Delete (DELETE)**.

## 1. Requirements
- Node.js (current LTS recommended) and npm
- A MongoDB database (local MongoDB or MongoDB Atlas)

## 2. Configure the backend
Open a terminal in the `backend` folder and run:

```bash
npm install
```

Copy `.env.example` to `.env`, then replace the example value with your actual MongoDB connection string:

```env
MONGO_URL=mongodb+srv://YOUR_USERNAME:YOUR_PASSWORD@YOUR_CLUSTER/YOUR_DATABASE
PORT=3000

# Cloudinary credentials (Cloudinary Console -> Dashboard)
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

Start the backend:

```bash
npm run dev
```

Keep this terminal running. The backend uses `http://localhost:3000`.

## 3. Start the frontend
Open a **second terminal** in the `front` folder and run:

```bash
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`). Click **Tasks** in the navigation bar, or open `http://localhost:5173/tasks`.

## 4. CRUD API routes
| Action | Method | URL |
|---|---|---|
| Create task | POST | `http://localhost:3000/tasks/create` |
| Get all tasks | GET | `http://localhost:3000/tasks/getTask` |
| Get one task | GET | `http://localhost:3000/tasks/getTask/TASK_ID` |
| Update task | PUT | `http://localhost:3000/tasks/update/TASK_ID` |
| Delete task | DELETE | `http://localhost:3000/tasks/delete/TASK_ID` |

For POST/PUT in Postman, choose **Body → raw → JSON** and send:

```json
{
  "title": "Learn React",
  "description": "Practice React concepts",
  "status": "pending",
  "priority": "high"
}
```

The Task page sends these requests automatically when you use its Add, Edit/Update, and Delete buttons.

## 5. Task image attachments (Cloudinary)
Each task can have one optional image attachment.

- Allowed types: JPG, PNG, GIF, WEBP. Maximum size: **5 MB** (checked in the browser and on the server).
- The image is uploaded to Cloudinary (folder `pulseworks/task-attachments`) and only its **HTTPS URL** is saved in MongoDB (`attachment` field, plus `attachmentPublicId` used for cleanup).
- Editing a task with a new image replaces the old one on Cloudinary; "Remove image" clears it; deleting a task deletes its image too.

`POST /tasks/create` and `PUT /tasks/update/TASK_ID` accept **multipart/form-data** (Postman: Body -> form-data) with the text fields above plus an optional file field named `attachment`. To clear an image on update, send `removeAttachment=true`. Plain JSON bodies still work for text-only requests.

A standalone `POST /upload` (file field `attachment`) uploads an image and returns `{ url, publicId }`.

## Notes
- Do not share your `.env` file or MongoDB password.
- `node_modules` is intentionally not included in this ZIP; run `npm install` in both `backend` and `front`.
- The app requires a working MongoDB connection before the backend can start.
