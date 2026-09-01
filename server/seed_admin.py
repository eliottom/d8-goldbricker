# -*- coding: utf-8 -*-
"""Create the initial admin from INITIAL_ADMIN_* environment variables."""
from __future__ import annotations

import os

import membership as M


def main() -> None:
    email = os.environ.get("INITIAL_ADMIN_EMAIL", "").strip()
    password = os.environ.get("INITIAL_ADMIN_PASSWORD", "")
    name = os.environ.get("INITIAL_ADMIN_NAME", "Administrator").strip()
    db_path = os.environ.get("MEMBERSHIP_DB", os.path.join(os.getcwd(), "data", "app.db"))
    if not email or not password:
        raise SystemExit("INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD are required")

    os.makedirs(os.path.dirname(db_path) or ".", exist_ok=True)
    conn = M.connect(db_path)
    try:
        M.init_db(conn)
        admin, created = M.seed_initial_admin(conn, email, password, name)
    finally:
        conn.close()
    result = "created" if created else "already exists"
    print(f"Initial admin {admin['email']}: {result}")


if __name__ == "__main__":
    main()
