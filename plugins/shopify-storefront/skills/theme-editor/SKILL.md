---
name: theme-editor
description: Runs behind Brand AI's theme door, where customers normally start. Make a Shopify store's theme match its brand guide. Maps the palette, gradients and (when asked) typography in BRAND.md and design.md (both required; a brand book the person sends can be turned into them first) onto the theme's colour settings, fonts and the colours set on individual sections, checks every text/background pair for readable contrast, and delivers it on the store's staging theme with a before/after table. Works through the Shopify connector in a normal Claude chat (no terminal), or the Shopify CLI. Use whenever someone says "change the brand colors on the website", "make the site match our brand guide / style guide", "update the fonts", "apply the new branding", "our site doesn't look on brand", "rebrand the store", or sends hex codes, a palette or a brand book and wants the website updated, even if they don't say "theme".
user-invocable: false
---

# Shopify brand theme

Bring a live store in line with its brand guide without breaking readability or the owner's layout. The owner is
usually a busy founder who customised a paid theme by hand: they want the site to look like the brand book, and they
need a preview and a short before → after list, not settings.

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
  it before the first change, offering to create "<live theme name> staging" (`references/theme-target.md` sections 3
  and 4). Never edit, push to or commit for the live theme.
- **Live only when the person asks.** Never suggest, offer or schedule publishing. Only when the person asks in
  their own words in this chat, run the go-live gate (`references/ground-rules.md` section 3; `references/theme-target.md` section 7):
  checks first, then two confirmations, the second typed. End every change with the preview link and "Your live
  store has not changed."

## Effort

| | Colours | Fonts only |
|---|---|---|
| Time | about 4.5 minutes, measured 2026-11-12 (offline dry run) | about 3 minutes, measured 2026-11-12 |
| Tokens | about 125,000 | about 110,000 |

Use Opus 5.5 at high effort or above (contrast pairings and role decisions are where weaker settings slip; inferred,
not measured). Past 15 minutes, stop and say what's blocking.

## What good looks like

- **Only what was asked.** "Change the brand colors" means colours; fonts, letter-spacing or logo changes are offered
  as extras with a one-line why, and done only on a yes. Sitewide changes (page background, fonts) are named as such:
  the owner should know a change reaches every page.
- Every colour on the site traces to the brand palette (or a neutral the owner approved), including hex values set on
  individual sections, not just the global colour settings.
- **The owner's signature stays.** A surface already in a brand colour (an orange header when orange is in the
  guide) is kept; only its text and buttons are fixed. Read the guide's own labels: a colour it lists as *primary* may
  be the brand's main surface colour, not just an accent. Repaint a surface only when its colour is off-palette.
  (Learned on a client store: the skill moved their orange header to the dark gradient; their team said orange is the
  site's main colour.)
- Every text-on-background pair passes WCAG AA (4.5:1 body text, 3:1 large text and UI). Fix failures by changing
  the pairing, not the brand colour.
- One approval before writing; delivered on the staging theme with a preview link; the live theme is never edited.

## Step 0: Read the brand and the theme

1. **Files:** `AGENTS.md` / `CLAUDE.md`, `BRAND.md` (Visual identity: palette and roles, gradients, typography,
   logo), `design.md` (palette, type scale, theme settings), `THEME-SPECIFICS.md` and `BRAND-REQUESTS.md` (open
   visual requests, such as "orange is the main colour"), in the project folder, the chat project's files, or
   attached. BRAND.md and design.md are required. If either is missing or belongs to another store, stop and ask
   once: create it now or tell me where it is. A brand book, palette or hex codes the person sends are input, not a
   stand-in: offer to make BRAND.md and design.md from them with brand-capture (then styles-builder if design.md
   needs more), and continue once both exist. An unattended run stops and reports what is missing.
2. Note values the brand file marks unconfirmed ("possible colors", `[[CLIENT TO CONFIRM]]`): build the preview
   anyway, but tell the owner which values are unconfirmed.
3. **Store access:** `references/store-access.md` (connector, CLI or offline). Say which in one line. Find the
   staging theme (`references/theme-target.md` sections 2 and 5) and say "Using the staging theme <name> (<id>)". If
   none is remembered, settle it before the first change (section 3).
4. **Theme:** `theme_info` in `config/settings_schema.json`. Honey → `references/honey.md`; others →
   `references/other-themes.md`. THEME-SPECIFICS.md wins where it's more specific (it reflects this store today).

## Step 1: Inventory what's in use

```bash
python scripts/find_colors.py <theme-folder> --palette "#152E38,#111B18,#104F4C,#c93d0d,#000000,#ffffff"
```

It lists every hex colour in `config/settings_data.json`, `templates/*.json` and `sections/*.json` with its JSON path
and marks the off-palette ones. Working through the connector? If you can run Python, save the files you read into a
scratch folder with the same paths and run the script there; otherwise read the JSON and list the colours by hand.
Also note the fonts (`type_*_font`) and **which sections use each colour group**, because changing a group repaints
every section on it (on Honey the header and footer share one group).

## Step 2: Plan the mapping

A table: setting or section · current · new · role · why. Roles from the guide:

- **Signature surfaces** (header, footer, announcement bar) already on-palette: keep.
- **Light surface** (page background): the guide's light colour. If the guide only gives pure white and the site uses
  an off-white, propose white but flag it: it's a visible sitewide change.
- **Dark surfaces:** the guide's darks; where a dark gradient lives.
- **Accent:** buttons, sale price, badges, links.
- **Text:** the guide's dark on light, white on dark and on saturated colours.
- **Off-palette leftovers:** nearest role, or list for the owner if it might carry meaning (a seasonal section).

Gradients: the theme's native gradient setting if it has one; otherwise section-level Custom CSS on chosen sections
(see the theme reference). The guide gives the stops; where to use it is your proposal, so say so. A design-tool
angle of -90° (top-to-bottom stops) is `linear-gradient(180deg, ...)`.

Fonts (only if asked, or as an offered extra): a Shopify-library handle; if the brand font isn't in the library,
the closest from `references/fonts.md` plus how to load the real one (Adobe Fonts or self-hosted, both need the
owner's web licence). Never upload font files the owner hasn't licensed.

**Freshness (up to 3, never applied without a yes):** while reading the theme, note what makes it look dated or
off-brand beyond colour (a disabled old campaign hero worth deleting, mismatched button styles) and offer it.

## Step 3: Contrast, then one yes

```bash
python scripts/contrast.py "#ffffff:#c93d0d" "#c93d0d:#111B18" --label "button text,accent on dark"
```

Check text on every surface, button text on buttons, badge text on badges, links on surfaces, and text against both
ends of a gradient. Fix failures by changing the pairing; if a brand colour can't pass anywhere it's needed, propose a
nearest shade for the owner. (No Python? The WCAG formula is in the script; compute it, or say it wasn't checked.)

Show the owner the plan: the before → after table grouped as page colours · buttons and badges · individual
sections · fonts (if any), which changes are sitewide, contrast results, extras offered, unconfirmed values. Write
nothing until they say yes.

## Step 4: Write, read back, look

1. Edit `config/settings_data.json` → `current` and the section JSON values from the plan. Keep `/* ... */` headers
   and ids; change only planned values. Validate: JSON parses, setting ids exist in the schema, colours are `#rrggbb`,
   font handles are real library handles.
2. Write to the staging theme (`references/store-access.md`; section code before templates). Read back and confirm
   only the planned values changed.
3. **Look at it on desktop and mobile:** with a browser tool, open the preview home page, a product page, a collection
   and the cart drawer at about 390 and 1440 pixels wide (and 1920 for the home page). Check the header, buttons,
   badges and text are readable. Without a browser, say the visual check wasn't run.
4. Theme code changed (rare)? Mark it `Nyla:`, save the file in `theme-mods/`, add a row to `THEME-SPECIFICS.md`.

## Step 5: Hand over

Tell the owner briefly: the before → after table, what's sitewide, contrast (all pass, or which pairing changed),
what's unconfirmed and what needs their licence. Say nothing about publishing unless they ask; if they do, follow
`references/theme-target.md` section 6 (on a store whose live theme is connected to GitHub, see
`references/github-stores.md`). **End the message with the preview link and "Your live store has not changed."**,
on the last two lines, after any question, so the owner sees exactly what to click. Nothing comes after them. Save the
table as `brand-theme-<YYYY-MM-DD>.md` in the project root (or give it in chat), and add to `THEME-SPECIFICS.md` any
colour-group facts you learned.

## Quick path (demo mode)

BRAND.md and design.md exist and the staging theme is settled: for a single request ("make the buttons our orange",
"use our dark green on the newsletter band"), read only the files involved, show before → after with the contrast
result, get the yes, write to staging, read back, and end with the preview link and "Your live store has not
changed." About a minute of work.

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
