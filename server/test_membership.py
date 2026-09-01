# -*- coding: utf-8 -*-
"""Unit + integration tests for the membership module (pure stdlib, no network).

Run: python3 test_membership.py
"""
from __future__ import annotations

import json
import unittest
from datetime import datetime, timedelta, timezone

import membership as M
import payments as P


def fresh():
    conn = M.connect(":memory:")
    M.init_db(conn)
    return conn


class PasswordAndToken(unittest.TestCase):
    def test_password_roundtrip(self):
        h = M.hash_password("supersecret")
        self.assertTrue(M.verify_password("supersecret", h))
        self.assertFalse(M.verify_password("wrong", h))
        self.assertFalse(M.verify_password("supersecret", None))

    def test_short_password_rejected(self):
        with self.assertRaises(ValueError):
            M.hash_password("short")

    def test_token_roundtrip_and_tamper(self):
        tok = M.issue_token(42, "secret")
        self.assertEqual(M.verify_token(tok, "secret"), 42)
        self.assertIsNone(M.verify_token(tok, "other-secret"))
        self.assertIsNone(M.verify_token(tok + "x", "secret"))

    def test_expired_token(self):
        tok = M.issue_token(1, "secret", ttl_seconds=-10)
        self.assertIsNone(M.verify_token(tok, "secret"))


class Registration(unittest.TestCase):
    def test_admin_seeder_and_crud_guards(self):
        conn = fresh()
        first, created = M.seed_initial_admin(
            conn, "owner@example.com", "password1", "Owner"
        )
        again, created_again = M.seed_initial_admin(
            conn, "owner@example.com", "different-password", "Changed"
        )
        self.assertTrue(created)
        self.assertFalse(created_again)
        self.assertEqual(first["id"], again["id"])
        self.assertIsNotNone(
            M.authenticate_admin_password(conn, "owner@example.com", "password1")
        )

        second = M.create_admin(conn, "second@example.com", "password2", "Second")
        updated = M.update_admin(
            conn, second["id"], "new@example.com", "Updated", "password3"
        )
        self.assertEqual(updated["display_name"], "Updated")
        self.assertIsNotNone(
            M.authenticate_admin_password(conn, "new@example.com", "password3")
        )
        with self.assertRaisesRegex(ValueError, "own admin"):
            M.delete_admin(conn, first["id"], first["id"])
        M.delete_admin(conn, second["id"], first["id"])
        self.assertEqual(len(M.list_admins(conn)), 1)
        with self.assertRaisesRegex(ValueError, "last admin"):
            M.delete_admin(conn, first["id"], second["id"])

    def test_admin_table_and_authentication(self):
        conn = fresh()
        tables = {
            row["name"]
            for row in conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table'"
            ).fetchall()
        }
        self.assertIn("mm_users", tables)
        self.assertIn("mm_admins", tables)

        member = M.register_user(conn, "member@example.com", "password1", "Member")
        self.assertIsNone(
            M.authenticate_admin_password(conn, member["email"], "password1")
        )

        admin = M.register_user(
            conn, "admin@example.com", "password1", "Admin", role="admin"
        )
        authenticated = M.authenticate_admin_password(
            conn, admin["email"], "password1"
        )
        self.assertEqual(authenticated["id"], admin["id"])
        self.assertIsNotNone(
            conn.execute(
                "SELECT 1 FROM mm_admins WHERE user_id=?", (admin["id"],)
            ).fetchone()
        )

    def test_register_defaults_to_free(self):
        conn = fresh()
        u = M.register_user(conn, "a@example.com", "password1", "Aoi")
        self.assertEqual(u["email"], "a@example.com")
        self.assertNotIn("password_hash", u)
        self.assertEqual(M.membership_status(conn, u["id"])["plan_code"], "free")

    def test_duplicate_email_rejected(self):
        conn = fresh()
        M.register_user(conn, "a@example.com", "password1", "Aoi")
        with self.assertRaises(ValueError):
            M.register_user(conn, "A@Example.com", "password2", "Dup")

    def test_password_authentication(self):
        conn = fresh()
        M.register_user(conn, "a@example.com", "password1", "Aoi")
        self.assertIsNotNone(M.authenticate_password(conn, "a@example.com", "password1"))
        self.assertIsNone(M.authenticate_password(conn, "a@example.com", "nope"))


class GoogleHybrid(unittest.TestCase):
    def test_google_creates_and_relinks(self):
        conn = fresh()
        claims = {"sub": "g-123", "email": "g@example.com", "name": "Gee"}
        u1 = M.google_login(conn, claims)
        u2 = M.google_login(conn, claims)
        self.assertEqual(u1["id"], u2["id"])  # same account on second login
        self.assertEqual(M.membership_status(conn, u1["id"])["plan_code"], "free")

    def test_google_merges_with_existing_email(self):
        conn = fresh()
        e = M.register_user(conn, "same@example.com", "password1", "Same")
        g = M.google_login(conn, {"sub": "g-9", "email": "same@example.com", "name": "Same"})
        self.assertEqual(e["id"], g["id"])  # hybrid: linked, not duplicated


class Memberships(unittest.TestCase):
    def test_vip_grant_and_expiry_downgrade(self):
        conn = fresh()
        u = M.register_user(conn, "v@example.com", "password1", "Vip")
        M.assign_membership(conn, u["id"], "vip")
        st = M.membership_status(conn, u["id"])
        self.assertEqual(st["plan_code"], "vip")
        self.assertTrue(M.has_access(conn, u["id"], "view_3d"))
        # Simulate a time far in the future -> auto-downgrade to free.
        future = datetime.now(timezone.utc) + timedelta(days=999)
        st2 = M.membership_status(conn, u["id"], now=future)
        self.assertEqual(st2["plan_code"], "free")
        self.assertFalse(M.has_access(conn, u["id"], "view_3d"))

    def test_feature_gating(self):
        conn = fresh()
        u = M.register_user(conn, "f@example.com", "password1", "Free")
        self.assertTrue(M.has_access(conn, u["id"], "play_online"))
        self.assertFalse(M.has_access(conn, u["id"], "play_ai_hard"))

    def test_days_until_expiry(self):
        conn = fresh()
        u = M.register_user(conn, "d@example.com", "password1", "Dee")
        self.assertIsNone(M.days_until_expiry(conn, u["id"]))  # free never expires
        M.assign_membership(conn, u["id"], "vip")
        self.assertGreaterEqual(M.days_until_expiry(conn, u["id"]), 29)


class PaymentsAndStats(unittest.TestCase):
    def test_mock_charge_upgrades_and_records(self):
        conn = fresh()
        u = M.register_user(conn, "p@example.com", "password1", "Pay")
        provider = P.get_provider("mock")
        res = provider.charge(conn, u["id"], "vip")
        self.assertEqual(res["status"], "paid")
        self.assertEqual(M.membership_status(conn, u["id"])["plan_code"], "vip")
        hist = M.payment_history(conn, u["id"])
        self.assertEqual(len(hist), 1)
        self.assertEqual(hist[0]["amount_cents"], 1200)
        provider.refund(conn, res["payment_id"])
        self.assertEqual(M.payment_history(conn, u["id"])[0]["status"], "refunded")

    def test_game_results_and_stats(self):
        conn = fresh()
        u = M.register_user(conn, "s@example.com", "password1", "Winner")
        M.record_game_result(conn, "room1", "Winner", "Foe", 1, "Winner", 30, user_id=u["id"])
        M.record_game_result(conn, "room2", "Winner", "Foe", 2, "Foe", 40, user_id=u["id"])
        stats = M.learning_stats(conn, u["id"])
        self.assertEqual(stats["games_played"], 2)
        self.assertEqual(stats["wins"], 1)
        self.assertEqual(stats["win_rate"], 0.5)
        self.assertEqual(stats["avg_moves"], 35.0)

    def test_guest_results_have_null_user(self):
        conn = fresh()
        rid = M.record_game_result(conn, "r", "A", "B", 1, "A", 10, user_id=None)
        row = conn.execute("SELECT user_id FROM mm_game_results WHERE id=?", (rid,)).fetchone()
        self.assertIsNone(row["user_id"])  # existing guest gameplay untouched

    def test_admin_overview(self):
        conn = fresh()
        u = M.register_user(conn, "m@example.com", "password1", "Member")
        P.get_provider("mock").charge(conn, u["id"], "vip")
        ov = M.admin_overview(conn)
        self.assertEqual(ov["total_members"], 1)
        self.assertEqual(ov["revenue_cents"], 1200)
        self.assertEqual(ov["active_by_plan"].get("vip"), 1)


class DeveloperCredits(unittest.TestCase):
    def test_developer_crud_and_url_validation(self):
        conn = fresh()
        self.assertEqual(M.list_developers(conn)[0]["name"], "Eliaya")

        developer = M.create_developer(
            conn,
            "Ada",
            "Gameplay Engineer",
            "Builds the rules engine.",
            "https://example.com/ada",
            20,
        )
        updated = M.update_developer(
            conn,
            developer["id"],
            "Ada Lovelace",
            "Lead Gameplay Engineer",
            "Builds the rules engine.",
            "https://example.com/ada",
            5,
        )
        self.assertEqual(updated["name"], "Ada Lovelace")
        self.assertEqual(M.list_developers(conn)[0]["id"], developer["id"])
        with self.assertRaisesRegex(ValueError, "valid http"):
            M.create_developer(conn, "Bad URL", "Tester", url="javascript:alert(1)")
        self.assertTrue(M.delete_developer(conn, developer["id"]))


class ProjectInfo(unittest.TestCase):
    def test_project_info_crud_and_site_settings(self):
        conn = fresh()
        items = M.list_project_info(conn)
        self.assertEqual(len(items), 10)
        self.assertTrue(
            {
                "Jungle Chess Core",
                "Python Learning Core",
                "2D ndarray Grid",
                "Vectorised np.roll",
                "Boolean-Mask Rules",
                "matplotlib Visualisation",
            }.issubset({item["title"] for item in items})
        )

        item = M.create_project_info(
            conn,
            "frontend",
            "UI",
            "React and TypeScript.",
            sort_order=1,
            percentage=75,
        )
        updated = M.update_project_info(
            conn,
            item["id"],
            "tech-stack",
            "Stack",
            "React and FastAPI.",
            sort_order=2,
            percentage=90,
        )
        self.assertEqual(updated["category"], "tech-stack")
        self.assertEqual(updated["percentage"], 90)
        with self.assertRaisesRegex(ValueError, "invalid project info category"):
            M.create_project_info(conn, "invalid", "Title", "Content")
        with self.assertRaisesRegex(ValueError, "percentage must be between"):
            M.create_project_info(
                conn, "frontend", "Title", "Content", percentage=101
            )
        self.assertTrue(M.delete_project_info(conn, item["id"]))

        settings = {
            **M.DEFAULT_SITE_SETTINGS,
            "webapp_title": "Jungle Lab",
            "shiny_speed_seconds": 3.5,
        }
        self.assertEqual(
            M.set_site_settings(conn, settings)["webapp_title"], "Jungle Lab"
        )
        self.assertEqual(M.site_settings(conn)["shiny_speed_seconds"], 3.5)
        with self.assertRaises(ValueError):
            M.set_site_settings(conn, {**settings, "shiny_speed_seconds": 20})

    def test_legacy_project_info_migrates_and_backfills_readme_core(self):
        conn = M.connect(":memory:")
        conn.execute(
            """CREATE TABLE mm_project_info (
                   id INTEGER PRIMARY KEY AUTOINCREMENT,
                   category TEXT NOT NULL,
                   title TEXT NOT NULL,
                   content TEXT NOT NULL,
                   sort_order INTEGER NOT NULL DEFAULT 0,
                   updated_at TEXT NOT NULL DEFAULT (datetime('now'))
               )"""
        )
        conn.execute(
            """INSERT INTO mm_project_info
               (category, title, content, sort_order)
               VALUES ('frontend', 'Legacy', 'Existing row', 1)"""
        )
        M.init_db(conn)
        items = M.list_project_info(conn)
        self.assertEqual(items[0]["percentage"], 80)
        self.assertEqual(len(items), 7)
        self.assertIn("Jungle Chess Core", {item["title"] for item in items})

        core = next(item for item in items if item["title"] == "Jungle Chess Core")
        self.assertTrue(M.delete_project_info(conn, core["id"]))
        M.init_db(conn)
        self.assertNotIn(
            "Jungle Chess Core",
            {item["title"] for item in M.list_project_info(conn)},
        )
        conn.execute("DELETE FROM mm_project_info")
        conn.commit()
        M.init_db(conn)
        self.assertEqual(M.list_project_info(conn), [])

    def test_piece_descriptions_are_persisted_without_overwriting_edits(self):
        conn = fresh()
        settings = M.site_settings(conn)
        self.assertEqual(
            settings["landing_copy"], M.DEFAULT_PIECE_DESCRIPTIONS
        )
        stored = json.loads(
            conn.execute(
                "SELECT value FROM mm_game_settings WHERE key='site_settings'"
            ).fetchone()["value"]
        )
        self.assertEqual(stored["landing_copy"], M.DEFAULT_PIECE_DESCRIPTIONS)

        settings["landing_copy"]["en"]["pieceElephantDescription"] = "Custom copy"
        M.set_site_settings(conn, settings)
        M.init_db(conn)
        self.assertEqual(
            M.site_settings(conn)["landing_copy"]["en"][
                "pieceElephantDescription"
            ],
            "Custom copy",
        )

    def test_legacy_landing_section_order_upgrades_to_new_default(self):
        conn = fresh()
        M.set_site_settings(
            conn,
            {
                **M.DEFAULT_SITE_SETTINGS,
                "landing_section_order": list(M.LEGACY_LANDING_SECTION_ORDER),
            },
        )
        self.assertEqual(
            M.site_settings(conn)["landing_section_order"],
            M.DEFAULT_LANDING_SECTION_ORDER,
        )
        self.assertEqual(
            [item["id"] for item in M.site_settings(conn)["header_navigation"]],
            M.DEFAULT_LANDING_SECTION_ORDER,
        )

        customised = list(reversed(M.LEGACY_LANDING_SECTION_ORDER))
        M.set_landing_section_order(conn, customised)
        self.assertEqual(
            M.site_settings(conn)["landing_section_order"], customised
        )

    def test_landing_section_order_and_legacy_settings(self):
        conn = fresh()
        self.assertEqual(
            M.site_settings(conn)["landing_section_order"],
            M.DEFAULT_LANDING_SECTION_ORDER,
        )
        self.assertEqual(
            M.site_settings(conn)["header_navigation"],
            M.DEFAULT_HEADER_NAVIGATION,
        )

        navigation = [
            {**item, "labels": dict(item["labels"])}
            for item in M.DEFAULT_HEADER_NAVIGATION
        ]
        navigation = [
            {
                "id": "community",
                "href": "https://example.com/community",
                "visible": True,
                "labels": {
                    "en": "Community",
                    "zh-TW": "社群",
                    "zh-CN": "社群",
                    "ja": "コミュニティ",
                },
            },
            *reversed(navigation),
        ]
        next(
            item for item in navigation if item["id"] == "pieces"
        )["labels"]["en"] = "Animals"
        updated_navigation = M.set_site_settings(
            conn,
            {
                **M.site_settings(conn),
                "header_navigation": navigation,
            },
        )
        self.assertEqual(
            [item["id"] for item in updated_navigation["header_navigation"]],
            list(reversed(M.DEFAULT_LANDING_SECTION_ORDER)),
        )
        self.assertEqual(
            next(
                item
                for item in updated_navigation["header_navigation"]
                if item["id"] == "pieces"
            )["labels"]["en"],
            "Animals",
        )
        self.assertNotIn(
            "community",
            [item["id"] for item in M.site_settings(conn)["header_navigation"]],
        )

        invalid_navigation = [
            {**item, "labels": dict(item["labels"])}
            for item in navigation
        ]
        invalid_navigation[0]["href"] = "javascript:alert(1)"
        with self.assertRaisesRegex(ValueError, "invalid destination"):
            M.set_site_settings(
                conn,
                {
                    **M.site_settings(conn),
                    "header_navigation": invalid_navigation,
                },
            )

        duplicate_navigation = [
            navigation[0],
            {**navigation[1], "id": navigation[0]["id"]},
        ]
        with self.assertRaisesRegex(ValueError, "invalid menu item"):
            M.set_site_settings(
                conn,
                {
                    **M.site_settings(conn),
                    "header_navigation": duplicate_navigation,
                },
            )

        too_many_navigation = [
            {
                **navigation[0],
                "id": f"menu-{index}",
                "labels": dict(navigation[0]["labels"]),
            }
            for index in range(M.MAX_HEADER_NAVIGATION_ITEMS + 1)
        ]
        with self.assertRaisesRegex(ValueError, "at most 12 items"):
            M.set_site_settings(
                conn,
                {
                    **M.site_settings(conn),
                    "header_navigation": too_many_navigation,
                },
            )

        empty_navigation = M.set_site_settings(
            conn,
            {
                **M.site_settings(conn),
                "header_navigation": [],
            },
        )
        self.assertEqual(
            empty_navigation["header_navigation"], M.DEFAULT_HEADER_NAVIGATION
        )
        M.set_site_settings(
            conn,
            {
                **M.site_settings(conn),
                "header_navigation": updated_navigation["header_navigation"],
            },
        )

        order = list(reversed(M.DEFAULT_LANDING_SECTION_ORDER))
        self.assertEqual(
            M.set_landing_section_order(conn, order)["landing_section_order"],
            order,
        )
        self.assertEqual(M.site_settings(conn)["landing_section_order"], order)
        self.assertEqual(
            [item["id"] for item in M.site_settings(conn)["header_navigation"]],
            list(reversed(M.DEFAULT_LANDING_SECTION_ORDER)),
        )
        subset = order[:-1]
        subset_settings = M.set_landing_section_order(conn, subset)
        self.assertEqual(subset_settings["landing_section_order"], subset)
        self.assertEqual(
            [item["id"] for item in subset_settings["header_navigation"]],
            [
                section_id
                for section_id in reversed(M.DEFAULT_LANDING_SECTION_ORDER)
                if section_id in subset
            ],
        )
        self.assertEqual(
            M.set_landing_section_order(conn, [])["header_navigation"], []
        )

        invalid_orders = [
            [*order[:-1], order[0]],
            [*order[:-1], "unknown"],
        ]
        for invalid_order in invalid_orders:
            with self.subTest(order=invalid_order):
                with self.assertRaisesRegex(ValueError, "unique known sections"):
                    M.set_landing_section_order(conn, invalid_order)

        legacy_settings = {
            key: value
            for key, value in M.DEFAULT_SITE_SETTINGS.items()
            if key not in {
                "header_navigation",
                "landing_section_order",
                "landing_copy",
            }
        }
        legacy_settings["webapp_title"] = "Legacy Jungle"
        conn.execute(
            """INSERT INTO mm_game_settings (key, value)
               VALUES ('site_settings', ?)
               ON CONFLICT(key) DO UPDATE SET value=excluded.value""",
            (json.dumps(legacy_settings),),
        )
        conn.commit()

        loaded = M.site_settings(conn)
        self.assertEqual(loaded["webapp_title"], "Legacy Jungle")
        self.assertEqual(
            loaded["landing_section_order"], M.DEFAULT_LANDING_SECTION_ORDER
        )
        self.assertEqual(loaded["header_navigation"], M.DEFAULT_HEADER_NAVIGATION)
        self.assertEqual(loaded["landing_copy"], {})

        legacy_navigation_copy = {
            "en": {
                "navFeatures": "Explore",
            }
        }
        conn.execute(
            "UPDATE mm_game_settings SET value=? WHERE key='site_settings'",
            (
                json.dumps(
                    {
                        **legacy_settings,
                        "landing_copy": legacy_navigation_copy,
                    }
                ),
            ),
        )
        conn.commit()
        loaded = M.site_settings(conn)
        features_navigation = next(
            item
            for item in loaded["header_navigation"]
            if item["id"] == "features"
        )
        self.assertEqual(features_navigation["labels"]["en"], "Explore")

        copy = {
            "en": {
                "heroTitle": "Custom jungle title",
                "navFeatures": "Explore",
                "navPieces": "Animals",
            }
        }
        updated = M.set_site_settings(conn, {**loaded, "landing_copy": copy})
        self.assertEqual(updated["landing_copy"], copy)
        with self.assertRaisesRegex(ValueError, "invalid value"):
            M.set_site_settings(
                conn,
                {**loaded, "landing_copy": {"en": {"unknown": "Nope"}}},
            )

        retired = M.set_site_settings(
            conn,
            {
                **loaded,
                "landing_copy": {
                    "en": {"heroTitle": "Kept", "featuresTitle": "Retired"}
                },
            },
        )
        self.assertEqual(retired["landing_copy"], {"en": {"heroTitle": "Kept"}})
        self.assertEqual(retired["webapp_title"], loaded["webapp_title"])


class GameEffects(unittest.TestCase):
    def test_cut_in_settings_and_text_crud(self):
        conn = fresh()
        effects = M.game_effects(conn)
        self.assertEqual(effects["cut_in_duration_seconds"], 1.0)
        self.assertEqual(len(effects["cut_in_texts"]), 3)
        self.assertEqual(effects["background"], M.DEFAULT_SHAPE_GRID_SETTINGS)

        background = {
            **effects["background"],
            "shape": "hexagon",
            "speed": 1.2,
            "border_color": "#AABBCC",
        }
        saved = M.set_shape_grid_settings(conn, background)
        self.assertEqual(saved["shape"], "hexagon")
        self.assertEqual(saved["border_color"], "#aabbcc")
        self.assertEqual(M.game_effects(conn)["background"], saved)
        with self.assertRaises(ValueError):
            M.set_shape_grid_settings(conn, {**background, "opacity": 2})

        M.set_cut_in_duration(conn, 1.5)
        self.assertEqual(M.game_effects(conn)["cut_in_duration_seconds"], 1.5)
        with self.assertRaises(ValueError):
            M.set_cut_in_duration(conn, 0.1)

        item = M.create_cut_in_text(conn, "capture", "KNOCKOUT!")
        updated = M.update_cut_in_text(conn, item["id"], "ambush", "SURPRISE!")
        self.assertEqual(updated["event_type"], "ambush")
        self.assertTrue(M.delete_cut_in_text(conn, item["id"]))

        for existing in M.list_cut_in_texts(conn):
            M.delete_cut_in_text(conn, existing["id"])
        M.init_db(conn)
        self.assertEqual(M.list_cut_in_texts(conn), [])


if __name__ == "__main__":
    unittest.main(verbosity=2)
