# Brand AI demo

A ten to fifteen minute demo of the consolidated workflow: three jobs, seven doors, one sentence each. The customer
never types a skill name or a file name.

| Job | Door | The customer types |
|---|---|---|
| Anywhere | start | "What can you do?" |
| 1. Make the site match the brand | brand | "Set up my brand from example.com" |
| | theme | "Make the site match our brand" |
| | voice | "Make it sound like us" |
| 2. Improve pages for conversion | page | "Tighten up the homepage" |
| 3. Launch marketing faster | campaign | "Launch our Black Friday sale" |
| Outside the three jobs | blog | "Write a blog post about …" |

The full list of phrases each door accepts is in `plugins/brand-ai/skills/start/references/doors.md`.

## Install for the demo

The doors live on the `feat/brand-ai-doors` branch, so add the marketplace pinned to that branch. One install brings
every skill the doors use.

**Claude Code**, in a task:
```
/plugin marketplace add nylaapp/brand-ai#feat/brand-ai-doors
/plugin install brand-ai@brand-ai
```
Or, from a local checkout of the branch: `/plugin marketplace add ./brand-ai` (the folder that holds
`.claude-plugin/marketplace.json`).

**If the Brand AI marketplace is already added from `main`,** remove it first: `/plugin marketplace remove brand-ai`.
Removing a marketplace uninstalls every plugin installed from it, so do this on a demo machine or profile, not on a
working one.

**Claude Cowork:** in Customize > Plugins > Add marketplace, enter `nylaapp/brand-ai#feat/brand-ai-doors`. The branch
suffix is documented for Claude Code; it has not been tried in Cowork yet. If Cowork refuses it, run the demo in
Claude Code.

After installing, start a new task so the doors load. Typing `/` should show the seven doors under `brand-ai`; the
skills behind them are hidden from that menu and still run when a door calls them.

## The day before

1. Connect the Shopify connector to the demo store, or sign in to the Shopify CLI.
2. In the demo store's project folder, type "Set up my brand from <store address>" and answer the questions. It takes
   10 to 20 minutes (measured), too long to run live. Have the brand book with its font files, three competitors and
   two or three inspiration brands ready. Brand setup also settles the preview theme.
3. Run steps 4 and 5 below once on the demo store and note the times. The page skills have no measured times yet.
4. Run the trigger tests for the demo phrases (see the end of this file).

## The script

| # | Type | What they see | Time |
|---|---|---|---|
| 1 | What can you do? | The three jobs, what is already set up (brand file done), and the next phrase to type | seconds |
| 2 | Show me our brand | The brand file's quick reference and a link to BRAND.html, the readable copy the client reviews | seconds |
| 3 | Make the site match our brand | A before and after table with contrast results, one yes, then a preview link. Shorter live moment: "Make the buttons our brand colour" | about 4.5 min for colours (measured 12 Nov, dry run); quick change about a minute |
| 4 | Tighten up the homepage | Ranked fixes, each with who owns it. Pick two; they are applied on the preview and checked at desktop and mobile | not timed yet |
| 5 | Launch a Black Friday sale: 25% off sitewide, Friday 27 November to Monday 30 November | One plan line (name, type, exact dates and time zone, channels), one yes, then the campaign page, bar and hero on the preview, and email, SMS and ad drafts | plan about 3 min (measured 13 Nov); website 4 to 6 min (measured, dry runs) |
| 6 | Show me the preview | The preview link and "Your live store has not changed." | seconds |

**Close by saying it, not running it:** "When you're ready, type **Go live**." No skill ever offers to publish, so the
customer has to know these two words. Nothing in the demo publishes.

**In the demo, one sentence carries every fact** (the offer, the dates), so the door skips its question. In real use
the customer types a short intent ("Launch a campaign") and the door asks for the rest.

**If a sentence goes to the wrong place,** name the door in front of it: `/brand-ai:campaign Launch a Black Friday
sale …`. Note it, and add the phrase to the trigger tests.

## Trigger tests

Every phrase in `doors.md` has a test that passes when the right door, and only that door, is used. The phrases are
listed in `scripts/build-door-evals.py`; run it after changing them, to rewrite `plugins/brand-ai/evals/`.

Needs Claude Code 2.1.269 or later. Every run is a real model call and counts against usage.
```
claude plugin eval plugins/brand-ai --ablation none --tag demo --runs 3     # the six demo phrases
claude plugin eval plugins/brand-ai --ablation none --runs 1                # all 31 phrases, once each
```
`--ablation none` runs only the with-plugin arm: the door checks are what is scored, and it halves the cost.
