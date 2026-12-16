---
name: analytics-guardrails
description: "Runs behind Brand AI's analytics helper when this add-on is installed. Keep a site's analytics working after setup, for any store or business. Build: derive the site dependency register and rules from a GTM export, Shopify pixels and site code (link hosts, CTA text, page paths, hostnames, form behaviour, dataLayer events conversions rely on). Check: before and after any site, theme, content, app or domain change, find the tracking at risk, run static and live checks, log an analytics-impact line. Watch: a scheduled, no-login drift snapshot (live GTM version, pixel list, script hosts, theme, tag IDs) plus optional GA4 sanity checks. Writes to ANALYTICS.md. Use for \"analytics guardrails\", \"will this change break tracking\", \"check analytics impact\", \"build the dependency register\", \"refresh guardrails from the new GTM export\", \"did someone change GTM\", before a theme switch or domain change, or when a project rule asks for an analytics impact check. Read-only toward tags and accounts."
---

# Analytics guardrails (maintenance)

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

- **Brand files: not required.** If this store's BRAND.md (and design.md) are there, read them for context; never
  write them.
- **Read-only.** Changes nothing on the store, the theme or the repository, so it never asks for a staging theme
  and never publishes. It may read any theme, the live one included. Fixes it suggests are made by a skill that
  works on the staging theme. It writes only `ANALYTICS.md` and its run folder.

## Effort (read before starting)

Build: about 45 to 90 minutes from a GTM export and the site code; refreshing from a new export about 20 to 40 minutes. Check: 5 minutes when nothing is at risk, 20 to 40 minutes with live checks. Watch: about 1 minute per run once set up. Estimates, not yet measured. Stop and report if a build passes 3 hours.

Most analytics failures after launch are caused by ordinary site work: a reworded button, a link turned into a button, a moved page, a new theme, an app someone installed. None of them shows an error. This skill keeps a register of what tracking depends on, checks every change against it, and watches for changes made outside the code.

If the project has its own instructions file (AGENTS.md, CLAUDE.md) with an analytics or QA-log rule, read it first; it outranks this skill and usually says where the impact line goes.

## 0. Non-negotiables

- **Read-only toward tags and accounts.** This skill never edits a container, pixel, consent setting or account. A needed fix goes to `analytics-setup` (or the owner, with exact steps).
- **Never write "no impact" without looking.** The impact line names the rows and rules checked, or says "NOT verified" with the reason.
- **Tier 1 at risk is stop-ship:** the change needs the analytics owner's written OK or a different approach.
- **Exports go stale.** A register built from an export older than the live GTM version is flagged as stale until refreshed.
- Never sign in for anyone; scheduled runs never ask for or use credentials.

## 1. Find the client file

Follow analytics-audit `references/analytics-file.md` (accepts the legacy name `ANALYTICS_GUARDRAILS.md`). Read sections 1, 4, 6 and 8. If there is no file or no tracking plan, run `analytics-audit` (tagging) first; guardrails without a plan protect the wrong things.

## 2. Build mode: register and rules

Follow `references/dependency-register.md`.

1. **Freshness.** `python scripts/drift_snapshot.py <site urls> --dir <snapshots folder>` shows the live GTM version. Use an export of that version; if the person's export is older, ask for the current one and mark the register stale until it arrives. Meanwhile `python ../analytics-audit/scripts/gtm_public_rules.py GTM-XXXX` reads the live build: check each register row against the live conditions by tag number, and cite "public gtm.js vN" as the source.
2. **Container dependencies.** `python ../analytics-audit/scripts/gtm_export_summary.py <export.json>` lists every trigger condition and variable that reads the site. For a refresh, also `--diff <old export> <new export>` and revisit only the rows touched.
3. **Other sources:** custom pixel code (custom events the site must publish), site code (`dataLayer.push`, `Shopify.analytics.publish`, data attributes), third-party domain contracts (a booking engine's `purchase` push and its keys).
4. **Check reality** for each dependency in the site code and on live pages, with evidence and date.
5. **Write** section 4 (one `D` row per dependency, grouped by kind, with status and the events it feeds), section 6 (rules for every Tier 1 and 2 dependency plus the general rules, and the change-impact matrix), and section 8 (static check commands with expected results). Keep existing IDs; retire rows instead of deleting them.
6. Broken or at-risk rows become findings in section 5 (catalog FC-07, FC-08, FC-19 and so on) for `analytics-setup` to fix.

## 3. Check mode: before and after a change

Follow `references/change-check.md`.

- **Before:** list the touched components, look them up in the register and the impact matrix, name the events at risk and their tiers, and plan the after-check. Tier 1 at risk with a rule broken: stop and ask for the owner's OK.
- **After:** run the static checks for those rows, the live checks for the events at risk (accept state; reject too for Tier 1), update the register's reality and add any new dependency, and log the impact line in the project's QA log: `Analytics impact: none (checked D-x..D-y, G-a..G-b) | checked: <what, how> | NOT verified: <reason>`.
- Theme switches and base-theme upgrades are full checks: diff tracking between themes and run the privacy matrix on the new theme's preview (usually the staging theme) before it goes live. Going live happens only when the person asks, through the go-live gate (`references/ground-rules.md` section 3); this skill never suggests it.

## 4. Watch mode: drift

Follow `references/drift-watch.md`.

1. Run `python scripts/drift_snapshot.py <2 to 4 urls> --dir <snapshots folder>`, using the folder the client file's front matter names (`snapshots`; default `analytics-snapshots/` next to ANALYTICS.md; add the field if it is missing). The first run is the baseline; later runs print what changed.
2. For each change, report it in plain words with the action from the drift table (new export and diff, find a new install point, identify a new host, run a theme-switch check).
3. Optional with GA4 access: the weekly data checks (event volumes vs trailing average, page views per session, duplicate transactions, new hostnames).
4. Offer to schedule it (weekly by default; daily around a launch) with the environment's scheduler. A scheduled run only reads and reports.

## 5. Record

ANALYTICS.md sections 4, 6, 8 and 10 for build; the touched rows and the QA-log line for check; the changelog line for any drift found, with what was done about it.

## Final message

Build: rows and rules written, how many broken or at risk, the export version used and whether it is current. Check: events at risk, checks run, the impact line. Watch: drift found (or "no drift since <date>") and the next run.

## Checklist

- [ ] Client file read; tracking plan present (or tagging audit run first)
- [ ] Register built from an export matching the live GTM version, or marked stale
- [ ] Every Tier 1 and 2 dependency has a rule; general rules and impact matrix present
- [ ] Static checks written with expected results
- [ ] Check mode: rows looked up before the change; static and live checks after; impact line logged
- [ ] Watch mode: baseline saved; drift reported with actions; schedule offered
- [ ] Nothing edited in tags, pixels, consent or accounts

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
