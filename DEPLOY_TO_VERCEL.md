# Deploy READORA to Vercel

## What this setup deploys

- React + Vite frontend as a static Vercel site.
- ORA's `/api/ora/health` and `/api/ora/generate` endpoints as Vercel Node.js Functions.
- The existing Java Spring Boot + PostgreSQL backend is separate and is not deployed by this frontend project.

## Before deploying

Use Node.js 22.12+ (Node.js 26 is also supported by Vercel). From this project folder:

```powershell
npm.cmd install
npm.cmd run build
```

Confirm that the build completes and creates `dist`.

## Deploy with the Vercel CLI

```powershell
npx.cmd vercel
```

On the first run, sign in and follow the prompts:

- Set up a new project, or link the existing READORA Vercel project.
- Choose your personal/team scope.
- Project name: `readora-smart-library` (or another available name).
- Project directory: `./`.
- Framework: Vite.
- Build command: `npm run build`.
- Output directory: `dist`.

The command prints a Preview URL. Open it and test the routes before promoting a deployment to production.

When the preview works, deploy to production:

```powershell
npx.cmd vercel --prod
```

## Vercel environment variables

In Vercel Dashboard → Project → Settings → Environment Variables, configure:

| Name | Value | Scope |
|---|---|---|
| `VITE_DEMO_MODE` | `true` | Preview and Production |
| `GEMINI_API_KEY` | Your Gemini API key | Preview and Production (optional; server-only) |

Do not name the secret `VITE_GEMINI_API_KEY`. Any variable prefixed with `VITE_` is included in the browser bundle. `GEMINI_API_KEY` is read only by the server-side ORA function.

Redeploy after changing environment variables because Vite variables are read during the build.

Do not set `VITE_API_BASE_URL` to `http://localhost:8080` on the public deployment. A browser visiting Vercel would interpret localhost as the visitor's own computer. Keep Demo Mode enabled until the Spring Boot API is deployed to a public HTTPS URL.

## Verify after deployment

- Open the Vercel URL.
- Visit `/admin/login`, `/faculty/login`, and `/student/login` directly and refresh each page. The SPA rewrite should keep these routes working.
- Test the demo portals.
- Open `/api/ora/health`. It should return JSON. `available` is `true` only when `GEMINI_API_KEY` is configured.
- Test ORA only after adding the key.

## Important limitations

The current Demo Mode is for presentation and testing; it is not production authentication or shared persistent storage. Demo records are not a live PostgreSQL database. The ORA Vercel function receives the role and demo context supplied by the frontend, so it is not a trusted production authorization boundary. Before using real institutional accounts or personal student data, connect the app to the Java Spring Boot backend and make Spring Security derive the authenticated user and role from the verified session/JWT. Do not treat demo credentials as secure accounts.
