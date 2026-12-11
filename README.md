# READORA – Smart University Library System

A React + TypeScript university library management application with separate Administrator, Faculty and Student portals.

## Authentication

READORA uses standard identifier/email + password login. Firebase Authentication and Google Sign-In have been removed.

- Administrator: institutional email + password
- Faculty: Faculty ID or institutional email + password
- Student: Student ID or institutional email + password

### Local Demo Mode

The project starts in Demo Mode by default so the portals can be explored before the Java backend is available.

| Portal | Demo identifier |
|---|---|
| Administrator | `admin@readora.edu` |
| Faculty | `FAC-2026-001` |
| Student | `STU-2026-0104` |

In Demo Mode, use any passphrase with at least 4 characters. Demo credentials are only for preview; they are not secure production accounts.

## Run locally

Prerequisites: Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

The application uses the local demo dataset by default.

## Connect the Java backend

The production authentication and data layer is designed for Java 21 + Spring Boot + PostgreSQL.

1. Start the Spring Boot API at `http://localhost:8080`.
2. Copy `.env.example` to `.env`.
3. Set `VITE_DEMO_MODE=false`.
4. Set `VITE_API_BASE_URL=http://localhost:8080/api/v1`.
5. Restart the React development server.

Authentication endpoints:

- `POST /auth/admin/login`
- `POST /auth/faculty/login`
- `POST /auth/student/login`
- `POST /auth/student/register`
- `POST /auth/logout`
- `GET /auth/me`

The backend must validate the user's password and role, store passwords using a secure password hash, issue the authenticated session, and enforce role-based permissions. The frontend must never be treated as the security boundary.

See [READORA_BACKEND_HANDOFF.md](./READORA_BACKEND_HANDOFF.md) for the API contract and backend integration specification.


## Deploy to Vercel

This repository is configured for Vercel with a Vite static frontend and server-side ORA endpoints.

1. Push this project to GitHub.
2. Import the repository in Vercel.
3. Keep the Framework Preset as Vite, Build Command as `npm run build`, and Output Directory as `dist`.
4. Add `VITE_DEMO_MODE=true` for the first demo deployment.
5. Add `GEMINI_API_KEY` as a server-only Vercel environment variable if ORA should answer using Gemini. Do not prefix it with `VITE_`.
6. Redeploy after changing environment variables.

The `/api/ora/health` and `/api/ora/generate` routes are deployed as Vercel Functions. The Java Spring Boot API is separate and is not deployed by this Vite project. Until that backend is deployed, the app runs with isolated demo data.
