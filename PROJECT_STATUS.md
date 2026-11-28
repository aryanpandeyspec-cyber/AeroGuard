# AEROGUARD — Project Status & Architecture Log

> **Challenge:** Prompt Wars Season 6 | Challenge 06 — Urban Air Quality Assistant  
> **Philosophy:** "Don't just tell families how polluted their environment is. Help them understand what to do about it."

## Architecture & Implementation Plan

1. **Foundation & Design System:** Next.js 15 App Router + TypeScript + Tailwind CSS v4 with custom **Claymorphism** tokens (`#F8F7F0` warm ivory, `#DDF3E5` soft mint, `#A8D5B5` sage green, `#276749` deep forest, `#DCEEFF` sky blue, `#EAE3FA` soft lavender, `#FFE8B6` warm amber, `#F7D5D1` soft coral, `#24352D` ink) and `Inter` + `Nunito Sans`.
2. **Database & Auth:** Normalized 21-table PostgreSQL schema with Supabase RLS (`supabase/migrations/001_initial_schema.sql`), plus a zero-config persistent local server store (`.data/aeroguard.json`) with HMAC-signed HTTP-only session cookies and strict per-user household isolation.
3. **Environmental Intelligence Layer:** Provider-independent adapters (`OpenAQ v3`, `Open-Meteo Air Quality + Geocoding`), strict separation of observations vs. forecasts, regional AQI adapters (`US_EPA`, `INDIA_CPCB`, `EU_EAQI`) separate from WHO 2021 guidelines, TTL caching, and validation.
4. **Deterministic Safety Intelligence Engine:** Independent rule engine (`src/lib/safety/engine.ts`) producing auditable, evidence-linked recommendations (`ruleVersion: aeroguard-safety-v1.0`), personalized by member age group, sensitivities, and scheduled activities.
5. **Aero AI Assistant:** Server-side Gemini API integration (`src/lib/ai/aero.ts`) grounded strictly in validated household + environmental context, with post-generation safety validation, 3 explanation styles (`simple`, `detailed`, `child`), and graceful fallback to deterministic structured safety briefings if `GEMINI_API_KEY` is missing/unavailable.
6. **Core Household Modules:** Family Protection Center, Home Air Coach (source control, ventilation, filtration, ESP32-ready indoor readings, purifier maintenance), Air-Aware Family Scheduler + Routine Memory + Better-Time Finder, Family Air Broadcast, Pollution Event Mode, Clean Route Planner (OSRM + MapLibre GL JS + honest spatial resolution notice), Sustainable Daily Choices, Family Impact & Insights, and Settings/Privacy/Consent/Account Deletion.

---

## Status Tracker

### Completed Features
- [x] Phase 1: Next.js + TypeScript + Tailwind v4 Claymorphism design system & 21-table Supabase SQL + RLS schema
- [x] Phase 2: Environmental providers (`Open-Meteo` live + `OpenAQ v3` adapter), unit normalization, validation, caching, regional AQI adapters (`US_EPA`, `INDIA_CPCB`, `EU_EAQI`), separate WHO 2021 checks
- [x] Phase 3: Deterministic Safety Intelligence Engine + Better-Time Finder + Aero AI Assistant (Gemini + safety validator + deterministic fallback)
- [x] Phase 4: Auth & 6-step progressive Onboarding, Family Air Intelligence Dashboard (`HOME`), Family Protection Center (`FAMILY`), Home Air Coach + ESP32-ready schema + Purifier Companion, Air-Aware Scheduler + Routine Memory, Family Air Broadcast, Pollution Event Mode
- [x] Phase 5: Interactive MapLibre Map + Clean Route Planner (`EXPLORE`), Sustainable Daily Choices + Readiness Scorecard + Event History + Action Logs (`INSIGHTS`), Settings & Privacy/Consent/Account Deletion
- [x] Phase 6 (Build & Unit Tests): `npm test` (12/12 passed), `npm run typecheck` (0 errors), `npm run build` (0 errors)

- [x] Phase 6 (Live Integration Verification): Live HTTP E2E check verified `GET /`, `POST /api/auth/signup`, `GET /api/workspace` (live Open-Meteo New Delhi AQI 351 Very Poor / India CPCB), `POST /api/aero`, `POST /api/routes/plan` (2 OSRM routes, 16.6 km), and `DELETE /api/auth/me`. Chrome DevTools visual browser check could not attach (`DevToolsActivePort` not open on local Chrome).

### In-Progress Features
- None.

### API Integrations & Credentials Status
- **Open-Meteo Air Quality & Geocoding:** Active live (verified HTTP 200 in E2E run).
- **OSRM Routing & OpenStreetMap Tiles:** Active live (verified 2 routes returned in E2E run).
- **OpenAQ v3 (`OPENAQ_API_KEY`):** Adapter implemented; gracefully reports unconfigured when unset and falls back to clearly-labelled Open-Meteo atmospheric models.
- **Supabase (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`):** Full SQL + RLS migration and SSR client implemented; runs on local persistent server store when unset.
- **Gemini AI (`GEMINI_API_KEY`):** Server-side adapter implemented; runs in deterministic structured safety briefing mode when unset.

### Tests Executed
- `npm test` (Vitest): 3 test files, 12 tests passed (`tests/aqi-and-validation.test.ts`, `tests/safety-and-ai.test.ts`, `tests/permissions-and-persistence.test.ts`).
- `npm run typecheck`: Passed (0 errors).
- `npm run lint`: Passed (0 errors, 0 warnings).
- `npm run build`: Passed (22 static/dynamic routes, `/` First Load JS `238 kB`).
- Live production audit (`next start -p 3005`): Verified security headers, 401 unauth, 403 cross-household isolation, SECUNDRABAD small-city geocoding, cold/warm `/api/workspace` (`734 ms` / `10 ms`), full CRUD persistence, live Gemini AI (`4987 ms`, `aiProvider: "gemini"`), OSRM Clean Route Planner (`2402 ms`, `30.6 km`), and account deletion.

### Release Documentation Generated
- `RELEASE_AUDIT.md`, `FEATURE_TEST_REPORT.md`, `API_INTEGRATION_REPORT.md`, `SECURITY_AUDIT.md`, `PERFORMANCE_REPORT.md`, `ENVIRONMENT_SETUP.md`, `SUBMISSION_CHECKLIST.md`.

### Known Limitations
- Visual Chrome DevTools inspection was not executed because Chrome remote debugging (`DevToolsActivePort`) was not active in the user's Chrome profile.
- Without `OPENAQ_API_KEY`, ground monitoring stations show an honest unavailable notice and the app uses clearly-labelled Open-Meteo atmospheric model estimates.
- Without `GEMINI_API_KEY`, Aero AI uses deterministic structured safety briefings rather than generative phrasing.
- Street-level route air quality comparisons acknowledge regional grid coarseness (~11–40 km) rather than claiming street-by-street accuracy.
