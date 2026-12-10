# Excellence Treasure Hunt

Mobile-first Progressive Web App client for the UCLan Cyprus / CodeCyprus Treasure Hunt API (CO1034 — The Computing Challenge).

**Live App:** https://perfluorohexyloctane.github.io/Excellence/

## Team Members
- **Lucas Theophanous** — Lead Developer, Landing Page, Custom Field-Guide Theme (Standard / Sunlight / Dark Mode), Leaderboard Pagination & Bugfix Pass, Cached Clue Review, Digital Marketing (5 channels), SEO & PWA
- **Antreas Kalli** — Core API Client, Double-Submit Request Locks, Network-First Service Worker, Self-Hosted Libraries & Attribution, Root Theme Fixes & Markdown Notes Viewer
- **Nicolas John Papadopoulos** — Testing Page (`test.html`), User Acceptance Test Plan (`UAT-01`–`UAT-19`), Automated Unit Tests (`js/unitTests.js`) & Nielsen's 10 Heuristics Assessment

## Pages
- `index.html` — Landing page, feature showcase, 3-step guide, 5-channel social hub, team profiles & SEO/JSON-LD
- `app.html` — Live & past treasure hunt selector with search, session status badges, and direct leaderboard links
- `start.html` — Gameplay screen (5 dynamic input types, GPS sync + 30s cooldown notice, Leaflet trail map, Instascan QR scanner, 2-tap inline skip confirmation, History & Badges modal, Prev/Next cached clue reviewer)
- `leaderboard.html` — Paginated leaderboard (`Load More +10` / `Show All`), username spam sanitization, spectator-safe view, and score sharing
- `test.html` — 16 live automated unit tests (local helpers + `/th/test-api/*`), UAT-01 to UAT-19 test plan, and Nielsen's 10 Heuristics ProForma
- `notes.html` — Team meeting notes (rendered with self-hosted `marked.min.js`) & Marker's Quick Guide

## Self-Hosted External Libraries & Assets
- **Leaflet v1.9.4** (`js/lib/leaflet.js`, `css/leaflet.css`) — BSD-2-Clause License
- **Marked v17.0.1** (`js/lib/marked.min.js`) — MIT License
- **Instascan** (`js/lib/instascan.min.js`) — MIT License
- **Social Brand Icons** (`icons/social/*.svg`) — Iconify (SVG Logos / Skill Icons / Bootstrap Icons), CC0 / MIT
