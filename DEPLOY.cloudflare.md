# Deploy to Cloudflare (Pages + Workers + D1 + R2)

Jungle Clash maps cleanly onto four Cloudflare products:

| Piece | Cloudflare product | Purpose |
|---|---|---|
| `web/dist` | **Pages** | static Vite frontend |
| `worker/` | **Workers + Durable Objects** | WebSocket room server (one DO per room) |
| `users` / `games` tables | **D1** (SQLite) | logged-in users + finished game results |
| game archive JSON | **R2** | one JSON object per finished game |

The Worker reuses the **same** `@cell-wars/shared` TypeScript rules as the web
client, so online play can never drift from local play.

> Note on naming: Cloudflare's SQL database product is **D1** and its object
> storage is **R2** (there is no "D2"/"R1").

## 0. Authentication — API token (no interactive login)

Instead of the browser-based `wrangler login` (OAuth), this project authenticates
with a **Cloudflare API token**. This works headlessly and is the right choice
for CI, Codespaces, and scripted deploys.

### 0.1 Create the token

Cloudflare dashboard → **My Profile → API Tokens → Create Token**. Use
“Create Custom Token” and grant these permissions:

| Type | Permission | Access |
|---|---|---|
| Account | Workers Scripts | Edit |
| Account | Workers R2 Storage | Edit |
| Account | D1 | Edit |
| Account | Cloudflare Pages | Edit |
| Account | Account Settings | Read |

Scope it to your account, create it, and copy the token value (shown once).

You also need your **Account ID** (dashboard → Workers & Pages → right sidebar,
or any zone's overview page).

### 0.2 Provide the credentials as environment variables

Wrangler automatically picks these up for **every** command (`deploy`, `d1`,
`r2`, `pages`, `dev`):

```bash
export CLOUDFLARE_API_TOKEN="your-api-token"
export CLOUDFLARE_ACCOUNT_ID="your-account-id"
```

For local convenience you can keep them in an untracked `worker/.env` file and
`source` it (do **not** commit real tokens):

```bash
# worker/.env  (git-ignored)
CLOUDFLARE_API_TOKEN=your-api-token
CLOUDFLARE_ACCOUNT_ID=your-account-id
```

```bash
cd worker && set -a && . ./.env && set +a
```

Verify the token is being used:

```bash
cd worker && npx wrangler whoami        # should show “authenticated via API token”
```

> In **GitHub Actions / Pages CI**, add `CLOUDFLARE_API_TOKEN` and
> `CLOUDFLARE_ACCOUNT_ID` as repository/project secrets — the same variable
> names — and every wrangler step authenticates automatically. Never run
> `wrangler login` in CI.

## 1. Local 1:1 emulation first (recommended)

`wrangler dev` runs the Worker in the real Workers runtime (workerd) with a
**local D1 (real SQLite)** and **local R2** under `worker/.wrangler/`. This is a
full 1:1 mirror of production and needs **no** token — everything runs offline.

```bash
npm install                 # once, from the repo root (all workspaces)
cd worker
npm run db:local            # create users/games tables in the LOCAL D1
npm run dev                 # workerd + local D1 + local R2 at ws://127.0.0.1:8787/ws
```

In another terminal run the frontend; its default WebSocket URL already points
at `:8787`, so online rooms, user records and results all work locally:

```bash
cd web && npm run dev       # http://localhost:5173
```

Inspect the local database any time:

```bash
cd worker
wrangler d1 execute cell-wars-db --local --command "SELECT * FROM users"
wrangler d1 execute cell-wars-db --local --command "SELECT * FROM games"
```

## 2. Create the cloud D1 + R2 (once)

With the API token exported (step 0.2):

```bash
cd worker
wrangler d1 create cell-wars-db          # paste the printed database_id into wrangler.toml
wrangler r2 bucket create cell-wars-archive
npm run db:remote                        # create the tables in the cloud D1
```

Edit `worker/wrangler.toml` and replace `REPLACE_WITH_YOUR_D1_DATABASE_ID` with
the id from `d1 create`. (No `wrangler login` — the token handles auth.)

## 3. Deploy the Worker

```bash
cd worker
npm run deploy                            # wrangler deploy (uses the API token)
```

Wrangler prints the Worker URL, e.g.
`https://cell-wars-worker.<your-subdomain>.workers.dev`. The WebSocket endpoint
is that URL + `/ws` (so `wss://.../ws`).

## 4. Deploy the frontend to Pages

Create a Pages project from this repo with:

- **Build command:** `npm install && npm run build`
- **Build output directory:** `web/dist`
- **Environment variable:**
  `VITE_WS_URL = wss://cell-wars-worker.<your-subdomain>.workers.dev/ws`

The client appends `?room=<code>` automatically, so it reaches the right
Durable Object. `web/public/_redirects` provides the SPA fallback.

CLI alternative (API token in the environment):

```bash
npm install
VITE_WS_URL="wss://cell-wars-worker.<sub>.workers.dev/ws" npm run build
npx wrangler pages deploy web/dist --project-name cell-wars
```

## What gets stored

- **On join:** the player's name is upserted into `users` (`first_seen`,
  `last_seen`).
- **On game end:** a row is written to `games` (room, both players, winner,
  move count, timestamps); the winner/loser `games_played`/`wins` counters are
  updated; and a full JSON snapshot is archived to R2 under `games/<id>.json`.

All persistence is best-effort and guarded (`if (this.env.DB)` / `ARCHIVE`), so
the game still runs if a binding is missing.

## Analyse the data with numpy (ties back to the D8 core)

Export results and summarise them with the same numpy/matplotlib toolkit as the
assignment core:

```bash
cd worker
wrangler d1 execute cell-wars-db --local --json \
  --command "SELECT player1, player2, winner_name, moves FROM games" > ../jungle-python/results.json
cd ../jungle-python
python3 analyze_results.py results.json     # -> win_rates.png + printed stats
```
