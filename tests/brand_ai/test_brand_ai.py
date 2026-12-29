"""Tests for plugins/brand-ai/scripts/brand_ai.py. Run from the repo root:
    python -m unittest discover -s tests/brand_ai
They read demo/demo-store (a fictional store) and build small folders in a temp directory.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

REPO = Path(__file__).resolve().parents[2]
SCRIPT = REPO / "plugins" / "brand-ai" / "scripts" / "brand_ai.py"
DEMO = REPO / "demo" / "demo-store"
sys.path.insert(0, str(SCRIPT.parent))
import brand_ai  # noqa: E402


def run(*args):
    proc = subprocess.run([sys.executable, str(SCRIPT), *args], capture_output=True, text=True)
    return proc


class TempHome(unittest.TestCase):
    """Each test gets an empty home and central brand directory, so the developer's own files never leak in."""

    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.home = self.tmp / "home"
        self.home.mkdir()
        self.patches = [mock.patch.object(Path, "home", return_value=self.home),
                        mock.patch.dict(os.environ, {"BRAND_AI_HOME": str(self.tmp / "central")})]
        for p in self.patches:
            p.start()

    def tearDown(self):
        for p in self.patches:
            p.stop()
        shutil.rmtree(self.tmp, ignore_errors=True)


class HomeFolderTest(TempHome):
    """A chat with no folder of its own starts in the home folder: its personal folders are never listed."""

    def listed(self, start):
        seen = []
        real = Path.iterdir

        def spy(folder):
            seen.append(folder.resolve())
            return real(folder)
        with mock.patch.object(Path, "iterdir", spy):
            facts = brand_ai.status(start)
            brand_ai.templates(start, "holiday sale", None)
        return facts, seen

    def test_the_home_folder_is_never_searched(self):
        for name in ("Music/Music/Media", "Pictures/Photos Library.photoslibrary", "Documents/shop"):
            (self.home / name).mkdir(parents=True)
        (self.home / "Documents" / "shop" / "BRAND.md").write_text("---\nbrand: Hidden\n---\n", "utf-8")
        for start in (self.home, self.tmp):
            facts, seen = self.listed(start)
            self.assertFalse(facts["brand"]["found"])
            self.assertEqual([p for p in seen if self.home.resolve() in (p, *p.parents)], [])

    def test_a_brand_file_directly_in_the_home_folder_is_found(self):
        (self.home / "BRAND.md").write_text("---\nbrand: Acme\n---\n", "utf-8")
        (self.home / "Music").mkdir()
        facts, seen = self.listed(self.home)
        self.assertEqual(facts["brand"]["brand"], "Acme")
        self.assertNotIn((self.home / "Music").resolve(), seen)

    def test_a_project_inside_the_home_folder_is_still_searched(self):
        project = self.home / "Documents" / "shop"
        (project / "clients" / "acme").mkdir(parents=True)
        (project / "clients" / "acme" / "BRAND.md").write_text("---\nbrand: Acme\n---\n", "utf-8")
        self.assertEqual(brand_ai.status(project)["brand"]["brand"], "Acme")

    def test_the_capture_scripts_refuse_the_home_folder(self):
        scripts = REPO / "plugins" / "brand-capture" / "skills" / "brand-capture" / "scripts"
        env = dict(os.environ, HOME=str(self.home), USERPROFILE=str(self.home))
        (self.home / "AGENTS.md").write_text("# mine\n", "utf-8")
        for folder in (self.home, self.tmp):
            p = subprocess.run([sys.executable, str(scripts / "link_brand.py"), str(folder), "--apply", "all"],
                               capture_output=True, text=True, env=env)
            self.assertEqual(p.returncode, 2, p.stdout + p.stderr)
        self.assertEqual((self.home / "AGENTS.md").read_text("utf-8"), "# mine\n")


class StatusTest(TempHome):
    def test_demo_store_facts(self):
        f = brand_ai.status(DEMO)
        self.assertTrue(f["brand"]["found"])
        self.assertEqual(f["brand"]["revision"], "2")
        self.assertEqual(f["brand"]["open_questions"], 2)
        self.assertEqual(f["voice"]["state"], "first draft")
        self.assertTrue(f["design"]["found"])
        self.assertFalse(f["competitors"]["found"])
        self.assertTrue(f["theme_styled"]["done"])
        self.assertEqual(f["page_reviews"]["open_fixes"], 2)
        self.assertEqual(f["page_reviews"]["pages"], ["home"])
        self.assertEqual([c["status"] for c in f["campaigns"]], ["live"])
        self.assertEqual(f["next"], "Launch a campaign")

    def test_empty_folder_starts_with_brand(self):
        empty = self.tmp / "empty"
        empty.mkdir()
        f = brand_ai.status(empty)
        self.assertFalse(f["brand"]["found"])
        self.assertEqual(f["next"], "Set up my brand from <your store address>")

    def test_next_step_order(self):
        project = self.tmp / "p"
        project.mkdir()
        (project / "BRAND.md").write_text("---\nbrand: X\nrevision: 1\n---\n", encoding="utf-8")
        self.assertEqual(brand_ai.status(project)["next"], "Make the site match our brand")
        (project / "brand-theme-2026-11-01.md").write_text("table", encoding="utf-8")
        self.assertEqual(brand_ai.status(project)["next"], "Tighten up the homepage")

    def test_brand_files_found_in_central_directory_through_brand_home(self):
        theme = self.tmp / "client-theme"
        theme.mkdir()
        (theme / "BRAND.md").write_text("---\nbrand: Central\nrevision: 3\n---\n", encoding="utf-8")
        slug = self.tmp / "central" / "brands" / "central"
        slug.mkdir(parents=True)
        (slug / "BRAND-HOME.md").write_text("---\npath: %s\n---\n" % theme, encoding="utf-8")
        elsewhere = self.tmp / "elsewhere"
        elsewhere.mkdir()
        f = brand_ai.status(elsewhere)
        self.assertEqual(f["brand"]["brand"], "Central")
        self.assertEqual(Path(f["brand_dir"]), theme)

    def test_partly_answered_question_stays_open(self):
        text = ("**Q-01 · One?**\nAnswered 2026-11-23: A\n\n**Q-02 · Two?**\nPartly answered 2026-11-23: x\n\n"
                "**Q-03 · Three?**\n")
        self.assertEqual(brand_ai.open_questions(text), 2)

    def test_campaign_status_from_old_and_new_records(self):
        folder = self.tmp / "campaigns" / "old"
        folder.mkdir(parents=True)
        old = folder / "campaign.md"
        old.write_text("# Old Sale: campaign hand-over\n\n**Status (2026-11-13):** on the unpublished preview\n",
                       encoding="utf-8")
        self.assertEqual(brand_ai.campaign_facts(old)["status"], "")
        self.assertEqual(brand_ai.campaign_facts(old)["name"], "Old Sale")
        old.write_text("# New\nStatus: exists · Route: draft\n", encoding="utf-8")
        self.assertEqual(brand_ai.campaign_facts(old)["status"], "exists")


class PreviewTest(TempHome):
    def test_preview_link(self):
        p = brand_ai.preview_facts(DEMO)
        self.assertEqual(p["url"], "https://lantern-lane-demo.myshopify.com/?preview_theme_id=140000000001")
        self.assertEqual(p["theme_name"], "Dawn staging")

    def test_no_preview(self):
        empty = self.tmp / "e"
        empty.mkdir()
        self.assertFalse(brand_ai.preview_facts(empty)["found"])
        self.assertIn("No preview theme recorded", run("preview", "--dir", str(empty)).stdout)


class TemplatesTest(TempHome):
    def test_comment_header_is_read(self):
        data = brand_ai.load_template(DEMO / "templates" / "page.campaign-holiday-sale-2025.json")
        self.assertEqual(len(data["order"]), 6)

    def test_campaign_request_prefers_past_campaign_template(self):
        t = brand_ai.templates(DEMO, "Black Friday sale")
        self.assertEqual(t["best"], "templates/page.campaign-holiday-sale-2025.json")
        self.assertEqual(t["templates"][0]["campaign_status"], "live")

    def test_gift_guide_request_finds_gift_guide(self):
        self.assertEqual(brand_ai.templates(DEMO, "a landing page for gift guides")["best"],
                         "templates/page.gift-guide.json")

    def test_kind_filter_and_no_match(self):
        t = brand_ai.templates(DEMO, "wholesale order form", kind="campaign")
        self.assertEqual([r["kind"] for r in t["templates"]], ["campaign"])
        self.assertIsNone(t["best"])

    def page_theme(self, *names):
        project = self.tmp / "store"
        (project / "theme" / "templates").mkdir(parents=True)
        (project / "theme" / "config").mkdir()
        (project / "theme" / "config" / "settings_schema.json").write_text("[]", encoding="utf-8")
        (project / "BRAND.md").write_text("---\nbrand: S\n---\n", encoding="utf-8")
        for name in names:
            (project / "theme" / "templates" / (name + ".json")).write_text('{"sections": {}, "order": []}',
                                                                           encoding="utf-8")
        return project

    def test_kind_words_alone_never_match(self):
        # Test run 5 (2026-12-14): every page.* file matched "page", and page.about.json came first
        store = self.page_theme("page.about", "page.contact", "page.book-an-appointment", "page.financing", "page")
        self.assertEqual(brand_ai.templates(store, "bridal appointments booking page")["best"],
                         "templates/page.book-an-appointment.json")
        self.assertIsNone(brand_ai.templates(store, "a new page")["best"])

    def test_plurals_and_same_meaning_words_match(self):
        store = self.page_theme("page.about", "page.book-an-appointment", "page.faq")
        self.assertEqual(brand_ai.templates(store, "wedding consultations")["best"],
                         "templates/page.book-an-appointment.json")
        self.assertEqual(brand_ai.templates(store, "our story")["best"], "templates/page.about.json")
        self.assertEqual(brand_ai.templates(store, "questions")["best"], "templates/page.faq.json")

    def test_theme_in_a_subfolder(self):
        project = self.tmp / "client"
        theme = project / "Theme"
        (theme / "templates").mkdir(parents=True)
        (theme / "config").mkdir()
        (theme / "config" / "settings_schema.json").write_text("[]", encoding="utf-8")
        (theme / "templates" / "index.json").write_text('{"sections": {}, "order": []}', encoding="utf-8")
        (project / "BRAND.md").write_text("---\nbrand: C\n---\n", encoding="utf-8")
        t = brand_ai.templates(project)
        self.assertEqual(Path(t["theme_folder"]), theme)

    def test_no_theme_folder(self):
        empty = self.tmp / "none"
        empty.mkdir()
        t = brand_ai.templates(empty, "sale")
        self.assertIsNone(t["theme_folder"])
        self.assertIn("can't be read here", t["note"])


class CommandLineTest(unittest.TestCase):
    def test_json_output_parses(self):
        for cmd in ("status", "preview", "templates"):
            proc = run(cmd, "--dir", str(DEMO), "--json")
            self.assertEqual(proc.returncode, 0, proc.stderr)
            json.loads(proc.stdout)

    def test_bad_folder(self):
        proc = run("status", "--dir", str(DEMO / "missing"))
        self.assertNotEqual(proc.returncode, 0)
        self.assertIn("Not a folder", proc.stderr)


if __name__ == "__main__":
    unittest.main()
