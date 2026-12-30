# AnalyzeChessPro

An official-grade chess web app featuring **Stockfish 19 AI analysis**, an interactive **AI Coach & second "What If" demonstration board**, **online multiplayer**, **curated video lessons & tips**, **private user accounts with saved analyses**, and **live US Chess Federation (USCF) ratings & tournament lookup**.

## Features
- **AI Analysis Studio:** Live Stockfish 19 (WASM) MultiPV engine, eval bar, win-chance bar, ECO opening detection, threat arrow (`T`), right-click arrows/highlights, and full Game Review (accuracy %, estimated rating, phase breakdown, key moments, retry-mistakes puzzles).
- **AI Coach & What-If Board:** Plain-English tactical/positional explanations paired with a second interactive demonstration board showing what would have happened along the best continuation.
- **Play Online & vs AI:** Play Stockfish (8 levels), Pass & Play locally, or real-time WebSocket multiplayer with room codes, shareable invite links, clocks, and chat.
- **User Accounts & Saved Analyses:** Sign up / Log in with `scrypt`-hashed passwords and HttpOnly sessions. Every analyzed game auto-saves privately per user and can be reopened or deleted anytime.
- **Learn Hub:** 12 curated YouTube chess lessons from top coaches and Grandmasters plus essential rules of thumb.
- **US Chess Integration:** Live USCF ratings lookup across all 6 systems, rating history charts, recent rated events, and searchable upcoming Tournament Life Announcements (TLAs).
- **Customizable Appearance:** 6 board themes (`Tournament Green`, `Classic Walnut`, `Ocean Slate`, `Warm Maple`, `Obsidian Dark`, `Royal Indigo`) and 2 crisp SVG piece sets (`CBurnett`, `Merida`).

## Run Locally
```bash
npm install
npm start
```
Open `http://localhost:3000`.

## Deploy Publicly (24/7)
AnalyzeChessPro uses **WebSockets** for live multiplayer and a Node.js backend, so deploy it on any persistent Node host:

### Option 1: Render.com (`render.yaml` included)
1. Push this repo to GitHub.
2. Go to [render.com](https://render.com) → **New +** → **Blueprint** → select the repo.
3. Render reads `render.yaml` and gives you a live HTTPS URL (`https://analyzechesspro.onrender.com`).
4. **Permanent Accounts & Saved Data (Free Forever):** By default on Render Free, local files under `/tmp` reset when the server restarts or redeploys. To save all user accounts, login sessions, saved analyses, games, XP, and streaks **forever**, create a free PostgreSQL database on [Neon](https://neon.tech) or [Supabase](https://supabase.com), copy its connection string, and add it in Render → **Environment** as `DATABASE_URL`. Tables are created automatically on startup (`GET /api/health` will show `"storage":"postgres","persistent":true`).

### Option 2: Railway / Fly.io / Docker
A production `Dockerfile` is included:
```bash
docker build -t analyzechesspro .
docker run -p 3000:3000 -v analyzechesspro-data:/app/data analyzechesspro
```
