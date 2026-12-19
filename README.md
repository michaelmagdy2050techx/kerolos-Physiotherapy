# PhysioCare — Physiotherapy Patient Management

Next.js (frontend) · Express + Prisma + PostgreSQL (backend) · Arabic (RTL, default) / English.

## Run locally

```bash
docker compose up -d          # PostgreSQL (or use your own; set DATABASE_URL in backend/.env)
npm run setup                 # install, create schema, seed demo data
npm run dev:api               # API  → http://localhost:4000
npm run dev:web               # Web  → http://localhost:3000
```

Demo login: `doctor@physio.test` / `Password123` (or phone `+201000000000`).

Tests: `npm test` (API end-to-end against the database in `backend/.env`).

## Try it in the browser (GitHub Codespaces)

Code → Codespaces → Create codespace on this branch. A terminal opens and builds the app (about 5 minutes); when it shows `PhysioCare running on port 3000`, open the Ports tab → port 3000. If it stops, run `bash .devcontainer/serve.sh`; `bash .devcontainer/doctor.sh` shows what is missing.

## Configuration (`backend/.env`)

| Variable | Purpose |
| --- | --- |
| `JWT_SECRET`, `FILE_SIGNING_SECRET` | Change in production. |
| `ROUTING_PROVIDER` | `osrm` (road distances via `OSRM_URL`) or `none`. If the provider is unreachable the planner falls back to a straight-line estimate and labels it as approximate. |
| `GEOCODER` | `nominatim` to locate patients from their address, or `none` (enter coordinates manually). |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Store files in Supabase Storage (private bucket `SUPABASE_BUCKET`, default `physio-files`). Without them files go to `UPLOAD_DIR` on disk. |

Password reset links are logged by the API (and shown on screen outside production) until an email provider is connected in `src/routes/auth.ts`.

## Free hosting: Supabase (data + files) and Render (app)

Supabase stores the database and uploaded files; Render runs the app (Supabase cannot run a Node server).

1. **Supabase** → new project. Copy:
   - **Connect → Session pooler** connection string (IPv4), with your database password filled in → `DATABASE_URL`
   - **Project Settings → API**: Project URL → `SUPABASE_URL`, `service_role` key → `SUPABASE_SERVICE_ROLE_KEY`
2. **Render** → New → Blueprint → this repository → paste the three values → Apply.

Tables and demo data are created on the first start. The private `physio-files` bucket is created on the first upload.
Free-plan limits: Render sleeps after 15 minutes idle; a Supabase project with no activity for a week is paused (resume it from the dashboard).
## Free hosting (Koyeb + Neon)

The `Dockerfile` runs the whole app in one container (works on Koyeb or any Docker host).

1. Create a free database at neon.com and copy its **direct** (non-pooled) connection string.
2. On Koyeb: **Create Web Service → GitHub**, pick this repository, builder **Dockerfile**, port **8000**.
3. Environment variables: `DATABASE_URL` (from Neon), `JWT_SECRET` and `FILE_SIGNING_SECRET` (any long random text).

Demo data is added on the first start only. Add the Supabase variables above to keep uploaded files across restarts.
