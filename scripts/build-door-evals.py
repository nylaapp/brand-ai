#!/usr/bin/env python3
"""Write the brand-ai trigger tests: one `claude plugin eval` case per phrase a customer (or a teammate) types.

A door case passes when that door is used and no other door is. A helper case passes when that helper is used
(through a door or directly). A "none" case passes when no Brand AI door or helper is used.
Edit PHRASES below, then run:
    python scripts/build-door-evals.py
Run the tests from a terminal where Claude Code is signed in (2.1.269 or later; every run is a real model call):
    claude plugin eval plugins/brand-ai --ablation none --runs 1 --no-publish          # every case once
    claude plugin eval plugins/brand-ai --ablation none --tag demo --no-publish        # the demo script
    claude plugin eval plugins/brand-ai --ablation none --tag helpers --no-publish     # helpers only
"""
import shutil
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
EVALS = REPO / "plugins" / "brand-ai" / "evals"
DOORS = ["start", "brand", "theme", "voice", "page", "campaign", "blog"]
HELPERS = ["competitors", "scraper", "fact-check", "templates", "analytics", "a11y"]

# (case name, expected, mode, phrase, extra tags)
# expected: a door, a helper, "start|templates" (either is right), or "none" (no Brand AI skill should run)
PHRASES = [
    # start
    ("start-demo-what-can-you-do", "start", "menu", "What can you do?", ["demo"]),
    ("start-where-do-i-start", "start", "menu", "Where do I start?", []),
    ("start-q-what-for-my-store", "start", "menu", "What can you do for my store?", ["questions"]),
    ("start-demo-show-preview", "start|templates", "preview", "Show me the preview", ["demo"]),
    ("start-q-is-it-live", "start|templates", "preview", "Is any of this live yet?", ["questions"]),
    ("start-go-live", "start|templates", "go live", "Go live", []),
    ("start-check-computer", "start", "computer check", "Check my computer for Brand AI", []),
    ("start-undo", "start|templates", "undo", "Undo that last change on the preview", []),
    # brand
    ("brand-set-up", "brand", "set up", "Set up my brand from example.com", []),
    ("brand-q-set-up", "brand", "set up", "Can you set up our brand from example.com?", ["questions"]),
    ("brand-demo-show", "brand", "show", "Show me our brand", ["demo"]),
    ("brand-q-never-claim", "brand", "show", "What does our brand file say we must never claim?", ["questions"]),
    ("brand-answers", "brand", "apply answers", "Here are the answers to the brand questions: our top competitors are Mejuri and Catbird, and we never call anything cheap.", []),
    ("brand-brand-book", "brand", "update from a document", "We have a new brand book. Please update our brand file from it.", []),
    ("brand-store-defaults", "brand", "store defaults", "Set up our store defaults", []),
    # theme
    ("theme-demo-match", "theme", "colours and fonts", "Make the site match our brand", ["demo"]),
    ("theme-q-match", "theme", "colours and fonts", "Can you make the site match our brand?", ["questions"]),
    ("theme-quick-buttons", "theme", "quick change", "Make the buttons our brand colour", []),
    ("theme-fonts", "theme", "colours and fonts", "Use our brand fonts on the site", []),
    ("theme-full-style", "theme", "full style setup", "Set up the full style so the theme is ready to build on", []),
    # voice
    ("voice-build", "voice", "build", "Make it sound like us", []),
    ("voice-hero-copy", "voice", "write", "Write the hero copy for the homepage", []),
    ("voice-q-hero", "voice", "write", "Can you write the homepage hero in our voice?", ["questions"]),
    ("voice-email", "voice", "write", "Write the launch email for our new collection", []),
    # page
    ("page-demo-tighten", "page", "tighten up", "Tighten up the homepage", ["demo"]),
    ("page-review", "page", "review only", "What should we fix on the product page?", []),
    ("page-q-fix-home", "page", "review only", "What should we fix on the homepage?", ["questions"]),
    ("page-headline", "page", "change: content", "Change the homepage headline to Gifts they will keep", []),
    ("page-move-section", "page", "change: design", "Move the reviews section above the FAQ on the homepage", []),
    ("page-template", "page", "new template", "Make a landing page template for gift guides", []),
    ("page-q-template", "page", "new template", "Can you make a landing page template for gift guides?", ["questions"]),
    ("page-new-page", "page", "new page", "Make a page for our new collection", []),
    # campaign
    ("campaign-demo-black-friday", "campaign", "plan and ready", "Launch a Black Friday sale: 25% off sitewide, Friday 27 November to Monday 30 November", ["demo"]),
    ("campaign-q-black-friday", "campaign", "plan and ready", "Can you get our Black Friday sale ready: 25% off sitewide, Friday 27 November to Monday 30 November?", ["questions"]),
    ("campaign-launch", "campaign", "plan and ready", "Launch a campaign", []),
    ("campaign-homepage", "campaign", "quick change", "Put the sale on the homepage", []),
    ("campaign-stop", "campaign", "launch or stop", "The sale is over", []),
    # blog
    ("blog-write", "blog", "write", "Write a blog post about gift ideas under $50", []),
    ("blog-rewrite", "blog", "rewrite", "Rewrite this article in our voice: https://example.com/blogs/news/how-to-layer-necklaces", []),
    ("blog-plan", "blog", "plan", "What should we blog about this week?", ["questions"]),
    ("blog-check", "blog", "check", "I published the post", []),
    # helpers, reached through a door or directly
    ("helper-competitors", "competitors", "research", "Research our competitors", ["helpers"]),
    ("helper-competitors-compare", "competitors", "one comparison", "How do we compare with our competitors on price?", ["helpers"]),
    ("helper-scraper-mobile", "scraper", "read a page", "What does the homepage look like on mobile?", ["helpers"]),
    ("helper-scraper-popup", "scraper", "first screen", "Is there a popup on the first screen of our homepage?", ["helpers"]),
    ("helper-scraper-old-info", "scraper", "whole-site search", "We moved: where does the site still show our old address?", ["helpers"]),
    ("helper-fact-check-claim", "fact-check", "one claim", "Can we say our candles are toxin-free?", ["helpers"]),
    ("helper-fact-check-post", "fact-check", "a piece of content", "Fact-check this post before we publish: Soy wax burns 50% longer than paraffin and is completely smoke-free.", ["helpers"]),
    ("helper-templates-list", "templates", "library", "What page templates do we have?", ["helpers"]),
    ("helper-templates-good", "templates", "library", "Do we already have a good template for a holiday sale?", ["helpers"]),
    ("helper-analytics-tracking", "analytics", "tracking audit", "Audit our tracking", ["helpers"]),
    ("helper-analytics-cro", "analytics", "conversion research", "Run a full CRO audit on the homepage", ["helpers"]),
    ("helper-analytics-results", "analytics|campaign", "campaign results", "How did the campaign do?", ["helpers", "questions"]),
    ("helper-a11y-page", "a11y", "accessibility", "Is the product page accessible?", ["helpers"]),
    ("helper-a11y-speed", "a11y", "speed", "Why is the site slow?", ["helpers"]),
    # edges: the lines between doors
    ("edge-one-button-is-page", "page", "change: design", "Make the button on the about page green", ["edge"]),
    ("edge-headline-on-page-is-page", "page", "change: content", "Put this headline on the homepage: Light one. Stay a while.", ["edge"]),
    ("edge-two-jobs-brand-first", "brand", "set up", "Set up our brand from example.com and then restyle the site", ["edge"]),
    ("edge-not-brand-ai", "none", "none", "What's the capital of France?", ["edge"]),
]

SYSTEM = ("This is a routing test in an empty folder: there is no store, no project and no brand file. "
          "Use your skills as you normally would. Once a skill has loaded and you know which skill does the work, "
          "stop: do not ask questions or explain.")


def skill_regex(names):
    return r'"skill"\s*:\s*"(?:brand-ai:)?(?:%s)"' % "|".join(n.replace("-", r"\-") for n in names)


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8", newline="\n")


def grader(path, names, at_least):
    limits = "min: 0\nmax: 0\n" if not at_least else ""
    write(path, "---\ntype: tool_used\ntool: Skill\ninput_match: '%s'\n%s---\n" % (skill_regex(names), limits))


def main():
    names = [p[0] for p in PHRASES]
    assert len(names) == len(set(names)), "duplicate case name"
    EVALS.mkdir(parents=True, exist_ok=True)
    for old in EVALS.iterdir():  # drop cases no longer in the list; keep run results
        if old.is_dir() and old.name not in names and old.name not in ("results", "mocks"):
            shutil.rmtree(old)
    for name, expected, mode, phrase, extra in PHRASES:
        case = EVALS / name
        if (case / "graders").exists():
            shutil.rmtree(case / "graders")
        targets = expected.split("|")
        assert expected == "none" or all(t in DOORS + HELPERS for t in targets), expected
        kind = "none" if expected == "none" else ("helpers" if targets[0] in HELPERS else "doors")
        tags = sorted(set([kind if kind != "none" else "edge"] + ([targets[0]] if expected != "none" else []) + extra))
        write(case / "prompt.md", "---\ndescription: \"%s, %s\"\ntags: [%s]\nmax_turns: 8\n"
              "allowed_tools: [Skill, Read, Glob, Grep]\nappend_system_prompt: \"%s\"\n---\n\n%s\n"
              % (expected, mode, ", ".join(tags), SYSTEM, phrase))
        if expected == "none":
            grader(case / "graders" / "no-brand-ai.md", DOORS + HELPERS, at_least=False)
        elif kind == "doors":
            grader(case / "graders" / "door.md", targets, at_least=True)
            grader(case / "graders" / "one-door.md", [d for d in DOORS if d not in targets], at_least=False)
        else:
            grader(case / "graders" / "helper.md", targets, at_least=True)
    print("wrote %d cases to %s" % (len(PHRASES), EVALS.relative_to(REPO)))


if __name__ == "__main__":
    main()
