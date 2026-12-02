# PulseWorks AI — CRUD, Authentication & RBAC

This project uses React + Vite, Express, MongoDB/Mongoose and Cloudinary.

## Features
- Member registration and login; passwords are hashed with bcrypt.
- JWT session is stored only in an **HttpOnly cookie** (not localStorage and not returned in JSON).
- Logout clears the cookie; `/auth/me` restores the signed-in user after refresh.
- Roles: `member` and `admin`. Public registration always creates a `member`.
- Members can create/read/update/delete only their own tasks.
- Admins can read/manage all tasks and view the user directory.
- Task image attachments: JPG, PNG, GIF or WEBP, maximum 5 MB, stored in Cloudinary.
- Protected APIs accept the HttpOnly cookie. Bearer JWT is also accepted for API clients if a token is issued by an approved auth flow.

## 1. Backend setup

```bash
cd backend
npm install
```

Copy `.env.example` to `.env` and fill in your own credentials:

```env
MONGO_URL=mongodb+srv://YOUR_USERNAME:YOUR_URL_ENCODED_PASSWORD@YOUR_CLUSTER/YOUR_DATABASE
PORT=3000
JWT_SECRET=generate_a_long_random_secret
CLIENT_ORIGIN=http://localhost:5173
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# Optional: create/promote the first admin account during backend startup.
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=use_a_unique_password_at_least_12_chars
```

Do not commit `.env`. A password with URL-reserved characters in `MONGO_URL` must be URL-encoded. Generate a JWT secret with:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Start the backend:

```bash
npm run dev
```

The backend listens on `http://localhost:3000`. MongoDB must be reachable before it starts.

## 2. Frontend setup

Open another terminal:

```bash
cd front
npm install
npm run dev
```

Open the Vite URL, normally `http://localhost:5173`.

## 3. First admin account

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in backend `.env` before starting the server. The server creates that account as an admin if it does not exist, or promotes the matching existing account to admin. Keep this password private and change it after first login. Remove the bootstrap variables after the admin has been created if you do not need the bootstrap behavior anymore.

All accounts created through `/register` are members. Never accept a role from public registration input.

## 4. Authentication endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/auth/register` | Create member account |
| POST | `/auth/login` | Login and set HttpOnly cookie |
| POST | `/auth/logout` | Clear session cookie |
| GET | `/auth/me` | Get current signed-in user |
| GET | `/auth/users` | Admin-only user directory |

Registration JSON:

```json
{ "name": "Member Name", "email": "member@example.com", "password": "at-least-8-characters" }
```

Login JSON:

```json
{ "email": "member@example.com", "password": "your-password" }
```

The login response contains the user profile, **not the JWT**. The browser receives `pulseworks_token` as an HttpOnly cookie. Axios uses `withCredentials: true`. In Postman, send login first and allow Postman's cookie jar to retain the `pulseworks_token` cookie for subsequent requests. Do not paste a password into the Bearer Token field.

## 5. Task endpoints

All task endpoints require a valid session cookie.

| Method | Endpoint | Access |
|---|---|---|
| POST | `/tasks/create` | Admin or member |
| GET | `/tasks/getTask` | Member's own tasks; admin sees all |
| GET | `/tasks/getTask/:id` | Owner or admin |
| PUT | `/tasks/update/:id` | Owner or admin |
| DELETE | `/tasks/delete/:id` | Owner or admin |

Create/update can use multipart form-data with image field `attachment`. To remove an existing image on update, send `removeAttachment=true`.

## 6. Role rules
- `member`: can manage only tasks where `task.user` is their own user ID.
- `admin`: can manage all tasks and call `GET /auth/users`.
- The server enforces roles and ownership. Hiding links in React is only a UI convenience, not the security boundary.

## 7. Cookie and deployment notes
- Local development uses `http://localhost` on both ports. CORS credentials are enabled for the Vite origin.
- In production, use HTTPS and set `NODE_ENV=production` so the cookie is marked Secure.
- For production deployments, configure a strict trusted `CLIENT_ORIGIN`, HTTPS, and a CSRF strategy appropriate to your deployment. Do not use wildcard CORS with credentials.
- Rotate any MongoDB, Cloudinary, or JWT credentials that have been shared in screenshots, source files, or chat. Never share `.env`, passwords, cookies, or tokens.
