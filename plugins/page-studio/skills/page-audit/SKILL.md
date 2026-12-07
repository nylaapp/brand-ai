---
name: page-audit
description: "Runs behind Brand AI's page door, where customers normally start. Audit a Shopify page against what its page type should do, for any store: find where it falls short and rank what to fix, from evidence. Asks what the page is for (book, sell, promote, build trust, inform, fix), checks the rendered page at desktop and mobile against a graded playbook for its type (homepage, landing, collection, product, about, contact, FAQ, policy, location, service), measures what it can, names who owns each fix (this theme, store admin, store settings, a third-party app, an off-site page), and writes a ranked, client-ready report plus a living PAGE-AUDIT.md. Use for \"what should we improve on the homepage\", \"audit the about page\", \"where does this page fall short\", \"review this landing page\", \"is this page effective\", \"what is missing on this page\". Read-only: never edits a theme or store. Not for making a change or building a page (use page-create, page-edit-content or page-edit-design), blog posts (blog-generator), a full accessibility, speed or theme-code audit (theme-audit) or analytics and tagging (analytics-audit)."
user-invocable: false
---

# Page audit

Find where a page falls short of what its type should do, and say what to do about it, from
what was actually observed. Read-only and brand-agnostic. Brand facts come from `BRAND.md`
and `BRAND-VOICE.md` (see `references/intake.md`), never invented.

```
0. Setup check -> 1. Intake: brand/theme context, page and type, goal questions ->
2. Observe the rendered page -> 3. Gap analysis against the playbook ->
4. Measure -> 5. Qualitative evidence -> 6. Pair, score, name owners ->
6b. Freshness review (content and layout ideas) -> 7. Write PAGE-AUDIT.md and the readout -> 8. Hand off the rows they pick
```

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

- **Brand files first (required: BRAND.md, BRAND-VOICE.md and design.md).** Read them before any work and follow them: words follow
  BRAND-VOICE.md and stay inside BRAND.md's claim limits; visuals use design.md's values. If one is missing or
  belongs to another store, stop and ask once: create it now (brand-capture, voice-builder or styles-builder,
  `references/ground-rules.md` section 1) or tell me where it is. Never work from memory or the live site instead, and
  never carry on without it. With no person present, stop and report what is missing.
- **Read-only.** Changes nothing on the store, the theme or the repository, so it never asks for a staging theme
  and never publishes. It may read any theme, the live one included. Fixes it suggests are made by a skill that
  works on the staging theme.

## Who this is for

Usually a Site Editor on the client's marketing, content or operations side: responsible for
how the site looks and reads, not necessarily a developer. They describe what a visitor sees,
not where it lives in the theme. Use plain language, explain a term once ("the hero, the big
banner at the top"), narrate before acting, and flag trade-offs in plain terms ("this section
is also on your contact page").

## Rules

- **Desktop and mobile, always.** Every check of how something looks (a page, section, draft, style or screenshot) is done at both desktop (1440x900) and mobile (375x812), never one alone. Name the viewport beside each visual result. If one can't be loaded, mark that check "Can't tell" and say so; never assume one view from the other.
- **Read-only.** Never write to a theme or a store. You may pull theme files into a scratch
  folder, load pages and fetch public destinations. The only file you write is `PAGE-AUDIT.md`
  (and a readout the person asks for).
- **Never type a password, token or other credential** for the person, and don't enter test
  values into their live pages. If access is blocked, follow the blocked-access table in
  `references/observation-recipes.md`.
- **Evidence over taste.** Mark a playbook check failed only from what you observed. Say the
  grade when you cite a check: research is named as research with its source; grade B and H
  checks are "common practice" or "a rule of thumb", never research. Never quote a figure
  without its source and date.
- **Findings and suggestions are different.** A **finding** is observed and tied to an A-grade
  check or a measured number. Everything else is a **suggestion**.
- **Hard limits win.** What the person said must not change overrides every recommendation;
  say so in the row instead of dropping it.
- **Don't invent brand facts, claims or numbers.** Unsourced claims on a page are reported as
  "no source on the page", then sent to a fact-check, not ruled on.
- **No promises about results.** A page can pass every check and still underperform, and a
  failed check doesn't prove lost sales. Say so, and pair with analytics when available.

## 0. Setup check

Before intake, run `../page-studio/references/setup-check.md` for the `page-audit` column: a
browser, the page address and the brand files (`BRAND.md`, `BRAND-VOICE.md`, `design.md`) are
required; a way to read theme files (the Shopify CLI, or the Shopify connector, where read access is
enough) is recommended. Assume
the person isn't technical: check silently yourself and walk them through anything missing one
step at a time. If a recommended item is missing, say in one line what the audit will do without
it and carry on. Skip it if it already passed in this conversation.

## 1. Intake

Follow `references/intake.md`: brand and theme context, which page and what type, and the
guided goal questions with the round-2 follow-ups. Echo the answers back in two lines. If
`PAGE-AUDIT.md` already exists (rules in `references/audit-file.md`), read it first: this is
a re-audit that updates it.

If the person doesn't answer, state the assumption you are using and continue.

## 2. Observe

Load the real page at desktop (1440x900) and mobile (375x812) following
`references/observation-recipes.md`: a real viewport, the theme id confirmed, a slow scroll for
lazy content, overlays noted at 1 s and about 15 s. List the sections top to bottom in plain
terms. A blocked page is not a failed page: mark those checks "Can't tell" and say what you
need.

## 3. Gap analysis against the playbook

Open `references/page-type-playbook.md`: the "Every page" checks plus the section for this
page type. Mark each check **Pass**, **Partial**, **Missing** or **Can't tell**, recording the
number, quote or position that supports it and the viewport. Missing and Partial are the
page's shortfalls; "Can't tell" never is. Apply only the checks that fit the business type.

## 4. Measure

Run what can be run, ask for what can't, and record each number with source, date and device.
Never estimate a number you could have measured. A missing source lowers confidence; it
doesn't block the audit.

| Run it yourself (when available) | Ask the person to export or share |
|---|---|
| Page speed and accessibility scores on mobile and desktop (PageSpeed or Lighthouse) | Conversion rate, bounce or exit rate and CTA clicks for this page, by device (Shopify analytics or GA4); the Shopify connector's analytics query can pull some directly if it is connected to this store |
| Section inventory with positions and heights | Scroll depth and per-section clicks (heatmap), session recordings |
| Theme check count for the page's template | Search Console impressions, clicks and position |
| Baseline accessibility (one h1, alt text, contrast, tap targets) | On-site survey or support themes |
| Copy and claims read against the brand files | |

## 5. Qualitative evidence

Read `REVIEW-MINING.md` (what customers praise or struggle with) and `COMPETITORS.md` if they
exist, and do a visitor walkthrough at both widths: what the first screen says, whether there
is one clear action, trust cues, friction.

## 6. Pair, score, name owners

A measured problem becomes a recommendation only when a qualitative reason explains it (for
example mobile conversion at half of desktop, plus a booking button below three screens of
text). A failed playbook check is that reason when its grade is A, and a weaker one when B or
H. Name the owner of each fix using the playbook's "Where each fix lives". A shortfall the
theme can't fix is still reported, tagged `handed-off`, with who acts and what to ask them.

Score each row: **impact** high, medium or low from closeness to the page's primary action and
how many visitors reach it ("unknown" with no traffic data); **effort** S, M or L as defined in
`references/audit-file.md`. Rank by impact over effort, weighted toward the goal's primary
action, tagged **on-goal** or **off-goal** (off-goal last). Keep about five rows and list the
rest as "also noticed".

## 6b. Freshness review

Fixes are not enough: say how the page could feel fresher. Follow
`../page-studio/references/freshness.md` at desktop and mobile and suggest content and layout
changes (a new angle, proof, offer or imagery; a reorder, a different layout type, a redesign of a
section or a relayout of the page), even when every check passed. Add each idea as a row with Type
`refresh`, ranked and sized like the others, kept apart from the fixes in the readout. Ideas are
suggestions, never findings, and each cites what was seen.

## 7. Write the file and the readout

1. Create or update `PAGE-AUDIT.md` following `references/audit-file.md` and
   `references/audit-template.md`: brief, observation log, gap report, recommendations with
   stable IDs and `open` status, hand-offs, questions, changelog.
2. Give the readout in the order set in `references/audit-template.md`: assumptions, counts,
   the top rows, what couldn't be observed, a recommendation, and where the file is.

## 8. Hand off

Ask which rows to act on. Do nothing until they pick. Set picked rows to `picked`, parked
ones to `parked`. For each picked row, name the number that should move and when to re-check
it (typically two to four weeks of traffic), say this audit can't prove impact on its own, and
suggest an A/B test where traffic allows.

Then point to the next skill:

| Picked row | Next |
|---|---|
| Words, images, links or alt text on an existing page, including a content refresh | `page-edit-content`, which reads the row from `PAGE-AUDIT.md` |
| Layout, section order, spacing, colour, type or style of an existing page, including a relayout or redesign of a section | `page-edit-design`, which reads the row from `PAGE-AUDIT.md` |
| A new page, a new section, or a section the audit says is missing | `page-create` |
| Brand files thin, or copy needs brand approval | `brand-capture` (voice: `voice-builder`; visuals: `styles-builder`, when the style is not built yet or the audit measured an inconsistency; not when it is built and consistent) |
| Unsourced, numeric or regulated claims | `fact-check` |
| Accessibility, speed or theme-code depth beyond the baseline | `theme-audit` |
| Tracking, consent or tagging problems | `analytics-audit` |
| Store settings, an app, or an off-site page | The owner named in the row; give them the observation and what to change |

## Checklist before finishing

- [ ] Setup check passed (or already passed this conversation); anything missing was explained and fixed step by step
- [ ] Goal, audience, change appetite and limits recorded, with assumptions marked
- [ ] Theme id confirmed and viewports noted; blocked checks marked "Can't tell"
- [ ] Every shortfall has an observation behind it; no check failed from guesswork
- [ ] Grades stated; no grade B or H item presented as research; figures have source and date
- [ ] Freshness review done at desktop and mobile; content and layout refresh ideas listed as `refresh` rows, apart from fixes
- [ ] Rows have owners; theme-owned rows are separated from handed-off ones
- [ ] `PAGE-AUDIT.md` created or updated, IDs stable, no secrets in it
- [ ] Nothing was written to a theme or store; no credential was typed
- [ ] The readout says what wasn't observed and what the person should decide
