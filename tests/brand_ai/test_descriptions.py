"""Every skill's description is read by Claude in every chat, in a limited space shared with the person's other skills.
Long ones push others out, and a door whose description is gone doesn't open. So: short, and the customer's words first.

Run: python -m unittest discover -s tests/brand_ai
"""
import json
import re
import unittest
from pathlib import Path

PLUGIN = Path(__file__).resolve().parents[2] / "plugins" / "brand-ai"
ENGINES = set(json.loads((PLUGIN / "bundle.json").read_text("utf8")))
TOTAL, DOOR_OR_HELPER, ENGINE = 9000, 650, 200  # characters


def descriptions():
    out = {}
    for f in sorted((PLUGIN / "skills").glob("*/SKILL.md")):
        front = f.read_text("utf8").split("\n---", 1)[0]
        m = re.search(r"(?ms)^description:\s*(?:>-)?\s*(.*?)(?=^[a-z-]+:|\Z)", front)
        out[f.parent.name] = re.sub(r"\s+", " ", m.group(1)).strip()
    return out


class Descriptions(unittest.TestCase):
    def test_all_of_them_stay_short(self):
        found = descriptions()
        self.assertGreater(len(found), 30)
        for name, text in found.items():
            with self.subTest(skill=name):
                self.assertTrue(text)
                self.assertLessEqual(len(text), ENGINE if name in ENGINES else DOOR_OR_HELPER)
        self.assertLessEqual(sum(map(len, found.values())), TOTAL)

    def test_doors_and_helpers_say_the_customers_words_and_engines_name_their_door(self):
        found = descriptions()
        for name, text in found.items():
            with self.subTest(skill=name):
                if name in ENGINES:
                    door = re.search(r"Called by brand-ai:([a-z0-9-]+), where a person's request goes first", text)
                    self.assertTrue(door)
                    self.assertIn(door.group(1), set(found) - ENGINES)
                else:
                    self.assertGreaterEqual(text.count('"') // 2, 4)


if __name__ == "__main__":
    unittest.main()
