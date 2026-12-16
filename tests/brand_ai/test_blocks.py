"""The shared SKILL.md blocks (shared/blocks/*.md) sit in the right skills, and what they point to exists. Run from the
repo root:
    python -m unittest discover -s tests/brand_ai
Agents follow SKILL.md and skip reference files, so these blocks carry the rules runs skipped. A block missing from a
skill, or naming a file or a check that isn't there, would quietly bring the skipping back.
"""
import importlib.util
import re
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
REFS = REPO / "plugins" / "page-studio" / "skills" / "page-studio" / "references"

spec = importlib.util.spec_from_file_location("sync_blocks", REPO / "scripts" / "sync_blocks.py")
sync_blocks = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sync_blocks)


def skill_name(path):
    return f"{path.parent.parent.parent.name}/{path.parent.name}"


class BlocksTest(unittest.TestCase):
    def test_each_block_is_in_exactly_its_skills(self):
        for name, (targets, _) in sync_blocks.BLOCKS_FOR.items():
            for path in sync_blocks.sources():
                has = f"<!-- shared:{name} " in path.read_text(encoding="utf-8")
                meant = targets is None or skill_name(path) in targets
                self.assertEqual(has, meant, f"{name} in {skill_name(path)}")

    def test_the_page_edit_skills_get_the_must_dos_above_their_steps(self):
        for skill in sorted(sync_blocks.PAGE_EDITS):
            text = (REPO / "plugins" / skill.split("/")[0] / "skills" / skill.split("/")[1] / "SKILL.md").read_text(
                encoding="utf-8")
            self.assertLess(text.index("## Must-dos for a page change"), text.index("## 0. Setup check"), skill)
            pointed = set(re.findall(r"Must-dos here: ([M0-9, ]+)", text))
            self.assertTrue(pointed, f"{skill}: no step points at its must-dos")

    def test_a_first_copy_goes_above_its_heading_and_later_ones_stay_put(self):
        text = "# Skill\n\n## Ground rules (every run)\n\nRules.\n"
        once = sync_blocks.stamped(text, "asking", "## How to ask\n\nOne batch.", "## Ground rules (every run)")
        self.assertLess(once.index("## How to ask"), once.index("## Ground rules"))
        moved = once.replace("## Ground rules (every run)\n\nRules.\n", "") + "\n## Ground rules (every run)\n"
        again = sync_blocks.stamped(moved, "asking", "## How to ask\n\nTwo batches.", "## Ground rules (every run)")
        self.assertIn("Two batches.", again)
        self.assertNotIn("One batch.", again)
        self.assertEqual(again.count("<!-- shared:asking "), 1)
        self.assertEqual(sync_blocks.unstamped(again, "asking").count("How to ask"), 0)

    def test_a_block_with_no_heading_to_go_above_goes_at_the_end(self):
        out = sync_blocks.stamped("# Skill\n\nText.\n", "ending", "## How the job ends\n\nPlain.", None)
        self.assertTrue(out.rstrip().endswith("<!-- /shared:ending -->"))

    def test_the_files_the_must_dos_name_exist(self):
        body = (REPO / "shared" / "blocks" / "page-must-dos.md").read_text(encoding="utf-8")
        for name in set(re.findall(r"`([a-z-]+\.md)`", body)) - {"design.md"}:
            self.assertTrue((REFS / name).is_file(), name)
        self.assertTrue((REPO / "plugins" / "page-studio" / "skills" / "page-studio" / "scripts" / "theme_push.py").is_file())

    def test_the_checks_the_must_dos_name_are_the_verify_checks(self):
        body = (REPO / "shared" / "blocks" / "page-must-dos.md").read_text(encoding="utf-8")
        verify = (REFS / "verify.md").read_text(encoding="utf-8")
        checks = {int(n) for n in re.findall(r"^\| (\d+) \|", verify, re.M)}
        self.assertEqual(checks, set(range(1, 13)))
        named = {int(n) for line in re.findall(r"check (.*?)\.\n- \*\*M|also (.*?)\.\n", body)
                 for part in line for n in re.findall(r"\b(\d+) \(", part)}
        self.assertTrue(named and named <= checks, named)
        self.assertEqual(sorted(int(n) for n in re.findall(r"\*\*M(\d+)\.\*\*", body)), list(range(1, 16)))

    def test_the_change_pack_has_a_place_for_the_must_dos(self):
        self.assertIn("## 7. Must-dos", (REFS / "baseline-and-change-pack.md").read_text(encoding="utf-8"))

    def test_no_page_skill_still_asks_one_question_at_a_time(self):
        for path in (REPO / "plugins" / "page-studio" / "skills").rglob("*.md"):
            self.assertNotIn("one question at a time", path.read_text(encoding="utf-8").replace("\n", " "), path)

    def test_an_undo_done_in_place_ends_with_the_way_to_redo_it(self):
        # Replay of run 4 (2026-12-15): a page skill undid its own change and ended without the redo line.
        ending = (REPO / "shared" / "blocks" / "ending.md").read_text(encoding="utf-8").replace("\n", " ")
        ending = re.sub(r"\s+", " ", ending)
        self.assertIn("To redo it, type: Redo that", ending)
        # Replay of run 1 (2026-12-15): the last message said the paste steps "are in my previous message".
        self.assertIn('never "the steps are in my previous message"', ending)
        self.assertIn("after an undo", ending)
        for skill in ("page-studio/skills/page-edit-design", "page-studio/skills/page-edit-content",
                      "page-studio/skills/page-create", "brand-ai/skills/templates"):
            text = (REPO / "plugins" / skill / "SKILL.md").read_text(encoding="utf-8")
            self.assertIn("To redo it, type: Redo that", re.sub(r"\s+", " ", text), skill)

    def flat(self, *parts):
        return re.sub(r"\s+", " ", (REPO.joinpath(*parts)).read_text(encoding="utf-8"))

    def test_a_named_description_goes_to_the_copywriter_not_a_review(self):
        # G-12: "Make the description of <product> sound more like us" went to Tighten up and needed a question.
        page = self.flat("plugins", "brand-ai", "skills", "page", "SKILL.md")
        self.assertRegex(page, r"\| Text kept in the Shopify admin, named: .*\| Admin text \| `brand-ai:copywriter`")
        self.assertIn('A named piece of text is not "Tighten up"', page)
        voice = self.flat("plugins", "brand-ai", "skills", "voice", "SKILL.md")
        self.assertIn("The voice itself, no piece of text named", voice)
        self.assertRegex(voice, r"a named description: \"Make the description of <product> sound more like us\" \| Write")
        doors = self.flat("plugins", "brand-ai", "skills", "start", "references", "doors.md")
        self.assertIn("Text kept in the Shopify admin", doors)

    def test_the_product_is_asked_about_never_guessed(self):
        # G-01: run 2 wrote for one of ten products that share a name, without asking which.
        for plugin in ("brand-voice", "brand-ai"):
            copy = self.flat("plugins", plugin, "skills", "copywriter", "SKILL.md")
            self.assertIn("scripts/find_products.py", copy, plugin)
            self.assertIn("never pick one yourself", copy, plugin)
            self.assertIn("saving it in the Shopify admin changes the live store at once", copy, plugin)
            self.assertTrue((REPO / "plugins" / plugin / "skills" / "copywriter" / "scripts" / "find_products.py").exists())
        for root in ("page-studio", "brand-ai"):
            edit = self.flat("plugins", root, "skills", "page-edit-content", "SKILL.md")
            self.assertIn("../page-studio/scripts/find_products.py", edit, root)
            self.assertTrue((REPO / "plugins" / root / "skills" / "page-studio" / "scripts" / "find_products.py").exists())

    def test_a_document_gets_one_change_list(self):
        # G-02: six items under a four-question limit; two items shared a question, two places were guessed.
        for root in ("page-studio", "brand-ai"):
            edit = self.flat("plugins", root, "skills", "page-edit-content", "SKILL.md")
            self.assertIn("**From a document**", edit)
            self.assertIn("| # | What the document asks | Where it goes | New text | Status |", edit)
            for word in ("**Ready**", "**Choose**", "**Not here**", "never fold two into one",
                         "the options are the places", "counts as one of the three"):
                self.assertIn(word, edit, (root, word))

    def test_verify_checks_the_theme_id_waits_for_the_upload_and_scrolls_to_the_element(self):
        # G-07 and G-08 (run 1): the preview moves to the store's own address; scrolls by position missed; old errors.
        for root in ("page-studio", "brand-ai"):
            verify = self.flat("plugins", root, "skills", "page-studio", "references", "verify.md")
            for words in ("**The theme id first.**", "never proves which theme is showing", "**After sending, wait for it.**",
                          "**Scroll to the element, not to a position.**", "against the baseline's"):
                self.assertIn(words, verify, (root, words))
            pack = self.flat("plugins", root, "skills", "page-studio", "references", "baseline-and-change-pack.md")
            self.assertIn("| Page errors and failed requests |", pack)
        self.assertIn("it shows the preview", self.flat("shared", "blocks", "ending.md"))

    def test_page_skills_never_change_the_computer_to_get_round_an_error(self):
        # Run 5 replay, 2026-12-16: the agent mapped a drive letter and made a folder link to get round a helper error.
        for skill in ("page-create", "page-edit-content", "page-edit-design"):
            text = self.flat("plugins", "page-studio", "skills", skill, "SKILL.md")
            self.assertIn("Never change the computer to get round an error", text, skill)


if __name__ == "__main__":
    unittest.main()
