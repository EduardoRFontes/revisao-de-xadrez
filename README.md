# Chess Review

Review your **Lichess** and **Chess.com** games move by move, with
Stockfish engine analysis: evaluation bar, best-move arrow, move
classification (best, excellent, inaccuracy, mistake, blunder), accuracy
for each side, game graph, turning points, variation exploration, and
right-click arrows/circles you can draw on the board (like Lichess).

Black-and-white interface (Chess.com-style colors only on the move
classifications), Roboto font, classic cburnett pieces (Colin M.L.
Burnett, GFDL/BSD).

**Languages:** visitors in Brazil get Portuguese; everywhere else the
site is in English (detected from Vercel's geolocation header, with the
browser language as fallback). A PT/EN switcher in the interface lets
anyone override the detection — the choice is saved in the browser.

## How it works

- Paste the link to your profile or a game from Lichess/Chess.com, just
  your username, or a PGN. Data comes from the platforms' public APIs —
  no password and no login.
- The engine uses Lichess cloud-eval when the position has already been
  analyzed, with Stockfish.online (depth 14) as fallback.
- **No database**: saved profiles, reviewed games, analyses, notes and
  the evaluation cache live in the browser's `localStorage`. The server
  (route handler in `app/api/actions`) is stateless — it only fetches
  data and evaluations.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Deploy on Vercel

1. Push this code to a GitHub repository (files at the root).
2. On Vercel, **Add New → Project** and import the repository.
3. Vercel detects Next.js automatically — nothing to configure: no
   environment variables, no database, the free Hobby plan is enough.
4. **Deploy**. Done.

## Structure

- `app/` — Next.js App Router (page, layout, API route handler)
- `components/App.tsx` — screens (home, profile, review)
- `components/Board.tsx` — interactive board with arrows/markings
- `lib/server.ts` — Lichess/Chess.com APIs and engine (server)
- `lib/api.ts` — client + localStorage persistence
- `lib/i18n.ts` — Portuguese/English translations and language detection
- `lib/chess-utils.ts` — move classification, accuracy, formatting
- `public/pieces/` — cburnett piece SVGs
