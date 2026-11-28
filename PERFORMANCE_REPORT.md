# AEROGUARD — Performance & Efficiency Report

**Measured Environment:** `next build` + `next start -p 3005` on Windows 11, Node `v24.13.1`  
**Note:** Lighthouse / Chromium LCP & CLS traces could not be captured automatically because Chrome remote debugging (`DevToolsActivePort`) was unavailable; bundle sizes and live HTTP latencies were measured directly.

---

## 1. Production Bundle Sizes (`next build`)

| Route | Route Size | First Load JS | Type |
|---|---|---|---|
| `/` (Main SPA shell) | `136 kB` | `238 kB` | Static prerendered |
| `/_not-found` | `996 B` | `104 kB` | Static prerendered |
| `/api/*` (20 route handlers) | `176 B` each | `103 kB` shared | Dynamic server |

- **Code Splitting:** Heavy client mapping dependency (`maplibre-gl`) is dynamically imported inside [`ExploreScreen.tsx`](file:///d:/DESKTOP/Desktop/AEROSAFE/src/components/screens/ExploreScreen.tsx) only when the user visits the `EXPLORE` tab, keeping initial `/` JS lightweight (`238 kB`).
- **Fonts:** `Inter` and `Nunito_Sans` loaded via `next/font/google` (`display: "swap"`) to minimize layout shift.
- **Unused Dependencies Note:** `clsx` and `tailwind-merge` exist in `package.json` without imports in `src/` (excluded from bundle by tree-shaking; safe to prune later).

---

## 2. Measured Live API & Server Latencies

| Endpoint | Cold / Uncached | Cached / Warm | Payload Size | Notes |
|---|---|---|---|---|
| `GET /` | `171 ms` | — | `7,346 B` HTML | SSR + security headers |
| `POST /api/auth/signup` | `77 ms` | — | JSON | Includes `scrypt` password hashing + disk write |
| `GET /api/locations/search?q=SECUNDRABAD` | `943 ms` | — | JSON | Parallel Open-Meteo + Photon geocoding |
| `GET /api/workspace` | `734 ms` | `10 ms` | `25,250 B` | Cold fetches Open-Meteo AQ + Weather + OpenAQ check; warm uses 10-min TTL cache (`SNAPSHOT_TTL_MS`) |
| `POST /api/aero` (Gemini) | `4,987 ms` | — | JSON | External Gemini API roundtrip + safety validation |
| `POST /api/routes/plan` | `2,402 ms` | — | JSON | Geocoding + OSRM routing + midpoint AQ lookup |

---

## 3. Optimizations Applied & Verified

1. **10-Minute Environmental TTL Cache ([`cache.ts`](file:///d:/DESKTOP/Desktop/AEROSAFE/src/lib/env/cache.ts), [`service.ts`](file:///d:/DESKTOP/Desktop/AEROSAFE/src/lib/env/service.ts)):** Cuts `/api/workspace` latency from `734 ms` to `10 ms` on household updates while keeping explicit **Refresh** (`?refresh=1`) available and never masking stale timestamps.
2. **No Excessive Polling:** Dashboard fetches on load, explicit refresh, or mutation completion (`onRefresh={() => loadWorkspace(false)}` avoids redundant upstream environmental calls).
3. **Debounced Location Search (`350 ms`):** Prevents keystroke-by-keystroke upstream geocoding bursts in onboarding and settings.
4. **MapLibre Lifecycle Stabilization ([`ExploreScreen.tsx`](file:///d:/DESKTOP/Desktop/AEROSAFE/src/components/screens/ExploreScreen.tsx)):** Keyed map effect on location coordinates and station count rather than full object identity, and added smooth `fitBounds` on route planning.
5. **Parallel Upstream Fetching:** `getEnvironmentalSnapshot` fetches OpenAQ, Open-Meteo Air Quality, and Open-Meteo Weather concurrently via `Promise.all` with per-provider timeouts (`6–8 s`).
