# AEROGUARD — Submission Checklist & Final Release Gate

**Project:** AEROGUARD (Prompt Wars Season 6 | Challenge 06 — Urban Air Quality Assistant)

| Gate Criterion | Status | Notes |
|---|---|---|
| Production build succeeds (`npm run build`) | **VERIFIED** | Compiled in `26.3s`, `22` static/dynamic routes built cleanly. |
| TypeScript & ESLint clean (`npm run typecheck`, `npm run lint`) | **VERIFIED** | `0` TypeScript errors; `0` ESLint errors, `0` warnings. |
| Automated unit & isolation tests (`npm test`) | **VERIFIED** | `12/12` tests passed across 3 Vitest suites. |
| No critical runtime errors on production server | **VERIFIED** | Tested `next start -p 3005` across all core API flows. |
| No fabricated environmental measurements | **VERIFIED** | Live Open-Meteo AQ + Weather, transparent timestamps, honest unavailable states. |
| Core Challenge 06 requirements implemented | **VERIFIED** | Low-emission routines, Home Air Coach indoor hacks, sustainable alternatives, location/lifestyle personalization, direct impact explanations. |
| Family workflows & household isolation tested | **VERIFIED** | Cross-household switch rejected (`403`), unauth rejected (`401`), full CRUD persistence verified. |
| AI failure & medical refusal safeguards | **VERIFIED** | `validateAiOutputAgainstRules` + deterministic medical guard + deterministic fallback verified. |
| API failure fallback works | **VERIFIED** | OpenAQ missing key falls back cleanly to Open-Meteo; stale cache fallback implemented. |
| Security headers & rate limiting active | **VERIFIED** | Verified `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` live; rate limits added to auth/search/AI/routes. |
| Environment setup & release docs complete | **VERIFIED** | All 7 audit/release documents created without secrets. |
| Headless Chromium UI & mobile viewport walkthrough | **NOT VERIFIED (automated)** | Chrome DevTools MCP (`DevToolsActivePort`) not enabled on local Chrome; user should click through `http://localhost:3000` on desktop & mobile width before final demo. |
| Cloud Supabase & OpenAQ v3 live runs | **NOT VERIFIED** | Optional credentials not configured; local `.data/aeroguard.json` + Open-Meteo verified instead. |
