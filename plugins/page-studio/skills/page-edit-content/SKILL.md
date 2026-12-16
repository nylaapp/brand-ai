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
- **A new fact from the approver** (the person BRAND.md names as copy approver, or the owner): use it as given, with
  no fact-check, and nothing invented around it. Add a line to `BRAND-REQUESTS.md` offering it as an addition to
  BRAND.md.
- **A signature phrase** from BRAND-VOICE.md that the change removes or rewrites: say so in one line in the review,
  so it is a choice, not an accident.
- **Fixes spotted nearby** (a typo, a wrong count, an old name next to the change): put them in the same review as
  the refresh ideas, marked "spotted nearby", for one approval; never offer them one by one.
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

Follow section 1 of `../page-audit/references/intake.md`: resolve `BRAND.md`, `BRAND-VOICE.md` and
`design.md`, handle a partial set, and read the store repo's own engineering rules (`AGENTS.md` or
`CLAUDE.md`). If `BRAND.md` or `BRAND-VOICE.md` (or `design.md`, when the change touches images) is
missing, stop and ask once: create it now, or tell me where it is (`references/ground-rules.md`
section 1). Nothing is edited without them. Voice comes from `BRAND-VOICE.md`.

## 2. Understand the request

Ask what is still missing in one batch, as "How to ask" says. If the goal isn't obvious, ask
the one-line goal check in `../page-audit/references/intake.md` section 3.

- **Which page, in their words, and what type is it?** Resolve it to an actual template; don't
  assume `index` means the homepage, check.
- **Exactly what should the new words, image or link be?** Get the final text or the file, not "make
  it better". If they want help writing it, draft options from the brand voice and let them choose.
- **What should stay exactly the same?** Default: everything else.
- **How urgent is it?** Even a live typo goes through verification and the staging theme; explain the risk of
  skipping rather than just refusing.

**From a document** (a Word or Google Doc, an email, a pasted list of changes). Read every item first, find where each
would go (step 4), and show **one change list** before asking anything: a table with one row per item, in the
document's order:

| # | What the document asks | Where it goes | New text | Status |
|---|---|---|---|---|

- **Where it goes**, in plain words: the page and the part ("About page, the first paragraph"). Admin text: "the
  product's description in the Shopify admin" (yours to paste, text and steps below). Another page or a design
  change: say which, and that it is its own change.
- **Status:** **Ready** (clear, inside the brand files, one place fits), **Choose** (two places fit, a brand rule
  conflicts, or the words still have to be written) or **Not here** (admin text, another page, a design change).
- Then one batch of questions ("How to ask"): first "Apply the Ready items (<numbers>) as shown?", then one question
  per Choose item, two at most. A Not here item that needs an answer (which product) counts as one of the three;
  when the batch is full, it waits for the next one. Each item gets its own question: never fold two into one. Where two places fit, the
  options are the places, each named; never pick one yourself. More Choose items than that: ask the rest, again in
  one batch, once the Ready items are on the preview.
- The table, with each answer, is the approval record (section 3 of the change pack) and the "show" of step 6.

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
| Store admin content | A product, collection or page body, a menu, a metafield, policy text | Say so plainly and point to the exact place in admin; don't edit theme code that won't change what they see. A product description: find the product first with `python ../page-studio/scripts/find_products.py <store> "<name>"` and ask which when several match (never pick one yourself); write the new text, then give it ready to paste with numbered steps and the admin link, and say saving it changes the live store at once. Never save it yourself without a plain yes ("How to ask") |
| An app or third-party widget | Reviews, forms, pop-ups, a booking widget | Report it; the app's settings change it, not this theme |

Check whether the same words are used elsewhere (a reused section or locale key) and flag it before
changing it. If the new copy contains a claim, a number or regulated wording, say it will be
fact-checked, and run `fact-check` before it ships.

## 5. Capture the baseline

Must-dos here: M3, M4, M5 ("Must-dos for a page change", above).

Before the first edit, start the change pack as set out in
`../page-studio/references/baseline-and-change-pack.md`: theme id and role, section
inventory, total height, `theme check` count, heading outline, the link map for links in scope,
overlays, a copy of each file to edit, and the current text or image of the thing that will change.
Desktop and mobile. Save a copy of every file you may touch, new ones included, before the first edit (CLI route): `python ../page-studio/scripts/theme_push.py save --store <store> --theme <staging id> --copy theme-changes/<YYYY-MM-DD>-<what> --only <file> ...` (the folder sits next to `THEME-TARGET.md`; the change pack goes in it too). Connector route: `theme check` is "Can't tell"; also save the theme manifest, and
check each saved file's md5 against the store's checksum (`baseline-and-change-pack.md`).

## 6. Show the exact change

Must-dos here: M6, M7 ("Must-dos for a page change", above).

Say in plain words what will change and show it: the setting or file, the before text and the after
text (or the image, link and alt text). From a document, the change list (step 2) is this step. Check that longer copy still fits the layout. Get a yes
before editing anything beyond a single value or anything that could affect another page. The change is always on the staging theme; name it (name and id) and record the approval in section 3 of the change pack.

## 7. Edit the working copy

Make exactly that change and no other. Run `theme check`; the count must not be higher than the
baseline's. Record the files touched, with lines added and removed, in section 4 of the change pack.
Connector route: `theme check` can't run; edit in `work/` and run the pre-write checks in
`verify.md` instead.

## 8. Verify

Must-dos here: M8, M9, M12 ("Must-dos for a page change", above).

Run `../page-studio/references/verify.md` on the rendered page. For a content change the
checks that matter most are: the new words read exactly as approved (check 5), links and images work
(check 4), tracked links unchanged (check 3), nothing else moved (check 2), and accessibility basics
including alt text (check 9). Any failure goes back to step 7; nothing ships on a failed check.
**Connector route:** step 9 comes first (the pre-write checks, then the write to the staging theme), and
this step runs there right after it. Nothing renders before the write; a failed check means
the change is not ready, so fix it or revert.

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
file says. In plain words: what changed and where to see it, what was checked (on a phone and a computer, and the other pages that share the text), and what was flagged and not
done (including any claim waiting for a fact-check). Numbers, file names and ids go in the change pack, not the
message. On the connector route, add one plain line: "One automatic code check can't run without the Shopify CLI;
the change was checked on the page itself." The hand-over line (`theme-target.md` section 6): "Done on the preview (your
staging theme, <name>). Preview: <link>. Your live store has not changed." Then "To undo, type: Undo that". Say
nothing about publishing unless the person asks.

## Checklist before finishing

- [ ] Must-dos: every line in the change pack's section 7 marked `done`, or `skipped` with a reason said in the hand back
- [ ] Setup check passed (or already passed this conversation); anything missing was explained and fixed step by step
- [ ] Brand files handled; no claim, number or name invented; claims sent to a fact-check
- [ ] Content found where it lives; admin-owned content pointed to admin (the product asked about, not guessed); shared locale text flagged
- [ ] From a document: one change list, every item its own row and its own yes; no place picked where two fit
- [ ] Baseline captured before the first edit; change pack started
- [ ] Exact change shown and agreed where it wasn't a single value
- [ ] Only content changed; any design request handed to `page-edit-design`
- [ ] Refresh ideas for the page or section offered (suggested only, none applied unpicked)
- [ ] Verified on the rendered page at desktop and mobile; tracked links unchanged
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
