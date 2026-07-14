-- Cloudflare D1 schema for Jungle Clash.
-- Apply locally:  npm run db:local     (writes to the local dev D1 in .wrangler/)
-- Apply remote:   npm run db:remote    (writes to the deployed D1)

CREATE TABLE IF NOT EXISTS users (
  name          TEXT PRIMARY KEY,
  first_seen    INTEGER NOT NULL,
  last_seen     INTEGER NOT NULL,
  games_played  INTEGER NOT NULL DEFAULT 0,
  wins          INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS games (
  id           TEXT PRIMARY KEY,
  room         TEXT NOT NULL,
  player1      TEXT,
  player2      TEXT,
  winner_slot  INTEGER,
  winner_name  TEXT,
  moves        INTEGER NOT NULL,
  started_at   INTEGER,
  finished_at  INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_games_room ON games (room);
CREATE INDEX IF NOT EXISTS idx_games_finished ON games (finished_at);
