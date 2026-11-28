# AEROGUARD

> **Your family's everyday air-protection companion.**  
> *Breathe smarter. Protect together.*  
> Prompt Wars Season 6 | Challenge 06 — Urban Air Quality Assistant

AEROGUARD is a decision-first, family-focused environmental intelligence platform built with Next.js, TypeScript, Tailwind CSS (Claymorphism UI), deterministic safety rules, regional AQI adapters, and evidence-grounded GenAI.

---

## Key Capabilities

1. **Decision-First Family Air Intelligence Dashboard (`HOME`):** Immediately answers how conditions are today, whether your family needs to adjust routines, top actions, indoor reminders, and what to share with family members.
2. **Family Protection Center (`FAMILY`):** Multi-member household profiles (guardian-managed child accounts, older adults, teens, adults), daily Air-Aware Scheduler + Routine Memory, Better-Time Finder, Home Air Coach (source control, ventilation, filtration, ESP32-ready indoor readings, purifier filter companion), and shared-device Family Air Broadcasts.
3. **Aero AI Assistant (`AERO AI`):** Conversational assistant grounded strictly in validated environmental readings, family schedules, and deterministic safety rules—with `Simple`, `Detailed`, and `Child-Friendly` explanation styles and post-generation safety validation.
4. **Explore & Clean Route Planner (`EXPLORE`):** Interactive MapLibre GL JS map, nearby station telemetry, 14-hour forecast outlook, and OSRM route comparisons with honest spatial-resolution warnings and personal-protection priority.
5. **Sustainable Choices & Insights (`INSIGHTS`):** Low-emission daily alternatives (never recommending open-air cycling in severe smog), transparent CO₂ assumptions, Family Air Readiness Scorecard, Household Air Event History, and segregated Personal Protection vs. Emissions Avoided tracking.
6. **Pollution Event Mode & Privacy Controls:** Simplified emergency protection checklist during severe advisories, consent toggles, household invite codes, and full account deletion.

---

## Architecture & Tech Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4 (Claymorphism), Lucide Icons, Recharts, MapLibre GL JS
- **Backend:** Next.js Route Handlers, Zod validation, TTL caching & rate limiting
- **Environmental Data:**
  - **OpenAQ v3** (`OPENAQ_API_KEY` optional) for nearby ground monitoring stations
  - **Open-Meteo Air Quality & Geocoding API** (no key required) for clearly labelled modelled estimates and hourly forecasts
  - **Regional AQI Adapters:** `US_EPA`, `INDIA_CPCB`, `EU_EAQI` (kept strictly separate from WHO 2021 guidelines)
- **Routing:** OSRM public routing + Open-Meteo spatial sampling
- **AI:** Google Gemini API (`@google/genai`, server-side `GEMINI_API_KEY`) with deterministic safety-engine validation & graceful fallback
- **Database & Auth:** Complete 21-table normalized PostgreSQL schema with Supabase RLS (`supabase/migrations/001_initial_schema.sql`), plus a zero-config persistent local server store (`.data/aeroguard.json`) with HMAC-signed HTTP-only session cookies and strict household isolation.

---

## Setup & Environment Variables

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and configure any optional external keys:
   ```bash
   cp .env.example .env.local
   ```
   - `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY` (optional; local persistent DB runs out-of-the-box if unset)
   - `GEMINI_API_KEY` (optional; deterministic structured safety briefings run if unset)
   - `OPENAQ_API_KEY` (optional; falls back cleanly to clearly labelled Open-Meteo atmospheric model estimates if unset)
   - `AEROGUARD_SESSION_SECRET` (recommended random secret for session signing)
3. Run tests, typecheck, and dev server:
   ```bash
   npm test
   npm run typecheck
   npm run dev
   ```
