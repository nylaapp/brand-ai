---
name: theme-audit
description: "Runs behind Brand AI's a11y helper, which the theme and page doors call. Audit a Shopify theme's pages with the full Lighthouse suite from the command line (speed and performance, accessibility, best practices and SEO, mobile and desktop, several runs, with the HTML reports saved), plus Shopify's Theme Inspector (how long the theme's Liquid code takes on the server) and Shopify's own Theme Check on the theme code, and present the result as a plain-language readout (headline, scorecard, fix these first) the way the CRO audit does; name who owns every problem (this theme, an app, store content or Shopify); propose minimal fixes for what the theme owns; and after approval apply them on the staging theme, prove nothing visible changed, and re-score. Accessibility is fixed to 1.00; speed is measured as a median of several runs with real-visitor data where it exists, with no 100 target. Use whenever the user says \"run Lighthouse\", \"score this page\", \"audit the theme\", \"theme check\", \"why is the site slow\", \"page speed\", \"performance score\", \"Core Web Vitals\", \"LCP\", \"CLS\", \"best practices\", \"accessibility audit\", \"check accessibility on the product page\", \"get this to 100%\", \"fix the a11y score\", or asks to improve any Lighthouse score on a page template, even if they don't say Lighthouse. Can run one lane alone (for example accessibility only), and can run read-only on a live page with no fixes. Never removes apps, changes words or moves layout; works only on the store's staging theme (settled once and remembered, or created as \"<live theme name> staging\") and never edits the live theme. Not for content and page-type gaps (page-studio's page-audit), conversion audits (cro-audit) or deep blog SEO (seo-audit)."
user-invocable: false
---

# Theme audit (Lighthouse, Theme Check, classify, fix, re-score)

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

- **Brand files: not required.** Read this store's design.md when present, to recognise intended visuals.
- **Audit mode is read-only** and may read any theme, the live one included.
- **Staging only.** Every change goes to the store's staging theme (an unpublished theme whose name contains
  "staging"), and to the `staging` branch when the theme is in a git repository. If none is remembered, settle
  it before the first change, offering to create "<live theme name> staging" (`references/theme-target.md` sections 3
  and 4). Never edit, push to or commit for the live theme. This applies to fix mode.
- **Live only when the person asks.** Never suggest, offer or schedule publishing. Only when the person asks in
  their own words in this chat, run the go-live gate (`references/ground-rules.md` section 3; `references/theme-target.md` section 7):
  checks first, then two confirmations, the second typed. End every change with the preview link and "Your live
  store has not changed."

## Two modes

- **Audit only (read-only).** The person wants scores and findings ("audit the homepage", "why is the
  site slow"). Nothing is edited or pushed, so **no staging theme is needed yet**: run the lanes against
  the live page and the live theme, which only reads. End with the readout and offer the fixes.
- **Audit and fix.** The person wants the problems fixed ("get this to 100%", "fix the speed
  issues"), or says yes to the offer after an audit. Settle the staging theme (below), then go through
  every step.

Say which mode this is in one line. When unclear, start in audit-only mode.

## Effort (read before starting)

About 30 to 60 minutes per page template for all lanes, mostly waiting on Lighthouse runs (speed
needs several runs per form factor). Accessibility alone is about 15 to 40 minutes. Estimates, not
yet measured. Stop and tell the person if a pass passes 2 hours.

**Goal: better scores and a healthier theme without moving anything a visitor or the store owner
can see.** The owner judges "did anything change" by eye, so this is a trust contract: why each
rule below exists is to keep that trust.

If the project has its own instructions file (for example `AGENTS.md` or `CLAUDE.md`) with safety
rules or invariants, read it first and follow it; it outranks this skill.

**Setup check first.** Before anything else, run `references/setup-check.md` for the `theme-audit`
column: a browser, the page address, Node.js, the Shopify CLI signed in to the store, Google
Chrome, Lighthouse and a folder for the theme copy. Assume the person isn't technical: check
silently yourself, then walk them through anything missing one step at a time, in plain words, and
re-check after each step. Skip it if it already passed in this conversation. Nothing else starts
until every required item passes.

**Theme first (audit and fix mode; in audit-only mode, wait until the person asks for fixes).** Before step 1, settle which theme this run is for, following
`references/theme-target.md`: use the staging theme the person already chose in this conversation
or recorded in `THEME-TARGET.md` and say so in one line, or settle one (section 3): pick an existing
staging theme or create "<live theme name> staging" on a yes, never the live theme (the project's
theme config may default to the live theme, so don't use that default), and remember the answer for
every other skill. When the theme is in a git repository, settle the `staging` branch too (section
4). Don't ask again unless the person names a different theme. The local dev server previews the
working copy; the staging theme's preview address is where speed is measured; the staging theme is
where approved fixes are pushed in step 8.

## The lanes

| Lane | Measured on | Target | Guide |
|---|---|---|---|
| Accessibility | Lighthouse, full suite | 1.00 on every page, both form factors | `references/accessibility.md`, `references/contrast.md` |
| Speed (performance) | Lighthouse, full suite, median of 3 to 5 runs; real-visitor data from the live site | every theme-owned cost fixed or explained; no 100 target | `references/performance.md` |
| Best practices | Lighthouse, full suite | every theme-owned finding fixed | `references/best-practices-seo.md` |
| SEO (quick check) | Lighthouse, full suite; crawlability on live | every theme-owned finding fixed; deeper SEO goes to `seo-audit` | `references/best-practices-seo.md` |
| Server speed (Theme Inspector) | `shopify theme profile`, one page, 3 runs | the slowest theme files named; nothing to fix blindly | `references/liquid-profile.md` |
| Theme Check | the theme copy, whole theme, once | nothing broken in pages in scope; never a new offense | `references/theme-check.md` |

"Lighthouse, full suite" means every category in every run, on phone and desktop, saved as JSON for
the numbers and HTML for the person. Lighthouse 13 has four main scores (performance,
accessibility, best practices, SEO); version 13.6 adds a fifth, **agentic browsing** (can AI
assistants read and use the site: a clean accessibility tree, a valid `llms.txt`, WebMCP), which Google
marks as still under development. Report it as an extra row, never in the headline, and with that
caveat. Lighthouse no longer has a progressive-web-app score. Read the category list from the report
rather than assuming it; the summary does.

**Scope.** Run every lane unless the person asked for fewer ("accessibility audit", "just the
speed", "only theme check"): then run only those, and say in one line which lanes run. In fix mode,
Theme Check always runs as the safety net (section 0), even when its findings aren't in scope. A
lane that can't run (for example the Theme Inspector when the Shopify CLI isn't signed in to the
store, or Theme Check when there is no theme copy yet) is marked "not run" with the reason, never
skipped silently.

## 0. Non-negotiables

- **Desktop and mobile, always.** Every check of how something looks (a page, section, draft, style or screenshot) is done at both desktop (1440x900) and mobile (375x812), never one alone. Name the viewport beside each visual result. If one can't be loaded, mark that check "Can't tell" and say so; never assume one view from the other.
- **Nothing a visitor can see changes.** Accessibility, best-practices and SEO fixes are additive: an
  `aria-*` attribute, a `role`, a visually-hidden label, a guard around a blank or broken dynamic
  value, a missing `<head>` tag, or a minimum contrast nudge. Speed fixes may change *how* the page
  loads (which image loads first, when a theme script runs, image sizes offered), never what the
  loaded page looks like; `references/performance.md` section 4 is the proof. Never move, resize,
  reword or restyle. If a real fix needs a visible change, stop and ask; don't reinterpret "no
  changes" to permit it.
- **Never remove, turn off or reconfigure an app**, app embed or app block, and never edit store
  content (products, pages, images, descriptions). Report their cost and owner; the store owner
  decides.
- **Push only to the staging theme, never the live theme.** Pushing means that theme by id.
  `--allow-live` is never used, and neither is `--publish`. Never suggest publishing. The staging
  theme goes live only when the person asks in their own words, through the go-live gate
  (`references/theme-target.md` sections 6 and 7).
- **Don't edit shared, vendor or base theme files** (global stylesheets, the theme's core scripts,
  shared colour-scheme tokens). If it's unavoidable, keep the edit minimal, mark it with a comment
  saying what and why, and log it.
- **Theme Check may only get better.** Take a clean baseline first (`references/theme-check.md`);
  don't trust a remembered number. After every edit, `new_offenses` must be empty.
  `--auto-correct` is never used.
- **Verify every fix on the rendered page**, never from the code alone. Reading
  `document.querySelector(...).getAttribute('role')` on the running page is verification; "I added
  the role" is not.
- **Report speed as a median with its spread**, never a single run, and never call a change real
  when it's inside the run-to-run spread.
- **Reading the live site is fine; changing it is not.** Field data and the live reference runs only
  read.
- Never enter credentials or 2FA codes in a browser, and never ask for an API key in chat. The person
  signs in themselves.

## 1. Resolve a real 200 URL per template

Lighthouse won't audit non-200 responses. For each page template:

1. Look for a Shopify Page that uses the template (read-only GraphQL): `query { pages(first: 50) { nodes { handle title templateSuffix } } }`, and paginate past 50 so no page is missed.
2. Confirm it is published: `query { page(id: "gid://shopify/Page/...") { handle templateSuffix isPublished } }`. `isPublished: false` is why it returns 404.
3. If it is unpublished, never publish it to get a 200: making a page visible is a live change (`references/ground-rules.md` section 3). Use another published page with the same template if there is one; otherwise mark that template "not run: its only page is hidden" and say so in the summary. Only if the person asks in their own words to make the page visible, follow "Store content" in that section (one confirmation).
4. If no Page exists at all, stop and tell the person (it's a content decision).
5. Confirm the status: `curl -s -o /dev/null -w "%{http_code}" "http://127.0.0.1:9292/pages/<handle>"`. Product, collection and home templates use their normal routes (pick a real, published product or collection).

## 2. Theme Check baseline (whole theme, once)

Pull the staging theme into the working folder if it isn't there yet, then run Theme Check and its
summary (`references/theme-check.md` section 1). Keep the baseline file: every later comparison
uses it. Audit-only mode with no theme copy: pulling the live theme to a scratch folder is a read, so
it is allowed for this check only (`shopify theme pull --theme <live id> --path <scratch>`, never
with `--live` as a push target); say so in one line.

## 3. Baseline: Lighthouse full suite, Theme Inspector, real-visitor data

Save every report in the session's scratch folder (`<scratch>` below); `<skill>` is this skill's
own folder. `npx lighthouse` installs itself on first use.

### 3a. Lighthouse, full suite, on the live page (read-only; this is what visitors get)

Every run covers all four categories and saves both formats. Three runs per form factor, one after
another, nothing else heavy running on the computer; five when the speed spread is wider than 10
points. The HTML report is for the person to open; the JSON is for the numbers.

```bash
for i in 1 2 3; do
  npx lighthouse "<live url>" --output=json --output=html --output-path=<scratch>/home-mobile-$i \
    --chrome-flags="--headless=new" --quiet
  npx lighthouse "<live url>" --preset=desktop --output=json --output=html --output-path=<scratch>/home-desktop-$i \
    --chrome-flags="--headless=new" --quiet
done
node <skill>/scripts/lh_summary.mjs <scratch>/home-mobile-*.report.json > <scratch>/home-mobile.summary.json
node <skill>/scripts/lh_summary.mjs <scratch>/home-desktop-*.report.json > <scratch>/home-desktop.summary.json
```

(If a Lighthouse version writes `home-mobile-1.json` instead of `.report.json`, use that name.) The
summary gives median scores for all four categories, the speed spread, core speed metrics, the
main-content element, cost per outside company, and every failing audit with its elements.

A store with a password page can't be scored this way; say so, run on the local dev server instead,
and label every speed number "local, for before-and-after comparison only".

### 3b. Fix mode only: checking fixes on the working copy

Accessibility, best practices and SEO don't move between runs, so after edits one run per form
factor on the local dev server is enough (`shopify theme dev`, usually `http://127.0.0.1:9292`, not
the preview domain, which injects Shopify's preview-bar iframe):

```bash
npx lighthouse "<local url>" --output=json --output-path=<scratch>/lab-<handle>-mobile-1.json \
  --only-categories=accessibility,best-practices,seo --chrome-flags="--headless=new" --quiet
npx lighthouse "<local url>" --output=json --output-path=<scratch>/lab-<handle>-desktop-1.json \
  --only-categories=accessibility,best-practices,seo --preset=desktop --chrome-flags="--headless=new" --quiet
```

Speed after a fix is measured on the staging theme's preview address with several runs
(`references/performance.md` section 1b), never on the dev server.

### 3c. Theme Inspector: how long the theme's own code takes on the server

Shopify's Theme Inspector shows where the server spends time running the theme's Liquid code. The
command line version, `shopify theme profile`, needs the Shopify CLI signed in to the store with
theme access (setup check rows E and F). It only reads. Always name the theme by id, never rely on
the default. Follow `references/liquid-profile.md`: three profiles of the page, summarised with
`scripts/liquid_profile_summary.mjs`. If the CLI isn't signed in to the store, mark this lane "not
run" and say what is needed.

### 3d. Real-visitor data (live page, read-only)

`references/performance.md` section 1a.

## 4. Classify every finding

Each finding goes in exactly one bucket, with a reason, using its lane's guide:

- **Fix**: the theme owns it and a safe fix exists in the guide's table.
- **Skip, with evidence**: owned by an app, store content, Shopify, or outside the theme. Name the
  owner and, for speed, the measured cost.
- **Ask**: the only real fix changes something visible, touches a vendor file, or needs a store
  write.

## 5. Present the plan and WAIT for approval

Show a table: page, lane, finding, element or file, bucket (fix, skip or ask), exact edit (file,
before to after), and reason. List skipped items with their evidence and owner, largest speed cost
first. Make no edits until the person says go. If the chosen theme is the live theme, stop: settle
the staging theme instead (`references/theme-target.md` section 3).

## 6. Apply fixes, verify each on the page

Apply each approved edit in the working copy and read back the running page (attribute values,
computed colours, `loading` and `fetchpriority`, image sizes offered). After each edit, run Theme
Check and compare it with the baseline (`references/theme-check.md` section 3). For speed fixes,
run the visual and working-page proof in `references/performance.md` section 4.

## 7. Re-run and confirm

- Accessibility: repeat 3a. Every page and form factor must score `1.0`; if not, return to step 4
  for what remains. Then prove nothing moved (`references/accessibility.md` section 3).
- Best practices and SEO: repeat 3a. Every finding marked "fix" must be gone.
- Speed: the after numbers come from the staging theme's preview address, so they need the push in step 8.
  On the local dev server, only check that each fix is in place.
- Server speed: re-run the Theme Inspector (`references/liquid-profile.md`) on the staging theme after the push.
- Theme Check: `new_offenses` empty; `fixed_offenses` matches the plan.

## 8. Push, verify, re-check deployed (only after the person approves pushing)

1. Theme Check matches the plan against the baseline (no new offenses).
2. Re-read the staging theme's role: if it is live, stop (never push to it) and settle a new staging
   theme (`references/theme-target.md` section 3). Then `shopify theme push --theme <staging theme id>
   --only <exact touched files>`, never with `--allow-live`. Never a bare push: the branch may carry
   unrelated work in progress. When the theme is in a git repository, bring the `staging` branch up to
   date with the live branch first, commit only the touched files on `staging`, and push only
   `staging` (`references/theme-target.md` section 4).
3. `shopify theme pull` the same files to a scratch folder and `diff` them: they must be
   byte-identical to local. That is the proof, not the CLI's "success" message.
4. Speed: repeat `references/performance.md` section 1b on the staging theme's preview address, same runs,
   and compare medians (section 5 there).
5. Accessibility, best practices and SEO on the deployed preview: say plainly that this is the
   Lighthouse command-line tool, not the Chrome extension. Expect lower scores than local (the
   preview bar, outside scripts). Don't reopen step 4 to chase the gap, but confirm every new finding
   lands in a skip bucket with evidence rather than assuming it's outside noise.

## 9. Report and log

Write the plain-language readout in chat and at the top of `THEME-AUDIT.md` as **Read this first**,
following `references/readout.md` (headline, scorecard, fix these first, quick wins, what isn't the
theme's to fix, what I couldn't check). Put the full record in the rest of `THEME-AUDIT.md`,
following `references/report-template.md`, and give the person the HTML reports' folder. Write "not
run" for anything not run. The readout is what the person reads; never paste the file. In fix mode,
end with the hand-over line (`references/theme-target.md` section 6): "Done on the preview (your staging theme, <name>). Preview: <link>. Your live store has not changed." Say nothing about publishing unless
the person asks.

## Checklist

- [ ] Setup check passed (or already passed this conversation); anything missing was explained and fixed step by step
- [ ] Mode stated (audit only, or audit and fix); in fix mode the staging theme settled once (remembered or created), never the live theme
- [ ] Lanes in scope stated in one line
- [ ] Real, published, 200 URL for every page
- [ ] Theme Check baseline taken from a clean run
- [ ] Lighthouse full suite (every category in the report) on phone and desktop, 3 to 5 runs each, JSON and HTML saved; median and spread
- [ ] Theme Inspector profiled 3 times (or marked "not run" with the reason)
- [ ] Real-visitor data read (or "not enough data yet")
- [ ] Every finding classified fix, skip or ask, with a reason and an owner
- [ ] Plan approved before any edit
- [ ] No app, app embed or store content changed
- [ ] Every fix verified on the rendered page; speed fixes passed the visual and working-page proof
- [ ] Contrast verified on the live composited page
- [ ] Theme Check: no new offenses after every edit
- [ ] Accessibility 1.0 on every page, both form factors, locally
- [ ] Pushed only to the staging theme, with `--only` touched files; pulled and diffed identical
- [ ] Speed re-measured on the staging theme's preview; changes inside the spread reported as "no measurable change"
- [ ] Deployed-domain gaps traced to confirmed non-theme causes
- [ ] Readout written in plain words (`references/readout.md`) in chat and at the top of `THEME-AUDIT.md`; QA log pointer added if the project keeps one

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
