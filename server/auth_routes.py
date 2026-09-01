# -*- coding: utf-8 -*-
"""Authentication routes: email/password + Google hybrid login.

Thin FastAPI layer over the tested ``membership`` core. All security-sensitive
logic (hashing, token signing, Google claim handling) lives in ``membership``.
"""
from __future__ import annotations

import sqlite3
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, EmailStr

import membership as M
from db import get_conn, settings

router = APIRouter(prefix="/api/auth", tags=["auth"])


class RegisterIn(BaseModel):
    email: EmailStr
    password: str
    display_name: str


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class GoogleIn(BaseModel):
    id_token: str


class AuthOut(BaseModel):
    token: str
    user: dict
    membership: dict


def _auth_payload(conn: sqlite3.Connection, user: dict) -> AuthOut:
    s = settings()
    return AuthOut(
        token=M.issue_token(user["id"], s.secret, s.token_ttl),
        user=user,
        membership=M.membership_status(conn, user["id"]),
    )


def current_user(
    authorization: Optional[str] = Header(default=None),
    conn: sqlite3.Connection = Depends(get_conn),
) -> dict:
    """Dependency: resolve the bearer token to a user or 401."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="missing bearer token")
    user_id = M.verify_token(authorization.split(" ", 1)[1], settings().secret)
    if user_id is None:
        raise HTTPException(status_code=401, detail="invalid or expired token")
    user = M.get_user(conn, user_id)
    if user is None:
        raise HTTPException(status_code=401, detail="user not found")
    return user


def require_admin(user: dict = Depends(current_user)) -> dict:
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="admin only")
    return user


@router.post("/register", response_model=AuthOut)
def register(body: RegisterIn, conn: sqlite3.Connection = Depends(get_conn)) -> AuthOut:
    try:
        user = M.register_user(conn, body.email, body.password, body.display_name)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return _auth_payload(conn, user)


@router.post("/login", response_model=AuthOut)
def login(body: LoginIn, conn: sqlite3.Connection = Depends(get_conn)) -> AuthOut:
    user = M.authenticate_password(conn, body.email, body.password)
    if user is None:
        raise HTTPException(status_code=401, detail="invalid credentials")
    return _auth_payload(conn, user)


@router.post("/admin/login", response_model=AuthOut)
def admin_login(body: LoginIn, conn: sqlite3.Connection = Depends(get_conn)) -> AuthOut:
    user = M.authenticate_admin_password(conn, body.email, body.password)
    if user is None:
        raise HTTPException(status_code=401, detail="invalid admin credentials")
    return _auth_payload(conn, user)


@router.post("/google", response_model=AuthOut)
def google(body: GoogleIn, conn: sqlite3.Connection = Depends(get_conn)) -> AuthOut:
    s = settings()
    if not s.google_client_id:
        raise HTTPException(status_code=503, detail="google login not configured")
    try:
        claims = M.verify_google_id_token(body.id_token, s.google_client_id)
        user = M.google_login(conn, claims)
    except ValueError as exc:
        raise HTTPException(status_code=401, detail=str(exc))
    except Exception:  # network / provider failure
        raise HTTPException(status_code=502, detail="google verification failed")
    return _auth_payload(conn, user)


@router.get("/me")
def me(user: dict = Depends(current_user), conn: sqlite3.Connection = Depends(get_conn)) -> dict:
    return {"user": user, "membership": M.membership_status(conn, user["id"])}
