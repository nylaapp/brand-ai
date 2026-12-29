"""Tests for theme_push.py when the connection drops between writing to a theme and checking it: the undo must survive.
Run from the repo root:
    python -m unittest discover -s tests/theme_push
"""
import json
import unittest

import test_publish_changes as picked
import test_theme_push as base

STORE, FAQ = base.STORE, "sections/faq.liquid"
OLD, NEW = "<div>faq</div>", "<div class='new'>faq</div>"


class InterruptedTest(unittest.TestCase):
    tearDown, remote, calls = base.ThemePushTest.tearDown, base.ThemePushTest.remote, base.ThemePushTest.calls
    run_helper, write = base.ThemePushTest.run_helper, staticmethod(base.ThemePushTest.write)
    setUp, make_change = picked.PublishChangesTest.setUp, picked.PublishChangesTest.make_change
    publish = picked.PublishChangesTest.publish

    def cut(self, pulls=3):
        (self.store / "cut-after-push").write_text(str(pulls))

    def preview(self, cmd, *args, src=True):
        self.folder = self.changes / "faq"
        extra = ["--from", str(self.work)] if src else []
        return self.run_helper(cmd, "--store", STORE, "--theme", "200", "--copy", str(self.folder), *extra, *args)

    def cut_push(self, pulls=3):
        code, out = self.preview("save", "--only", FAQ, src=False)
        self.assertEqual(code, 0, out)
        self.write(self.work / FAQ, NEW)
        self.cut(pulls)
        return self.preview("push", "--only", FAQ)

    def state(self):
        return self.run_helper("list-changes", "--staging", "200", "--folder", str(self.changes))[1]

    def undo_live(self):
        return self.run_helper("unpublish-changes", "--store", STORE, "--theme", "100", "--copy",
                               str(self.changes / "live-1"))

    # the preview
    def test_a_short_drop_is_retried(self):
        code, out = self.cut_push(pulls=2)
        self.assertEqual(code, 0, out)
        self.assertIn("identical", out)
        self.assertNotIn("pending", json.loads((self.folder / "record.json").read_text("utf-8")))

    def test_a_push_that_was_cut_can_be_undone(self):
        code, out = self.cut_push()
        self.assertEqual(code, 2, out)
        self.assertIn("can be undone", out)
        self.assertEqual(self.remote("200", FAQ), NEW)
        self.assertIn("sent, not checked", self.state())
        code, out = self.preview("restore")
        self.assertEqual(code, 0, out)
        self.assertEqual(self.remote("200", FAQ), OLD)
        self.assertIn("undone", self.state())
        code, out = self.preview("restore", "--to", "change")
        self.assertEqual(code, 0, out)
        self.assertEqual(self.remote("200", FAQ), NEW)

    def test_a_push_that_was_cut_can_be_sent_again(self):
        self.cut_push()
        self.write(self.work / FAQ, NEW + "<p>more</p>")
        code, out = self.preview("push", "--only", FAQ)
        self.assertEqual(code, 0, out)  # not taken for someone's edit in the admin
        code, out = self.preview("restore")
        self.assertEqual(code, 0, out)
        self.assertEqual(self.remote("200", FAQ), OLD)

    def test_a_push_that_never_arrived_leaves_nothing_to_undo(self):
        (self.store / "fail-push").write_text("1")
        code, out = self.cut_push()
        self.assertEqual(code, 2, out)
        code, out = self.preview("restore")
        self.assertEqual(code, 0, out)
        self.assertIn("Nothing to undo", out)
        self.assertEqual(self.remote("200", FAQ), OLD)

    def test_an_edit_made_after_the_cut_is_never_erased(self):
        self.cut_push()
        self.write(self.store / "200" / FAQ, "<div>edited in the admin</div>")
        for command in (["restore"], ["push", "--only", FAQ]):
            code, out = self.preview(*command)
            self.assertEqual(code, 4, out)
            self.assertEqual(self.remote("200", FAQ), "<div>edited in the admin</div>")

    def test_an_undo_that_was_cut_is_finished_by_running_it_again(self):
        change = self.make_change("faq", {FAQ: NEW})
        self.cut()
        code, out = self.preview("restore")
        self.assertEqual(code, 2, out)
        code, out = self.preview("restore")
        self.assertEqual(code, 0, out)
        self.assertEqual(self.remote("200", FAQ), OLD)
        self.assertIn("undone", self.state())
        self.assertNotIn("pending", json.loads((change / "record.json").read_text("utf-8")))

    # the live theme
    def test_a_live_publish_that_was_cut_can_be_undone(self):
        change = self.make_change("faq", {FAQ: NEW})
        self.cut()
        code, out = self.publish(change)
        self.assertEqual(code, 2, out)
        self.assertIn("unpublish-changes", out)
        self.assertEqual(self.remote("100", FAQ), NEW)
        code, out = self.publish(change, check=True, copy="live-2")
        self.assertIn("already has these changes", out)
        code, out = self.undo_live()
        self.assertEqual(code, 0, out)
        self.assertEqual(self.remote("100", FAQ), OLD)
        self.assertEqual(self.remote("200", FAQ), NEW)  # still on the preview
        events = [e["action"] for e in json.loads((change / "record.json").read_text("utf-8"))["events"]]
        self.assertEqual(events[-2:], ["published-live", "unpublished-live"])

    def test_a_live_undo_that_was_cut_is_finished_by_running_it_again(self):
        change = self.make_change("faq", {FAQ: NEW})
        self.assertEqual(self.publish(change)[0], 0)
        self.cut()
        self.assertEqual(self.undo_live()[0], 2)
        code, out = self.undo_live()
        self.assertEqual(code, 0, out)
        self.assertIn("Nothing to undo", out)
        self.assertEqual(self.remote("100", FAQ), OLD)
        self.assertIn("[on the preview]", self.state())

    def test_a_live_edit_after_the_cut_is_never_erased(self):
        change = self.make_change("faq", {FAQ: NEW})
        self.cut()
        self.publish(change)
        self.write(self.store / "100" / FAQ, "<div>edited on live</div>")
        self.assertEqual(self.undo_live()[0], 4)
        self.assertEqual(self.remote("100", FAQ), "<div>edited on live</div>")

    def test_a_change_whose_push_was_cut_can_still_go_live(self):
        self.cut_push()
        code, out = self.publish(self.folder)
        self.assertEqual(code, 0, out)
        self.assertEqual(self.remote("100", FAQ), NEW)


if __name__ == "__main__":
    unittest.main()
