# -*- coding: utf-8 -*-
"""Membership, dashboard, and admin routes."""
from __future__ import annotations

import sqlite3
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

import membership as M
import payments as P
from auth_routes import current_user, require_admin
from db import get_conn

router = APIRouter(prefix="/api", tags=["membership"])


class SubscribeIn(BaseModel):
    plan_code: str
    provider: str | None = None


@router.get("/plans")
def plans(conn: sqlite3.Connection = Depends(get_conn)) -> dict:
    import json

    rows = conn.execute("SELECT * FROM mm_plans WHERE is_active=1 ORDER BY price_cents").fetchall()
    return {
        "plans": [
            {
                "code": r["code"],
                "name": r["name"],
                "price_cents": r["price_cents"],
                "currency": r["currency"],
                "duration_days": r["duration_days"],
                "benefits": json.loads(r["benefits_json"]),
            }
            for r in rows
        ]
    }


@router.get("/membership")
def my_membership(
    user: dict = Depends(current_user), conn: sqlite3.Connection = Depends(get_conn)
) -> dict:
    return {
        "membership": M.membership_status(conn, user["id"]),
        "days_until_expiry": M.days_until_expiry(conn, user["id"]),
    }


@router.post("/membership/subscribe")
def subscribe(
    body: SubscribeIn,
    user: dict = Depends(current_user),
    conn: sqlite3.Connection = Depends(get_conn),
) -> dict:
    """Upgrade via the configured payment provider (mock by default; payments are
    off, so this simply records a paid row and upgrades the tier)."""
    if body.plan_code == "free":
        M.assign_membership(conn, user["id"], "free")
        return {"membership": M.membership_status(conn, user["id"])}
    provider = P.get_provider(body.provider)
    try:
        result = provider.charge(conn, user["id"], body.plan_code)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return {"payment": result, "membership": M.membership_status(conn, user["id"])}


@router.get("/payments")
def payments_history(
    user: dict = Depends(current_user), conn: sqlite3.Connection = Depends(get_conn)
) -> dict:
    return {"payments": M.payment_history(conn, user["id"])}


@router.get("/dashboard")
def learner_dashboard(
    user: dict = Depends(current_user), conn: sqlite3.Connection = Depends(get_conn)
) -> dict:
    """Everything the learner-facing dashboard needs in one call."""
    return {
        "user": user,
        "membership": M.membership_status(conn, user["id"]),
        "days_until_expiry": M.days_until_expiry(conn, user["id"]),
        "stats": M.learning_stats(conn, user["id"]),
        "payments": M.payment_history(conn, user["id"]),
    }


@router.get("/admin/overview")
def admin_overview(
    _admin: dict = Depends(require_admin), conn: sqlite3.Connection = Depends(get_conn)
) -> dict:
    return M.admin_overview(conn)


@router.get("/admin/members")
def admin_members(
    _admin: dict = Depends(require_admin), conn: sqlite3.Connection = Depends(get_conn)
) -> dict:
    return {"members": M.list_members(conn)}


class AdminAccountCreateIn(BaseModel):
    email: str
    display_name: str
    password: str


class AdminAccountUpdateIn(BaseModel):
    email: str
    display_name: str
    password: str | None = None


@router.get("/admin/admins")
def admin_accounts(
    _admin: dict = Depends(require_admin), conn: sqlite3.Connection = Depends(get_conn)
) -> dict:
    return {"admins": M.list_admins(conn)}


@router.post("/admin/admins")
def admin_account_create(
    body: AdminAccountCreateIn,
    _admin: dict = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_conn),
) -> dict:
    try:
        return {
            "admin": M.create_admin(
                conn, body.email, body.password, body.display_name
            )
        }
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.put("/admin/admins/{user_id}")
def admin_account_update(
    user_id: int,
    body: AdminAccountUpdateIn,
    _admin: dict = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_conn),
) -> dict:
    try:
        return {
            "admin": M.update_admin(
                conn, user_id, body.email, body.display_name, body.password
            )
        }
    except ValueError as exc:
        status = 404 if str(exc) == "admin not found" else 400
        raise HTTPException(status_code=status, detail=str(exc))


@router.delete("/admin/admins/{user_id}")
def admin_account_delete(
    user_id: int,
    admin: dict = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_conn),
) -> dict:
    try:
        M.delete_admin(conn, user_id, admin["id"])
    except ValueError as exc:
        status = 404 if str(exc) == "admin not found" else 400
        raise HTTPException(status_code=status, detail=str(exc))
    return {"ok": True}


class AdminPlanIn(BaseModel):
    plan_code: str


@router.post("/admin/members/{user_id}/plan")
def admin_set_plan(
    user_id: int,
    body: AdminPlanIn,
    _admin: dict = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_conn),
) -> dict:
    try:
        return {"membership": M.assign_membership(conn, user_id, body.plan_code)}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


# --------------------------------------------------------------------------
# Help / FAQ content: public read + admin CRUD
# --------------------------------------------------------------------------
class HelpItemIn(BaseModel):
    title: str
    body: str
    category: str | None = None
    sort_order: int | None = None


@router.get("/help")
def help_items(conn: sqlite3.Connection = Depends(get_conn)) -> dict:
    """Public: the Help / FAQ content shown in the nav Help dialog."""
    return {"items": M.list_help_items(conn)}


@router.get("/admin/help")
def admin_help_list(
    _admin: dict = Depends(require_admin), conn: sqlite3.Connection = Depends(get_conn)
) -> dict:
    return {"items": M.list_help_items(conn)}


@router.post("/admin/help")
def admin_help_create(
    body: HelpItemIn,
    _admin: dict = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_conn),
) -> dict:
    try:
        return {
            "item": M.create_help_item(
                conn, body.title, body.body, body.category or "General", body.sort_order or 0
            )
        }
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.put("/admin/help/{item_id}")
def admin_help_update(
    item_id: int,
    body: HelpItemIn,
    _admin: dict = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_conn),
) -> dict:
    try:
        return {
            "item": M.update_help_item(
                conn, item_id, body.title, body.body, body.category or "General", body.sort_order or 0
            )
        }
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@router.delete("/admin/help/{item_id}")
def admin_help_delete(
    item_id: int,
    _admin: dict = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_conn),
) -> dict:
    ok = M.delete_help_item(conn, item_id)
    if not ok:
        raise HTTPException(status_code=404, detail="help item not found")
    return {"ok": True}


# --------------------------------------------------------------------------
# Developer credits: public read + admin CRUD
# --------------------------------------------------------------------------
class DeveloperIn(BaseModel):
    name: str
    role: str
    bio: str | None = None
    url: str | None = None
    sort_order: int | None = None


@router.get("/credits")
def credits(conn: sqlite3.Connection = Depends(get_conn)) -> dict:
    return {"developers": M.list_developers(conn)}


@router.get("/admin/developers")
def admin_developer_list(
    _admin: dict = Depends(require_admin), conn: sqlite3.Connection = Depends(get_conn)
) -> dict:
    return {"developers": M.list_developers(conn)}


@router.post("/admin/developers")
def admin_developer_create(
    body: DeveloperIn,
    _admin: dict = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_conn),
) -> dict:
    try:
        return {
            "developer": M.create_developer(
                conn,
                body.name,
                body.role,
                body.bio or "",
                body.url,
                body.sort_order or 0,
            )
        }
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.put("/admin/developers/{developer_id}")
def admin_developer_update(
    developer_id: int,
    body: DeveloperIn,
    _admin: dict = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_conn),
) -> dict:
    try:
        return {
            "developer": M.update_developer(
                conn,
                developer_id,
                body.name,
                body.role,
                body.bio or "",
                body.url,
                body.sort_order or 0,
            )
        }
    except ValueError as exc:
        status = 404 if str(exc) == "developer not found" else 400
        raise HTTPException(status_code=status, detail=str(exc))


@router.delete("/admin/developers/{developer_id}")
def admin_developer_delete(
    developer_id: int,
    _admin: dict = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_conn),
) -> dict:
    if not M.delete_developer(conn, developer_id):
        raise HTTPException(status_code=404, detail="developer not found")
    return {"ok": True}


# --------------------------------------------------------------------------
# Project information: public read + admin CRUD
# --------------------------------------------------------------------------
class ProjectInfoIn(BaseModel):
    category: Literal["frontend", "backend", "tech-stack", "system-architecture"]
    title: str
    content: str
    percentage: Annotated[int, Field(ge=0, le=100)] = 80
    sort_order: int | None = None


@router.get("/project-info")
def project_info(conn: sqlite3.Connection = Depends(get_conn)) -> dict:
    return {"items": M.list_project_info(conn)}


@router.get("/admin/project-info")
def admin_project_info_list(
    _admin: dict = Depends(require_admin), conn: sqlite3.Connection = Depends(get_conn)
) -> dict:
    return {"items": M.list_project_info(conn)}


@router.post("/admin/project-info")
def admin_project_info_create(
    body: ProjectInfoIn,
    _admin: dict = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_conn),
) -> dict:
    try:
        return {
            "item": M.create_project_info(
                conn,
                body.category,
                body.title,
                body.content,
                sort_order=body.sort_order or 0,
                percentage=body.percentage,
            )
        }
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.put("/admin/project-info/{item_id}")
def admin_project_info_update(
    item_id: int,
    body: ProjectInfoIn,
    _admin: dict = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_conn),
) -> dict:
    try:
        return {
            "item": M.update_project_info(
                conn,
                item_id,
                body.category,
                body.title,
                body.content,
                sort_order=body.sort_order or 0,
                percentage=body.percentage,
            )
        }
    except ValueError as exc:
        status = 404 if str(exc) == "project info item not found" else 400
        raise HTTPException(status_code=status, detail=str(exc))


@router.delete("/admin/project-info/{item_id}")
def admin_project_info_delete(
    item_id: int,
    _admin: dict = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_conn),
) -> dict:
    if not M.delete_project_info(conn, item_id):
        raise HTTPException(status_code=404, detail="project info item not found")
    return {"ok": True}


# --------------------------------------------------------------------------
# Cut-in animation settings: public read + admin update / text CRUD
# --------------------------------------------------------------------------
class CutInDurationIn(BaseModel):
    seconds: float


class CutInTextIn(BaseModel):
    event_type: str
    text: str


class ShapeGridSettingsIn(BaseModel):
    enabled: bool
    shape: Literal["square", "hexagon", "circle", "triangle"]
    direction: Literal["diagonal", "up", "right", "down", "left"]
    speed: Annotated[float, Field(ge=0.1, le=3)]
    square_size: Annotated[int, Field(ge=20, le=100)]
    border_color: str = Field(pattern=r"^#[0-9a-fA-F]{6}$")
    opacity: Annotated[float, Field(ge=0.05, le=0.8)]


class HeaderNavigationItemIn(BaseModel):
    id: str = Field(min_length=1, max_length=80)
    href: str = Field(min_length=1, max_length=200)
    visible: bool
    labels: dict[str, str]


class SiteSettingsIn(BaseModel):
    webapp_title: str = Field(min_length=1, max_length=80)
    header_title: str = Field(min_length=1, max_length=80)
    shiny_text: str = Field(max_length=120)
    shiny_base_color: str = Field(pattern=r"^#[0-9a-fA-F]{6}$")
    shiny_highlight_color: str = Field(pattern=r"^#[0-9a-fA-F]{6}$")
    shiny_speed_seconds: Annotated[float, Field(ge=0.5, le=10)]
    shiny_disabled: bool
    header_navigation: list[HeaderNavigationItemIn] | None = None
    landing_section_order: list[str] | None = None
    landing_copy: dict[str, dict[str, str]] | None = None


class LandingSectionOrderIn(BaseModel):
    landing_section_order: list[str]


@router.get("/game-effects")
def game_effects(conn: sqlite3.Connection = Depends(get_conn)) -> dict:
    return M.game_effects(conn)


@router.get("/site-settings")
def site_settings(conn: sqlite3.Connection = Depends(get_conn)) -> dict:
    return {"settings": M.site_settings(conn)}


@router.put("/admin/site-settings")
def admin_set_site_settings(
    body: SiteSettingsIn,
    _admin: dict = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_conn),
) -> dict:
    try:
        settings = {
            **M.site_settings(conn),
            **body.model_dump(exclude_none=True),
        }
        return {"settings": M.set_site_settings(conn, settings)}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.put("/admin/site-settings/landing-order")
def admin_set_landing_section_order(
    body: LandingSectionOrderIn,
    _admin: dict = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_conn),
) -> dict:
    try:
        return {
            "settings": M.set_landing_section_order(
                conn, body.landing_section_order
            )
        }
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.put("/admin/game-effects/background")
def admin_set_shape_grid_background(
    body: ShapeGridSettingsIn,
    _admin: dict = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_conn),
) -> dict:
    try:
        return {"background": M.set_shape_grid_settings(conn, body.model_dump())}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.put("/admin/game-effects/duration")
def admin_set_cut_in_duration(
    body: CutInDurationIn,
    _admin: dict = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_conn),
) -> dict:
    try:
        return M.set_cut_in_duration(conn, body.seconds)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/admin/game-effects/texts")
def admin_create_cut_in_text(
    body: CutInTextIn,
    _admin: dict = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_conn),
) -> dict:
    try:
        return {"item": M.create_cut_in_text(conn, body.event_type, body.text)}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.put("/admin/game-effects/texts/{item_id}")
def admin_update_cut_in_text(
    item_id: int,
    body: CutInTextIn,
    _admin: dict = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_conn),
) -> dict:
    try:
        return {"item": M.update_cut_in_text(conn, item_id, body.event_type, body.text)}
    except ValueError as exc:
        status = 404 if str(exc) == "cut-in text not found" else 400
        raise HTTPException(status_code=status, detail=str(exc))


@router.delete("/admin/game-effects/texts/{item_id}")
def admin_delete_cut_in_text(
    item_id: int,
    _admin: dict = Depends(require_admin),
    conn: sqlite3.Connection = Depends(get_conn),
) -> dict:
    if not M.delete_cut_in_text(conn, item_id):
        raise HTTPException(status_code=404, detail="cut-in text not found")
    return {"ok": True}
