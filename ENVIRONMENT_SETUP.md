# AEROGUARD — Environment & Deployment Setup

Never commit `.env.local` or expose server-side API keys to the browser. Reference template: [`.env.example`](file:///d:/DESKTOP/Desktop/AEROSAFE/.env.example).

---

## 1. Environment Variables

| Variable | Scope | Required? | Purpose & Behavior if Omitted |
|---|---|---|---|
| `GEMINI_API_KEY` | Server-only | Recommended | Powers conversational **Aero AI** via Google Gemini. If omitted, Aero AI uses deterministic structured safety briefings. |
| `GEMINI_MODEL` | Server-only | Optional | Defaults to `gemini-flash-latest` with automatic fallback to `gemini-flash-lite-latest` and `gemini-3.5-flash`. |
| `AEROGUARD_SESSION_SECRET` | Server-only | **Required in Prod** | Signs HMAC-SHA256 `aeroguard_session` cookies. In production, omitting it triggers a per-process random fallback (sessions reset on restart). |
| `OPENAQ_API_KEY` | Server-only | Optional | Enables live OpenAQ v3 nearby ground monitoring stations. If omitted, AEROGUARD clearly falls back to Open-Meteo modelled estimates. |
| `NEXT_PUBLIC_SUPABASE_URL` | Public URL | Optional (Cloud) | Supabase project URL for cloud Postgres/Auth migration ([`001_initial_schema.sql`](file:///d:/DESKTOP/Desktop/AEROSAFE/supabase/migrations/001_initial_schema.sql)). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public Anon | Optional (Cloud) | Supabase anon key. Locally, zero-config persistence runs via `.data/aeroguard.json`. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only | Optional (Cloud) | Server-side admin operations if migrating to Supabase. Never expose to client. |
| `NEXT_PUBLIC_MAP_STYLE_URL` | Public URL | Optional | Custom MapLibre style URL (defaults to OpenStreetMap raster tiles). |
| `AEROGUARD_DB_PATH` | Server-only | Optional (Tests) | Overrides `.data/aeroguard.json` path (used by automated Vitest isolation tests). |

---

## 2. Local Development & Production Commands

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env.local
# Add GEMINI_API_KEY and AEROGUARD_SESSION_SECRET in .env.local

# 3. Run automated tests, typecheck & lint
npm test
npm run typecheck
npm run lint

# 4. Run development server
npm run dev

# 5. Production build & start
npm run build
npm run start
```

---

## 3. Cloud Deployment Checklist (Vercel / Node Host)

1. Set `AEROGUARD_SESSION_SECRET`, `GEMINI_API_KEY`, and optionally `OPENAQ_API_KEY` in host environment variables.
2. For multi-instance serverless deployment (Vercel), connect Supabase by applying [`001_initial_schema.sql`](file:///d:/DESKTOP/Desktop/AEROSAFE/supabase/migrations/001_initial_schema.sql) and updating [`repository.ts`](file:///d:/DESKTOP/Desktop/AEROSAFE/src/lib/db/repository.ts) to read/write via [`server.ts`](file:///d:/DESKTOP/Desktop/AEROSAFE/src/lib/supabase/server.ts) instead of local filesystem `.data/aeroguard.json`.
3. Replace in-memory `checkRateLimit` in [`cache.ts`](file:///d:/DESKTOP/Desktop/AEROSAFE/src/lib/env/cache.ts) with distributed Redis/Upstash if running multiple serverless regions.
