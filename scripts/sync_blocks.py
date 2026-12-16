#!/usr/bin/env python3
"""Stamp the shared SKILL.md blocks into every source skill, or check they are there and current.

    python scripts/sync_blocks.py           # write the blocks
    python scripts/sync_blocks.py --check   # exit 1 if a SKILL.md has no block or an old one

Agents follow SKILL.md and often skip the reference files, so a rule every skill must follow is written into each
SKILL.md itself. Its one source is shared/blocks/<name>.md. In a SKILL.md the block sits between

    <!-- shared:<name> ... -->
    ...
    <!-- /shared:<name> -->

A block goes only to the skills listed for it in BLOCKS (every skill when none are listed). Its first copy goes
just above the heading named for it, else at the end; after that it stays where it is, wherever someone moved it.
A listed block found in a skill it isn't for is taken out. The copies in plugins/brand-ai/skills that
scripts/build-bundle.py generates are skipped: they are rebuilt from their sources after this runs
(scripts/sync-shared.sh runs both).
"""
import json
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
PLUGINS = REPO / "plugins"
BLOCKS = REPO / "shared" / "blocks"
PAGE_EDITS = {"page-studio/page-create", "page-studio/page-edit-content", "page-studio/page-edit-design"}
# name: (the skills that get it as "<plugin>/<skill>", or None for every skill; the heading its first copy goes above)
BLOCKS_FOR = {
    "asking": (PAGE_EDITS | {"page-studio/page-studio", "page-studio/page-audit", "brand-ai/page"},
               "## Ground rules (every run)"),
    "page-must-dos": (PAGE_EDITS, "## 0. Setup check"),
    "ending": (None, None),
}


def start_marker(name):
    return (f"<!-- shared:{name} (from shared/blocks/{name}.md; edit that file and run scripts/sync-shared.sh, "
            "never this copy) -->")


def end_marker(name):
    return f"<!-- /shared:{name} -->"


def sources():
    """Every SKILL.md that is a source, not a bundled copy."""
    manifest = json.loads((PLUGINS / "brand-ai" / "bundle.json").read_text(encoding="utf-8"))
    copies = {PLUGINS / "brand-ai" / "skills" / name / "SKILL.md" for name in manifest}
    return sorted(p for p in PLUGINS.glob("*/skills/*/SKILL.md") if p not in copies)


def block_re(name):
    return re.compile(rf"<!-- shared:{re.escape(name)}\b.*?<!-- /shared:{re.escape(name)} -->\n?", re.S)


def stamped(text, name, body, above=None):
    """The SKILL.md text with the block in place: replaced where it is, else put above the heading `above` (or at
    the end when there is none)."""
    block = f"{start_marker(name)}\n{body.strip()}\n{end_marker(name)}\n"
    pattern = block_re(name)
    if pattern.search(text):
        return pattern.sub(lambda _: block, text, count=1)
    if above and f"\n{above}\n" in text:
        return text.replace(f"\n{above}\n", f"\n{block}\n{above}\n", 1)
    return text.rstrip("\n") + "\n\n" + block


def unstamped(text, name):
    """The SKILL.md text without the block (and the blank line after it)."""
    return re.sub(rf"<!-- shared:{re.escape(name)}\b.*?<!-- /shared:{re.escape(name)} -->\n\n?", "", text, flags=re.S)


def main():
    check = "--check" in sys.argv[1:]
    bodies = {n: (BLOCKS / f"{n}.md").read_text(encoding="utf-8").replace("\r\n", "\n") for n in BLOCKS_FOR}
    stale = []
    for path in sources():
        raw = path.read_bytes()
        crlf = b"\r\n" in raw
        text = raw.decode("utf-8").replace("\r\n", "\n")
        new = text
        skill = f"{path.parent.parent.parent.name}/{path.parent.name}"
        for name, body in bodies.items():
            targets, above = BLOCKS_FOR[name]
            new = stamped(new, name, body, above) if targets is None or skill in targets else unstamped(new, name)
        if new == text:
            continue
        rel = path.relative_to(REPO).as_posix()
        if check:
            stale.append(rel)
        else:
            path.write_bytes((new.replace("\n", "\r\n") if crlf else new).encode("utf-8"))
    if check:
        for rel in stale:
            print(f"shared block missing or old: {rel}")
        return 1 if stale else 0
    return 0


if __name__ == "__main__":
    sys.exit(main())
