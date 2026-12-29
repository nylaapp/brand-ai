"""Tests for shared/scripts/theme_push.py against a fake Shopify CLI (fake_shopify.py). Run from the repo root:
    python -m unittest discover -s tests/theme_push
Each test builds a store with a live theme (100) and a staging theme (200) in a temp folder.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SCRIPT = REPO / "shared" / "scripts" / "theme_push.py"
FAKE = Path(__file__).resolve().parent / "fake_shopify.py"
sys.path.insert(0, str(SCRIPT.parent))
import theme_push  # noqa: E402

STORE = "example.myshopify.com"
FILES = {
    "layout/theme.liquid": "<html>{{ content_for_layout }}</html>",
    "templates/index.json": '{"sections": {"hero": {"type": "hero"}}, "order": ["hero"]}',
    "templates/page.about.json": '{"sections": {}, "order": []}',
    "sections/hero.liquid": "<section>{% render 'button' %}{% content_for 'block', type: 'text', id: 'x' %}</section>",
    "snippets/button.liquid": "<a class='button'>{{ label }}</a>",
    "blocks/text.liquid": "<p>{{ block.settings.text }}</p>",
    "config/settings_data.json": json.dumps({"current": {"color_schemes": {"scheme-1": {"settings": {"bg": "#fff"}}}}}),
    "locales/en.default.json": '{"general": {"book": "Book"}}',
}
LAYOUT = "templates/page.bridal.json"
LAYOUT_TEXT = json.dumps({"sections": {
    "hero": {"type": "hero", "settings": {"color_scheme": "scheme-1"},
             "blocks": {"t1": {"type": "text", "settings": {"text": "Bridal Appointments"}},
                        "old": {"type": "text", "disabled": True, "settings": {"text": "Walk-ins welcome"}},
                        "b1": {"type": "button", "settings": {"label": "Book", "style_class": "link"}}}}},
    "order": ["hero"]})


class ThemePushTest(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.store = self.tmp / "store"
        self.store.mkdir()
        (self.store / "themes.json").write_text(json.dumps([
            {"id": "100", "name": "Horizon", "role": "live"},
            {"id": "200", "name": "Horizon staging", "role": "unpublished"}]), "utf-8")
        for theme in ("100", "200"):
            for name, text in FILES.items():
                self.write(self.store / theme / name, text)
        self.work = self.tmp / "theme"  # the working copy: a full pull of the staging theme
        shutil.copytree(self.store / "200", self.work)
        self.change = self.tmp / "brand" / "theme-changes" / "2026-12-14-home"

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    # helpers
    @staticmethod
    def write(path, text):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, "utf-8")

    def remote(self, theme, name):
        p = self.store / theme / name
        return p.read_text("utf-8") if p.exists() else None

    def run_helper(self, *args):
        env = dict(os.environ, BRAND_AI_SHOPIFY_CLI=str(FAKE), FAKE_STORE=str(self.store),
                   BRAND_AI_READ_BACK_WAIT="0")
        proc = subprocess.run([sys.executable, str(SCRIPT), *args], capture_output=True, text=True, env=env,
                              encoding="utf-8")
        return proc.returncode, proc.stdout + proc.stderr

    def helper(self, cmd, *args, theme="200", copy=True, src=False):
        extra = ["--store", STORE, "--theme", theme]
        if copy:
            extra += ["--copy", str(self.change)]
        if src:
            extra += ["--from", str(self.work)]
        return self.run_helper(cmd, *extra, *args)

    def calls(self, verb=None):
        lines = (self.store / "calls.jsonl").read_text("utf-8").splitlines() if (self.store / "calls.jsonl").exists() else []
        calls = [json.loads(l) for l in lines]
        return [c for c in calls if verb is None or c[:2] == ["theme", verb]]

    def record(self):
        return json.loads((self.change / "record.json").read_text("utf-8"))

    def save(self, *files):
        code, out = self.helper("save", *[x for f in files for x in ("--only", f)])
        self.assertEqual(code, 0, out)

    # role
    def test_role_staging_is_writable(self):
        code, out = self.helper("role", copy=False)
        self.assertEqual(code, 0, out)
        self.assertIn("Writable: yes", out)
        self.assertIn("Live theme: Horizon (100)", out)

    def test_role_live_and_unknown_are_refused(self):
        code, out = self.helper("role", theme="100", copy=False)
        self.assertEqual(code, 3, out)
        self.assertIn("NO", out)
        code, out = self.helper("role", theme="999", copy=False)
        self.assertEqual(code, 3, out)

    def test_role_reads_json_after_a_cli_notice(self):
        (self.store / "notice").write_text("1")
        code, out = self.helper("role", copy=False)
        self.assertEqual(code, 0, out)

    # save
    def test_save_keeps_existing_files_and_lists_new_ones(self):
        self.save("templates/index.json", "templates/page.new.json")
        rec = self.record()
        self.assertTrue(rec["files"]["templates/index.json"]["existed_before"])
        self.assertFalse(rec["files"]["templates/page.new.json"]["existed_before"])
        self.assertEqual((self.change / "before" / "templates/index.json").read_text("utf-8"),
                         FILES["templates/index.json"])
        self.assertFalse((self.change / "before" / "templates/page.new.json").exists())

    def test_a_saved_copy_is_never_overwritten(self):
        self.save("templates/index.json")
        self.write(self.store / "200" / "templates/index.json", '{"edited": true}')
        code, out = self.helper("save", "--only", "templates/index.json")
        self.assertEqual(code, 0, out)
        self.assertIn("Already saved", out)
        self.assertEqual((self.change / "before" / "templates/index.json").read_text("utf-8"),
                         FILES["templates/index.json"])

    def test_one_folder_per_change(self):
        self.save("templates/index.json")
        code, out = self.helper("save", "--only", "templates/index.json", theme="100")
        self.assertEqual(code, 2, out)
        self.assertIn("Use a new folder", out)

    def test_a_pull_that_writes_nothing_is_caught(self):
        (self.store / "200" / "layout/theme.liquid").unlink()
        code, out = self.helper("save", "--only", "templates/index.json")
        self.assertEqual(code, 2, out)
        self.assertIn("wrote nothing", out)

    def test_bad_paths_are_refused(self):
        for bad in ("templates/*.json", "../secrets.json", "index.json", "/templates/index.json"):
            code, out = self.helper("save", "--only", bad)
            self.assertEqual(code, 2, bad + out)
        self.assertEqual(self.calls(), [])

    # push
    def test_push_sends_only_the_named_files_and_proves_them(self):
        self.save("templates/index.json", "templates/page.new.json")
        self.write(self.work / "templates/index.json", '{"order": ["hero"], "sections": {"hero": {"type": "hero2"}}}')
        self.write(self.work / "templates/page.new.json", '{"sections": {}, "order": []}')
        self.write(self.work / "sections/hero.liquid", "<section>changed locally, not named</section>")
        code, out = self.helper("push", "--only", "templates/index.json", "--only", "templates/page.new.json", src=True)
        self.assertEqual(code, 0, out)
        self.assertIn("identical", out)
        self.assertIn("hero2", self.remote("200", "templates/index.json"))
        self.assertIsNotNone(self.remote("200", "templates/page.new.json"))
        self.assertEqual(self.remote("200", "sections/hero.liquid"), FILES["sections/hero.liquid"])
        self.assertEqual(self.remote("100", "templates/index.json"), FILES["templates/index.json"])
        pushes = self.calls("push")
        self.assertEqual(len(pushes), 1)
        push = pushes[0]
        self.assertIn("--nodelete", push)
        self.assertEqual(push[push.index("--theme") + 1], "200")
        self.assertEqual([push[i + 1] for i, a in enumerate(push) if a == "--only"],
                         ["templates/index.json", "templates/page.new.json"])
        self.assertTrue(all("--allow-live" not in c for c in self.calls()))
        self.assertIn("hero2", (self.change / "after" / "templates/index.json").read_text("utf-8"))

    def test_push_to_the_live_theme_is_refused(self):
        code, out = self.helper("save", "--only", "templates/index.json", theme="100")
        self.assertEqual(code, 0, out)  # reading the live theme is fine
        self.write(self.work / "templates/index.json", '{"live": "edit"}')
        code, out = self.helper("push", "--only", "templates/index.json", theme="100", src=True)
        self.assertEqual(code, 3, out)
        self.assertIn("LIVE", out)
        self.assertEqual(self.calls("push"), [])
        self.assertEqual(self.remote("100", "templates/index.json"), FILES["templates/index.json"])

    def test_push_is_refused_if_the_theme_went_live_since_the_first_check(self):
        self.save("templates/index.json")
        (self.store / "go-live-after-lists").write_text(json.dumps({"after": 2, "theme": "200"}))
        self.write(self.work / "templates/index.json", '{"changed": true}')
        code, out = self.helper("push", "--only", "templates/index.json", src=True)
        self.assertEqual(code, 3, out)
        self.assertEqual(self.calls("push"), [])

    def test_push_stops_when_someone_edited_the_file_since_the_save(self):
        self.save("templates/index.json")
        self.write(self.store / "200" / "templates/index.json", '{"edited": "in the admin"}')
        self.write(self.work / "templates/index.json", '{"mine": true}')
        code, out = self.helper("push", "--only", "templates/index.json", src=True)
        self.assertEqual(code, 4, out)
        self.assertIn("templates/index.json", out)
        self.assertEqual(self.calls("push"), [])
        self.assertIn("in the admin", self.remote("200", "templates/index.json"))
        code, out = self.helper("push", "--only", "templates/index.json", "--overwrite-edits", src=True)
        self.assertEqual(code, 0, out)
        self.assertIn("Overwrote edits made since: templates/index.json", out)

    @unittest.skipUnless(os.name == "nt", "the 260-character path limit is Windows only")
    def test_a_deep_brand_folder_still_works(self):
        # Run 5 replay, 2026-12-16: past 260 characters a fresh pull read as missing and was reported as an edit made
        # in the admin, so the second push of a change stopped, and the agent changed the computer to get round it.
        self.change = self.tmp / ("b" * 60) / ("c" * 60) / "theme-changes" / "2026-12-16-bridal-appointments"
        deepest = self.change / ".work" / "push-20261216-002454-109765" / "theme-before-writing" / "templates/page.about.json"
        self.assertGreater(len(str(deepest)), 260)
        self.save("templates/page.about.json")
        for text in ('{"sections": {"a": {"type": "hero"}}, "order": ["a"]}', '{"sections": {}, "order": ["again"]}'):
            self.write(self.work / "templates/page.about.json", text)
            code, out = self.helper("push", "--only", "templates/page.about.json", src=True)
            self.assertEqual(code, 0, out)
        code, out = self.helper("restore", "--to", "before", src=True)
        self.assertEqual(code, 0, out)
        self.assertEqual(self.remote("200", "templates/page.about.json"), FILES["templates/page.about.json"])

    def test_drift_says_what_happened_to_each_file(self):
        self.save("templates/index.json", "templates/page.about.json")
        (self.store / "200" / "templates/page.about.json").unlink()
        self.write(self.store / "200" / "templates/index.json", '{"edited": "in the admin"}')
        code, out = self.helper("push", "--only", "templates/index.json", "--only", "templates/page.about.json", src=True)
        self.assertEqual(code, 4, out)
        self.assertIn("templates/index.json (changed)", out)
        self.assertIn("templates/page.about.json (no longer on the theme)", out)

    def test_push_needs_a_saved_copy_first(self):
        self.save("templates/index.json")
        self.write(self.work / "templates/page.about.json", '{"x": 1}')
        code, out = self.helper("push", "--only", "templates/page.about.json", src=True)
        self.assertEqual(code, 2, out)
        self.assertIn("Save these first", out)
        self.assertEqual(self.calls("push"), [])

    def test_pushing_again_during_the_same_change_is_fine(self):
        self.save("templates/index.json")
        self.write(self.work / "templates/index.json", '{"v": 1}')
        self.assertEqual(self.helper("push", "--only", "templates/index.json", src=True)[0], 0)
        self.write(self.work / "templates/index.json", '{"v": 2}')
        code, out = self.helper("push", "--only", "templates/index.json", src=True)
        self.assertEqual(code, 0, out)
        self.assertEqual(self.remote("200", "templates/index.json"), '{"v": 2}')

    def test_a_read_back_that_differs_is_a_failure(self):
        self.save("templates/index.json")
        (self.store / "edit-on-push").write_text(json.dumps({"file": "templates/index.json", "text": '{"other": 1}'}))
        self.write(self.work / "templates/index.json", '{"v": 1}')
        code, out = self.helper("push", "--only", "templates/index.json", src=True)
        self.assertEqual(code, 5, out)
        self.assertIn("different from what was sent", out)

    def test_json_reformatted_by_shopify_counts_as_the_same(self):
        self.save("templates/index.json")
        reformatted = '/* Shopify header */\n{\n  "v": 1\n}'
        (self.store / "edit-on-push").write_text(json.dumps({"file": "templates/index.json", "text": reformatted}))
        self.write(self.work / "templates/index.json", '{"v":1}')
        code, out = self.helper("push", "--only", "templates/index.json", src=True)
        self.assertEqual(code, 0, out)
        self.assertIn("formatted differently", out)

    def test_the_defaults_shopify_fills_in_count_as_the_same(self):
        (self.store / "shopify-fill").write_text("")
        self.save("templates/page.new.json")
        self.write(self.work / "templates/page.new.json", json.dumps({"sections": {"main": {
            "type": "main-page", "blocks": {"t": {"type": "text", "disabled": False}}}}, "order": ["main"]}))
        code, out = self.helper("push", "--only", "templates/page.new.json", src=True)
        self.assertEqual(code, 0, out)
        self.assertIn("empty defaults Shopify adds", out)
        code, out = self.helper("restore", "--to", "change", src=True)
        self.assertEqual(code, 0, out)
        self.assertIn("Nothing to put back", out)
        code, out = self.helper("restore", src=True)
        self.assertEqual(code, 0, out)
        self.assertIsNone(self.remote("200", "templates/page.new.json"))
        code, out = self.helper("restore", "--to", "change", src=True)
        self.assertEqual(code, 0, out)
        self.assertIn("empty defaults Shopify adds", out)

    def test_a_setting_lost_on_the_way_is_still_a_difference(self):
        self.save("templates/index.json")
        sent = {"sections": {"main": {"type": "main-page", "settings": {"heading": "Walk-ins welcome"}}}, "order": ["main"]}
        kept = {"sections": {"main": {"type": "main-page", "settings": {}}}, "order": ["main"]}
        (self.store / "edit-on-push").write_text(json.dumps({"file": "templates/index.json", "text": json.dumps(kept)}))
        self.write(self.work / "templates/index.json", json.dumps(sent))
        code, out = self.helper("push", "--only", "templates/index.json", src=True)
        self.assertEqual(code, 5, out)
        self.assertIn("different from what was sent", out)

    def test_a_failed_cli_push_is_reported(self):
        self.save("templates/index.json")
        (self.store / "fail-push").write_text("1")
        self.write(self.work / "templates/index.json", '{"v": 1}')
        code, out = self.helper("push", "--only", "templates/index.json", src=True)
        self.assertEqual(code, 2, out)
        self.assertIn("Sending the files failed", out)

    def test_delete_only_what_is_named_and_gone_locally(self):
        self.save("templates/page.about.json")
        code, out = self.helper("push", "--delete", "templates/page.about.json", src=True)
        self.assertEqual(code, 2, out)  # still in the working copy
        (self.work / "templates/page.about.json").unlink()
        code, out = self.helper("push", "--delete", "templates/page.about.json", src=True)
        self.assertEqual(code, 0, out)
        self.assertIsNone(self.remote("200", "templates/page.about.json"))
        self.assertIsNotNone(self.remote("200", "templates/index.json"))

    # restore
    def test_undo_then_put_back(self):
        self.save("templates/index.json", "templates/page.new.json")
        self.write(self.work / "templates/index.json", '{"v": "change"}')
        self.write(self.work / "templates/page.new.json", '{"new": true}')
        self.assertEqual(self.helper("push", "--only", "templates/index.json", "--only", "templates/page.new.json",
                                     src=True)[0], 0)
        code, out = self.helper("restore", src=True)
        self.assertEqual(code, 0, out)
        self.assertEqual(self.remote("200", "templates/index.json"), FILES["templates/index.json"])
        self.assertIsNone(self.remote("200", "templates/page.new.json"))
        self.assertEqual((self.work / "templates/index.json").read_text("utf-8"), FILES["templates/index.json"])
        self.assertFalse((self.work / "templates/page.new.json").exists())
        upload, delete = self.calls("push")[-2:]
        self.assertIn("--nodelete", upload)
        self.assertNotIn("--nodelete", delete)
        self.assertEqual([delete[i + 1] for i, a in enumerate(delete) if a == "--only"], ["templates/page.new.json"])
        code, out = self.helper("restore", "--to", "change", src=True)
        self.assertEqual(code, 0, out)
        self.assertEqual(self.remote("200", "templates/index.json"), '{"v": "change"}')
        self.assertEqual(self.remote("200", "templates/page.new.json"), '{"new": true}')
        code, out = self.helper("restore", "--to", "change", src=True)
        self.assertEqual(code, 0, out)
        self.assertIn("already has that version", out)
        self.assertEqual([e["action"] for e in self.record()["events"]], ["save", "push", "undo", "put-back"])

    def test_undo_stops_on_later_edits_and_leaves_the_working_copy_alone(self):
        self.save("templates/index.json")
        self.write(self.work / "templates/index.json", '{"v": "change"}')
        self.assertEqual(self.helper("push", "--only", "templates/index.json", src=True)[0], 0)
        self.write(self.store / "200" / "templates/index.json", '{"v": "admin edit"}')
        code, out = self.helper("restore", src=True)
        self.assertEqual(code, 4, out)
        self.assertEqual((self.work / "templates/index.json").read_text("utf-8"), '{"v": "change"}')
        self.assertEqual(self.remote("200", "templates/index.json"), '{"v": "admin edit"}')

    def test_undo_on_a_theme_that_is_now_live_is_refused(self):
        self.save("templates/index.json")
        self.write(self.work / "templates/index.json", '{"v": "change"}')
        self.assertEqual(self.helper("push", "--only", "templates/index.json", src=True)[0], 0)
        themes = [{"id": "100", "name": "Horizon", "role": "unpublished"},
                  {"id": "200", "name": "Horizon staging", "role": "live"}]
        (self.store / "themes.json").write_text(json.dumps(themes), "utf-8")
        code, out = self.helper("restore", src=True)
        self.assertEqual(code, 3, out)
        self.assertEqual(self.remote("200", "templates/index.json"), '{"v": "change"}')

    # hidden blocks and link-styled buttons
    def test_layout_checks_name_hidden_blocks_and_link_buttons(self):
        checks = theme_push.layout_checks(LAYOUT, json.loads(LAYOUT_TEXT))
        self.assertEqual(len(checks), 2, checks)
        self.assertIn('block old (text) in section hero is hidden "Walk-ins welcome"', checks[0])
        self.assertIn("button b1 in section hero shows as a text link", checks[1])

    def test_a_hidden_part_is_named_by_its_words_never_a_layout_value(self):
        data = {"sections": {
            "main": {"type": "main-page", "disabled": True, "settings": {"content_direction": "column"}},
            "hero": {"type": "hero", "disabled": True, "settings": {"layout": "row", "heading": "<h2>Questions</h2>"}},
            "note": {"type": "text", "disabled": True, "settings": {"text": "<h1>{{ closest.page.title }}</h1>"}}},
            "order": ["main", "hero", "note"]}
        notes = theme_push.layout_checks("templates/page.x.json", data)
        self.assertEqual(notes, ["templates/page.x.json: section main (main-page) is hidden",
                                 'templates/page.x.json: section hero (hero) is hidden "Questions"',
                                 "templates/page.x.json: section note (text) is hidden"])

    def test_push_prints_the_checks(self):
        self.save(LAYOUT)
        self.write(self.work / LAYOUT, LAYOUT_TEXT)
        code, out = self.helper("push", "--only", LAYOUT, src=True)
        self.assertEqual(code, 0, out)
        self.assertIn("Check (on purpose?): templates/page.bridal.json: block old (text)", out)

    # a new layout on the live theme (theme-target.md section 7b)
    def add_live(self, layout=LAYOUT, live="100", staging="200", folder="live-layout"):
        return self.run_helper("add-layout-live", "--store", STORE, "--theme", live, "--staging", staging,
                               "--copy", str(self.tmp / "brand" / "theme-changes" / folder), "--from", str(self.work),
                               "--layout", layout, "--approved", "the owner, 2026-12-15, in chat")

    def on_staging(self, name, text):
        self.write(self.store / "200" / name, text)
        self.write(self.work / name, text)

    def test_add_layout_live_sends_only_that_file(self):
        self.on_staging(LAYOUT, LAYOUT_TEXT)
        code, out = self.add_live()
        self.assertEqual(code, 0, out)
        self.assertIn("Template name to pick in the admin: bridal", out)
        self.assertIn("the 3 theme files it uses are the same on live", out)
        self.assertEqual(self.remote("100", LAYOUT), LAYOUT_TEXT)
        pushes = self.calls("push")
        self.assertEqual(len(pushes), 1)
        push = pushes[0]
        self.assertIn("--allow-live", push)
        self.assertIn("--nodelete", push)
        self.assertEqual([push[i + 1] for i, a in enumerate(push) if a == "--only"], [LAYOUT])
        for name, text in FILES.items():
            self.assertEqual(self.remote("100", name), text)
        rec = json.loads((self.tmp / "brand" / "theme-changes" / "live-layout" / "record.json").read_text("utf-8"))
        self.assertEqual(rec["live_layout"]["approved"], "the owner, 2026-12-15, in chat")

    def test_add_layout_live_accepts_the_preview_as_shopify_saved_it(self):
        # The working copy has no empty settings; the preview and live hold Shopify's filled-in form.
        (self.store / "shopify-fill").write_text("")
        bare = json.loads(LAYOUT_TEXT)
        del bare["sections"]["hero"]["blocks"]["b1"]["settings"]
        bare["sections"]["hero"]["blocks"]["t1"]["disabled"] = False
        self.write(self.work / LAYOUT, json.dumps(bare))
        filled = json.loads(LAYOUT_TEXT)
        filled["sections"]["hero"]["blocks"]["b1"]["settings"] = {}
        self.write(self.store / "200" / LAYOUT, "/* Shopify */\n" + json.dumps(filled))
        code, out = self.add_live()
        self.assertEqual(code, 0, out)
        self.assertIn("settings", self.remote("100", LAYOUT))

    def test_add_layout_live_refuses_anything_but_a_new_alternate_layout(self):
        for name in ("templates/page.json", "templates/index.json", "sections/hero.liquid",
                     "templates/index.bridal.json"):
            code, out = self.add_live(layout=name)
            self.assertEqual(code, 3, name + out)
        self.on_staging(LAYOUT, LAYOUT_TEXT)
        self.write(self.store / "100" / LAYOUT, LAYOUT_TEXT)
        code, out = self.add_live()
        self.assertEqual(code, 3, out)
        self.assertIn("already on the live theme", out)
        self.assertEqual(self.calls("push"), [])

    def test_add_layout_live_refuses_when_what_it_uses_differs_on_live(self):
        self.on_staging(LAYOUT, LAYOUT_TEXT)
        self.on_staging("snippets/button.liquid", "<a class='button button--new'>{{ label }}</a>")
        code, out = self.add_live()
        self.assertEqual(code, 3, out)
        self.assertIn("snippets/button.liquid: different on the live theme", out)
        self.on_staging("snippets/button.liquid", FILES["snippets/button.liquid"])
        self.on_staging("sections/hero.liquid", "<section>{% render 'badge' %}</section>")
        self.on_staging("snippets/badge.liquid", "<span>new</span>")
        self.write(self.store / "100" / "sections/hero.liquid", "<section>{% render 'badge' %}</section>")
        code, out = self.add_live()
        self.assertEqual(code, 3, out)
        self.assertIn("snippets/badge.liquid: only on the preview theme", out)
        self.assertEqual(self.calls("push"), [])

    def test_add_layout_live_refuses_a_colour_scheme_only_on_staging(self):
        self.on_staging(LAYOUT, LAYOUT_TEXT.replace("scheme-1", "scheme-9"))
        self.on_staging("config/settings_data.json", json.dumps({"current": {"color_schemes": {
            "scheme-1": {"settings": {"bg": "#fff"}}, "scheme-9": {"settings": {"bg": "#f4e"}}}}}))
        code, out = self.add_live()
        self.assertEqual(code, 3, out)
        self.assertIn("colour scheme scheme-9: only on the preview theme", out)

    def test_add_layout_live_needs_the_layout_checked_on_staging(self):
        self.write(self.work / LAYOUT, LAYOUT_TEXT)  # only in the working copy, never sent to the preview
        code, out = self.add_live()
        self.assertEqual(code, 2, out)
        self.assertIn("isn't the one on the preview theme", out)

    def test_add_layout_live_needs_the_right_roles(self):
        self.on_staging(LAYOUT, LAYOUT_TEXT)
        self.assertEqual(self.add_live(live="200", staging="100")[0], 3)
        self.assertEqual(self.add_live(live="100", staging="100", folder="b")[0], 3)
        self.assertEqual(self.calls("push"), [])

    def test_restore_never_touches_a_live_layout(self):
        self.on_staging(LAYOUT, LAYOUT_TEXT)
        self.assertEqual(self.add_live()[0], 0)
        code, out = self.run_helper("restore", "--store", STORE, "--theme", "100", "--copy",
                                    str(self.tmp / "brand" / "theme-changes" / "live-layout"), "--from", str(self.work))
        self.assertEqual(code, 3, out)
        self.assertEqual(self.remote("100", LAYOUT), LAYOUT_TEXT)

    def test_the_live_flag_is_allowed_only_for_one_new_layout(self):
        base = ["theme", "push", "--store", STORE, "--theme", "100", "--path", "x"]
        bad = [base + ["--only", LAYOUT, "--allow-live"],  # deleting allowed: no --nodelete
               base + ["--only", LAYOUT, "--only", "templates/index.json", "--nodelete", "--allow-live"],
               base + ["--only", "templates/index.json", "--nodelete", "--allow-live"],
               base + ["--only", LAYOUT, "--nodelete", "--allow-live", "--publish"]]
        for args in bad:
            with self.assertRaises(theme_push.Stop):
                theme_push.run_cli(args, live_layout=args[args.index("--only") + 1])

    # flags the helper never sends
    def test_live_flags_are_never_passed_to_the_cli(self):
        for flag in ("--allow-live", "--live", "--publish", "--force"):
            with self.assertRaises(theme_push.Stop):
                theme_push.run_cli(["theme", "push", flag])


if __name__ == "__main__":
    unittest.main()
