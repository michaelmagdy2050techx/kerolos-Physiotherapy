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

## Configuration (`backend/.env`)

| Variable | Purpose |
| --- | --- |
| `JWT_SECRET`, `FILE_SIGNING_SECRET` | Change in production. |
| `ROUTING_PROVIDER` | `osrm` (road distances via `OSRM_URL`) or `none`. If the provider is unreachable the planner falls back to a straight-line estimate and labels it as approximate. |
| `GEOCODER` | `nominatim` to locate patients from their address, or `none` (enter coordinates manually). |
| `STORAGE_DRIVER`, `UPLOAD_DIR` | Local file storage; add a cloud driver in `src/lib/storage.ts`. |

Password reset links are logged by the API (and shown on screen outside production) until an email provider is connected in `src/routes/auth.ts`.

## Free hosting (Render)

`render.yaml` deploys one free web service (API + web app on one URL) and a free PostgreSQL database.
In Render: **New → Blueprint**, pick this repository and branch, then **Apply**. Demo data is added on the first start only.

Free-plan limits: the service sleeps after 15 minutes idle (first visit then takes about a minute), uploaded files are lost when it restarts, and the free database expires after 30 days.
