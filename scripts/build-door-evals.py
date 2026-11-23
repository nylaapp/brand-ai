#!/usr/bin/env python3
"""Write the brand-ai trigger tests: one `claude plugin eval` case per phrase a customer types.

Each case passes when the expected door (a brand-ai skill) is invoked and no other door is.
Edit PHRASES below, then run:
    python scripts/build-door-evals.py
Run the tests (Claude Code 2.1.269 or later; every run is a real model call and counts against usage):
    claude plugin eval plugins/brand-ai --ablation none --runs 1            # all phrases, one run each
    claude plugin eval plugins/brand-ai --ablation none --tag demo          # only the demo script
"""
import pathlib, shutil

REPO = pathlib.Path(__file__).resolve().parent.parent
EVALS = REPO / "plugins" / "brand-ai" / "evals"
DOORS = ["start", "brand", "theme", "voice", "page", "campaign", "blog"]

# (case name, door, mode, phrase, in the demo script?)
PHRASES = [
    ("start-demo-what-can-you-do", "start", "menu", "What can you do?", True),
    ("start-where-do-i-start", "start", "menu", "Where do I start?", False),
    ("start-demo-show-preview", "start", "preview", "Show me the preview", True),
    ("start-go-live", "start", "go live", "Go live", False),
    ("brand-set-up", "brand", "set up", "Set up my brand from example.com", False),
    ("brand-demo-show", "brand", "show", "Show me our brand", True),
    ("brand-answers", "brand", "apply answers", "Here are the answers to the brand questions: our top competitors are Mejuri and Catbird, and we never call anything cheap.", False),
    ("brand-competitors", "brand", "competitors", "Research our competitors", False),
    ("brand-brand-book", "brand", "update from a document", "We have a new brand book. Please update our brand file from it.", False),
    ("theme-demo-match", "theme", "colours and fonts", "Make the site match our brand", True),
    ("theme-quick-buttons", "theme", "quick change", "Make the buttons our brand colour", False),
    ("theme-fonts", "theme", "colours and fonts", "Use our brand fonts on the site", False),
    ("theme-full-style", "theme", "full style setup", "Set up the full style so the theme is ready to build on", False),
    ("voice-build", "voice", "build", "Make it sound like us", False),
    ("voice-hero-copy", "voice", "write", "Write the hero copy for the homepage", False),
    ("voice-email", "voice", "write", "Write the launch email for our new collection", False),
    ("page-demo-tighten", "page", "tighten up", "Tighten up the homepage", True),
    ("page-review", "page", "review only", "What should we fix on the product page?", False),
    ("page-headline", "page", "change: content", "Change the homepage headline to Gifts they will keep", False),
    ("page-move-section", "page", "change: design", "Move the reviews section above the FAQ on the homepage", False),
    ("page-template", "page", "new template", "Make a landing page template for gift guides", False),
    ("page-new-page", "page", "new page", "Make a page for our new collection", False),
    ("campaign-demo-black-friday", "campaign", "plan and ready", "Launch a Black Friday sale: 25% off sitewide, Friday 27 November to Monday 30 November", True),
    ("campaign-launch", "campaign", "plan and ready", "Launch a campaign", False),
    ("campaign-homepage", "campaign", "quick change", "Put the sale on the homepage", False),
    ("campaign-stop", "campaign", "launch or stop", "The sale is over", False),
    ("campaign-results", "campaign", "results", "How did the campaign do?", False),
    ("blog-write", "blog", "write", "Write a blog post about gift ideas under $50", False),
    ("blog-rewrite", "blog", "rewrite", "Rewrite this article in our voice: https://example.com/blogs/news/how-to-layer-necklaces", False),
    ("blog-plan", "blog", "plan", "What should we blog about this week?", False),
    ("blog-check", "blog", "check", "I published the post", False),
]

SYSTEM = ("This is a routing test in an empty folder: there is no store, no project and no brand file. "
          "Use your skills as you normally would. Once a skill has loaded and you know which skill does the work, "
          "stop: do not ask questions or explain.")


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8", newline="\n")


def main():
    names = {p[0] for p in PHRASES}
    assert len(names) == len(PHRASES), "duplicate case name"
    EVALS.mkdir(parents=True, exist_ok=True)
    for old in EVALS.iterdir():  # drop cases no longer in the list; keep run results
        if old.is_dir() and old.name not in names and old.name not in ("results", "mocks"):
            shutil.rmtree(old)
    for name, door, mode, phrase, demo in PHRASES:
        assert door in DOORS, door
        tags = ["doors", door] + (["demo"] if demo else [])
        others = "|".join(d for d in DOORS if d != door)
        write(EVALS / name / "prompt.md", f"""---
description: "{door} door, {mode}"
tags: [{", ".join(tags)}]
max_turns: 8
allowed_tools: [Skill, Read, Glob, Grep]
append_system_prompt: "{SYSTEM}"
---

{phrase}
""")
        write(EVALS / name / "graders" / "door.md", f"""---
type: tool_used
tool: Skill
input_match: '"skill"\\s*:\\s*"(?:brand-ai:)?{door}"'
---
""")
        write(EVALS / name / "graders" / "one-door.md", f"""---
type: tool_used
tool: Skill
input_match: '"skill"\\s*:\\s*"(?:brand-ai:)?(?:{others})"'
min: 0
max: 0
---
""")
    print(f"wrote {len(PHRASES)} cases to {EVALS.relative_to(REPO)}")


if __name__ == "__main__":
    main()
