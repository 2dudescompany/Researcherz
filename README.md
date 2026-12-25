# Researcherz — Higher Studies World Map

Minimal world-map research dashboard for **Yuvraj** and **Hunny** (scalable to additional users), featuring pre-created master account logins with browser session caching, live sun coverage shadow, click-only jewel pinpoint tokens, freeform research pasteboards, and an async bottom-left chat window with one-line incoming previews.

## Quick Start

```bash
npm install
npm run dev
```

Or double-click `start-uniatlas.bat` on Windows.

## Master Accounts (Yuvraj & Hunny)
- **Local Mode (no setup needed)**: Choose **Yuvraj** or **Hunny** on the login screen. The first login prompts to set/enter a password (stored only as a SHA-256 hash in browser cache) and keeps you signed in automatically on return visits.
- **Live Cloud Mode (User A & User B on different devices)**:
  1. Create a free project at [supabase.com](https://supabase.com).
  2. Run `supabase/migrations/0001_initial_schema.sql` then `supabase/migrations/0002_chat_and_master_accounts.sql` in the SQL Editor.
  3. In **Supabase → Authentication → Users**, pre-create User A and User B with auto-confirm enabled, then run the seed block at the bottom of `0002_chat_and_master_accounts.sql`.
  4. Copy `.env.example` to `.env.local` (or add the variables in Vercel/Netlify):
     ```env
     VITE_SUPABASE_URL=https://your-project.supabase.co
     VITE_SUPABASE_ANON_KEY=your-anon-key
     VITE_MASTER_USER_A_EMAIL=usera@yourdomain.com
     VITE_MASTER_USER_B_EMAIL=userb@yourdomain.com
     ```
  5. Deploy to **Vercel** or **Netlify** (free). Both devices open the same URL — Supabase caches each login in browser storage and syncs pins, pasted notes, and async chat messages in real time.

## Optional Free Map & Geocoding Keys
Out of the box, UniAtlas uses **Esri World Street Map** + **OpenStreetMap / Photon** (zero keys needed). If you want even crisper `@2x` retina map tiles or enhanced university geocoding:
- **MapTiler** (free: 100k map loads/mo at [maptiler.com](https://www.maptiler.com)) → set `VITE_MAPTILER_KEY`
- **Geoapify** (free: 3,000 req/day at [geoapify.com](https://www.geoapify.com)) → set `VITE_GEOAPIFY_KEY`
