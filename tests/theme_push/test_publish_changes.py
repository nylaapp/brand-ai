"""Tests for theme_push.py publish-changes, unpublish-changes and list-changes: sending only the changes a person
picked from the preview (staging, 200) to the live theme (100), over what live holds now. Run from the repo root:
    python -m unittest discover -s tests/theme_push
"""
import json
import unittest

import test_theme_push as base

FILES, STORE, theme_push = base.FILES, base.STORE, base.theme_push

HOME = "templates/index.json"
HOME_TEXT = {"sections": {"hero": {"type": "hero", "settings": {"heading": "Old heading", "height": "large"}},
                          "faq": {"type": "faq", "settings": {"title": "Questions"}}},
             "order": ["hero", "faq"]}


class PublishChangesTest(unittest.TestCase):
    # The other test class's helpers, borrowed: a name bound to the class itself would run its tests twice.
    tearDown, remote = base.ThemePushTest.tearDown, base.ThemePushTest.remote
    run_helper, calls = base.ThemePushTest.run_helper, base.ThemePushTest.calls
    write = staticmethod(base.ThemePushTest.write)

    def setUp(self):
        base.ThemePushTest.setUp(self)
        self.changes = self.tmp / "brand" / "theme-changes"
        for theme in ("100", "200"):
            self.write(self.store / theme / HOME, json.dumps(HOME_TEXT, indent=2))
            self.write(self.store / theme / "sections/faq.liquid", "<div>faq</div>")
        self.write(self.work / HOME, json.dumps(HOME_TEXT, indent=2))
        self.write(self.work / "sections/faq.liquid", "<div>faq</div>")

    # helpers
    def make_change(self, name, files):
        """Save, edit the working copy and push to staging, as the skills do. files: {path: new text}."""
        folder = self.changes / name
        base = ["--store", STORE, "--theme", "200", "--copy", str(folder)]
        code, out = self.run_helper("save", *base, *[x for f in files for x in ("--only", f)])
        self.assertEqual(code, 0, out)
        for f, text in files.items():
            self.write(self.work / f, text)
        code, out = self.run_helper("push", *base, "--from", str(self.work), *[x for f in files for x in ("--only", f)])
        self.assertEqual(code, 0, out)
        return folder

    def home_with(self, **settings):
        data = json.loads((self.work / HOME).read_text("utf-8"))
        for key, value in settings.items():
            section, setting = key.split("__")
            data["sections"][section]["settings"][setting] = value
        return json.dumps(data, indent=2)

    def publish(self, *changes, check=False, copy="live-1"):
        args = ["publish-changes", "--store", STORE, "--theme", "100", "--staging", "200",
                "--copy", str(self.changes / copy), "--approved", "Krizia, 2026-12-17, in chat"]
        for c in changes:
            args += ["--change", str(c)]
        return self.run_helper(*args, *(["--check"] if check else []))

    def live_home(self):
        return json.loads(self.remote("100", HOME))

    def pushes_to_live(self):
        return [c for c in self.calls("push") if c[c.index("--theme") + 1] == "100"]

    # picking
    def test_only_the_picked_change_goes_live(self):
        about = self.make_change("2026-12-17-about", {"templates/page.about.json": '{"sections": {"a": {"type": "x"}}, "order": ["a"]}'})
        faq = self.make_change("2026-12-17-faq-style", {"sections/faq.liquid": "<div class='new'>faq</div>"})
        code, out = self.publish(about)
        self.assertEqual(code, 0, out)
        self.assertIn('"a"', self.remote("100", "templates/page.about.json"))
        self.assertEqual(self.remote("100", "sections/faq.liquid"), "<div>faq</div>")  # not picked: stays off live
        push = self.pushes_to_live()
        self.assertEqual(len(push), 1)
        self.assertEqual([push[0][i + 1] for i, a in enumerate(push[0]) if a == "--only"], ["templates/page.about.json"])
        self.assertIn("--nodelete", push[0])
        rec = json.loads((self.changes / "live-1" / "record.json").read_text("utf-8"))
        self.assertEqual(rec["live_publish"]["approved"], "Krizia, 2026-12-17, in chat")
        self.assertEqual(rec["live_publish"]["staging"], "200")
        about_rec = json.loads((about / "record.json").read_text("utf-8"))
        self.assertEqual(about_rec["events"][-1]["action"], "published-live")
        code, out = self.run_helper("list-changes", "--staging", "200", "--folder", str(self.changes))
        self.assertIn("2026-12-17-about  [on the live theme too]", out)
        self.assertIn("2026-12-17-faq-style  [on the preview]", out)
        self.assertNotIn("live-1", out)
        self.assertEqual(faq.name, "2026-12-17-faq-style")

    def test_two_changes_in_one_file_send_only_the_picked_one(self):
        self.make_change("2026-12-17-hero-height", {HOME: self.home_with(hero__height="small")})  # not picked
        heading = self.make_change("2026-12-17-headline", {HOME: self.home_with(hero__heading="Made to be passed down")})
        code, out = self.publish(heading)
        self.assertEqual(code, 0, out)
        hero = self.live_home()["sections"]["hero"]["settings"]
        self.assertEqual(hero["heading"], "Made to be passed down")
        self.assertEqual(hero["height"], "large")  # the other change stays on the preview only

    def test_an_edit_made_on_live_meanwhile_is_kept(self):
        heading = self.make_change("2026-12-17-headline", {HOME: self.home_with(hero__heading="New")})
        live = json.loads(self.remote("100", HOME))
        live["sections"]["faq"]["settings"]["title"] = "FAQ (edited in the admin)"
        self.write(self.store / "100" / HOME, json.dumps(live))
        code, out = self.publish(heading)
        self.assertEqual(code, 0, out)
        self.assertEqual(self.live_home()["sections"]["faq"]["settings"]["title"], "FAQ (edited in the admin)")
        self.assertEqual(self.live_home()["sections"]["hero"]["settings"]["heading"], "New")

    def test_the_same_setting_changed_on_live_stops_everything(self):
        heading = self.make_change("2026-12-17-headline", {HOME: self.home_with(hero__heading="New")})
        about = self.make_change("2026-12-17-about", {"templates/page.about.json": '{"sections": {}, "order": ["z"]}'})
        live = json.loads(self.remote("100", HOME))
        live["sections"]["hero"]["settings"]["heading"] = "Typed in the admin"
        self.write(self.store / "100" / HOME, json.dumps(live))
        code, out = self.publish(heading, about)
        self.assertEqual(code, 4, out)
        self.assertIn("sections/hero/settings/heading", out)
        self.assertEqual(self.pushes_to_live(), [])
        self.assertEqual(self.remote("100", "templates/page.about.json"), FILES["templates/page.about.json"])

    def test_liquid_is_merged_line_by_line(self):
        lines = ["<section>", "  <h2>{{ title }}</h2>", "  <p>one</p>", "  <p>two</p>", "  <p>three</p>", "</section>", ""]
        for theme in ("100", "200"):
            self.write(self.store / theme / "sections/faq.liquid", "\n".join(lines))
        self.write(self.work / "sections/faq.liquid", "\n".join(lines))
        mine = list(lines)
        mine[1] = "  <h2 class='big'>{{ title }}</h2>"
        change = self.make_change("2026-12-17-faq-title", {"sections/faq.liquid": "\n".join(mine)})
        live = list(lines)
        live[4] = "  <p>three, edited on live</p>"
        self.write(self.store / "100" / "sections/faq.liquid", "\n".join(live))
        code, out = self.publish(change)
        self.assertEqual(code, 0, out)
        got = self.remote("100", "sections/faq.liquid")
        self.assertIn("class='big'", got)
        self.assertIn("three, edited on live", got)

    def test_what_a_change_adds_must_already_be_on_live(self):
        section = self.make_change("2026-12-17-promo-section", {"sections/promo.liquid": "<div>{% render 'button' %}</div>"})
        data = json.loads((self.work / HOME).read_text("utf-8"))
        data["sections"]["promo"] = {"type": "promo", "settings": {}}
        data["order"].append("promo")
        home = self.make_change("2026-12-17-home-promo", {HOME: json.dumps(data, indent=2)})
        code, out = self.publish(home)
        self.assertEqual(code, 3, out)
        self.assertIn("sections/promo.liquid: only on the preview theme (made by 2026-12-17-promo-section: pick it too)", out)
        self.assertEqual(self.pushes_to_live(), [])
        code, out = self.publish(home, section)
        self.assertEqual(code, 0, out)
        self.assertIn("promo", self.live_home()["order"])
        self.assertEqual(self.remote("100", "sections/promo.liquid"), "<div>{% render 'button' %}</div>")

    def test_an_undone_change_is_not_sent(self):
        change = self.make_change("2026-12-17-headline", {HOME: self.home_with(hero__heading="New")})
        code, out = self.run_helper("restore", "--store", STORE, "--theme", "200", "--copy", str(change),
                                    "--from", str(self.work))
        self.assertEqual(code, 0, out)
        code, out = self.publish(change)
        self.assertEqual(code, 3, out)
        self.assertIn("undone on the preview", out)
        self.assertEqual(self.pushes_to_live(), [])

    def test_check_changes_nothing(self):
        change = self.make_change("2026-12-17-headline", {HOME: self.home_with(hero__heading="New")})
        code, out = self.publish(change, check=True)
        self.assertEqual(code, 0, out)
        self.assertIn("Check only, nothing was changed", out)
        self.assertIn("templates/index.json: changed by 2026-12-17-headline", out)
        self.assertEqual(self.pushes_to_live(), [])
        self.assertFalse((self.changes / "live-1").exists())

    def test_the_live_theme_must_still_be_live(self):
        change = self.make_change("2026-12-17-headline", {HOME: self.home_with(hero__heading="New")})
        args = ["publish-changes", "--store", STORE, "--theme", "200", "--staging", "200", "--copy",
                str(self.changes / "x"), "--approved", "me", "--change", str(change)]
        code, out = self.run_helper(*args)
        self.assertEqual(code, 3, out)
        self.assertEqual(self.pushes_to_live(), [])

    def test_a_change_from_another_theme_is_refused(self):
        change = self.make_change("2026-12-17-headline", {HOME: self.home_with(hero__heading="New")})
        (self.store / "themes.json").write_text(json.dumps([
            {"id": "100", "name": "Horizon", "role": "live"}, {"id": "200", "name": "Horizon staging", "role": "unpublished"},
            {"id": "300", "name": "Other", "role": "unpublished"}]), "utf-8")
        args = ["publish-changes", "--store", STORE, "--theme", "100", "--staging", "300", "--copy",
                str(self.changes / "x"), "--approved", "me", "--change", str(change)]
        code, out = self.run_helper(*args)
        self.assertEqual(code, 3, out)
        self.assertIn("wasn't made on the preview theme", out)

    # undo
    def test_unpublish_puts_live_back_and_leaves_the_preview(self):
        new_page = self.make_change("2026-12-17-gift-page", {"templates/page.gift.json": '{"sections": {}, "order": []}'})
        heading = self.make_change("2026-12-17-headline", {HOME: self.home_with(hero__heading="New")})
        before = self.remote("100", HOME)
        code, out = self.publish(heading, new_page)
        self.assertEqual(code, 0, out)
        self.assertIsNotNone(self.remote("100", "templates/page.gift.json"))
        code, out = self.run_helper("unpublish-changes", "--store", STORE, "--theme", "100",
                                    "--copy", str(self.changes / "live-1"))
        self.assertEqual(code, 0, out)
        self.assertEqual(self.remote("100", HOME), before)
        self.assertIsNone(self.remote("100", "templates/page.gift.json"))
        self.assertIn("New", self.remote("200", HOME))  # still on the preview
        code, out = self.run_helper("list-changes", "--staging", "200", "--folder", str(self.changes))
        self.assertIn("2026-12-17-headline  [on the preview]", out)

    def test_unpublish_stops_on_later_live_edits(self):
        heading = self.make_change("2026-12-17-headline", {HOME: self.home_with(hero__heading="New")})
        code, out = self.publish(heading)
        self.assertEqual(code, 0, out)
        self.write(self.store / "100" / HOME, '{"sections": {}, "order": []}')
        code, out = self.run_helper("unpublish-changes", "--store", STORE, "--theme", "100",
                                    "--copy", str(self.changes / "live-1"))
        self.assertEqual(code, 4, out)
        self.assertEqual(self.remote("100", HOME), '{"sections": {}, "order": []}')

    # the live flag
    def test_the_live_flag_covers_only_the_checked_files(self):
        base = ["theme", "push", "--store", STORE, "--theme", "100", "--path", "x"]
        ok = {"templates/index.json": "send", "templates/page.gift.json": "delete"}
        bad = [base + ["--only", "templates/index.json", "--only", "sections/x.liquid", "--nodelete", "--allow-live"],
               base + ["--only", "templates/index.json", "--allow-live"],  # would delete
               base + ["--only", "templates/page.gift.json", "--nodelete", "--allow-live"],
               base + ["--only", "templates/index.json", "--nodelete", "--allow-live", "--force"]]
        for args in bad:
            with self.assertRaises(theme_push.Stop):
                theme_push.run_cli(args, live_files=ok)

    # the merge itself
    def test_merge_text_finds_overlapping_edits(self):
        base = ["a\n", "b\n", "c\n"]
        lines, conflicts = theme_push.merge_text(base, ["a\n", "B\n", "c\n"], ["a\n", "b!\n", "c\n"])
        self.assertEqual(conflicts, 1)
        lines, conflicts = theme_push.merge_text(base, ["A\n", "b\n", "c\n"], ["a\n", "b\n", "C\n"])
        self.assertEqual((lines, conflicts), (["A\n", "b\n", "C\n"], 0))


if __name__ == "__main__":
    unittest.main()
