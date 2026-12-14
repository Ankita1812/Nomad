# NOMAD – Your Personal Travel Universe

> **"Your world. Your journeys. Your story."**

NOMAD is a futuristic personal travel identity platform featuring an interactive Three.js 3D Earth globe, travel analytics & insights engine, Spotify Wrapped-inspired recap studio (with 9:16, 1:1, 4:5, and 16:9 PNG exports), achievements, chronological timeline with globe playback, multi-source imports (Google Maps Timeline JSON, CSV, local EXIF photo GPS), and privacy-first social comparisons.

---

## Architecture Overview

- **`packages/core`** (`@nomad/core`): Pure, framework-agnostic TypeScript domain logic (geodesy, separated country vs. world land-area coverage engine, statistics & highlights, travel personality classifier, insights/unexpected-facts generator, achievement evaluator, Google Timeline/CSV parsers, deduplication, and illustrative demo dataset). Ready for direct reuse in future React Native / Expo apps.
- **`packages/api-client`** (`@nomad/api-client`): Shared typed REST SDK for Web and future mobile clients.
- **`apps/web`** (`@nomad/web`): Next.js App Router, React, TypeScript, Tailwind CSS v4, Framer Motion, Three.js (`world-atlas` + `topojson-client`), Recharts, and `exifr`.
- **`supabase/migrations/0001_nomad_schema.sql`**: Complete 18-entity PostgreSQL + PostGIS schema with GiST spatial indexes, home-location masking helper, and private-by-default Row-Level Security (RLS) policies.

---

## Running Locally

From `nomad/`:

```bash
npm install
npm run test:core
npm run dev
```

Open `http://localhost:3000`. New visitors start at the 4-screen cinematic **Onboarding** flow; returning visitors skip straight to **My Universe**.

### Optional Supabase + PostGIS Connection

Copy `apps/web/.env.example` to `apps/web/.env.local`, provide your Supabase credentials, and apply `supabase/migrations/0001_nomad_schema.sql`. Without credentials, NOMAD runs smoothly in local persistence + clearly labelled **Illustrative Demo Universe** mode.
