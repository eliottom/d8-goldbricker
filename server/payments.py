# -*- coding: utf-8 -*-
"""Pluggable payment provider interface.

Payments are OFF by default (per project decision). The membership module never
calls a real gateway directly; it talks to a ``PaymentProvider``. Today only a
``MockPaymentProvider`` ships, which records a ``paid`` row without contacting
any network. A real Stripe/Paddle provider can be dropped in later by
implementing the same three methods — no changes to the membership core.
"""
from __future__ import annotations

import sqlite3
import uuid
from typing import Any, Dict, Optional, Protocol

import membership as M


class PaymentProvider(Protocol):
    name: str

    def charge(
        self, conn: sqlite3.Connection, user_id: int, plan_code: str
    ) -> Dict[str, Any]: ...

    def refund(self, conn: sqlite3.Connection, payment_id: int) -> Dict[str, Any]: ...


class MockPaymentProvider:
    """Deterministic offline provider: marks the charge as paid immediately and
    upgrades the membership. Useful for local dev, tests, and demos."""

    name = "mock"

    def charge(self, conn: sqlite3.Connection, user_id: int, plan_code: str) -> Dict[str, Any]:
        plan = conn.execute(
            "SELECT * FROM mm_plans WHERE code=?", (plan_code,)
        ).fetchone()
        if plan is None:
            raise ValueError(f"unknown plan: {plan_code}")
        ext = f"mock_{uuid.uuid4().hex[:12]}"
        M.assign_membership(conn, user_id, plan_code, auto_renew=True)
        payment_id = M.record_payment(
            conn,
            user_id=user_id,
            amount_cents=int(plan["price_cents"]),
            currency=str(plan["currency"]),
            status="paid",
            provider=self.name,
            external_ref=ext,
        )
        return {"payment_id": payment_id, "external_ref": ext, "status": "paid"}

    def refund(self, conn: sqlite3.Connection, payment_id: int) -> Dict[str, Any]:
        conn.execute(
            "UPDATE mm_payments SET status='refunded' WHERE id=?", (payment_id,)
        )
        conn.commit()
        return {"payment_id": payment_id, "status": "refunded"}


_PROVIDERS: Dict[str, PaymentProvider] = {"mock": MockPaymentProvider()}


def get_provider(name: Optional[str] = None) -> PaymentProvider:
    """Resolve the active provider. Defaults to the mock provider so the app runs
    with no gateway configured."""
    return _PROVIDERS.get(name or "mock", _PROVIDERS["mock"])


def register_provider(provider: PaymentProvider) -> None:
    _PROVIDERS[provider.name] = provider
