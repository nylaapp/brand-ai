---
name: analytics-cleanup
description: "Runs behind Brand AI's analytics helper when this add-on is installed. Clean up and optimise a site's analytics and marketing tags, for any store or business. Quick Cleanup removes what is clearly dead, duplicated or left behind (double installs, uninstalled-app leftovers, Universal Analytics, paused and orphan GTM items, unused pixels, idle A/B and heatmap tools) without touching anything a conversion depends on. Deep Tag Cleanup is zero-based budgeting: measure pages with every tag off, add tags back one group at a time with repeated Lighthouse runs, require an owner and a question per tag, allow one heatmap tool at a time during a study, and load each tag no earlier than needed. Blocks tags in the test browser, so live stores are benchmarked safely. Writes the load policy to ANALYTICS.md. Use for \"clean up our tags\", \"quick cleanup\", \"deep tag cleanup\", \"zero-based\", \"too many pixels\", \"are tags slowing the site\", \"remove old tracking\". Theme-code changes go to the staging theme, never the live theme. Never removes anything without approval, and never publishes a container or changes a live pixel unless its owner asks."
---

# Analytics cleanup (quick and deep)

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
- **Staging only.** Every change goes to the store's staging theme (an unpublished theme whose name contains
  "staging"), and to the `staging` branch when the theme is in a git repository. If none is remembered, settle
  it before the first change, offering to create "<live theme name> staging" (`references/theme-target.md` sections 3
  and 4). Never edit, push to or commit for the live theme. This applies when a fix changes theme code.
- **Live only when the person asks.** Never suggest, offer or schedule publishing. Only when the person asks in
  their own words in this chat, run the go-live gate (`references/ground-rules.md` section 3; `references/theme-target.md` section 7):
  checks first, then two confirmations, the second typed. End every change with the preview link and "Your live
  store has not changed."
- **Tag-manager versions and live pixels count as live.** Publishing a container version or changing a live pixel
  happens only when that tool's owner asks for that change in their own words, through the same gate.

## Effort (read before starting)

Quick cleanup: about 1 to 2 hours for a typical store once an audit exists, plus owner turnaround. Deep cleanup: about half a day to a day of work spread over a week (owners, approvals, re-measurement), plus a field-data check 28 days later. Each `tag_cost.py` configuration takes about 30 to 60 seconds per Lighthouse run. Estimates, not yet measured. Stop and check in if a quick cleanup passes 3 hours or a deep cleanup's measurement passes 2.

Every tag costs speed, consent scope and maintenance, and many stay long after anyone reads their data. This skill removes the dead weight (quick) and then makes every remaining tag earn its place and load at the right moment (deep). It starts from an audit, because cleaning what you have not inventoried is how conversions get deleted.

If the project has its own instructions file (AGENTS.md, CLAUDE.md), read it first; it outranks this skill.

## 0. Non-negotiables

- **Desktop and mobile, always.** Every check of how something looks (a page, section, draft, style or screenshot) is done at both desktop (1440x900) and mobile (375x812), never one alone. Name the viewport beside each visual result. If one can't be loaded, mark that check "Can't tell" and say so; never assume one view from the other.
- **Audit first.** Use a tagging or full audit from `analytics-audit` that is less than 30 days old and matches the current live GTM version (`analytics-guardrails` drift check); otherwise run the tagging audit first.
- **Never touch what a core event depends on** in a quick cleanup: anything in the tracking plan, the dependency register, the rules, consent tools, conversion tags, or the only path to a destination.
- **Disable before delete.** Pause, disconnect, or remove on the staging theme; delete after a quiet week with the owner's OK.
- **Approval per item**, from the person who owns that tool. Publishing a GTM version or changing a live pixel counts as going live: only when that tool's owner asks for that change in their own words in this chat, through the go-live gate (`references/ground-rules.md` section 3). Never suggest or schedule it. The live theme is never edited. Which theme code changes go on is settled once, the first time a change touches theme code (`references/theme-target.md` sections 3 and 4); it is always the staging theme, never the live theme. End each theme change with its hand-over (section 6).
- **Benchmarks block in the browser, never on the store.** `tag_cost.py` changes nothing on the site.
- **Never trade a Tier 1 event for speed.** Change how an expensive conversion tag loads; never drop the conversion.
- **Lab numbers are lab numbers.** Report them as comparisons, not as real-user promises.
- Never sign in for anyone or type credentials.

## 1. Set up

1. Find the client file (analytics-audit `references/analytics-file.md`) and read sections 1, 2, 4, 6 and 7. Check the audit date and the GTM version it used against the live one (`python ../analytics-guardrails/scripts/drift_snapshot.py <url>`).
2. Ask which mode, if unclear: **quick** (safe removals) or **deep** (zero-based). Deep starts with a quick pass.
3. Confirm who owns each system that may change (theme or site code, Shopify apps and pixels, GTM, each vendor account).

## 2. Quick cleanup

Follow `references/quick-cleanup.md`:

1. Build the candidate list from the audit inventory, `../analytics-audit/scripts/gtm_export_summary.py` health flags (paused tags, triggers without tags, unused variables, Universal Analytics, duplicate Google tags) and `../analytics-audit/scripts/shopify_pixels.py` (duplicates, unknown apps, custom pixels).
2. Drop every candidate that a core event, the dependency register or a rule depends on. Unidentified tags go to the deep cleanup and the client's questions, not to removal.
3. Ask the owner for approval per item, with evidence, in plain words.
4. For each approved item: backup (setup skill `references/fix-playbooks.md` P12), disable, verify (inventory shows it gone; Tier 1 and Tier 2 events still fire once in the accept state), log.
5. Show before and after: counts of tags, hosts and pixels, and a short `tag_cost.py` comparison.

## 3. Deep cleanup (zero-based)

Follow `references/zero-based.md`:

1. **Owners and questions.** For every tag in the inventory, record owner, the question it answers, when its data was last used, and where it is needed. Write them into ANALYTICS.md section 7 before measuring.
2. **Benchmark.** On 3 to 4 representative pages, mobile first:
   `python scripts/tag_cost.py <url> --runs 5 --mode addback --out <scratch>/cost-<page>.md`
   Add client-specific groups with `--groups` (first-party or server-side endpoints). `--list-groups` shows the built-in groups. Read the all-on vs all-off gap first: if it is small, say the deep cleanup is about hygiene and risk rather than speed.
3. **Decide per tag** with the decision table (keep at load, keep deferred, keep only where used, on demand, move, remove). One heatmap or replay tool at a time, only during a study with an end date. Present a table (tag, owner, question, cost, decision, why) and get approval per tag.
4. **Implement** with `references/load-timing.md` (what must stay early, what can wait, how to delay it in theme code, app embeds, Shopify pixels or GTM). Removals first, then template conditions, deferrals, on-demand switches, moves. Anything that touches a destination path uses the setup skill's playbooks (P1, P2, P6) and rollback kit (P12). Re-verify Tier 1 and Tier 2 events after each batch.
5. **Re-measure** with the same pages and settings; report before and after. Set a field-data check (PageSpeed Insights / CrUX) 28 days after the last change.

## 4. Record

- ANALYTICS.md section 7 (load policy: every tag's owner, question, timing rule, cost, decision, review date), section 2 (inventory statuses), section 5 (findings statuses), section 6 (rule: no new tag without a load-policy row), section 10 (changelog with approvers).
- The project's QA log if it has one.
- A short client note: what was removed or delayed, the measured lab difference, what they might notice (for example a heatmap tool now off until the next study), and the field-data check date.

## Final message

Mode run; items removed, delayed or kept with reasons; before and after numbers (lab, with run counts); what waits on whom; the field-data check date; anything that turned out to be load-bearing and was left alone.

## Checklist

- [ ] Audit less than 30 days old and on the live GTM version, or tagging audit run first
- [ ] Candidates checked against tracking plan, dependency register and rules
- [ ] Approval per item from its owner; backups ready
- [ ] Disabled before deleted; quiet-week deletes scheduled with the owner
- [ ] Tier 1 and 2 events re-verified after each batch
- [ ] Deep: owner and question for every tag; all-on and all-off measured; median of 5 runs on the final pass
- [ ] Deep: one heatmap tool at most, with a study and end date
- [ ] Load policy, inventory, findings, rules and changelog updated
- [ ] Field-data check dated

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
