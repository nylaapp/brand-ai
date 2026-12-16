---
name: page-edit-design
description: >-
  Runs behind Brand AI's page door, where customers normally start.
  Edit the design of an existing Shopify page without changing what it says: layout, section order
  and structure (reordering, hiding, showing or removing existing sections), spacing and padding,
  colour scheme, typography, button and card styles, and how the page behaves on phones and tablets.
  Uses the narrowest technique that works (a theme setting, then a token override, then scoped CSS,
  and section code only last), takes every visual value from the design spec, checks every other
  page that shares the section or style, captures a baseline, edits a local working copy (or,
  without the Shopify CLI, the files on the staging theme through the Shopify connector when it can change
  themes), verifies on the rendered page across breakpoints and colour schemes, and sends only the
  touched files to the theme the person chose (always the staging theme, never the live theme). Also acts on
  audit rows a person picked in PAGE-AUDIT.md. Brand-agnostic, written for the Site Editor. Use for "move the booking section
  up", "make the hero shorter on mobile", "change this section's colour scheme", "increase the
  spacing", "restyle this button", "fix the second h1", "do row HOME-01" when the row is about
  layout, order or style. Not for the words, images or links (use page-edit-content), a new page or
  section (page-create), open-ended "improve this page" (page-audit), or accessibility, speed
  and theme-code audits (theme-audit).
user-invocable: false
---

# Page edit: design

Change how an existing page **looks and is arranged** (layout, order, spacing, colour, type,
component styles, responsive behaviour) and nothing about what it says. The skill picks the
narrowest technique, captures a baseline, edits a local working copy, proves nothing else moved
across breakpoints and colour schemes, and puts only the touched files on the theme the person chose
(always the staging theme, never the live theme). The live theme is never edited: work goes to the staging theme, created as "<live theme name> staging" if there isn't one.

It works one of two ways, chosen by the setup check: with the Shopify CLI and a local working copy
(the default), or, when the CLI isn't installed and the Shopify connector can change themes, through
that connector (`../page-studio/references/connector-route.md`). The rules and the safety are the
same; the steps below say where the connector route differs.

```
0. Setup check -> 1. Context -> 2. Understand the request -> 3. Resolve the target and working copy ->
4. Pick the narrowest technique -> 5. Capture the baseline -> 6. Show the exact change ->
7. Edit the working copy -> 8. Verify -> 9. Ship to the theme -> 10. Hand back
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

<!-- shared:asking (from shared/blocks/asking.md; edit that file and run scripts/sync-shared.sh, never this copy) -->
## How to ask (every run)

Ask only what the brand files, the request and the page don't already answer.

- **One batch.** Ask everything still missing at once: up to three short questions in one question window (or a
  numbered list where there is none). Never one question per message.
- **Multiple choice, with a default.** Each question has two to four options. The one you recommend comes first,
  marked "(Recommended)", and it is what happens if the person skips that question; say so in one line.
- **The same names everywhere.** Give each option a letter and a short name once ("A. Short and direct") and use
  exactly that letter and name in the plan, the question, the change pack and the last message. Never re-letter or
  reorder options between the plan and the question.
- **Never a default** for going live, deleting, spending money, or saving straight to the live store (text saved in
  the Shopify admin, such as a product description, is live at once). Each of these is its own question, asked
  plainly, with no option preselected.
- If a later step turns up something new, ask it then, again in one batch.
<!-- /shared:asking -->

## Ground rules (every run)

These come before every step below. The full text is `references/ground-rules.md`; where it and a step below disagree, the
stricter rule wins.

- **Brand files first (required: BRAND.md and design.md).** Read them before any work and follow them: words follow
  BRAND-VOICE.md and stay inside BRAND.md's claim limits; visuals use design.md's values. If one is missing or
  belongs to another store, stop and ask once: create it now (brand-capture, voice-builder or styles-builder,
  `references/ground-rules.md` section 1) or tell me where it is. Never work from memory or the live site instead, and
  never carry on without it. With no person present, stop and report what is missing.
- **Staging only.** Every change goes to the store's staging theme (an unpublished theme whose name contains
  "staging"), and to the `staging` branch when the theme is in a git repository. If none is remembered, settle
  it before the first change, offering to create "<live theme name> staging" (`../page-studio/references/theme-target.md` sections 3
  and 4). Never edit, push to or commit for the live theme.
- **Live only when the person asks.** Never suggest, offer or schedule publishing. Only when the person asks in
  their own words in this chat, run the go-live gate (`references/ground-rules.md` section 3; `../page-studio/references/theme-target.md` section 7):
  checks first, then two confirmations, the second typed. End every change with the preview link and "Your live
  store has not changed."

## Rules

- **Desktop and mobile, always.** Every check of how something looks (a page, section, draft, style or screenshot) is done at both desktop (1440x900) and mobile (375x812), never one alone. Name the viewport beside each visual result. If one can't be loaded, mark that check "Can't tell" and say so; never assume one view from the other.
- **Working copy first, on the staging theme.** Never push from the working copy except
  through the ship step (connector route: no copy of the whole theme; build in `work/` and write
  nothing except through the ship step). The staging theme is settled once and remembered (`theme-target.md` sections 3 and 5); it is always an unpublished theme, never the live theme (if there is none, `theme-target.md` section 3 offers to create one) (`theme-target.md`, `ship-to-draft.md`).
- **The connector route changes the order, not the rules.** With no Shopify CLI, nothing can be
  rendered before the files are written, so the rendered checks run on the private staging theme right after
  the write (the live theme is never touched), and `theme check` can't run. Say both in the plan and
  get the person's agreement once. The calls and guards are in
  `../page-studio/references/connector-route.md`.
- **Design only.** If the request also changes words, images or links, do that in
  `page-edit-content` as its own change.
- **Narrowest technique that works:** a theme setting, then a token override, then scoped CSS,
  and section code only when nothing else can do it. Follow the store repo's cascade and scoping
  rules; never edit shared base files or vendor code, and don't add selectors tied to one section's
  id when the repo says to avoid them.
- **Every visual value traces to the spec** (`design.md`, and the theme settings set from it). If
  `design.md` is missing, stop and ask once (`references/ground-rules.md` section 1). Never invent a hex, font, size or radius to fill a gap, and never swap a font
  without a licence check with the person.
- **Shared code is shared.** A change to a section type, snippet, token or stylesheet affects every
  page that uses it. Find every usage and flag them before editing, not after.
- **Capture the baseline before the first edit**, including the other pages that share the code,
  so "nothing else moved" can be proved and the edit reverted exactly.
- **Don't change tracked links, labels or the words** while restyling.
- **Never delete or rename** a section or block file another page references.
- **Never type a password or credential** for the person.
- **Hard limits win.** What the person said must not change (brand look, tracked links) overrides
  the request.

## Who this is for

A Site Editor on the marketing, content or operations side: they describe what a visitor sees ("the
booking section is too far down", "the hero is too tall on my phone"), not where it lives in the
theme. Plain language, explain a term once, narrate before acting ("I'll move that section up and
leave every other section where it is"), flag trade-offs in plain terms ("this style is also used on
your contact page"), and explain staging versus live the first time it comes up: on the staging
theme, nothing visitors see changes, and nothing goes live unless the person asks for it; these skills never edit the live theme, because edits there show to visitors at once.

<!-- shared:page-must-dos (from shared/blocks/page-must-dos.md; edit that file and run scripts/sync-shared.sh, never this copy) -->
## Must-dos for a page change (every run, both routes)

These are the steps runs skip. Each is one line here; the file named after it has the detail (all in
`../page-studio/references/`), so open that file when a line isn't enough. Copy this list into the change pack as
its section 7, "Must-dos", and mark each line as you go: `done`, or `skipped: <reason>`. Don't hand back while a
line has neither: do it now, or say in plain words what was skipped and why.

**Before the first edit**

- **M1.** Setup check passed in this conversation: a browser, the page address, the brand files, a way to reach the theme
  (the Shopify CLI signed in, or the Shopify connector) and a work folder (`setup-check.md`).
- **M2.** The theme settled, and its role read by id just now: an unpublished staging theme, never the live theme
  (`theme-target.md`).
- **M3.** Every file you may touch saved before the first edit, new files included:
  `python ../page-studio/scripts/theme_push.py save` (connector route: `baseline/` and the theme manifest)
  (`baseline-and-change-pack.md`).
- **M4.** The baseline taken from the rendered staging page at desktop (1440x900) **and** mobile (375x812), plus tablet
  (768x1024) for any layout, spacing or phone-and-tablet change: the theme id the page reports, the section list
  (id, top, height, first words), total height, heading outline, the links in scope, and pop-ups at 1 s and about
  15 s. The same for every other page that uses shared code you will touch (`baseline-and-change-pack.md`). The
  site reader measures all three: `--devices desktop,mobile,tablet --expect-theme-id <staging id>`.
- **M5.** The `theme check` count for the working copy (connector route: "Can't tell"). On the CLI route it is never
  skipped: it takes seconds, and a setting such as Custom CSS is code too.
- **M6.** New words written with the `copywriter` skill when it is installed, in the brand's voice; claims, numbers and
  "best" wording sent to `fact-check`. Words the person wrote and approved are used exactly as written.
- **M7.** The exact change shown in plain words, and the yes recorded: who, when, where.

**Checked on the rendered page** (CLI route: before sending; connector route: right after sending, on the staging
theme). At desktop and mobile, each result with its number, in the change pack's section 5 (`verify.md`):

- **M8.** Every change: check 1 (the change is there), 2 (nothing else moved: section list and total height against the
  baseline), 3 (tracked links unchanged), 8 (`theme check` no higher than the baseline), 9 (one h1, no skipped
  heading levels, alt text, tap targets, contrast) and 11 (no new pop-up or console error).
- **M9.** Words, images or links changed: also 4 (each link and image loads) and 5 (the words exactly as approved).
- **M10.** Layout or style changed: also 6 (tablet, and each colour scheme the section offers), 7 (every other page that
  shares the code) and 12 (every value from `design.md`).
- **M11.** A new page or section: also 4, 5, 6, 12 and 10 (in the theme editor: add, remove, reorder and duplicate the
  new sections, empty fields, a very long heading; "Can't tell" without editor access).
- **M12.** A failed check goes back to the edit. Nothing is sent, or left on the preview, on a failed check.

**Sending and the record**

- **M13.** Sent with `theme_push.py push`, only the touched files, exit 0; each "Check (on purpose?)" line fixed or
  explained (`ship-to-draft.md`). When the helper stops, do what its message says. Never change the computer to get
  round an error (no drive letters, links, registry or system settings, nothing outside the brand folder and the
  working copy): say in plain words what failed, and stop.
- **M14.** The preview loaded again after sending, and the page reports the staging theme's id (`ship-to-draft.md`).
- **M15.** The QA entry written (`qa-entry-format.md`); audit rows set to `done` only when verified.
<!-- /shared:page-must-dos -->

## 0. Setup check

Must-dos here: M1 ("Must-dos for a page change", above).

Before anything else, run `../page-studio/references/setup-check.md` for this skill's column: a
browser, the page address, brand files, a way to reach the theme (Node.js and the Shopify CLI signed
in to the store, or, when the CLI isn't ready, the Shopify connector with permission to change
themes: the check picks the route, and the CLI wins when both are ready) and a folder for the work
files. Assume the person isn't technical: check silently yourself, then walk
them through anything missing one step at a time, in plain words, and re-check after each step.
Skip it if it already passed in this conversation (for example, `page-studio` ran it before handing
off). Nothing else starts until the required items pass.

## 1. Context

Must-dos here: M2 ("Must-dos for a page change", above).

**Theme first.** Before anything else, settle which theme this runs on, with
`../page-studio/references/theme-target.md`: use the theme already chosen in this
conversation or remembered in `THEME-TARGET.md` and say so in one line, or settle one with that file's section 3 (an existing staging theme, or a new "<live theme name> staging"; never the live theme) and remember it for every other skill. When the theme is in a git repository, settle the `staging` branch too (section 4). Don't ask again unless the
person names a different theme. If the person names the live theme, that file applies: it is refused and the staging theme is used.

Follow section 1 of `../page-audit/references/intake.md`: resolve the brand files and `design.md`,
handle a partial set, and read the store repo's own engineering rules (`AGENTS.md` or `CLAUDE.md`),
especially its cascade order, scoping rules and any register of base-file changes. If `BRAND.md` or
`design.md` is missing, stop and ask once: create it now, or tell me where it is
(`references/ground-rules.md` section 1). Visual values come from `design.md`; values marked inferred are unconfirmed and are flagged, not built on silently.

## 2. Understand the request

Ask what is still missing in one batch, as "How to ask" says. If the goal isn't obvious, ask the
one-line goal check in `../page-audit/references/intake.md` section 3.

- **Which page, in their words, and what type is it?** Resolve it to an actual template.
- **What exactly looks wrong or should be different, and on which device?** Reproduce it on the
  render at desktop and mobile before touching anything.
- **Is there a reference** of what right looks like? If there is none (no Figma file, mockup or link) and
  the change is a relayout or redesign rather than a small fix, study similar pages first, as in "Without
  one" in `../page-create/SKILL.md` step 3: a competitor, an inspiration brand and a same-industry brand
  doing the same job, read at desktop and mobile on content, layout and design system, then the store's
  own `design.md`. Record the Reference study in the plan, and keep the store's design system over the
  references'.
- **What should stay exactly the same?** Default: everything else.
- **How urgent is it?** Even a quick fix goes through verification and the staging theme.

**From an audit.** If the request is a row ID or points at a `PAGE-AUDIT.md` (rules in
`../page-audit/references/audit-file.md`), read the rows marked `picked` that are about layout,
order or style and owned by this theme. Work only on those and carry each row's baseline number.
Content rows go to `page-edit-content`; rows owned by store settings, an app or an off-site page are
reported, not edited here.

**Offer a refresh.** After the asked change is clear, follow `../page-studio/references/freshness.md`
for this page or section and offer up to three layout ideas (reorder, a different layout type, a
relayout or redesign of the section, a mobile-first version) that would make it feel current,
described for desktop and mobile. Suggest only; do nothing until the person picks one, and treat a
pick as its own change with its own baseline.

## 3. Resolve the target and the working copy

1. Confirm the page exists in admin or `templates/`; if it doesn't, this is `page-create`.
2. Confirm the theme settled in step 1, with its id and role recorded.
3. Get a working copy: follow the store repo's workflow if it names one (usually pull the theme
   first so admin-side edits aren't lost); otherwise pull the theme's files into a scratch folder.
   **Connector route:** no whole-theme pull. Read the page's template and then only the files the
   change touches, from the staging theme, through the connector (`connector-route.md` sections 2
   and 4); they become `baseline/` and `work/` in step 5. If there is no local store repo its rules
   aren't available: say which gates you can't confirm (`../page-audit/references/intake.md`
   section 1).
4. List every other page and template that uses the section, snippet, token or style you expect to
   touch. Connector route: search the template, section-group and layout files read through the
   connector; for a snippet, stylesheet or token that most of the theme uses, that search is heavy
   (`connector-route.md` section 6), so offer the CLI route if it is too much.

## 4. Pick the narrowest technique

| Kind of change | Safe technique | Avoid |
|---|---|---|
| Section order, hide or show, remove from the page | Edit the page template's section list only | Deleting a section or block file another page references |
| A look the section already offers (colour scheme, alignment, width, height, spacing) | Change the section's existing setting value | Writing CSS for what a setting already does |
| A global look (type scale, colour roles, radius) | Override the design token or edit the theme setting | Hardcoding a value in one place |
| Restyle one component on this page | A scoped rule in the store's custom stylesheet, in the repo's preferred scoping style | Editing base or vendor files; selectors tied to one section's id when the repo says to avoid them |
| Responsive behaviour | A breakpoint rule in the same scoped block, matching the repo's breakpoints | A one-off fix at one width that breaks another |
| A design option no setting offers | A new setting plus minimal markup that matches a sibling section's pattern | Inventing a new pattern when the theme already has one |
| Larger than asked | Stop, name the trade-off in plain terms, ask | Silently "improving" something nearby |

Enlarging a small tap target, for example, can usually be done by adding padding with a matching
negative margin so layout doesn't shift. Verify that it didn't.

## 5. Capture the baseline

Must-dos here: M3, M4, M5 ("Must-dos for a page change", above).

Before the first edit, start the change pack as set out in
`../page-studio/references/baseline-and-change-pack.md`: theme id and role, section
inventory, total height, `theme check` count, heading outline, the link map, overlays, and a copy of
each file to edit. Desktop and mobile, plus tablet for responsive work, **and the same inventory for
each other page that uses the shared code**, so nothing else can move unnoticed. Save a copy of every file you may touch, new ones included, before the first edit (CLI route): `python ../page-studio/scripts/theme_push.py save --store <store> --theme <staging id> --copy theme-changes/<YYYY-MM-DD>-<what> --only <file> ...` (the folder sits next to `THEME-TARGET.md`; the change pack goes in it too). Connector route:
`theme check` is "Can't tell"; also save the theme manifest, and check each saved file's md5 against
the store's checksum (`baseline-and-change-pack.md`).

## 6. Show the exact change

Must-dos here: M7 ("Must-dos for a page change", above).

Say in plain words what will change and show it: the setting or file, the before and the after, and
the expected effect on position and size. Name every other page that shares the code and what you
expect to happen there (usually nothing). Get a yes before editing anything beyond a single setting
value or anything that touches shared code. The change is always on the staging theme; name it (name and id) and record the approval in section 3 of the change pack.

## 7. Edit the working copy

Make exactly that change; no drive-by clean-ups. Follow the repo's rules for scoping, naming and where
changes go. Run `theme check`; the count must not be higher than the baseline's. Record the files
touched, with lines added and removed, in section 4 of the change pack. Connector route: `theme check`
can't run; edit in `work/` and run the pre-write checks in `verify.md` instead.

## 8. Verify

Must-dos here: M8, M10, M12 ("Must-dos for a page change", above).

Run `../page-studio/references/verify.md` on the rendered page. For a design change the checks
that matter most are: nothing else moved on this page (check 2) **and on every page that shares the
code** (check 7), other breakpoints and colour schemes hold (check 6), values come from the spec
(check 12), tracked links unchanged (check 3), and accessibility basics including contrast and tap
targets (check 9). Any failure goes back to step 7; nothing ships on a failed check. **Connector
route:** step 9 comes first (the pre-write checks, then the write to the staging theme), and this step
runs there right after it, on every page that shares the code. Nothing renders before the write; a
failed check means the change is not ready, so fix it or revert.

## 9. Ship to the staging theme

Must-dos here: M13, M14, M15 ("Must-dos for a page change", above).

Send the files with the helper, never with `shopify theme push` typed by hand or chained after a check:
`python ../page-studio/scripts/theme_push.py push --store <store> --theme <staging id> --copy <change folder> --from
<working copy> --only <file> ...`, naming only the touched files. It re-reads the role right before
writing, stops if someone edited the files since the saved copy, sends only those files and pulls them back as
proof. Exit 0: continue. 3: the theme is live now; stop. 4: someone edited them; name the files and ask the person.
2 or 5: failed; say what it printed. Lines starting "Check (on purpose?)" name hidden sections or blocks and buttons styled as text links in a layout it sent: fix each one that isn't meant (often left over from a copied section), send again, and say why any that stay. On a GitHub-connected store, don't send with the helper: commit the files on `staging` and push that branch (`theme-target.md` section 4). Then `../page-studio/references/ship-to-draft.md` from step 6: re-check the preview (and commit the files on the `staging` branch
when the theme is in a git repository), write the QA entry (`../page-studio/references/qa-entry-format.md`), and set any
audit rows to `done`. Connector route: the calls are in `connector-route.md`, and the proof is a read-back, not a pull-back. Never push to the live theme, and never suggest publishing; if the person asks to go live, follow `ship-to-draft.md` section 8. To undo: `theme_push.py restore` with the same store, theme, change folder and working copy (`../page-studio/references/revert-mode.md`).

## 10. Hand back

Every must-do is marked first (section 7 of the change pack). End as "How the job ends" at the bottom of this
file says. In plain words: what changed and where to see it, what was checked (on a phone, a tablet and a computer, and the other pages that share the section), and what was flagged
and not done. Pixel sizes, screen widths, CSS, file names and ids go in the change pack, not the message: "the
picture is shorter on phones", never "406px below 750px". On the connector route, add one plain line: "One automatic code check can't run without the Shopify CLI;
the change was checked on the page itself." The hand-over line
(`theme-target.md` section 6): "Done on the preview (your staging theme, <name>). Preview: <link>. Your live store has
not changed." Then "To undo, type: Undo that": never send the person into the code editor or Custom CSS to undo. Say
nothing about publishing unless the person asks.

## Checklist before finishing

- [ ] Must-dos: every line in the change pack's section 7 marked `done`, or `skipped` with a reason said in the hand back
- [ ] Setup check passed (or already passed this conversation); anything missing was explained and fixed step by step
- [ ] Visual values traced to the spec; none invented; no font swapped without a licence check
- [ ] Every other page using the shared code identified, baselined and verified
- [ ] Narrowest technique used; repo scoping rules followed; no base or vendor file edited
- [ ] Baseline captured before the first edit; change pack started
- [ ] Exact change shown and agreed where it wasn't a single setting
- [ ] Only design changed; any wording request handed to `page-edit-content`
- [ ] Refresh ideas for the page or section offered (suggested only, none applied unpicked)
- [ ] Verified at desktop, mobile and tablet where relevant, across colour schemes; tracked links unchanged
- [ ] Staging theme settled once (remembered or created); pushed only to it, only the touched files, pulled back
      (connector route: read back) identical; never the live theme
- [ ] Connector route only: route and its two differences (checked on the staging theme after the write; no `theme check`) said in the plan and agreed
- [ ] No credential typed; QA entry written; audit rows updated only when verified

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
