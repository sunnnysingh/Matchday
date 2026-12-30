# Matchday PWA starter

A mobile-first 2v2 tournament tracker for Android and iOS.

## Set up the free shared database
1. Create a project at https://supabase.com.
2. In SQL Editor, run `supabase_schema.sql`.
3. In Project Settings > API, copy the Project URL and the public anon/publishable key. Never put a service-role/secret key in the browser.
4. Host these files on an HTTPS static host (for example GitHub Pages): `index.html`, `app.js`, `manifest.webmanifest`, `sw.js`, and `icon-192.png`.
5. Open the hosted URL, go to Setup, paste the URL/key, and connect. Add players in Players.

## Install on phones
- Android: Chrome > menu > Install app / Add to Home screen.
- iPhone: Safari > Share > Add to Home Screen.

## Open-access warning
As requested, this starter has no login: anyone with the link can add/remove players, generate matches, and delete results. The Supabase public key is designed for browser use, but the SQL policies intentionally permit public write access. Do not use for private information. Anyone can also delete data. Consider adding admin authentication/PIN before wide sharing.

## Scheduling
The generator uses randomized scoring to balance appearances, avoid repeating partnerships, and ensure the players who sat out the immediately preceding match are included in the next match where possible. It is a heuristic, not a formal optimal scheduler; review generated teams. The current version is a functional starter, not a hosted service.
