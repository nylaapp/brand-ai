"""Every Help button in the Brand AI panel opens a page that exists. Run from the repo root:
    python -m unittest discover -s tests/brand_ai
The panel (plugins/brand-ai/hooks/register.tsx) links to guides/brand-ai/<page>#<heading>. Renaming a guide page or a
heading the panel links to breaks a customer's Help link; these tests catch it before it ships.
"""
import re
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
PANEL = REPO / "plugins" / "brand-ai" / "hooks" / "register.tsx"
PANEL_TEST = REPO / "plugins" / "brand-ai" / "tests" / "panel.test.tsx"
GUIDES = REPO / "guides" / "brand-ai"


def anchor_of(heading):
    """The panel's anchorOf: lower case, punctuation dropped, words joined by hyphens."""
    return re.sub(r"\s+", "-", re.sub(r"[^a-z0-9\s-]", "", heading.lower()).strip())


def block(source, start):
    """The text from `start` to the first line that closes it (`}` or `] as const`)."""
    rest = source[source.index(start) + len(start):]
    return rest[: re.search(r"^(\}|\] as const)", rest, re.M).start()]


def headings(page):
    text = (GUIDES / (page + ".md")).read_text(encoding="utf-8")
    return {anchor_of(h) for h in re.findall(r"^#{2,4} +(.+?) *$", text, re.M)}


class GuideLinks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        src = PANEL.read_text(encoding="utf-8")
        cls.url = re.search(r"^const GUIDES_URL = '([^']*)'", src, re.M).group(1)
        cls.help = dict(re.findall(r"^\s+(\w+): '([^']+)',", block(src, "const HELP: Record<string, string> = {"), re.M))
        cls.questions = re.findall(r"guide: '([^']+)'", block(src, "const QUESTIONS = ["))
        cls.doors = re.findall(r"label: '([^']+)'", block(src, "const GROUPS = ["))

    def test_every_screen_has_a_guide_page(self):
        self.assertEqual(set(self.help), {"welcome", "q", "capturing", "result", "presets", "task", "done", "shown", "skills", "open"})
        for screen, target in self.help.items():
            page, _, at = target.partition("#")
            with self.subTest(screen=screen):
                self.assertTrue((GUIDES / (page + ".md")).is_file(), "no guide page " + page)
                if at:
                    self.assertIn(at, headings(page))

    def test_every_question_has_its_heading(self):
        self.assertEqual(len(self.questions), 7)
        page = self.help["q"].partition("#")[0]
        for at in self.questions:
            with self.subTest(question=at):
                self.assertIn(at, headings(page))

    def test_every_door_in_the_dropdown_has_its_heading(self):
        self.assertEqual(len(self.doors), 7)   # six doors and the helpers
        page = self.help["skills"].partition("#")[0]
        for label in self.doors:
            with self.subTest(door=label):
                self.assertIn(anchor_of(label), headings(page))

    def test_pages_have_a_title_and_links_between_them_work(self):
        pages = {p.stem for p in GUIDES.glob("*.md") if p.stem != "README"}
        for p in pages:
            text = (GUIDES / (p + ".md")).read_text(encoding="utf-8")
            with self.subTest(page=p):
                self.assertRegex(text, r"\A---\ntitle: .+\ndescription: .+\n---\n")
                for link in re.findall(r"\]\(([^)#:]+)(?:#[a-z0-9-]+)?\)", text):
                    self.assertIn(link, {name + ".md" for name in pages})   # GitHub opens a page only by its file name

    def test_the_guides_address_is_empty_or_a_full_address(self):
        # Empty means no Help button; else https, with no slash at the end.
        if self.url:
            self.assertTrue(self.url.startswith("https://") and not self.url.endswith("/"), self.url)
        self.assertRegex(PANEL_TEST.read_text(encoding="utf-8"), r"const GUIDES = 'https://[^'/]+(/[^'/]+)*'")


if __name__ == "__main__":
    unittest.main()
