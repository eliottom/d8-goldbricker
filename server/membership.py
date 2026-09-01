# -*- coding: utf-8 -*-
"""Membership module core — pure standard library, fully unit-testable.

This module is framework-agnostic on purpose: it only depends on ``sqlite3`` and
the Python standard library, so it can be tested without FastAPI, bcrypt, or a
network. FastAPI routers (``auth_routes.py`` / ``membership_routes.py``) are a
thin layer on top of these functions.

Security notes:
- Passwords are hashed with PBKDF2-HMAC-SHA256 (stdlib ``hashlib``), 200k
  iterations, per-user random salt. No plaintext is ever stored.
- Session tokens are HMAC-SHA256 signed (stdlib ``hmac``), URL-safe base64, with
  an expiry claim. This is a compact JWT-like token with zero dependencies.
- Google login verifies an ID token's claims; the network verification step is
  injected so the core stays testable offline (see ``google_login``).
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import time
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
from urllib.parse import urlparse

_SCHEMA_PATH = os.path.join(os.path.dirname(__file__), "membership_schema.sql")
_PBKDF2_ITERS = 200_000

# Feature keys gated by tier. Free players keep every existing gameplay feature;
# VIP unlocks the extras. Nothing that worked before is taken away.
FEATURES_FREE = ["play_local", "play_ai_easy", "play_online", "view_2d"]
FEATURES_VIP = FEATURES_FREE + [
    "play_ai_hard",
    "view_3d",
    "match_history",
    "advanced_stats",
    "priority_rooms",
]


# --------------------------------------------------------------------------
# Database bootstrap
# --------------------------------------------------------------------------
def connect(db_path: str) -> sqlite3.Connection:
    conn = sqlite3.connect(db_path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db(conn: sqlite3.Connection) -> None:
    with open(_SCHEMA_PATH, encoding="utf-8") as fh:
        conn.executescript(fh.read())
    _migrate_project_info(conn)
    seed_plans(conn)
    seed_help_items(conn)
    seed_developers(conn)
    seed_project_info(conn)
    seed_game_effects(conn)
    seed_piece_descriptions(conn)
    conn.commit()


def _migrate_project_info(conn: sqlite3.Connection) -> None:
    columns = {
        row["name"] for row in conn.execute("PRAGMA table_info(mm_project_info)")
    }
    if "percentage" not in columns:
        conn.execute(
            """ALTER TABLE mm_project_info
               ADD COLUMN percentage INTEGER NOT NULL DEFAULT 80
               CHECK (percentage BETWEEN 0 AND 100)"""
        )


def seed_plans(conn: sqlite3.Connection) -> None:
    """Idempotently create the Free and VIP plans."""
    plans = [
        ("free", "Free", 0, "JPY", None, FEATURES_FREE),
        ("vip", "VIP", 1200, "JPY", 30, FEATURES_VIP),
    ]
    for code, name, price, currency, days, benefits in plans:
        conn.execute(
            """INSERT INTO mm_plans (code, name, price_cents, currency, duration_days, benefits_json)
               VALUES (?, ?, ?, ?, ?, ?)
               ON CONFLICT(code) DO UPDATE SET
                   name=excluded.name, price_cents=excluded.price_cents,
                   currency=excluded.currency, duration_days=excluded.duration_days,
                   benefits_json=excluded.benefits_json""",
            (code, name, price, currency, days, json.dumps(benefits)),
        )
    conn.commit()


# --------------------------------------------------------------------------
# Password hashing (PBKDF2, stdlib)
# --------------------------------------------------------------------------
def hash_password(password: str) -> str:
    if not password or len(password) < 8:
        raise ValueError("password must be at least 8 characters")
    salt = secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, _PBKDF2_ITERS)
    return f"pbkdf2_sha256${_PBKDF2_ITERS}${salt.hex()}${dk.hex()}"


def verify_password(password: str, stored: Optional[str]) -> bool:
    if not stored:
        return False
    try:
        algo, iters, salt_hex, hash_hex = stored.split("$")
        if algo != "pbkdf2_sha256":
            return False
        dk = hashlib.pbkdf2_hmac(
            "sha256", password.encode(), bytes.fromhex(salt_hex), int(iters)
        )
        return hmac.compare_digest(dk.hex(), hash_hex)
    except (ValueError, TypeError):
        return False


# --------------------------------------------------------------------------
# Session tokens (HMAC-signed, JWT-like, stdlib)
# --------------------------------------------------------------------------
def _b64u(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def _b64u_decode(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def issue_token(user_id: int, secret: str, ttl_seconds: int = 7 * 24 * 3600) -> str:
    header = _b64u(json.dumps({"alg": "HS256", "typ": "JWT"}).encode())
    payload = _b64u(
        json.dumps({"sub": user_id, "exp": int(time.time()) + ttl_seconds}).encode()
    )
    signing_input = f"{header}.{payload}".encode()
    sig = _b64u(hmac.new(secret.encode(), signing_input, hashlib.sha256).digest())
    return f"{header}.{payload}.{sig}"


def verify_token(token: str, secret: str) -> Optional[int]:
    try:
        header, payload, sig = token.split(".")
        signing_input = f"{header}.{payload}".encode()
        expected = _b64u(hmac.new(secret.encode(), signing_input, hashlib.sha256).digest())
        if not hmac.compare_digest(expected, sig):
            return None
        claims = json.loads(_b64u_decode(payload))
        if int(claims.get("exp", 0)) < int(time.time()):
            return None
        return int(claims["sub"])
    except (ValueError, KeyError, TypeError, json.JSONDecodeError):
        return None


# --------------------------------------------------------------------------
# User registration / login
# --------------------------------------------------------------------------
def _row_to_user(row: Optional[sqlite3.Row]) -> Optional[Dict[str, Any]]:
    if row is None:
        return None
    d = dict(row)
    d.pop("password_hash", None)  # never leak the hash
    is_admin = bool(d.pop("is_admin", False)) or d.get("role") == "admin"
    d["role"] = "admin" if is_admin else "member"
    return d


def get_user(conn: sqlite3.Connection, user_id: int) -> Optional[Dict[str, Any]]:
    row = conn.execute(
        """SELECT u.*, EXISTS(
                   SELECT 1 FROM mm_admins a WHERE a.user_id=u.id
               ) AS is_admin
           FROM mm_users u WHERE u.id=?""",
        (user_id,),
    ).fetchone()
    return _row_to_user(row)


def register_user(
    conn: sqlite3.Connection,
    email: str,
    password: str,
    display_name: str,
    role: str = "member",
) -> Dict[str, Any]:
    """Register (or upgrade) a learner. If an existing display_name-only player
    later registers, gameplay history keyed by name is untouched."""
    email = (email or "").strip().lower()
    if "@" not in email:
        raise ValueError("invalid email")
    existing = conn.execute("SELECT id FROM mm_users WHERE email=?", (email,)).fetchone()
    if existing:
        raise ValueError("email already registered")
    cur = conn.execute(
        "INSERT INTO mm_users (email, password_hash, display_name, role) VALUES (?,?,?,?)",
        (email, hash_password(password), display_name.strip() or email, role),
    )
    conn.commit()
    user_id = int(cur.lastrowid)
    if role == "admin":
        conn.execute("INSERT OR IGNORE INTO mm_admins (user_id) VALUES (?)", (user_id,))
        conn.commit()
    assign_membership(conn, user_id, "free")  # everyone starts on Free
    return get_user(conn, user_id)  # type: ignore[return-value]


def authenticate_password(
    conn: sqlite3.Connection, email: str, password: str
) -> Optional[Dict[str, Any]]:
    email = (email or "").strip().lower()
    row = conn.execute(
        """SELECT u.*, EXISTS(
                   SELECT 1 FROM mm_admins a WHERE a.user_id=u.id
               ) AS is_admin
           FROM mm_users u WHERE u.email=?""",
        (email,),
    ).fetchone()
    if row is None or not verify_password(password, row["password_hash"]):
        return None
    conn.execute("UPDATE mm_users SET last_login_at=datetime('now') WHERE id=?", (row["id"],))
    conn.commit()
    return _row_to_user(row)


def authenticate_admin_password(
    conn: sqlite3.Connection, email: str, password: str
) -> Optional[Dict[str, Any]]:
    user = authenticate_password(conn, email, password)
    if user is None or user["role"] != "admin":
        return None
    conn.execute("INSERT OR IGNORE INTO mm_admins (user_id) VALUES (?)", (user["id"],))
    conn.commit()
    return user


def seed_initial_admin(
    conn: sqlite3.Connection,
    email: str,
    password: str,
    display_name: str = "Administrator",
) -> tuple[Dict[str, Any], bool]:
    """Idempotently create or promote the first admin from explicit credentials."""
    email = (email or "").strip().lower()
    if "@" not in email:
        raise ValueError("invalid email")
    existing = conn.execute("SELECT id FROM mm_users WHERE email=?", (email,)).fetchone()
    if existing:
        user_id = int(existing["id"])
        is_admin = conn.execute(
            "SELECT 1 FROM mm_admins WHERE user_id=?", (user_id,)
        ).fetchone()
        if not is_admin:
            conn.execute(
                "UPDATE mm_users SET password_hash=?, display_name=?, role='admin' WHERE id=?",
                (hash_password(password), display_name.strip() or email, user_id),
            )
            conn.execute("INSERT INTO mm_admins (user_id) VALUES (?)", (user_id,))
            conn.commit()
        return get_user(conn, user_id), not bool(is_admin)  # type: ignore[return-value]
    return register_user(conn, email, password, display_name, role="admin"), True


def list_admins(conn: sqlite3.Connection) -> List[Dict[str, Any]]:
    rows = conn.execute(
        """SELECT u.id, u.email, u.display_name, u.created_at, u.last_login_at
           FROM mm_admins a
           JOIN mm_users u ON u.id=a.user_id
           ORDER BY a.id"""
    ).fetchall()
    return [dict(row) for row in rows]


def create_admin(
    conn: sqlite3.Connection, email: str, password: str, display_name: str
) -> Dict[str, Any]:
    return register_user(conn, email, password, display_name, role="admin")


def update_admin(
    conn: sqlite3.Connection,
    user_id: int,
    email: str,
    display_name: str,
    password: Optional[str] = None,
) -> Dict[str, Any]:
    if not conn.execute(
        "SELECT 1 FROM mm_admins WHERE user_id=?", (user_id,)
    ).fetchone():
        raise ValueError("admin not found")
    email = (email or "").strip().lower()
    if "@" not in email:
        raise ValueError("invalid email")
    values: List[Any] = [email, display_name.strip() or email]
    password_sql = ""
    if password:
        password_sql = ", password_hash=?"
        values.append(hash_password(password))
    values.append(user_id)
    try:
        conn.execute(
            f"UPDATE mm_users SET email=?, display_name=?{password_sql}, role='admin' WHERE id=?",
            values,
        )
        conn.commit()
    except sqlite3.IntegrityError as exc:
        raise ValueError("email already registered") from exc
    return get_user(conn, user_id)  # type: ignore[return-value]


def delete_admin(conn: sqlite3.Connection, user_id: int, actor_id: int) -> None:
    if user_id == actor_id:
        raise ValueError("cannot remove your own admin access")
    if not conn.execute(
        "SELECT 1 FROM mm_admins WHERE user_id=?", (user_id,)
    ).fetchone():
        raise ValueError("admin not found")
    if conn.execute("SELECT COUNT(*) c FROM mm_admins").fetchone()["c"] <= 1:
        raise ValueError("cannot remove the last admin")
    conn.execute("DELETE FROM mm_admins WHERE user_id=?", (user_id,))
    conn.execute("UPDATE mm_users SET role='member' WHERE id=?", (user_id,))
    conn.commit()


def google_login(
    conn: sqlite3.Connection,
    claims: Dict[str, Any],
) -> Dict[str, Any]:
    """Hybrid login: link a verified Google identity to a member, creating one on
    first sight and merging with an existing email account when the verified
    email matches (so a learner who signed up with email can also use Google).

    ``claims`` must be the ALREADY-VERIFIED token payload (see
    ``verify_google_id_token`` for the online verifier). Keeping verification out
    of this function is what makes it testable offline.
    """
    sub = str(claims.get("sub") or "").strip()
    if not sub:
        raise ValueError("missing google subject")
    email = (claims.get("email") or "").strip().lower() or None
    name = (claims.get("name") or (email.split("@")[0] if email else "Player")).strip()

    link = conn.execute(
        "SELECT user_id FROM mm_oauth_accounts WHERE provider='google' AND provider_sub=?",
        (sub,),
    ).fetchone()
    if link:
        user_id = int(link["user_id"])
    else:
        # Merge with an existing email account when possible.
        row = (
            conn.execute("SELECT id FROM mm_users WHERE email=?", (email,)).fetchone()
            if email
            else None
        )
        if row:
            user_id = int(row["id"])
        else:
            cur = conn.execute(
                "INSERT INTO mm_users (email, display_name, role) VALUES (?,?, 'member')",
                (email, name),
            )
            user_id = int(cur.lastrowid)
            assign_membership(conn, user_id, "free")
        conn.execute(
            "INSERT INTO mm_oauth_accounts (user_id, provider, provider_sub, email) VALUES (?, 'google', ?, ?)",
            (user_id, sub, email),
        )
    conn.execute("UPDATE mm_users SET last_login_at=datetime('now') WHERE id=?", (user_id,))
    conn.commit()
    return get_user(conn, user_id)  # type: ignore[return-value]


def verify_google_id_token(id_token: str, client_id: str) -> Dict[str, Any]:  # pragma: no cover
    """Online verifier using Google's tokeninfo endpoint. Requires network, so it
    is intentionally excluded from unit tests. Returns verified claims or raises.
    """
    import urllib.parse
    import urllib.request

    url = "https://oauth2.googleapis.com/tokeninfo?" + urllib.parse.urlencode(
        {"id_token": id_token}
    )
    with urllib.request.urlopen(url, timeout=10) as resp:  # noqa: S310
        claims = json.loads(resp.read())
    if claims.get("aud") != client_id:
        raise ValueError("google token audience mismatch")
    if claims.get("iss") not in ("accounts.google.com", "https://accounts.google.com"):
        raise ValueError("google token issuer mismatch")
    return claims


# --------------------------------------------------------------------------
# Memberships
# --------------------------------------------------------------------------
def _plan(conn: sqlite3.Connection, code: str) -> sqlite3.Row:
    row = conn.execute("SELECT * FROM mm_plans WHERE code=?", (code,)).fetchone()
    if row is None:
        raise ValueError(f"unknown plan: {code}")
    return row


def assign_membership(
    conn: sqlite3.Connection,
    user_id: int,
    plan_code: str,
    auto_renew: bool = False,
    now: Optional[datetime] = None,
) -> Dict[str, Any]:
    """Grant a plan, expiring any currently active membership first."""
    plan = _plan(conn, plan_code)
    now = now or datetime.now(timezone.utc)
    expires = (
        (now + timedelta(days=int(plan["duration_days"]))).isoformat()
        if plan["duration_days"] is not None
        else None
    )
    conn.execute(
        "UPDATE mm_memberships SET status='expired' WHERE user_id=? AND status='active'",
        (user_id,),
    )
    cur = conn.execute(
        """INSERT INTO mm_memberships (user_id, plan_id, status, started_at, expires_at, auto_renew)
           VALUES (?, ?, 'active', ?, ?, ?)""",
        (user_id, plan["id"], now.isoformat(), expires, 1 if auto_renew else 0),
    )
    conn.commit()
    return membership_status(conn, user_id, now=now)


def membership_status(
    conn: sqlite3.Connection, user_id: int, now: Optional[datetime] = None
) -> Dict[str, Any]:
    """Return the effective membership, auto-downgrading expired rows to Free."""
    now = now or datetime.now(timezone.utc)
    row = conn.execute(
        """SELECT m.*, p.code AS plan_code, p.name AS plan_name, p.benefits_json
           FROM mm_memberships m JOIN mm_plans p ON p.id = m.plan_id
           WHERE m.user_id=? AND m.status='active'
           ORDER BY m.id DESC LIMIT 1""",
        (user_id,),
    ).fetchone()
    if row and row["expires_at"] is not None:
        if _parse(row["expires_at"]) < now:
            conn.execute("UPDATE mm_memberships SET status='expired' WHERE id=?", (row["id"],))
            conn.commit()
            row = None
    if row is None:
        free = _plan(conn, "free")
        return {
            "plan_code": "free",
            "plan_name": free["name"],
            "status": "active",
            "expires_at": None,
            "auto_renew": False,
            "benefits": json.loads(free["benefits_json"]),
        }
    return {
        "plan_code": row["plan_code"],
        "plan_name": row["plan_name"],
        "status": row["status"],
        "expires_at": row["expires_at"],
        "auto_renew": bool(row["auto_renew"]),
        "benefits": json.loads(row["benefits_json"]),
    }


def days_until_expiry(
    conn: sqlite3.Connection, user_id: int, now: Optional[datetime] = None
) -> Optional[int]:
    now = now or datetime.now(timezone.utc)
    st = membership_status(conn, user_id, now=now)
    if not st["expires_at"]:
        return None
    return max(0, (_parse(st["expires_at"]) - now).days)


def has_access(conn: sqlite3.Connection, user_id: int, feature: str) -> bool:
    return feature in membership_status(conn, user_id)["benefits"]


# --------------------------------------------------------------------------
# Payments (pluggable; provider interface lives in payments.py)
# --------------------------------------------------------------------------
def record_payment(
    conn: sqlite3.Connection,
    user_id: int,
    amount_cents: int,
    currency: str = "JPY",
    status: str = "paid",
    provider: str = "mock",
    external_ref: Optional[str] = None,
    membership_id: Optional[int] = None,
) -> int:
    cur = conn.execute(
        """INSERT INTO mm_payments (user_id, membership_id, amount_cents, currency, status, provider, external_ref)
           VALUES (?,?,?,?,?,?,?)""",
        (user_id, membership_id, amount_cents, currency, status, provider, external_ref),
    )
    conn.commit()
    return int(cur.lastrowid)


def payment_history(conn: sqlite3.Connection, user_id: int) -> List[Dict[str, Any]]:
    rows = conn.execute(
        "SELECT * FROM mm_payments WHERE user_id=? ORDER BY id DESC", (user_id,)
    ).fetchall()
    return [dict(r) for r in rows]


# --------------------------------------------------------------------------
# Gameplay bridge + stats
# --------------------------------------------------------------------------
def record_game_result(
    conn: sqlite3.Connection,
    room: Optional[str],
    player1: Optional[str],
    player2: Optional[str],
    winner_slot: Optional[int],
    winner_name: Optional[str],
    moves: int,
    user_id: Optional[int] = None,
    started_at: Optional[str] = None,
) -> int:
    cur = conn.execute(
        """INSERT INTO mm_game_results
               (user_id, room, player1, player2, winner_slot, winner_name, moves, started_at)
           VALUES (?,?,?,?,?,?,?,?)""",
        (user_id, room, player1, player2, winner_slot, winner_name, moves, started_at),
    )
    conn.commit()
    return int(cur.lastrowid)


def learning_stats(conn: sqlite3.Connection, user_id: int) -> Dict[str, Any]:
    """Per-member gameplay summary shown on the learner dashboard."""
    total = conn.execute(
        "SELECT COUNT(*) c FROM mm_game_results WHERE user_id=?", (user_id,)
    ).fetchone()["c"]
    wins = conn.execute(
        """SELECT COUNT(*) c FROM mm_game_results r
           JOIN mm_users u ON u.id=r.user_id
           WHERE r.user_id=? AND r.winner_name = u.display_name""",
        (user_id,),
    ).fetchone()["c"]
    avg_moves = conn.execute(
        "SELECT COALESCE(AVG(moves),0) a FROM mm_game_results WHERE user_id=?", (user_id,)
    ).fetchone()["a"]
    return {
        "games_played": int(total),
        "wins": int(wins),
        "win_rate": round(wins / total, 3) if total else 0.0,
        "avg_moves": round(float(avg_moves), 1),
    }


def admin_overview(conn: sqlite3.Connection) -> Dict[str, Any]:
    """Aggregate numbers for the admin dashboard."""
    total_members = conn.execute("SELECT COUNT(*) c FROM mm_users").fetchone()["c"]
    by_plan = {
        r["code"]: r["c"]
        for r in conn.execute(
            """SELECT p.code, COUNT(m.id) c
               FROM mm_plans p
               LEFT JOIN mm_memberships m ON m.plan_id=p.id AND m.status='active'
               GROUP BY p.code"""
        ).fetchall()
    }
    revenue = conn.execute(
        "SELECT COALESCE(SUM(amount_cents),0) s FROM mm_payments WHERE status='paid'"
    ).fetchone()["s"]
    games = conn.execute("SELECT COUNT(*) c FROM mm_game_results").fetchone()["c"]
    return {
        "total_members": int(total_members),
        "active_by_plan": by_plan,
        "revenue_cents": int(revenue),
        "games_recorded": int(games),
    }


def list_members(conn: sqlite3.Connection, limit: int = 100) -> List[Dict[str, Any]]:
    rows = conn.execute(
        """SELECT u.id, u.email, u.display_name,
                  CASE WHEN a.user_id IS NOT NULL OR u.role='admin'
                       THEN 'admin' ELSE 'member' END AS role,
                  u.created_at, u.last_login_at,
                  COALESCE(p.code,'free') AS plan_code
           FROM mm_users u
           LEFT JOIN mm_admins a ON a.user_id=u.id
           LEFT JOIN mm_memberships m ON m.user_id=u.id AND m.status='active'
           LEFT JOIN mm_plans p ON p.id=m.plan_id
           ORDER BY u.id DESC LIMIT ?""",
        (limit,),
    ).fetchall()
    return [dict(r) for r in rows]


# --------------------------------------------------------------------------
# Help / FAQ content (admin-managed CRUD, shown in the Help dialog)
# --------------------------------------------------------------------------
_DEFAULT_HELP_ITEMS = [
    (
        "How do I move a piece?",
        "Tap one of your pieces to select it, then tap a highlighted square to move. "
        "Each animal moves one step horizontally or vertically.",
        "Basics",
        10,
    ),
    (
        "Which animal beats which?",
        "Higher-ranked animals capture lower or equal ranks: Elephant > Lion > Tiger > "
        "Leopard > Wolf > Dog > Cat > Rat. The one exception: the Rat can capture the "
        "Elephant.",
        "Rules",
        20,
    ),
    (
        "What are the river and traps?",
        "Only the Rat may enter the river. Lions and Tigers can leap across it. A piece "
        "standing in your opponent's trap can be captured by any piece.",
        "Rules",
        30,
    ),
    (
        "How do I win?",
        "Move any piece into the opponent's den, or capture all of their pieces.",
        "Rules",
        40,
    ),
    (
        "What does VIP unlock?",
        "VIP adds the 3D board, hard AI, match history, advanced stats and priority "
        "online rooms. Free covers local play, easy AI, online rooms and the 2D board.",
        "Membership",
        50,
    ),
]


def seed_help_items(conn: sqlite3.Connection) -> None:
    """Seed default FAQ entries only when the table is empty (idempotent)."""
    count = conn.execute("SELECT COUNT(*) c FROM mm_help_items").fetchone()["c"]
    if count:
        return
    for title, body, category, order in _DEFAULT_HELP_ITEMS:
        conn.execute(
            "INSERT INTO mm_help_items (title, body, category, sort_order) VALUES (?,?,?,?)",
            (title, body, category, order),
        )
    conn.commit()


def list_help_items(conn: sqlite3.Connection) -> List[Dict[str, Any]]:
    rows = conn.execute(
        "SELECT * FROM mm_help_items ORDER BY sort_order ASC, id ASC"
    ).fetchall()
    return [dict(r) for r in rows]


def get_help_item(conn: sqlite3.Connection, item_id: int) -> Optional[Dict[str, Any]]:
    row = conn.execute("SELECT * FROM mm_help_items WHERE id=?", (item_id,)).fetchone()
    return dict(row) if row else None


def create_help_item(
    conn: sqlite3.Connection,
    title: str,
    body: str,
    category: str = "General",
    sort_order: int = 0,
) -> Dict[str, Any]:
    title = (title or "").strip()
    body = (body or "").strip()
    if not title or not body:
        raise ValueError("title and body are required")
    cur = conn.execute(
        "INSERT INTO mm_help_items (title, body, category, sort_order) VALUES (?,?,?,?)",
        (title, body, (category or "General").strip() or "General", int(sort_order or 0)),
    )
    conn.commit()
    return get_help_item(conn, int(cur.lastrowid))  # type: ignore[return-value]


def update_help_item(
    conn: sqlite3.Connection,
    item_id: int,
    title: str,
    body: str,
    category: str = "General",
    sort_order: int = 0,
) -> Dict[str, Any]:
    if get_help_item(conn, item_id) is None:
        raise ValueError("help item not found")
    title = (title or "").strip()
    body = (body or "").strip()
    if not title or not body:
        raise ValueError("title and body are required")
    conn.execute(
        """UPDATE mm_help_items
           SET title=?, body=?, category=?, sort_order=?, updated_at=datetime('now')
           WHERE id=?""",
        (title, body, (category or "General").strip() or "General", int(sort_order or 0), item_id),
    )
    conn.commit()
    return get_help_item(conn, item_id)  # type: ignore[return-value]


def delete_help_item(conn: sqlite3.Connection, item_id: int) -> bool:
    cur = conn.execute("DELETE FROM mm_help_items WHERE id=?", (item_id,))
    conn.commit()
    return cur.rowcount > 0


# --------------------------------------------------------------------------
# Developer credits (public read + admin CRUD)
# --------------------------------------------------------------------------
def seed_developers(conn: sqlite3.Connection) -> None:
    if conn.execute("SELECT COUNT(*) c FROM mm_developers").fetchone()["c"]:
        return
    conn.execute(
        """INSERT INTO mm_developers (name, role, bio, sort_order)
           VALUES (?, ?, ?, ?)""",
        (
            "Eliaya",
            "Creator & Developer",
            "Designed and built Jungle Clash as a modern Dou Shou Qi learning project.",
            10,
        ),
    )
    conn.commit()


def list_developers(conn: sqlite3.Connection) -> List[Dict[str, Any]]:
    rows = conn.execute(
        "SELECT * FROM mm_developers ORDER BY sort_order ASC, id ASC"
    ).fetchall()
    return [dict(row) for row in rows]


def get_developer(
    conn: sqlite3.Connection, developer_id: int
) -> Optional[Dict[str, Any]]:
    row = conn.execute(
        "SELECT * FROM mm_developers WHERE id=?", (developer_id,)
    ).fetchone()
    return dict(row) if row else None


def _developer_fields(
    name: str, role: str, bio: str = "", url: Optional[str] = None
) -> tuple[str, str, str, Optional[str]]:
    name = (name or "").strip()
    role = (role or "").strip()
    bio = (bio or "").strip()
    url = (url or "").strip() or None
    if not name or not role:
        raise ValueError("name and role are required")
    if url:
        parsed = urlparse(url)
        if parsed.scheme not in {"http", "https"} or not parsed.netloc:
            raise ValueError("url must be a valid http or https URL")
    return name, role, bio, url


def create_developer(
    conn: sqlite3.Connection,
    name: str,
    role: str,
    bio: str = "",
    url: Optional[str] = None,
    sort_order: int = 0,
) -> Dict[str, Any]:
    name, role, bio, url = _developer_fields(name, role, bio, url)
    cur = conn.execute(
        """INSERT INTO mm_developers (name, role, bio, url, sort_order)
           VALUES (?, ?, ?, ?, ?)""",
        (name, role, bio, url, int(sort_order or 0)),
    )
    conn.commit()
    return get_developer(conn, int(cur.lastrowid))  # type: ignore[return-value]


def update_developer(
    conn: sqlite3.Connection,
    developer_id: int,
    name: str,
    role: str,
    bio: str = "",
    url: Optional[str] = None,
    sort_order: int = 0,
) -> Dict[str, Any]:
    if get_developer(conn, developer_id) is None:
        raise ValueError("developer not found")
    name, role, bio, url = _developer_fields(name, role, bio, url)
    conn.execute(
        """UPDATE mm_developers
           SET name=?, role=?, bio=?, url=?, sort_order=?, updated_at=datetime('now')
           WHERE id=?""",
        (name, role, bio, url, int(sort_order or 0), developer_id),
    )
    conn.commit()
    return get_developer(conn, developer_id)  # type: ignore[return-value]


def delete_developer(conn: sqlite3.Connection, developer_id: int) -> bool:
    cur = conn.execute("DELETE FROM mm_developers WHERE id=?", (developer_id,))
    conn.commit()
    return cur.rowcount > 0


# --------------------------------------------------------------------------
# Project information (public read + admin CRUD)
# --------------------------------------------------------------------------
PROJECT_INFO_CATEGORIES = (
    "frontend",
    "backend",
    "tech-stack",
    "system-architecture",
)
_BASE_PROJECT_INFO = (
    (
        "frontend",
        "React + Vite",
        "React 18, TypeScript, Vite, Tailwind CSS v4, shadcn/ui, Motion, and React Bits.",
        95,
    ),
    (
        "backend",
        "FastAPI + WebSocket",
        "FastAPI provides REST and real-time WebSocket APIs with SQLite-backed membership and admin features.",
        90,
    ),
    (
        "tech-stack",
        "Typed full stack",
        "TypeScript frontend, Python backend, shared game rules, Three.js rendering, and Docker Compose deployment.",
        85,
    ),
    (
        "system-architecture",
        "Modular game platform",
        "Public gameplay, member dashboards, and isolated admin tools share one API while optional membership modules remain removable.",
        80,
    ),
)
_README_CORE_PROJECT_INFO = (
    (
        "system-architecture",
        "Jungle Chess Core",
        "A 7 × 9 board with eight animals per side, local two-player, AI, online rooms, and synchronized 2D/3D rules.",
        100,
    ),
    (
        "backend",
        "Python Learning Core",
        "server/jungle-python/ re-expresses the Jungle rules with NumPy to teach the same four ideas as the D8 Conway assignment.",
        100,
    ),
    (
        "backend",
        "2D ndarray Grid",
        "server/jungle-python/ represents board ownership and rank as int8 NumPy array planes.",
        100,
    ),
    (
        "backend",
        "Vectorised np.roll",
        "shift() and step_move_targets() apply vectorised np.roll-style operations to generate legal moves.",
        100,
    ),
    (
        "backend",
        "Boolean-Mask Rules",
        "Boolean masks express the Jungle capture and trap rules without per-cell branching.",
        100,
    ),
    (
        "tech-stack",
        "matplotlib Visualisation",
        "matplotlib produces board snapshots, self-play GIFs, and heatmaps for visual learning.",
        100,
    ),
)
_DEFAULT_PROJECT_INFO = _BASE_PROJECT_INFO + _README_CORE_PROJECT_INFO
_PROJECT_INFO_README_CORE_KEY = "project_info_readme_core_v1"


def seed_project_info(conn: sqlite3.Connection) -> None:
    if conn.execute(
        "SELECT 1 FROM mm_game_settings WHERE key=?",
        (_PROJECT_INFO_README_CORE_KEY,),
    ).fetchone():
        return

    existing_count = conn.execute(
        "SELECT COUNT(*) c FROM mm_project_info"
    ).fetchone()["c"]
    existing_titles = {
        row["title"] for row in conn.execute("SELECT title FROM mm_project_info")
    }
    items = _DEFAULT_PROJECT_INFO if not existing_count else _README_CORE_PROJECT_INFO
    start = 1 if not existing_count else len(_BASE_PROJECT_INFO) + 1
    conn.executemany(
        """INSERT INTO mm_project_info
           (category, title, content, percentage, sort_order)
           VALUES (?, ?, ?, ?, ?)""",
        [
            (category, title, content, percentage, index * 10)
            for index, (category, title, content, percentage) in enumerate(items, start)
            if title not in existing_titles
        ],
    )
    conn.execute(
        "INSERT OR IGNORE INTO mm_game_settings (key, value) VALUES (?, '1')",
        (_PROJECT_INFO_README_CORE_KEY,),
    )
    conn.commit()


def list_project_info(conn: sqlite3.Connection) -> List[Dict[str, Any]]:
    rows = conn.execute(
        """SELECT * FROM mm_project_info
           ORDER BY sort_order ASC, id ASC"""
    ).fetchall()
    return [dict(row) for row in rows]


def get_project_info(
    conn: sqlite3.Connection, item_id: int
) -> Optional[Dict[str, Any]]:
    row = conn.execute(
        "SELECT * FROM mm_project_info WHERE id=?", (item_id,)
    ).fetchone()
    return dict(row) if row else None


def _project_info_fields(
    category: str, title: str, content: str, percentage: int
) -> tuple[str, str, str, int]:
    category = (category or "").strip()
    title = (title or "").strip()
    content = (content or "").strip()
    if category not in PROJECT_INFO_CATEGORIES:
        raise ValueError("invalid project info category")
    if not title or not content:
        raise ValueError("title and content are required")
    try:
        percentage = int(percentage)
    except (TypeError, ValueError):
        raise ValueError("percentage must be between 0 and 100") from None
    if not 0 <= percentage <= 100:
        raise ValueError("percentage must be between 0 and 100")
    return category, title, content, percentage


def create_project_info(
    conn: sqlite3.Connection,
    category: str,
    title: str,
    content: str,
    sort_order: int = 0,
    percentage: int = 80,
) -> Dict[str, Any]:
    category, title, content, percentage = _project_info_fields(
        category, title, content, percentage
    )
    cur = conn.execute(
        """INSERT INTO mm_project_info
           (category, title, content, percentage, sort_order)
           VALUES (?, ?, ?, ?, ?)""",
        (category, title, content, percentage, int(sort_order or 0)),
    )
    conn.commit()
    return get_project_info(conn, int(cur.lastrowid))  # type: ignore[return-value]


def update_project_info(
    conn: sqlite3.Connection,
    item_id: int,
    category: str,
    title: str,
    content: str,
    sort_order: int = 0,
    percentage: int = 80,
) -> Dict[str, Any]:
    if get_project_info(conn, item_id) is None:
        raise ValueError("project info item not found")
    category, title, content, percentage = _project_info_fields(
        category, title, content, percentage
    )
    conn.execute(
        """UPDATE mm_project_info
           SET category=?, title=?, content=?, percentage=?, sort_order=?,
               updated_at=datetime('now')
           WHERE id=?""",
        (category, title, content, percentage, int(sort_order or 0), item_id),
    )
    conn.commit()
    return get_project_info(conn, item_id)  # type: ignore[return-value]


def delete_project_info(conn: sqlite3.Connection, item_id: int) -> bool:
    cur = conn.execute("DELETE FROM mm_project_info WHERE id=?", (item_id,))
    conn.commit()
    return cur.rowcount > 0


# --------------------------------------------------------------------------
# Game presentation settings
# --------------------------------------------------------------------------
CUT_IN_EVENT_TYPES = ("capture", "giant-slayer", "ambush")
_DEFAULT_CUT_IN_TEXTS = (
    ("capture", "CAPTURED!"),
    ("giant-slayer", "GIANT SLAYER!"),
    ("ambush", "AMBUSH!"),
)
SHAPE_GRID_SHAPES = ("square", "hexagon", "circle", "triangle")
SHAPE_GRID_DIRECTIONS = ("diagonal", "up", "right", "down", "left")
LANDING_SECTION_IDS = (
    "hero",
    "features",
    "pieces",
    "project-info",
    "stack",
    "credits",
    "play",
    "faq",
)
DEFAULT_LANDING_SECTION_ORDER = list(LANDING_SECTION_IDS)
# ponytail: exact-match migration only — installs that predate the landing-page
# rebuild stored these six sections, so upgrade them in place while leaving any
# admin-customised order untouched.
LEGACY_LANDING_SECTION_ORDER = [
    "hero",
    "features",
    "pieces",
    "project-info",
    "play",
    "credits",
]
LANDING_COPY_LANGUAGES = ("en", "zh-TW", "zh-CN", "ja")
# ponytail: keys the landing rebuild stopped rendering — dropped on read so an
# install that stored overrides for them still validates instead of resetting.
RETIRED_LANDING_COPY_KEYS = frozenset(
    {"featuresTitle", "featuresSubtitle", "howTo", "customize"}
)
DEFAULT_PIECE_DESCRIPTIONS: Dict[str, Dict[str, str]] = {
    "en": {
        "pieceElephantDescription": (
            "Rank 8, the strongest standard land piece. It captures any "
            "equal-or-lower rank except the rat; on land, the rat’s special "
            "rule can capture it."
        ),
        "pieceLionDescription": (
            "Rank 7 land hunter. When no rat blocks the water, it can leap "
            "straight across a river and capture an equal-or-lower piece on "
            "the landing square."
        ),
        "pieceTigerDescription": (
            "Rank 6 land hunter. Like the lion, it leaps across an unblocked "
            "river and captures equal-or-lower ranks, creating long-range "
            "pressure over river exits."
        ),
        "pieceLeopardDescription": (
            "Rank 5 land piece with no special terrain move. It captures "
            "ranks 1–5 and excels at direct pressure around river exits and traps."
        ),
        "pieceWolfDescription": (
            "Rank 4 balanced land piece. It captures ranks 1–4 and is a reliable "
            "defender for lanes, traps, and approaches to the den."
        ),
        "pieceDogDescription": (
            "Rank 3 flexible land piece. It captures ranks 1–3 and is effective "
            "at guarding traps while challenging rats, cats, and opposing dogs."
        ),
        "pieceCatDescription": (
            "Rank 2 land piece. It captures rats and cats, cannot enter water, "
            "and works best screening stronger allies in narrow lanes."
        ),
        "pieceRatDescription": (
            "Rank 1 and the only piece that may enter water. On land it can "
            "capture the elephant, it blocks lion and tiger river jumps, and it "
            "cannot capture across the water–land boundary."
        ),
    },
    "zh-TW": {
        "pieceElephantDescription": "等級 8，陸地上一般戰力最強的棋子，可吃掉同級或較低等級；唯一例外是不能吃鼠，反而會在陸地被鼠的特殊規則克制。",
        "pieceLionDescription": "等級 7 的陸地強攻棋子。河道中沒有鼠阻擋時，可沿直線跳過整條河，並在落點吃掉同級或較低等級的敵棋。",
        "pieceTigerDescription": "等級 6 的高速陸地棋子，與獅相同可跳越沒有鼠阻擋的河道，並吃掉同級或較低等級敵棋，能快速威脅河岸出口。",
        "pieceLeopardDescription": "等級 5 的純陸地棋子，沒有特殊地形移動。可吃等級 1–5，適合在河口與陷阱周邊直接施壓。",
        "pieceWolfDescription": "等級 4 的均衡陸地棋子，可吃等級 1–4。適合防守通道、陷阱，以及通往獸穴的關鍵位置。",
        "pieceDogDescription": "等級 3 的靈活陸地棋子，可吃等級 1–3。常用來守護陷阱，並牽制鼠、貓及敵方的狗。",
        "pieceCatDescription": "等級 2 的陸地棋子，可吃鼠與同級的貓，但不能進入河中。適合在狹窄通道掩護高階棋子。",
        "pieceRatDescription": "等級 1，唯一能進入河中的棋子。它可在陸地吃象、阻擋獅虎跳河，但不能跨越水陸邊界進行吃子。",
    },
    "zh-CN": {
        "pieceElephantDescription": "等级 8，陆地上常规战力最强的棋子，可吃掉同级或较低等级；唯一例外是不能吃鼠，反而会在陆地被鼠的特殊规则克制。",
        "pieceLionDescription": "等级 7 的陆地强攻棋子。河道中没有鼠阻挡时，可沿直线跳过整条河，并在落点吃掉同级或较低等级的敌棋。",
        "pieceTigerDescription": "等级 6 的高速陆地棋子，与狮相同可跳越没有鼠阻挡的河道，并吃掉同级或较低等级敌棋，能快速威胁河岸出口。",
        "pieceLeopardDescription": "等级 5 的纯陆地棋子，没有特殊地形移动。可吃等级 1–5，适合在河口与陷阱周边直接施压。",
        "pieceWolfDescription": "等级 4 的均衡陆地棋子，可吃等级 1–4。适合防守通道、陷阱，以及通往兽穴的关键位置。",
        "pieceDogDescription": "等级 3 的灵活陆地棋子，可吃等级 1–3。常用来守护陷阱，并牵制鼠、猫及敌方的狗。",
        "pieceCatDescription": "等级 2 的陆地棋子，可吃鼠与同级的猫，但不能进入河中。适合在狭窄通道掩护高阶棋子。",
        "pieceRatDescription": "等级 1，唯一能进入河中的棋子。它可在陆地吃象、阻挡狮虎跳河，但不能跨越水陆边界进行吃子。",
    },
    "ja": {
        "pieceElephantDescription": "ランク8、陸上で通常戦力が最強の駒です。同ランク以下を捕獲できますが、ネズミだけは捕獲できず、陸上では逆に特殊ルールで倒されます。",
        "pieceLionDescription": "ランク7の強力な陸上駒です。川にネズミがいなければ直線で川を飛び越え、着地点の同ランク以下の駒を捕獲できます。",
        "pieceTigerDescription": "ランク6の機動力に優れた陸上駒です。ライオンと同様にネズミに遮られていない川を跳び越え、同ランク以下を捕獲して川岸へ素早く圧力をかけます。",
        "pieceLeopardDescription": "ランク5の純粋な陸上駒で、特殊移動はありません。ランク1〜5を捕獲でき、川の出口や罠の周辺で直接圧力をかけます。",
        "pieceWolfDescription": "ランク4のバランス型陸上駒です。ランク1〜4を捕獲でき、通路・罠・巣穴への進路を守る中堅として活躍します。",
        "pieceDogDescription": "ランク3の柔軟な陸上駒です。ランク1〜3を捕獲でき、罠を守りながらネズミ、ネコ、相手のイヌを牽制します。",
        "pieceCatDescription": "ランク2の陸上駒です。ネズミと同ランクのネコを捕獲できますが川には入れず、狭い通路で強い味方を守ります。",
        "pieceRatDescription": "ランク1で、唯一川に入れる駒です。陸上ではゾウを捕獲でき、ライオンとトラの川越えを妨げますが、水中と陸上をまたいで捕獲はできません。",
    },
}
MAX_HEADER_NAVIGATION_ITEMS = 12
HEADER_NAVIGATION_COPY_KEYS = {
    "features": "navFeatures",
    "pieces": "navPieces",
    "play": "navPlay",
}
DEFAULT_HEADER_NAVIGATION: List[Dict[str, Any]] = [
    {
        "id": "hero",
        "href": "#hero",
        "visible": True,
        "labels": {
            "en": "Hero",
            "zh-TW": "主視覺",
            "zh-CN": "主视觉",
            "ja": "ヒーロー",
        },
    },
    {
        "id": "features",
        "href": "#features",
        "visible": True,
        "labels": {
            "en": "Features",
            "zh-TW": "功能介紹",
            "zh-CN": "功能介绍",
            "ja": "機能紹介",
        },
    },
    {
        "id": "pieces",
        "href": "#pieces",
        "visible": True,
        "labels": {
            "en": "Pieces",
            "zh-TW": "棋子介紹",
            "zh-CN": "棋子介绍",
            "ja": "駒の紹介",
        },
    },
    {
        "id": "project-info",
        "href": "#project-info",
        "visible": True,
        "labels": {
            "en": "Project Info",
            "zh-TW": "專案資訊",
            "zh-CN": "项目信息",
            "ja": "プロジェクト情報",
        },
    },
    {
        "id": "stack",
        "href": "#stack",
        "visible": True,
        "labels": {
            "en": "Tech Stack",
            "zh-TW": "技術棧",
            "zh-CN": "技术栈",
            "ja": "技術スタック",
        },
    },
    {
        "id": "credits",
        "href": "#credits",
        "visible": True,
        "labels": {
            "en": "Credits",
            "zh-TW": "開發者名單",
            "zh-CN": "开发者名单",
            "ja": "クレジット",
        },
    },
    {
        "id": "play",
        "href": "#play",
        "visible": True,
        "labels": {
            "en": "Play",
            "zh-TW": "開始遊戲",
            "zh-CN": "开始游戏",
            "ja": "プレイ",
        },
    },
    {
        "id": "faq",
        "href": "#faq",
        "visible": True,
        "labels": {
            "en": "FAQ",
            "zh-TW": "常見問題",
            "zh-CN": "常见问题",
            "ja": "よくある質問",
        },
    },
]
# Never drop a key from this whitelist: an admin override still stored under a
# removed key would fail validation and reset every site setting to defaults.
LANDING_COPY_KEYS = (
    "brand",
    "navPlay",
    "navDashboard",
    "navAdmin",
    "navHome",
    "navFeatures",
    "navPieces",
    "navStack",
    "navFaq",
    "signIn",
    "signOut",
    "language",
    "theme",
    "light",
    "dark",
    "heroBadge",
    "heroTitle",
    "heroSubtitle",
    "heroCtaPlay",
    "heroCtaLearn",
    "featLocalTitle",
    "featLocalDesc",
    "featAiTitle",
    "featAiDesc",
    "featOnlineTitle",
    "featOnlineDesc",
    "feat3dTitle",
    "feat3dDesc",
    "featRulesTitle",
    "featRulesDesc",
    "piecesEyebrow",
    "piecesTitle",
    "piecesCardSubtitle",
    "pieceElephantName",
    "pieceLionName",
    "pieceTigerName",
    "pieceLeopardName",
    "pieceWolfName",
    "pieceDogName",
    "pieceCatName",
    "pieceRatName",
    *DEFAULT_PIECE_DESCRIPTIONS["en"],
    "projectInfoEyebrow",
    "projectInfoTitle",
    "projectInfoSubtitle",
    "projectInfoEmpty",
    "projectInfoFrontend",
    "projectInfoBackend",
    "projectInfoTechStack",
    "projectInfoArchitecture",
    "projectInfoCta",
    "projectInfoSpecs",
    "stackEyebrow",
    "stackTitle",
    "stackSubtitle",
    "stackCta",
    "playSectionEyebrow",
    "playSectionTitle",
    "playSectionSubtitle",
    "playSectionBenefitModes",
    "playSectionBenefitBoards",
    "creditsTitle",
    "creditsSubtitle",
    "creditsEmpty",
    "developerVisit",
    "faqTitle",
    "faqSubtitle",
    "faqQ1",
    "faqA1",
    "faqQ2",
    "faqA2",
    "faqQ3",
    "faqA3",
    "faqQ4",
    "faqA4",
    "faqQ5",
    "faqA5",
    "faqSupportTitle",
    "faqSupportSubtitle",
    "faqSupportCta",
    "footerNote",
    "footerTagline",
    "footerColNav",
    "footerColProject",
    "footerColAccount",
    "accountInfo",
)
DEFAULT_SHAPE_GRID_SETTINGS: Dict[str, Any] = {
    "enabled": True,
    "shape": "square",
    "direction": "diagonal",
    "speed": 0.4,
    "square_size": 48,
    "border_color": "#6b7280",
    "opacity": 0.22,
}
DEFAULT_SITE_SETTINGS: Dict[str, Any] = {
    "webapp_title": "Jungle Clash",
    "header_title": "Jungle Clash",
    "shiny_text": "",
    "shiny_base_color": "#737373",
    "shiny_highlight_color": "#171717",
    "shiny_speed_seconds": 2.4,
    "shiny_disabled": False,
    "header_navigation": [
        {**item, "labels": dict(item["labels"])}
        for item in DEFAULT_HEADER_NAVIGATION
    ],
    "landing_section_order": list(DEFAULT_LANDING_SECTION_ORDER),
    "landing_copy": {},
}


def seed_game_effects(conn: sqlite3.Connection) -> None:
    seeded = conn.execute(
        "SELECT value FROM mm_game_settings WHERE key='cut_in_seeded'"
    ).fetchone()
    if seeded:
        return
    conn.execute(
        """INSERT INTO mm_game_settings (key, value)
           VALUES ('cut_in_duration_seconds', '1')
           ON CONFLICT(key) DO NOTHING"""
    )
    for event_type, text in _DEFAULT_CUT_IN_TEXTS:
        conn.execute(
            "INSERT INTO mm_cut_in_texts (event_type, text) VALUES (?, ?)",
            (event_type, text),
        )
    conn.execute("INSERT INTO mm_game_settings (key, value) VALUES ('cut_in_seeded', '1')")
    conn.commit()


def list_cut_in_texts(conn: sqlite3.Connection) -> List[Dict[str, Any]]:
    rows = conn.execute(
        "SELECT * FROM mm_cut_in_texts ORDER BY event_type ASC, id ASC"
    ).fetchall()
    return [dict(row) for row in rows]


def game_effects(conn: sqlite3.Connection) -> Dict[str, Any]:
    row = conn.execute(
        "SELECT value FROM mm_game_settings WHERE key='cut_in_duration_seconds'"
    ).fetchone()
    try:
        duration = float(row["value"]) if row else 1.0
    except (TypeError, ValueError):
        duration = 1.0
    return {
        "background": shape_grid_settings(conn),
        "cut_in_duration_seconds": duration,
        "cut_in_texts": list_cut_in_texts(conn),
    }


def _validate_site_settings(settings: Dict[str, Any]) -> Dict[str, Any]:
    webapp_title = str(settings.get("webapp_title") or "").strip()
    header_title = str(settings.get("header_title") or "").strip()
    shiny_text = str(settings.get("shiny_text") or "").strip()
    base_color = settings.get("shiny_base_color")
    highlight_color = settings.get("shiny_highlight_color")
    speed = settings.get("shiny_speed_seconds")
    disabled = settings.get("shiny_disabled")
    header_navigation = settings.get("header_navigation")
    landing_section_order = settings.get(
        "landing_section_order", DEFAULT_LANDING_SECTION_ORDER
    )
    if landing_section_order == LEGACY_LANDING_SECTION_ORDER:
        landing_section_order = list(DEFAULT_LANDING_SECTION_ORDER)
    landing_copy = settings.get("landing_copy", {})
    if isinstance(landing_copy, dict):
        landing_copy = {
            language: {
                key: value
                for key, value in copy.items()
                if key not in RETIRED_LANDING_COPY_KEYS
            }
            if isinstance(copy, dict)
            else copy
            for language, copy in landing_copy.items()
        }

    if header_navigation is None:
        header_navigation = [
            {**item, "labels": dict(item["labels"])}
            for item in DEFAULT_HEADER_NAVIGATION
        ]
        if isinstance(landing_copy, dict):
            for item in header_navigation:
                copy_key = HEADER_NAVIGATION_COPY_KEYS.get(item["id"])
                if copy_key is None:
                    continue
                for language in LANDING_COPY_LANGUAGES:
                    language_copy = landing_copy.get(language)
                    legacy_label = (
                        language_copy.get(copy_key)
                        if isinstance(language_copy, dict)
                        else None
                    )
                    if isinstance(legacy_label, str) and legacy_label.strip():
                        item["labels"][language] = legacy_label.strip()

    if not webapp_title or len(webapp_title) > 80:
        raise ValueError("web app title must be between 1 and 80 characters")
    if not header_title or len(header_title) > 80:
        raise ValueError("header title must be between 1 and 80 characters")
    if len(shiny_text) > 120:
        raise ValueError("shiny text must be at most 120 characters")
    for name, color in (
        ("shiny base color", base_color),
        ("shiny highlight color", highlight_color),
    ):
        if (
            not isinstance(color, str)
            or len(color) != 7
            or not color.startswith("#")
            or any(char not in "0123456789abcdefABCDEF" for char in color[1:])
        ):
            raise ValueError(f"{name} must be a hex color")
    if (
        isinstance(speed, bool)
        or not isinstance(speed, (int, float))
        or not 0.5 <= speed <= 10
    ):
        raise ValueError("shiny speed must be between 0.5 and 10 seconds")
    if not isinstance(disabled, bool):
        raise ValueError("shiny disabled must be a boolean")
    if (
        not isinstance(header_navigation, list)
        or len(header_navigation) > MAX_HEADER_NAVIGATION_ITEMS
    ):
        raise ValueError(
            f"header navigation must contain at most {MAX_HEADER_NAVIGATION_ITEMS} items"
        )

    normalized_navigation = []
    navigation_ids = set()
    for item in header_navigation:
        if not isinstance(item, dict):
            raise ValueError("header navigation contains an invalid menu item")
        item_id = item.get("id")
        href = item.get("href")
        visible = item.get("visible")
        labels = item.get("labels")
        if (
            not isinstance(item_id, str)
            or not item_id.strip()
            or len(item_id.strip()) > 80
            or item_id.strip() in navigation_ids
            or not isinstance(href, str)
            or not href.strip()
            or len(href.strip()) > 200
            or not isinstance(visible, bool)
            or not isinstance(labels, dict)
            or set(labels) != set(LANDING_COPY_LANGUAGES)
        ):
            raise ValueError("header navigation contains an invalid menu item")

        item_id = item_id.strip()
        href = href.strip()
        parsed_href = urlparse(href)
        if not (
            (href.startswith("#") and len(href) > 1)
            or (href.startswith("/") and not href.startswith("//"))
            or (
                parsed_href.scheme in {"http", "https"}
                and bool(parsed_href.netloc)
            )
        ):
            raise ValueError("header navigation contains an invalid destination")

        normalized_labels = {}
        for language, label in labels.items():
            if (
                not isinstance(label, str)
                or not label.strip()
                or len(label.strip()) > 80
            ):
                raise ValueError("header navigation contains an invalid label")
            normalized_labels[language] = label.strip()

        navigation_ids.add(item_id)
        normalized_navigation.append(
            {
                "id": item_id,
                "href": href,
                "visible": visible,
                "labels": normalized_labels,
            }
        )

    if (
        not isinstance(landing_section_order, list)
        or not all(isinstance(section_id, str) for section_id in landing_section_order)
        or any(section_id not in LANDING_SECTION_IDS for section_id in landing_section_order)
        or len(landing_section_order) != len(set(landing_section_order))
    ):
        raise ValueError(
            "landing section order must contain only unique known sections"
        )
    if not isinstance(landing_copy, dict):
        raise ValueError("landing copy must be an object")
    for language, copy in landing_copy.items():
        if language not in LANDING_COPY_LANGUAGES or not isinstance(copy, dict):
            raise ValueError("landing copy contains an invalid language")
        for key, value in copy.items():
            if (
                key not in LANDING_COPY_KEYS
                or not isinstance(value, str)
                or not value.strip()
                or len(value) > 500
            ):
                raise ValueError("landing copy contains an invalid value")

    navigation_by_id = {
        item["id"]: item
        for item in normalized_navigation
        if item["id"] in LANDING_SECTION_IDS
    }
    navigation_order = [
        item["id"]
        for item in normalized_navigation
        if item["id"] in landing_section_order
    ]
    navigation_order.extend(
        section_id
        for section_id in landing_section_order
        if section_id not in navigation_by_id
    )
    default_navigation_by_id = {
        item["id"]: item for item in DEFAULT_HEADER_NAVIGATION
    }
    normalized_navigation = [
        {
            **(
                navigation_by_id.get(section_id)
                or default_navigation_by_id[section_id]
            ),
            "id": section_id,
            "href": f"#{section_id}",
            "labels": dict(
                (
                    navigation_by_id.get(section_id)
                    or default_navigation_by_id[section_id]
                )["labels"]
            ),
        }
        for section_id in navigation_order
    ]

    return {
        "webapp_title": webapp_title,
        "header_title": header_title,
        "shiny_text": shiny_text,
        "shiny_base_color": base_color.lower(),
        "shiny_highlight_color": highlight_color.lower(),
        "shiny_speed_seconds": float(speed),
        "shiny_disabled": disabled,
        "header_navigation": normalized_navigation,
        "landing_section_order": list(landing_section_order),
        "landing_copy": {
            language: {key: value.strip() for key, value in copy.items()}
            for language, copy in landing_copy.items()
        },
    }


def _default_site_settings() -> Dict[str, Any]:
    return {
        **DEFAULT_SITE_SETTINGS,
        "header_navigation": [
            {**item, "labels": dict(item["labels"])}
            for item in DEFAULT_HEADER_NAVIGATION
        ],
        "landing_section_order": list(DEFAULT_LANDING_SECTION_ORDER),
        "landing_copy": {},
    }


def site_settings(conn: sqlite3.Connection) -> Dict[str, Any]:
    row = conn.execute(
        "SELECT value FROM mm_game_settings WHERE key='site_settings'"
    ).fetchone()
    if not row:
        return _default_site_settings()
    try:
        return _validate_site_settings(json.loads(row["value"]))
    except (TypeError, ValueError, json.JSONDecodeError):
        return _default_site_settings()


def set_site_settings(
    conn: sqlite3.Connection, settings: Dict[str, Any]
) -> Dict[str, Any]:
    validated = _validate_site_settings(settings)
    conn.execute(
        """INSERT INTO mm_game_settings (key, value, updated_at)
           VALUES ('site_settings', ?, datetime('now'))
           ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=datetime('now')""",
        (json.dumps(validated, separators=(",", ":")),),
    )
    conn.commit()
    return validated


def seed_piece_descriptions(conn: sqlite3.Connection) -> None:
    settings = site_settings(conn)
    landing_copy = {
        language: dict(copy)
        for language, copy in settings.get("landing_copy", {}).items()
    }
    changed = False
    for language, descriptions in DEFAULT_PIECE_DESCRIPTIONS.items():
        language_copy = landing_copy.setdefault(language, {})
        for key, value in descriptions.items():
            if key not in language_copy:
                language_copy[key] = value
                changed = True
    if changed:
        set_site_settings(conn, {**settings, "landing_copy": landing_copy})


def set_landing_section_order(
    conn: sqlite3.Connection, landing_section_order: List[str]
) -> Dict[str, Any]:
    return set_site_settings(
        conn,
        {
            **site_settings(conn),
            "landing_section_order": landing_section_order,
        },
    )


def _validate_shape_grid_settings(settings: Dict[str, Any]) -> Dict[str, Any]:
    enabled = settings.get("enabled")
    shape = settings.get("shape")
    direction = settings.get("direction")
    speed = settings.get("speed")
    square_size = settings.get("square_size")
    border_color = settings.get("border_color")
    opacity = settings.get("opacity")

    if not isinstance(enabled, bool):
        raise ValueError("background enabled must be a boolean")
    if shape not in SHAPE_GRID_SHAPES:
        raise ValueError("invalid background shape")
    if direction not in SHAPE_GRID_DIRECTIONS:
        raise ValueError("invalid background direction")
    if (
        isinstance(speed, bool)
        or not isinstance(speed, (int, float))
        or not 0.1 <= speed <= 3
    ):
        raise ValueError("background speed must be between 0.1 and 3")
    if type(square_size) is not int or not 20 <= square_size <= 100:
        raise ValueError("background grid size must be between 20 and 100")
    if (
        not isinstance(border_color, str)
        or len(border_color) != 7
        or not border_color.startswith("#")
        or any(char not in "0123456789abcdefABCDEF" for char in border_color[1:])
    ):
        raise ValueError("background border color must be a hex color")
    if (
        isinstance(opacity, bool)
        or not isinstance(opacity, (int, float))
        or not 0.05 <= opacity <= 0.8
    ):
        raise ValueError("background opacity must be between 0.05 and 0.8")

    return {
        "enabled": enabled,
        "shape": shape,
        "direction": direction,
        "speed": float(speed),
        "square_size": square_size,
        "border_color": border_color.lower(),
        "opacity": float(opacity),
    }


def shape_grid_settings(conn: sqlite3.Connection) -> Dict[str, Any]:
    row = conn.execute(
        "SELECT value FROM mm_game_settings WHERE key='shape_grid_settings'"
    ).fetchone()
    if not row:
        return DEFAULT_SHAPE_GRID_SETTINGS.copy()
    try:
        return _validate_shape_grid_settings(json.loads(row["value"]))
    except (TypeError, ValueError, json.JSONDecodeError):
        return DEFAULT_SHAPE_GRID_SETTINGS.copy()


def set_shape_grid_settings(
    conn: sqlite3.Connection, settings: Dict[str, Any]
) -> Dict[str, Any]:
    validated = _validate_shape_grid_settings(settings)
    conn.execute(
        """INSERT INTO mm_game_settings (key, value, updated_at)
           VALUES ('shape_grid_settings', ?, datetime('now'))
           ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=datetime('now')""",
        (json.dumps(validated, separators=(",", ":")),),
    )
    conn.commit()
    return validated


def set_cut_in_duration(conn: sqlite3.Connection, seconds: float) -> Dict[str, Any]:
    seconds = float(seconds)
    if not 0.3 <= seconds <= 5:
        raise ValueError("cut-in duration must be between 0.3 and 5 seconds")
    conn.execute(
        """INSERT INTO mm_game_settings (key, value, updated_at)
           VALUES ('cut_in_duration_seconds', ?, datetime('now'))
           ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=datetime('now')""",
        (f"{seconds:g}",),
    )
    conn.commit()
    return game_effects(conn)


def _validate_cut_in_text(event_type: str, text: str) -> tuple[str, str]:
    event_type = (event_type or "").strip()
    text = (text or "").strip()
    if event_type not in CUT_IN_EVENT_TYPES:
        raise ValueError("invalid cut-in event type")
    if not text or len(text) > 40:
        raise ValueError("cut-in text must be between 1 and 40 characters")
    return event_type, text


def get_cut_in_text(conn: sqlite3.Connection, item_id: int) -> Optional[Dict[str, Any]]:
    row = conn.execute("SELECT * FROM mm_cut_in_texts WHERE id=?", (item_id,)).fetchone()
    return dict(row) if row else None


def create_cut_in_text(
    conn: sqlite3.Connection, event_type: str, text: str
) -> Dict[str, Any]:
    event_type, text = _validate_cut_in_text(event_type, text)
    cur = conn.execute(
        "INSERT INTO mm_cut_in_texts (event_type, text) VALUES (?, ?)",
        (event_type, text),
    )
    conn.commit()
    return get_cut_in_text(conn, int(cur.lastrowid))  # type: ignore[return-value]


def update_cut_in_text(
    conn: sqlite3.Connection, item_id: int, event_type: str, text: str
) -> Dict[str, Any]:
    if get_cut_in_text(conn, item_id) is None:
        raise ValueError("cut-in text not found")
    event_type, text = _validate_cut_in_text(event_type, text)
    conn.execute(
        """UPDATE mm_cut_in_texts
           SET event_type=?, text=?, updated_at=datetime('now')
           WHERE id=?""",
        (event_type, text, item_id),
    )
    conn.commit()
    return get_cut_in_text(conn, item_id)  # type: ignore[return-value]


def delete_cut_in_text(conn: sqlite3.Connection, item_id: int) -> bool:
    cur = conn.execute("DELETE FROM mm_cut_in_texts WHERE id=?", (item_id,))
    conn.commit()
    return cur.rowcount > 0


def _parse(ts: str) -> datetime:
    dt = datetime.fromisoformat(ts)
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
