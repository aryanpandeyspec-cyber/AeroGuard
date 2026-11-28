# AEROGUARD — Security Audit Report

**Scope:** Authentication, session cookies, authorization, household isolation, input validation, rate limiting, secret handling, HTTP headers, Supabase RLS schema, and npm dependency vulnerabilities.  
*Note: This audit documents controls verified in code and live HTTP tests; it does not constitute formal third-party security certification.*

---

## 1. Controls Verified

1. **Password Hashing & Session Cookies ([`session.ts`](file:///d:/DESKTOP/Desktop/AEROSAFE/src/lib/auth/session.ts)):**
   - Passwords hashed with Node `crypto.scryptSync` + 16-byte random salt and verified with `crypto.timingSafeEqual`.
   - Session cookie (`aeroguard_session`) is `httpOnly`, `sameSite: "lax"`, `secure: true` in production, HMAC-SHA256 signed.
   - **Hardening applied:** Replaced static production fallback secret with per-process `crypto.randomBytes(32)` if `AEROGUARD_SESSION_SECRET` is omitted in production.
2. **Household Isolation & Authorization ([`repository.ts`](file:///d:/DESKTOP/Desktop/AEROSAFE/src/lib/db/repository.ts)):**
   - Every household read/write invokes `assertHouseholdMember` or `assertGuardian` (`403 ForbiddenError` on violation).
   - Verified in both Vitest (`permissions-and-persistence.test.ts`) and live production HTTP test (`CROSS-HOUSEHOLD SWITCH ATTEMPT: 403`).
   - Child profiles automatically set `managedByGuardian: true` and `role: "member"`.
   - **Hardening applied:** `deleteUserAccount` now clears `linkedUserId` references in joined households.
3. **Secret Hygiene:**
   - `GEMINI_API_KEY`, `OPENAQ_API_KEY`, `AEROGUARD_SESSION_SECRET`, and `SUPABASE_SERVICE_ROLE_KEY` are strictly server-side (no `NEXT_PUBLIC_` prefix).
   - `.gitignore` excludes `.env*` (except `.env.example`) and `.data/`.
4. **Input Validation & Rate Limiting:**
   - Zod schemas ([`schemas.ts`](file:///d:/DESKTOP/Desktop/AEROSAFE/src/lib/validation/schemas.ts)) validate all auth, member, location, activity, room, indoor reading, purifier, broadcast, action, chat, and route payloads.
   - **Hardening applied:** Added Zod schema `recPatchSchema` to `/api/recommendations/[id]` and `checkRateLimit` to `/api/auth/signin`, `/api/auth/signup`, `/api/locations/search`, `/api/aero`, `/api/routes/plan`, and `/api/workspace?refresh=1`.
5. **Security Headers ([`next.config.ts`](file:///d:/DESKTOP/Desktop/AEROSAFE/next.config.ts)):**
   - Verified live on `GET /`: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=()`.
6. **Supabase RLS Migration ([`001_initial_schema.sql`](file:///d:/DESKTOP/Desktop/AEROSAFE/supabase/migrations/001_initial_schema.sql)):**
   - Row Level Security enabled across all household tables using `public.is_household_member(household_id)` (verified by inspection; not executed against live Supabase without credentials).

---

## 2. Dependency Audit (`npm audit --json`)

Observed `9` vulnerabilities (`3` critical, `2` high, `4` moderate):
- **Dev-only / test runner (`vitest`, `tinypool`, `@vitest/mocker`):** `vitest@3.x` → fix requires semver-major `vitest@5.x`. Does not ship to production runtime.
- **Direct runtime packages (`maplibre-gl`, `next`, `zod`, `postcss`):** Fixes flagged by npm require semver-major upgrades (`maplibre-gl@6.x`, `next@16.x`, `zod@4.x`). Left on pinned compatible versions for stability and documented for planned post-competition upgrade.
- **Transitive (`gaxios`, `uuid`):** Moderate severity inside SDK dependency trees.

---

## 3. Remaining Security Considerations for Cloud Deployment

- **In-memory rate limiter (`cache.ts`):** Effective for single-instance Node servers; for multi-region serverless hosting (e.g., Vercel), replace with Redis/Upstash rate limiting.
- **Local JSON store (`repository.ts`):** Intended for single-node local evaluation; switch `repository.ts` queries to Supabase PostgreSQL before multi-user public hosting.
