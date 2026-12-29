"""No client's name, address or people in this repository: it is public, and the plugin installs on every customer's
computer. Examples use invented brands (Acme, Lantern Lane) and example.com style addresses. Run from the repo root:
    python -m unittest discover -s tests/brand_ai
The names are kept as hashes, so this list doesn't publish them. To add one (one or two words, any case):
    python tests/brand_ai/test_no_client_names.py "New Client"
and paste the line it prints into NAMES.
"""
import hashlib
import re
import subprocess
import sys
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
NAMES = {
    "ae0246b0027f8b5ccbad",
    "b97777a8358e6c47c07b",
    "48af41e4aa7b018f6edb",
    "22645bf6146c0f629389",
    "adbe65535ddfdb855fc7",
    "798bfacd3df92d86012e",
    "368159db5c1b0bd17403",
    "e3a74b89906a45cb8a64",
    "5a800481801c2053ae68",
    "95f4dbfcfaad1bf2648d",
    "3d334a31b52d02b5ab4a",
    "2d8434faeb0dc0c0142c",
    "1c9709c39b198c7512f3",
    "1aa0095c9e2c6bb0ca47",
    "98ba7ec963781db36d2d",
    "feb9d26b5a75b76897a9",
    "b1aa8310508fc5dabf61",
    "673e24896c10e155709d",
    "aab489749791ec7dffa7",
    "6121f82cf4c682155396",
}
SKIP = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".woff", ".woff2", ".ico", ".pdf", ".zip"}


def words(text):
    text = re.sub(r"(?<=[a-z])(?=[A-Z])", " ", text)  # ownerName reads as two words
    return re.findall(r"[^\W_]+", text.lower())


def fingerprint(name):
    return hashlib.sha256(("brand-ai:" + " ".join(words(name))).encode("utf-8")).hexdigest()[:20]


def names_in(text, known={}):
    """The listed names in a text, one word or two in a row. `known` remembers each hash across files."""
    found, w = [], words(text)
    for phrase in set(w) | {" ".join(p) for p in zip(w, w[1:])}:
        if phrase not in known:
            known[phrase] = hashlib.sha256(("brand-ai:" + phrase).encode("utf-8")).hexdigest()[:20] in NAMES
        if known[phrase]:
            found.append(phrase)
    return found


class NoClientNamesTest(unittest.TestCase):
    def test_no_file_names_a_client(self):
        try:
            out = subprocess.run(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"], cwd=REPO,
                                 capture_output=True, check=True).stdout.decode("utf-8")
        except (OSError, subprocess.CalledProcessError):
            self.skipTest("not a git checkout")
        hits = []
        for name in filter(None, out.split("\0")):
            path = REPO / name
            if path.suffix.lower() in SKIP or not path.is_file():
                continue
            text = name + "\n" + path.read_text(encoding="utf-8", errors="ignore")
            hits += ["%s: %s" % (name, found) for found in names_in(text)]
        self.assertEqual(hits, [], "Use an invented brand instead (this repository is public).")

    def test_a_name_is_found_however_it_is_written(self):
        NAMES.add(fingerprint("Example Client"))
        try:
            for text in ("For Example Client, 2026", "https://x.com/example-client", "EXAMPLE_CLIENT", "exampleClient"):
                self.assertEqual(names_in(text, {}), ["example client"], text)
            self.assertEqual(names_in("an example of a client", {}), [])
        finally:
            NAMES.discard(fingerprint("Example Client"))


if __name__ == "__main__":
    if len(sys.argv) > 1 and not sys.argv[1].startswith("-"):
        print("\n".join('    "%s",' % fingerprint(n) for n in sys.argv[1:]))
    else:
        unittest.main()
