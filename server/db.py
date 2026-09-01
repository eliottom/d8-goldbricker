# -*- coding: utf-8 -*-
"""Shared settings + SQLite connection helpers for the FastAPI app.

One SQLite file backs both the membership module and the recorded game results.
Path and secrets come from environment variables so the same image runs in dev
and in Docker Compose without code changes.
"""
from __future__ import annotations

import os
import sqlite3
from functools import lru_cache

import membership as M


class Settings:
    def __init__(self) -> None:
        self.db_path = os.environ.get("MEMBERSHIP_DB", os.path.join(os.getcwd(), "data", "app.db"))
        self.secret = os.environ.get("APP_SECRET", "dev-insecure-secret-change-me")
        self.google_client_id = os.environ.get("GOOGLE_CLIENT_ID", "")
        self.token_ttl = int(os.environ.get("TOKEN_TTL_SECONDS", str(7 * 24 * 3600)))
        self.initial_admin_email = os.environ.get("INITIAL_ADMIN_EMAIL", "").strip()
        self.initial_admin_password = os.environ.get("INITIAL_ADMIN_PASSWORD", "")
        self.initial_admin_name = os.environ.get("INITIAL_ADMIN_NAME", "Administrator").strip()


@lru_cache(maxsize=1)
def settings() -> Settings:
    return Settings()


_initialised = False


def ensure_db() -> None:
    """Create the schema + seed plans on first use."""
    global _initialised
    if _initialised:
        return
    s = settings()
    os.makedirs(os.path.dirname(s.db_path) or ".", exist_ok=True)
    conn = M.connect(s.db_path)
    try:
        M.init_db(conn)
        if bool(s.initial_admin_email) != bool(s.initial_admin_password):
            raise RuntimeError(
                "INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD must be set together"
            )
        if s.initial_admin_email:
            M.seed_initial_admin(
                conn,
                s.initial_admin_email,
                s.initial_admin_password,
                s.initial_admin_name,
            )
    finally:
        conn.close()
    _initialised = True


def get_conn() -> sqlite3.Connection:
    """FastAPI dependency: yields a request-scoped connection."""
    ensure_db()
    conn = M.connect(settings().db_path)
    try:
        yield conn
    finally:
        conn.close()


def open_conn() -> sqlite3.Connection:
    """Non-dependency connection for the WebSocket layer."""
    ensure_db()
    return M.connect(settings().db_path)
