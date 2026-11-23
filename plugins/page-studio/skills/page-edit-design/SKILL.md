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

## 0. Setup check

Before anything else, run `../page-studio/references/setup-check.md` for this skill's column: a
browser, the page address, brand files, a way to reach the theme (Node.js and the Shopify CLI signed
in to the store, or, when the CLI isn't ready, the Shopify connector with permission to change
themes: the check picks the route, and the CLI wins when both are ready) and a folder for the work
files. Assume the person isn't technical: check silently yourself, then walk
them through anything missing one step at a time, in plain words, and re-check after each step.
Skip it if it already passed in this conversation (for example, `page-studio` ran it before handing
off). Nothing else starts until the required items pass.

## 1. Context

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

Short, plain, multiple-choice questions until these are answered. If the goal isn't obvious, ask the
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

Before the first edit, start the change pack as set out in
`../page-studio/references/baseline-and-change-pack.md`: theme id and role, section
inventory, total height, `theme check` count, heading outline, the link map, overlays, and a copy of
each file to edit. Desktop and mobile, plus tablet for responsive work, **and the same inventory for
each other page that uses the shared code**, so nothing else can move unnoticed. Connector route:
`theme check` is "Can't tell"; also save the theme manifest, and check each saved file's md5 against
the store's checksum (`baseline-and-change-pack.md`).

## 6. Show the exact change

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

Run `../page-studio/references/verify.md` on the rendered page. For a design change the checks
that matter most are: nothing else moved on this page (check 2) **and on every page that shares the
code** (check 7), other breakpoints and colour schemes hold (check 6), values come from the spec
(check 12), tracked links unchanged (check 3), and accessibility basics including contrast and tap
targets (check 9). Any failure goes back to step 7; nothing ships on a failed check. **Connector
route:** step 9 comes first (the pre-write checks, then the write to the staging theme), and this step
runs there right after it, on every page that shares the code. Nothing renders before the write; a
failed check means the change is not ready, so fix it or revert.

## 9. Ship to the staging theme

Run `../page-studio/references/ship-to-draft.md`: check nobody edited the files since the
baseline, push only the touched files to the staging theme (and commit them on the `staging` branch
when the theme is in a git repository), pull them back as proof, re-check the
preview, write the QA entry (`../page-studio/references/qa-entry-format.md`), and set any
audit rows to `done`. Connector route: the calls are in `connector-route.md`, and the proof is a read-back, not a pull-back. Never push to the live theme, and never suggest publishing; if the person asks to go live, follow `ship-to-draft.md` section 8. To undo, use `../page-studio/references/revert-mode.md`.

## 10. Hand back

Give a short, plain summary: what changed and where it can be seen, what was verified with the
numbers (including the other pages checked), and what was flagged and not done. On the connector route, say that the code checker (`theme check`) could not run. End with the hand-over line (`theme-target.md` section 6): "Done on the staging theme <name> (<id>). Preview: <link>. Your live store has not changed." Say nothing about publishing unless the person asks.

## Checklist before finishing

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
