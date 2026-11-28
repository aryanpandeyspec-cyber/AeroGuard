# AEROGUARD — API Integration & Gap Report

## 1. Active & Implemented Integrations

| Provider | File | Purpose | Auth | Live Status | Caching / Limits |
|---|---|---|---|---|---|
| **Open-Meteo Air Quality** | [`open-meteo.ts`](file:///d:/DESKTOP/Desktop/AEROSAFE/src/lib/env/providers/open-meteo.ts) | Modelled PM2.5, PM10, NO₂, O₃, CO, SO₂ + 24h forecast + 24h reanalysis | None | **VERIFIED LIVE** | 10-min TTL cache (`cache.ts`), 8s timeout, labelled `modelled_estimate` |
| **Open-Meteo Weather** | [`open-meteo.ts`](file:///d:/DESKTOP/Desktop/AEROSAFE/src/lib/env/providers/open-meteo.ts) | Temp, humidity, precipitation, 10m wind & winter smog dispersion note | None | **VERIFIED LIVE** | 10-min TTL cache, 6s timeout, non-blocking fallback (`null`) |
| **Open-Meteo + Photon + Nominatim** | [`open-meteo.ts`](file:///d:/DESKTOP/Desktop/AEROSAFE/src/lib/env/providers/open-meteo.ts) | Global geocoding including small cities, suburbs & typos | None | **VERIFIED LIVE** | Rate-limited `45 req/min/IP` on `/api/locations/search`, 6s timeout |
| **OSRM Public Router** | [`clean-route.ts`](file:///d:/DESKTOP/Desktop/AEROSAFE/src/lib/routing/clean-route.ts) | Multi-alternative route geometries, distance & duration | None | **VERIFIED LIVE** | Rate-limited `15 req/min/user`; demo router SLA caveat |
| **Google Gemini API** | [`aero.ts`](file:///d:/DESKTOP/Desktop/AEROSAFE/src/lib/ai/aero.ts) | Conversational phrasing in `simple`, `detailed`, `child` styles | `GEMINI_API_KEY` | **VERIFIED LIVE** | Server-only, multi-model fallback (`gemini-flash-latest` → `gemini-flash-lite-latest` → `gemini-3.5-flash` → deterministic) |
| **OpenAQ v3** | [`openaq.ts`](file:///d:/DESKTOP/Desktop/AEROSAFE/src/lib/env/providers/openaq.ts) | Ground monitoring station observations & station distances | `OPENAQ_API_KEY` | **UNAVAILABLE (No Key)** | Adapter verified to return clean fallback error when key unset |

---

## 2. Environmental Data Integrity Checks (Phase 4)

- **No static readings shown as live:** Confirmed; all values come from live upstream API responses or return `unavailable`.
- **No silent AQI mixing:** `US_EPA` (0–500), `INDIA_CPCB` (0–500), and `EU_EAQI` (1–6) each use independent regional breakpoints in [`aqi-adapters.ts`](file:///d:/DESKTOP/Desktop/AEROSAFE/src/lib/env/aqi-adapters.ts); WHO 2021 guidelines are displayed separately.
- **Breakpoint gap defect fixed:** Fixed `linearInterpolate` so decimal boundary values (e.g., `9.05` US PM2.5 or `30.005` India PM2.5) interpolate smoothly rather than returning `null`.
- **Observation vs. forecast separation:** `observationType` (`observed_station` vs. `modelled_estimate` vs. `unavailable`) is surfaced on the Home hero, Aero AI evidence, and Insights.
- **No fabricated zeros on missing data:** Missing pollutants remain `null` and display `—` in UI.
- **Stale fallback:** If both OpenAQ and Open-Meteo fail, `getStaleCached` preserves the last valid reading with its original timestamp and adds an explicit warning.

---

## 3. API Gap Analysis (Candidate Future Providers)

| Candidate | Problem Solved | Already Solved? | Coverage & Auth | Effort & Recommendation |
|---|---|---|---|---|
| **OpenAQ v3** (`OPENAQ_API_KEY`) | Real ground-station telemetry | **Adapter ready** (needs free key) | Global; free API key | **Recommended next:** Zero code change—add key to `.env.local`. |
| **India CPCB (`data.gov.in`)** | Direct Indian municipal station feeds | Partially via OpenAQ / Open-Meteo | India; free key | Medium effort; useful if OpenAQ lacks a specific Indian town. |
| **US EPA AirNow** | Official US Action Day advisories | Partially via OpenAQ / Open-Meteo | US/CA; free key | Medium effort; useful for official US smoke/ozone alerts. |
| **OpenRouteService** | Production SLA walking/cycling elevation routing | Basic routing solved via OSRM | Global; free tier key | Medium effort; recommended before public launch since OSRM demo server has no SLA. |
| **NASA FIRMS** | Active crop-burning / wildfire smoke detection | Not covered | Global satellite; free key | Medium effort; high value for winter biomass-burning regions. |
