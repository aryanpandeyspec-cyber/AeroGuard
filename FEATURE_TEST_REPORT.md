# AEROGUARD — Feature Test Report

**Environment Tested:** Production build (`next build` + `next start -p 3005`), Node `v24.13.1`, Vitest `v3.2.7`  
**Note on Browser UI Automation:** Chrome DevTools MCP could not attach (`DevToolsActivePort` inactive in local Chrome profile), so browser DOM click-through is marked `PARTIAL` where verified via production SSR + live HTTP API persistence rather than headless Chromium interaction.

---

## 1. Automated Test Suite Results (`npm test`)

| Suite | Tests | Result | Scope |
|---|---|---|---|
| [`tests/aqi-and-validation.test.ts`](file:///d:/DESKTOP/Desktop/AEROSAFE/tests/aqi-and-validation.test.ts) | 6 | **PASS** | Unit conversion (`mg/m³`, `ppb`), spike/negative filtering, confidence scoring, US EPA / India CPCB / EU EAQI adapters, breakpoint boundary gaps (`9.05`, `30.005`), separate WHO 2021 exceedances. |
| [`tests/safety-and-ai.test.ts`](file:///d:/DESKTOP/Desktop/AEROSAFE/tests/safety-and-ai.test.ts) | 5 | **PASS** | Member personalization, severe vs. clean shifts, Better-Time Finder missing/severe forecast guards, unmeasured vs. sensor indoor distinction, exposure-first sustainable choices, AI safety validation + medical refusal + deterministic fallback, community advisory formatting. |
| [`tests/permissions-and-persistence.test.ts`](file:///d:/DESKTOP/Desktop/AEROSAFE/tests/permissions-and-persistence.test.ts) | 1 | **PASS** | Account signup/auth, household creation, child guardian flag, cross-household `ForbiddenError` isolation, activity + broadcast persistence, account deletion cleanup. |

---

## 2. Feature-by-Feature Matrix (Items 1–23)

| # | Feature | Classification | Verification Evidence |
|---|---|---|---|
| 1 | First-time onboarding | **PARTIAL** | Steps 1–6 implemented; APIs (`/api/households`, `/api/locations`, `/api/members`, `/api/activities`, `/api/rooms`) verified live; Step 3 small-city search verified on `localhost:3003` & `3005`. Full headless click-through not run. |
| 2 | Account creation | **PASS** | `POST /api/auth/signup` verified `201` with `scrypt` password hash & HTTP-only signed cookie. |
| 3 | Login and logout | **PASS** | `POST /api/auth/signout` + `POST /api/auth/signin` verified `200` with persisted user session; wrong password rejected (`401`). |
| 4 | Household creation | **PASS** | `POST /api/households` verified `201`, auto-creates guardian membership & self profile. |
| 5 | Family member management | **PASS** | `POST /api/members` persisted child profile (`managedByGuardian: true`); `DELETE` and `PATCH` implemented and unit-tested. |
| 6 | Location selection | **PASS** | `GET /api/locations/search?q=SECUNDRABAD` returned `Secunderabad, Telangana, India` (`200`, `943 ms`); `POST /api/locations` returned `201`. |
| 7 | Environmental dashboard | **PASS** | `GET /api/workspace` returned live AQI (`150 Moderately Polluted`), provider metadata, timestamps, weather, and decision summary (`734 ms` cold / `10 ms` cached). |
| 8 | Pollutant details | **PASS** | Verified numeric pollutants, units (`µg/m³`), and separate WHO 2021 exceedance strings in `/api/workspace` payload. |
| 9 | Forecast display | **PASS** | Verified 24h `hourlyForecast` entries returned from Open-Meteo (`POST`/`GET /api/workspace`) with explicit `Open-Meteo` attribution. |
| 10 | Aero AI | **PASS** | Verified live `POST /api/aero` (`200`, `4987 ms`, `aiProvider: "gemini"`), `400` on empty input, and deterministic fallback + medical guard in Vitest. |
| 11 | Home Air Coach | **PASS** | Verified `roomGuidance` in `/api/workspace` distinguishes measured ESP32 readings from unmeasured guidance. |
| 12 | Room management | **PASS** | `POST /api/rooms` + `POST /api/indoor-readings` (`esp32_sensor`) persisted and reflected in `GET /api/workspace`. |
| 13 | Air-Aware Family Scheduler | **PASS** | `POST /api/activities` persisted outdoor recurring football activity and triggered personalized safety recommendations. |
| 14 | Family Air Broadcast | **PASS** | `POST /api/broadcasts` + `PATCH /api/broadcasts/[id]` persisted acknowledgement & completion per member. |
| 15 | Pollution Event Mode | **PARTIAL** | Trigger flag `isSevereEvent` verified at AQI `351` (New Delhi E2E); UI renders simplified checklist; headless browser toggle not run. |
| 16 | Better-Time Finder | **PASS** | `findBetterTimeWindows` verified live in `/api/workspace` and unit-tested for missing/severe forecast safety. |
| 17 | Clean Route Planner | **PASS** | `POST /api/routes/plan` (`Secunderabad` → `Gachibowli`, `transit`) returned `200` (`2402 ms`), `2` OSRM routes (`30.6 km`), with `spatialResolutionWarning: true`. |
| 18 | Sustainable Choices | **PASS** | `POST /api/actions` persisted `1.4 kg` CO₂ choice separately from protection actions; cycling paused in heavy pollution verified in Vitest. |
| 19 | Purifier reminders | **PASS** | `POST /api/purifiers` persisted purifier + manufacturer interval (`180` days) and generated maintenance countdown in `roomGuidance`. |
| 20 | Insights and history | **PASS** | `actionLogs`, `readiness` scorecard, and `eventHistory` verified in `GET /api/workspace`. |
| 21 | Settings & Consent | **PASS** | `POST /api/consents` and `DELETE /api/auth/me` verified live; inline error handling added in `SettingsModal.tsx`. |
| 22 | Mobile navigation | **PARTIAL** | Bottom 5-tab mobile nav implemented in `AppShell.tsx` with responsive breakpoints (`md:hidden` / `hidden md:flex`); requires live browser resize check. |
| 23 | Responsive layouts | **PARTIAL** | Responsive Tailwind grids implemented across all screens; visual inspection in Chromium pending local Chrome remote debugging. |
