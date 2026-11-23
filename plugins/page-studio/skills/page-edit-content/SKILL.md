---
name: page-edit-content
description: >-
  Runs behind Brand AI's page door, where customers normally start.
  Edit the content of an existing Shopify page without changing how it looks: words, headlines,
  subheads, button labels, link targets, images and their alt text, FAQ entries, testimonial quotes,
  announcement text, and SEO fields set in the theme. Finds where the text actually lives (a section
  setting, the page template, a locale file shared by many pages, or content that belongs in the
  store admin and not the theme), keeps new copy within the brand files and flags claims for a
  fact-check, captures a baseline, edits a local working copy (or, without the Shopify CLI, the
  files on the staging theme through the Shopify connector when it can change themes), verifies on the
  rendered page, and sends only the touched files to the theme the person chose (always the staging
  theme, never the live theme). Also acts on audit rows a person picked in PAGE-AUDIT.md. Brand-agnostic, written for the Site Editor.
  Use for "change the headline to", "fix the typo on", "swap this image", "update the button label",
  "make this link go to", "do row HOME-02" when the row is about words, images or links. Not for
  layout, spacing, colour, type or section order (use page-edit-design), a new page or section
  (page-create), open-ended "improve this page" (page-audit), blog posts (blog-generator) or
  accessibility, speed and theme-code audits (theme-audit).
user-invocable: false
---

# Page edit: content

Change what an existing page **says and shows** (words, images, links) and nothing about how it
looks or is laid out. The skill finds where the content lives, captures a baseline, makes the edit
in a local working copy, proves it on the rendered page, and puts only the touched files on the
theme the person chose (always the staging theme, never the live theme). The live theme is never edited: work goes to the staging theme, created as "<live theme name> staging" if there isn't one.

It works one of two ways, chosen by the setup check: with the Shopify CLI and a local working copy
(the default), or, when the CLI isn't installed and the Shopify connector can change themes, through
that connector (`../page-studio/references/connector-route.md`). The rules and the safety are the
same; the steps below say where the connector route differs.

```
0. Setup check -> 1. Context -> 2. Understand the request -> 3. Resolve the target and working copy ->
4. Find where the content lives -> 5. Capture the baseline -> 6. Show the exact change ->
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

- **Brand files first (required: BRAND.md and BRAND-VOICE.md; design.md when the change touches images).** Read them before any work and follow them: words follow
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
- **Content only.** If the request also changes layout, spacing, colour, type or section order,
  split it: do the content here and hand the design part to `page-edit-design` as its own change.
- **Narrowest change.** Edit the value in the setting that holds it. Never hardcode text into
  markup where a setting should hold it, and never widen a content fix into a code change.
- **Capture the baseline before the first edit**, so "nothing else changed" can be proved and the
  edit reverted exactly.
- **New copy comes from the brand files or from the person.** Never invent a claim, number,
  credential, price or proper noun, and never copy one from memory. Health, result and "best"
  wording, and any figure, goes through `fact-check` before it ships.
- **Don't change tracked links** (booking, checkout) unless that is the request, and say so when it
  is; the verify step compares the link map.
- **Images:** use files already in the store or theme. Don't upload to the store's media library
  for the person, and leave an image picker blank if rights aren't confirmed. Always set alt text
  that describes the image.
- **Never delete or rename** a section or block file another page references, and never touch a
  shared base-theme file without checking every usage.
- **Never type a password or credential** for the person.
- **Hard limits win.** What the person said must not change overrides the request.

## Who this is for

A Site Editor on the marketing, content or operations side: they describe what a visitor reads ("the
homepage headline is out of date"), not where it lives in the theme. Plain language, explain a term
once ("the hero, the big banner at the top"), narrate before acting ("I'll change the headline and
leave everything else as it is"), flag trade-offs in plain terms, and explain staging versus live the
first time it comes up: on the staging theme, nothing visitors see changes, and nothing goes live unless the person asks for it; these skills never edit the live theme, because edits there show to visitors at once.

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

Follow section 1 of `../page-audit/references/intake.md`: resolve `BRAND.md`, `BRAND-VOICE.md` and
`design.md`, handle a partial set, and read the store repo's own engineering rules (`AGENTS.md` or
`CLAUDE.md`). If `BRAND.md` or `BRAND-VOICE.md` (or `design.md`, when the change touches images) is
missing, stop and ask once: create it now, or tell me where it is (`references/ground-rules.md`
section 1). Nothing is edited without them. Voice comes from `BRAND-VOICE.md`.

## 2. Understand the request

Short, plain, multiple-choice questions until these are answered. If the goal isn't obvious, ask
the one-line goal check in `../page-audit/references/intake.md` section 3.

- **Which page, in their words, and what type is it?** Resolve it to an actual template; don't
  assume `index` means the homepage, check.
- **Exactly what should the new words, image or link be?** Get the final text or the file, not "make
  it better". If they want help writing it, draft options from the brand voice and let them choose.
- **What should stay exactly the same?** Default: everything else.
- **How urgent is it?** Even a live typo goes through verification and the staging theme; explain the risk of
  skipping rather than just refusing.

**From an audit.** If the request is a row ID or points at a `PAGE-AUDIT.md` (rules in
`../page-audit/references/audit-file.md`), read the rows marked `picked` that are about content and
owned by this theme. Work only on those and carry each row's baseline number. Rows about layout or
style go to `page-edit-design`; rows owned by store settings, an app or an off-site page are
reported, not edited here.

**Offer a refresh.** After the asked change is clear, follow `../page-studio/references/freshness.md`
for this page or section and offer up to three content ideas (new angle, proof, offer, imagery,
shorter copy) that would make it feel current, checked at desktop and mobile. Suggest only; do
nothing until the person picks one, and treat a pick as its own change with its own baseline.

## 3. Resolve the target and the working copy

1. Confirm the page exists in admin or `templates/` rather than trusting the name used in chat. If
   it doesn't exist, this is `page-create`.
2. Confirm the theme settled in step 1, with its id and role recorded.
3. Get a working copy: follow the store repo's workflow if it names one (usually pull the theme
   first so admin-side edits aren't lost); otherwise pull the theme's files into a scratch folder.
   **Connector route:** no whole-theme pull. Read the page's template and then only the files the
   content lives in, from the staging theme, through the connector (`connector-route.md` sections 2
   and 4); they become `baseline/` and `work/` in step 5. If there is no local store repo its rules
   aren't available: say which gates you can't confirm (`../page-audit/references/intake.md`
   section 1).

## 4. Find where the content lives

Walk the template's section list and match the text on the render to the setting that holds it;
don't guess from a name.

| Where it lives | How to recognise it | What to do |
|---|---|---|
| A section or block setting in the page template | The text is a value in the template's JSON for that section | Edit that one value |
| The section's schema default | The template has no value, and the default shows | Set the value in the template; don't edit the default |
| A locale file | The same words appear on several pages | Decide: change it everywhere (edit the locale) or only here (set a per-section value). Flag the other pages first |
| Store admin content | A product, collection or page body, a menu, a metafield, policy text | Say so plainly and point to the exact place in admin; don't edit theme code that won't change what they see |
| An app or third-party widget | Reviews, forms, pop-ups, a booking widget | Report it; the app's settings change it, not this theme |

Check whether the same words are used elsewhere (a reused section or locale key) and flag it before
changing it. If the new copy contains a claim, a number or regulated wording, say it will be
fact-checked, and run `fact-check` before it ships.

## 5. Capture the baseline

Before the first edit, start the change pack as set out in
`../page-studio/references/baseline-and-change-pack.md`: theme id and role, section
inventory, total height, `theme check` count, heading outline, the link map for links in scope,
overlays, a copy of each file to edit, and the current text or image of the thing that will change.
Desktop and mobile. Connector route: `theme check` is "Can't tell"; also save the theme manifest, and
check each saved file's md5 against the store's checksum (`baseline-and-change-pack.md`).

## 6. Show the exact change

Say in plain words what will change and show it: the setting or file, the before text and the after
text (or the image, link and alt text). Check that longer copy still fits the layout. Get a yes
before editing anything beyond a single value or anything that could affect another page. The change is always on the staging theme; name it (name and id) and record the approval in section 3 of the change pack.

## 7. Edit the working copy

Make exactly that change and no other. Run `theme check`; the count must not be higher than the
baseline's. Record the files touched, with lines added and removed, in section 4 of the change pack.
Connector route: `theme check` can't run; edit in `work/` and run the pre-write checks in
`verify.md` instead.

## 8. Verify

Run `../page-studio/references/verify.md` on the rendered page. For a content change the
checks that matter most are: the new words read exactly as approved (check 5), links and images work
(check 4), tracked links unchanged (check 3), nothing else moved (check 2), and accessibility basics
including alt text (check 9). Any failure goes back to step 7; nothing ships on a failed check.
**Connector route:** step 9 comes first (the pre-write checks, then the write to the staging theme), and
this step runs there right after it. Nothing renders before the write; a failed check means
the change is not ready, so fix it or revert.

## 9. Ship to the staging theme

Run `../page-studio/references/ship-to-draft.md`: check nobody edited the files since the
baseline, push only the touched files to the staging theme (and commit them on the `staging` branch
when the theme is in a git repository), pull them back as proof, re-check the
preview, write the QA entry (`../page-studio/references/qa-entry-format.md`), and set any
audit rows to `done`. Connector route: the calls are in `connector-route.md`, and the proof is a read-back, not a pull-back. Never push to the live theme, and never suggest publishing; if the person asks to go live, follow `ship-to-draft.md` section 8. To undo, use `../page-studio/references/revert-mode.md`.

## 10. Hand back

Give a short, plain summary: what changed and where it can be seen, what was verified with the
numbers, and what was flagged and not done (including any claim awaiting a fact-check). On the
connector route, say that the code checker (`theme check`) could not run. End with the hand-over line
(`theme-target.md` section 6): "Done on the staging theme <name> (<id>). Preview: <link>. Your live
store has not changed." Say nothing about publishing unless the person asks.

## Checklist before finishing

- [ ] Setup check passed (or already passed this conversation); anything missing was explained and fixed step by step
- [ ] Brand files handled; no claim, number or name invented; claims sent to a fact-check
- [ ] Content found where it lives; admin-owned content pointed to admin; shared locale text flagged
- [ ] Baseline captured before the first edit; change pack started
- [ ] Exact change shown and agreed where it wasn't a single value
- [ ] Only content changed; any design request handed to `page-edit-design`
- [ ] Refresh ideas for the page or section offered (suggested only, none applied unpicked)
- [ ] Verified on the rendered page at desktop and mobile; tracked links unchanged
- [ ] Staging theme settled once (remembered or created); pushed only to it, only the touched files, pulled back
      (connector route: read back) identical; never the live theme
- [ ] Connector route only: route and its two differences (checked on the staging theme after the write; no `theme check`) said in the plan and agreed
- [ ] No credential typed; QA entry written; audit rows updated only when verified
