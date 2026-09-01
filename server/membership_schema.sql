-- Membership module schema (SQLite).
-- Modular + uninstallable: every table is prefixed `mm_` so the whole module
-- can be dropped without touching the existing game tables. game_results is the
-- only bridge to existing gameplay data and uses a NULLABLE user_id so guest
-- games keep working exactly as before.

-- Existing learners/players. In the current game the only identity was a free
-- text display name; we keep that as `display_name` so no gameplay data needs
-- migrating.
CREATE TABLE IF NOT EXISTS mm_users (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    email          TEXT UNIQUE,                 -- NULL allowed for pure-OAuth users
    password_hash  TEXT,                        -- NULL for pure-OAuth users
    display_name   TEXT NOT NULL,
    role           TEXT NOT NULL DEFAULT 'member',  -- member | admin
    created_at     TEXT NOT NULL DEFAULT (datetime('now')),
    last_login_at  TEXT
);

-- Admin identities share credentials with mm_users but have independent access.
CREATE TABLE IF NOT EXISTS mm_admins (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL UNIQUE REFERENCES mm_users(id) ON DELETE CASCADE,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Backfill installations that previously stored admin access in mm_users.role.
INSERT OR IGNORE INTO mm_admins (user_id)
SELECT id FROM mm_users WHERE role = 'admin';

-- Linked social identities (Google today, extensible tomorrow).
CREATE TABLE IF NOT EXISTS mm_oauth_accounts (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id       INTEGER NOT NULL REFERENCES mm_users(id) ON DELETE CASCADE,
    provider      TEXT NOT NULL,                -- 'google'
    provider_sub  TEXT NOT NULL,                -- stable subject id from provider
    email         TEXT,
    created_at    TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (provider, provider_sub)
);

-- Membership tiers. Seeded with Free + VIP but fully data-driven.
CREATE TABLE IF NOT EXISTS mm_plans (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    code          TEXT UNIQUE NOT NULL,         -- 'free' | 'vip'
    name          TEXT NOT NULL,
    price_cents   INTEGER NOT NULL DEFAULT 0,
    currency      TEXT NOT NULL DEFAULT 'JPY',
    duration_days INTEGER,                      -- NULL = never expires (free)
    benefits_json TEXT NOT NULL DEFAULT '[]',   -- JSON array of feature keys
    is_active     INTEGER NOT NULL DEFAULT 1
);

-- A user's current/historical membership rows.
CREATE TABLE IF NOT EXISTS mm_memberships (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL REFERENCES mm_users(id) ON DELETE CASCADE,
    plan_id     INTEGER NOT NULL REFERENCES mm_plans(id),
    status      TEXT NOT NULL DEFAULT 'active', -- active | expired | cancelled
    started_at  TEXT NOT NULL DEFAULT (datetime('now')),
    expires_at  TEXT,                           -- NULL = no expiry
    auto_renew  INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Payment ledger. Payment gateway is pluggable and OFF by default: rows are
-- written by whichever PaymentProvider is configured (mock provider included).
CREATE TABLE IF NOT EXISTS mm_payments (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id       INTEGER NOT NULL REFERENCES mm_users(id) ON DELETE CASCADE,
    membership_id INTEGER REFERENCES mm_memberships(id) ON DELETE SET NULL,
    amount_cents  INTEGER NOT NULL,
    currency      TEXT NOT NULL DEFAULT 'JPY',
    status        TEXT NOT NULL DEFAULT 'pending', -- pending | paid | refunded | failed
    provider      TEXT NOT NULL DEFAULT 'mock',
    external_ref  TEXT,
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Bridge to gameplay: every finished game can be attributed to a member.
-- user_id is NULLABLE so anonymous/guest games are unaffected.
CREATE TABLE IF NOT EXISTS mm_game_results (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id      INTEGER REFERENCES mm_users(id) ON DELETE SET NULL,
    room         TEXT,
    player1      TEXT,
    player2      TEXT,
    winner_slot  INTEGER,
    winner_name  TEXT,
    moves        INTEGER NOT NULL DEFAULT 0,
    started_at   TEXT,
    finished_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS ix_mm_memberships_user ON mm_memberships(user_id);
CREATE INDEX IF NOT EXISTS ix_mm_payments_user     ON mm_payments(user_id);
CREATE INDEX IF NOT EXISTS ix_mm_results_user      ON mm_game_results(user_id);

-- Help / FAQ content shown in the in-app Help dialog (nav question-mark icon).
-- Fully admin-managed via CRUD. Prefixed mm_ so the module stays uninstallable.
CREATE TABLE IF NOT EXISTS mm_help_items (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    title       TEXT NOT NULL,
    body        TEXT NOT NULL,
    category    TEXT NOT NULL DEFAULT 'General',
    sort_order  INTEGER NOT NULL DEFAULT 0,
    updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS ix_mm_help_order ON mm_help_items(sort_order, id);

-- Developer credits shown on the landing page and managed from /admin/help.
CREATE TABLE IF NOT EXISTS mm_developers (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    role        TEXT NOT NULL,
    bio         TEXT NOT NULL DEFAULT '',
    url         TEXT,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS ix_mm_developers_order ON mm_developers(sort_order, id);

-- Project details shown on the landing page and managed from the admin dashboard.
CREATE TABLE IF NOT EXISTS mm_project_info (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    category    TEXT NOT NULL,
    title       TEXT NOT NULL,
    content     TEXT NOT NULL,
    percentage  INTEGER NOT NULL DEFAULT 80 CHECK (percentage BETWEEN 0 AND 100),
    sort_order  INTEGER NOT NULL DEFAULT 0,
    updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS ix_mm_project_info_order
ON mm_project_info(category, sort_order, id);

-- Public game presentation settings managed from the admin dashboard.
CREATE TABLE IF NOT EXISTS mm_game_settings (
    key         TEXT PRIMARY KEY,
    value       TEXT NOT NULL,
    updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS mm_cut_in_texts (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type  TEXT NOT NULL,
    text        TEXT NOT NULL,
    updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS ix_mm_cut_in_type ON mm_cut_in_texts(event_type, id);
