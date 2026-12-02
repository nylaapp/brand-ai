# Brand AI demo

A ten to fifteen minute demo of the doors system: three jobs, seven doors, six helpers, one sentence each. The
customer never types a skill name or a file name.

| Job | Door | The customer types |
|---|---|---|
| Anywhere | start | "What can you do?" |
| 1. Make the site match the brand | brand | "Set up my brand from example.com" |
| | theme | "Make the site match our brand" |
| | voice | "Make it sound like us" |
| 2. Improve pages for conversion | page | "Tighten up the homepage" |
| 3. Launch marketing faster | campaign | "Launch our Black Friday sale" |
| Outside the three jobs | blog | "Write a blog post about …" |

Helpers answer direct questions too: "Can we say …?" (fact-check), "What does the homepage look like on mobile?"
(scraper), "What page templates do we have?" (templates), "Is the product page accessible?" (a11y), "Research our
competitors" (competitors), "How did the campaign do?" (analytics). Every phrase each door and helper accepts is in
`plugins/brand-ai/skills/start/references/doors.md`.

## Install for the demo

The doors live only on the `feat/brand-ai-doors` branch: `main` has no `brand-ai` plugin at all, so if brand-ai
installs and its doors show, you are on the branch. Install from PowerShell, once per test folder, scoped to that
folder so your other sessions don't change. No sign-in is needed to install.

1. Check the branch (it must print `feat/brand-ai-doors`; if not, run `git switch feat/brand-ai-doors` in the repo):
   ```
   git -C "C:\Users\juani\OneDrive\Escritorio\Nyla\brand-ai" branch --show-current
   ```
2. Go to the folder you will test in (the demo store here; a development store's folder for live tests):
   ```
   Set-Location "C:\Users\juani\OneDrive\Escritorio\Nyla\brand-ai\demo\demo-store"
   ```
3. Find the Claude Code that ships with the Claude app (or use `claude` if it is installed on its own):
   ```
   $claude = (Get-ChildItem "$env:LOCALAPPDATA\Claude-Data\*\claude-code\*\*\claude.exe" | Sort-Object LastWriteTime -Descending | Select-Object -First 1).FullName
   ```
4. Add the branch's marketplace and install brand-ai, for this folder only. Every skill is inside it, so nothing else
   installs:
   ```
   & $claude plugin marketplace add "C:\Users\juani\OneDrive\Escritorio\Nyla\brand-ai" --scope local
   & $claude plugin install brand-ai@brand-ai --scope local
   ```
5. Check: `& $claude plugin list` shows `brand-ai` at version 0.3.0.
6. In the Claude app's Code tab, start a **new** session in that folder. Typing `/` shows the seven doors under
   `brand-ai`, and `/brand-ai` opens the visual panel. That session is the fresh test.

The install is a copy: after the branch changes, run `& $claude plugin marketplace update brand-ai` and
`& $claude plugin update brand-ai@brand-ai` in the same folder, then start a new session. The folder-scoped settings
land in `.claude/settings.local.json`, which git ignores. Once the branch is on GitHub,
`nylaapp/brand-ai#feat/brand-ai-doors` works as the marketplace source too, including in Cowork.

## Two places to try it

- **The demo store (offline).** `demo/demo-store/` is a fictional candle shop, Lantern Lane, with brand files, a
  preview record, a local theme copy with four templates, a past campaign and a page review. Open a task in that
  folder for everything that only reads: the start menu, "Show me our brand", "What page templates do we have?",
  "Show me the preview" (the link points at a made-up store), writing copy.
- **A development store (live).** Anything that changes a theme, a page or a campaign needs a real Shopify
  development store connected through the Shopify connector or the CLI. Never a client's store.

## The day before

1. Connect the Shopify connector to the development store, or sign in to the Shopify CLI.
2. On the development store, type "Set up my brand from <store address>" and answer the questions. It takes 10 to 20
   minutes (measured), too long to run live. Brand setup also settles the preview theme.
3. Run steps 4 and 5 below once and note the times. The page skills have no measured times yet.
4. Run the demo trigger tests (end of this file).

## The script

| # | Type | What they see | Time |
|---|---|---|---|
| 1 | What can you do? | The three jobs, what is already set up, and the next phrase to type | seconds |
| 2 | Show me our brand | The brand file's quick reference and a link to BRAND.html, the readable copy the client reviews | seconds |
| 3 | Make the site match our brand | A before and after table with contrast results, one yes, then a preview link. Shorter live moment: "Make the buttons our brand colour" | about 4.5 min for colours (measured 12 Nov, dry run); quick change about a minute |
| 4 | Tighten up the homepage | Ranked fixes, each with who owns it. Pick two; they are applied on the preview and checked at desktop and mobile | not timed yet |
| 5 | Launch a Black Friday sale: 25% off sitewide, Friday 27 November to Monday 30 November | A line from the templates helper (a past campaign template found, or none), one plan line, one yes, then the campaign page, bar and hero on the preview, and channel drafts | plan about 3 min (measured 13 Nov); website 4 to 6 min (measured, dry runs) |
| 6 | Show me the preview | The preview link and "Your live store has not changed." | seconds |

**Close by saying it, not running it:** "When you're ready, type **Go live**." No skill ever offers to publish, so the
customer has to know these two words. Nothing in the demo publishes.

**In the demo, one sentence carries every fact** (the offer, the dates), so the door skips its question. In real use
the customer types a short intent ("Launch a campaign") and the door asks for the rest.

**If a sentence goes to the wrong place,** name the door in front of it: `/brand-ai:campaign Launch a Black Friday
sale …`. Note it, and add the phrase to the trigger tests.

## Tests

**The script's tests** (no sign-in, no cost): `python -m unittest discover -s tests/brand_ai`.

**The trigger tests** check that each phrase reaches the right door or helper: 56 cases written by
`scripts/build-door-evals.py`. A door case passes when that door, and no other door, is used; a helper case passes when
that helper is used. They need Claude Code 2.1.269 or later, signed in; every run is a real model call. In a terminal:
```
claude plugin eval plugins/brand-ai --ablation none --tag demo --no-publish          # the demo script
claude plugin eval plugins/brand-ai --ablation none --runs 1 --no-publish            # every case once
```
Add `--tag helpers`, `--tag questions` or `--tag edge` for those groups. If it stops with "auth_failed", run `claude`
in that terminal, sign in when it asks, and run the command again. `--ablation none` runs only the with-plugin arm:
the routing checks are what is scored, and it halves the cost.
