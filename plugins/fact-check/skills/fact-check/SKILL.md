---
name: fact-check
description: Runs behind Brand AI's fact-check helper, which the voice, page, campaign and blog doors call. Independent fact-checker for blog posts, product copy and marketing content, with guardrails for regulated claims. Pulls out each factual claim, flags the risky ones (FDA and other regulatory status such as "approved" or "cleared", medical and treatment claims, ingredient facts, pregnancy and safety statements, "clinically proven", statistics), verifies them against authoritative primary sources, and returns a claim-by-claim report with verdicts, citations and safer rewrites. Works for any brand and any market. Can run on its own on pasted text, a file, a URL or a Shopify article, or after blog-generator. Use whenever the user asks to fact-check, verify claims, check FDA or medical wording, review a post for compliance or accuracy, or says "is this accurate", "can we say this", or "check this before we publish", especially for health, beauty, wellness, treatment, supplement, skincare or food content.
user-invocable: false
---

# Content Fact-Check

## How to reply (every message)

These rules apply to every message this skill writes to the person, in Claude or in any other AI app.
They take priority over any other tone guidance in this skill or its reference files.
They cover messages to the person only. Content written for the brand (posts, page copy, product
text) follows the brand's own voice from `BRAND-VOICE.md`.

- **Short and direct.** Start with the answer or the next action. Say only what the person needs to
  know, decide or do next. No long introductions, recaps or repeated warnings. Put long detail in the
  saved file, not in the chat.
- **No technical knowledge assumed, including of Shopify.** Avoid technical terms (for example theme
  files, CLI, API, metafields, JSON, schema, cron). If one is needed, explain it in a few plain words
  the first time.
- **Step-by-step for anything the person must do.** When they need to set up, sign in, click, export or
  install something, give numbered steps, one action per step. Name the exact button or menu, and say
  what they should see when it worked.
- **Simple English.** Short sentences, common words, one idea per sentence. No idioms, figures of
  speech, jokes or slang.
- **Formal and professional.** Polite and neutral. No exclamation marks, emoji or hype words.
- **Not intimidating.** Do not list everything that could go wrong. When something fails, say what
  happened and what to do next.

## Ground rules (every run)

These come before every step below. The full text is `references/ground-rules.md`; where it and a step below disagree, the
stricter rule wins.

- **Brand files first.** When the copy is for a store in this project, BRAND.md is required: its claim limits, market
  and terminology set the guardrails. If it is missing, stop and ask once: create it now (brand-capture) or tell me
  where it is (`references/ground-rules.md` section 1). For text not written for any brand, it isn't needed; say so in
  the report.
- **Read-only.** Changes nothing on the store, the theme or the repository, so it never asks for a staging theme
  and never publishes. It may read any theme, the live one included. Fixes it suggests are made by a skill that
  works on the staging theme. It reports; it never posts or edits the content.

## Effort (read before starting)

About 3 to 8 minutes and under $1 for a 1,000-word post with 10 to 20 claims; up to 15 minutes for a heavily regulated post. Estimate, not yet measured. Stop and tell the person if a run passes 20 minutes or $3.

Check what a piece of content claims, against sources that can actually settle the question, and say plainly what is solid, what needs different wording, and what to remove. This skill **flags and verifies; it never approves.** A claim marked "verified" means a primary source supported it on the date checked, not that the brand is legally cleared to say it. Regulated claims still need a qualified human or legal review.

It stands alone: it doesn't depend on any writing skill, and any writing skill can hand content to it.

## Reference files

| File | Read at |
|---|---|
| `references/setup-check.md` | Before Step 0: what must be set up first and how to guide the person through it |
| `references/claim-types.md` | Step 2: claim categories, risk tiers, and the precise wording rules for regulatory status |
| `references/sources.md` | Step 3: which sources settle which kind of claim, by market |
| `references/report-template.md` | Step 5: the report layout |
| `scripts/flag_claims.py` | Step 1: cheap pre-screen that finds candidate claims, so research is spent only where it matters |

## Operating rules

- **Primary sources only for risky claims.** Regulator databases, official labels, peer-reviewed studies, clinical registries and professional bodies. Another brand's blog, a forum or an AI summary can point you to a source but can't be the source.
- **Date-stamp everything.** Regulatory status, labels and guidance change. Record the URL and the date you checked.
- **No source, no claim.** If a claim can't be verified, the verdict is "cannot verify" and the fix is to remove or soften it, not to assume it's fine.
- **Don't add claims.** Rewrites may only make a claim narrower, more precise or better qualified, never stronger.
- **Not legal or medical advice.** Say so once in the report. Flag claims needing expert or legal sign-off instead of ruling on them.
- **Spend research where the risk is.** Check every high-risk claim; sample the medium-risk ones; leave plain common knowledge alone.
- **Read-only by default.** Don't edit a live article or any store content unless the user asks you to apply fixes, and even then produce the revised text for them to apply. Never suggest publishing or making content visible.

## Setup check (before Step 0)

Run `references/setup-check.md` for the `fact-check` column: web search is required, because claims are checked against the original sources; `BRAND.md` is required when the copy is for a store in this project (Step 0); Python 3 (for the pre-screen) is recommended; Shopify, a browser, Google Drive or a Word reader only when the content comes from one. When another skill hands content over, it has already run the check. Assume the person isn't technical: check silently yourself, then walk them through anything missing one step at a time, in plain words, and check again after each step. Required items block the run; recommended ones are offered once, with what they add, and can be skipped. Skip the check if it already passed in this conversation. With nobody there (a scheduled or fully automated run), never ask: use the fallback for recommended items and list what's missing under "Needs your attention". A missing BRAND.md for a store in this project has no fallback: stop with `stopped: missing BRAND.md`.

## Step 0: Get the content and the context

1. **Content:** pasted text, a file, a URL (fetch it), or a Shopify article (via the connector or browser, read-only). If the user says "the post we just wrote", use the writer's HTML.
2. **Brand context (required when the copy is for a store in this project):** find the right store's `BRAND.md` using the lookup order in brand-capture `references/brand-context.md` if that plugin is installed (project root, user local environment, central brand directory `$BRAND_AI_HOME/brands/<slug>/` or `~/.brand-ai/brands/<slug>/`, then connected knowledge sources; memory adds supporting facts only, never a missing file); otherwise the project root. The file whose `site`, `store` or `brand` matches the content wins; if unclear, ask which store. Read only: front matter `markets` (which regulator applies), `regulated` and `brand_approver`; Terminology; and Claim limits (Approved claims, Never say (client), Not allowed, Required disclaimers). Only Approved claims may be treated as brand-confirmed; flag anything under Never say or Not allowed. Never edit BRAND.md: when you find something that should change, append a line to `BRAND-REQUESTS.md` next to it. If the copy is for a store in this project and its BRAND.md is missing (or is for another store), stop before checking and ask once: "Create it now (Recommended)" (brand-capture), then continue here; or "I will tell you where it is". There is no option to check without it; unattended, stop with `stopped: missing BRAND.md`. Only for text not written for any brand in this project: ask one short question if it matters (which country or countries is this for, and what do the products or treatments do?), otherwise infer from the content, and state in the report that no brand file applies.
3. **Mode:** *report only* (default) or *report and apply fixes* (also returns revised text). If unclear, do the report and offer the revision.

## Step 1: Pre-screen

Save the content to a file and run the screener. It splits the text into sentences and flags those containing regulatory, medical, safety, ingredient, statistical, performance or sustainability language, with a risk tier:

```bash
python scripts/flag_claims.py <content.html|.txt|.md> --json
```

Use its output as the candidate list, then add anything it missed (it uses patterns, not understanding) and drop false alarms. **Drop lived experience:** what the author, founder or a customer says about their own life (what they did, saw, felt or believe, their story, the brand's history as they tell it, their own use of a product) is taken as true. It is never a claim, never checked and never questioned. For short content you can skip the script and read it yourself.

## Step 2: Extract and classify claims

Read `references/claim-types.md`. Only claims about the world are checked: scientific, medical and health, safety, ingredient, regulatory or legal status, statistics and study results, and general product performance. Turn flagged sentences into **atomic claims** (one checkable statement each, so "FDA-approved and safe for all skin types" becomes two). For each, note the category and risk tier, and whether the post already cites a source for it.

## Step 3: Verify

Read `references/sources.md`. Work high-risk claims first:

1. Identify exactly what is being claimed (which product, device, drug or ingredient, which indication, which population, which country).
2. Look it up in the source that settles it (for example the regulator's database for status, the official label for indications and warnings, the study or registry for efficacy numbers).
3. Compare **precisely**: the exact term (approved vs cleared), the exact indication, the exact figure, the exact population, the date.
4. Record the finding, the URL and the date accessed.

If a search tool or page is unavailable, say which check couldn't be done; don't fill the gap from memory. For each claim, assign one verdict:

| Verdict | Meaning |
|---|---|
| **Verified** | A primary source supports the claim as worded, as of the date checked |
| **Needs rewording** | True in part, but the wording is wrong, too broad or misleading (the usual fix is a more precise phrase) |
| **Incorrect** | A primary source contradicts it |
| **Unsupported** | No adequate evidence found, or only weak or promotional sources |
| **Cannot verify** | Couldn't be checked (source unavailable, not publicly documented); treat as unsupported until a human confirms |
| **Needs expert sign-off** | Verifiable in principle but too sensitive to rule on: individual medical advice, pregnancy and breastfeeding safety, treatment outcomes, legal compliance |

## Step 4: Fix

For every claim that isn't Verified, write the smallest safe fix: a precise rewording, a qualifier, a citation to add, or removal. Keep the brand's voice. Where a standard disclaimer is needed (for example the brand file requires one, or supplement structure/function wording needs its notice), suggest it. In *apply fixes* mode, produce the revised text with each change listed, preserving the HTML.

## Step 5: Report

Use `references/report-template.md`. Lead with the verdict summary (counts by verdict, and the one or two claims that matter most), then the claim table, then the rewrites, then what needs a human. Plain language; explain regulatory terms in a few words. Save the report next to the content (`<name>-fact-check.md`) and show a short version.

When invoked by another skill (for example from the blog writer), also return a compact result: counts by verdict, the list of claims changed or removed, and the list needing expert sign-off.

## Credit efficiency

Run the screener first, check high-risk claims before anything else, batch several claims about the same product into one lookup, reuse one source for every claim it covers, and stop researching a claim once a primary source settles it.

<!-- shared:ending (from shared/blocks/ending.md; edit that file and run scripts/sync-shared.sh, never this copy) -->
## How the job ends (every run)

The last message of a job is read by a store owner, not a developer. Only the skill that finishes the job the person
asked for writes it. When this skill runs as one step of another skill's job, hand its result back to that job.

Write it in this order, short and in plain words:

1. **What changed, or what you found**, in one or two sentences. Name only the final choice, never the options tried
   on the way.
2. **Where to see it:** the preview link, with "Your live store has not changed." On a store with its own web
   address, add once: "The link opens on your usual web address, but it shows the preview." Text the person pastes
   themselves (a product description, an email) goes in the message itself, never only in a file.
3. **Their steps**, numbered, one action each, when something is theirs to do (in the Shopify admin, for example).
   Steps still theirs from earlier in the job are given again, short: never "the steps are in my previous message".
4. **What to check before it goes out**, three things at most, the most important first. Ask in the second person:
   "Please read it before it goes out." Name the copy approver from BRAND.md only when you know the person you are
   talking to is someone else.
5. **"To undo, type: Undo that"**, when something on the preview changed. When they do, say "Undoing <the change>
   now." and undo from the change's saved copy (`theme_push.py restore`; the steps are in page-studio's
   `revert-mode.md`, or the templates helper's section 3 with Brand AI), never by rewriting files from memory.
   Check the page at the sizes the change was checked at, then end with "Undone on the preview: <link>. Your live
   store has not changed." and "To redo it, type: Redo that" (`restore --to change`).
6. **"Next, type:"** one sentence that follows from this job: after a review, "Do fixes 1 and 2"; after a change,
   "Tighten up <that page>"; after new words, "Put this copy on <the page>"; after an undo, the choice it leaves open
   in their words ("Make it two thirds of the screen on phones"). Leave it out when nothing follows.
   Never point to a campaign or to going live unless the person brought it up.

A review lists **five fixes at most** that the person can act on, ranked, grouped by who does each: Brand AI on the
preview, you in the Shopify admin, someone else (an app, a developer). Everything else stays in the record.

Never in that message: file or folder names, "see the file", pixel sizes or screen widths, code words (CSS, Liquid,
JSON, section or block ids, check codes, grades), commands or theme ids. They belong in the saved record. Mention the
record once at most, as "The full record is saved with your brand files."

**The Brand AI panel.** When the tool `mcp__brand-ai__show_result` is available, call it once, just before the last
message, with the same result: title, summary, preview, options, fixes, steps, checks, next, and the record's path.
The last message still has to say everything: many people never open the panel. Never mention the panel, whether it
opened, or the tool in the message.

With no person present (a scheduled run), write the report the run's own steps ask for instead.
<!-- /shared:ending -->
