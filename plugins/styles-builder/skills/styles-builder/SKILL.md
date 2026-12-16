---
name: styles-builder
description: >-
  Runs behind Brand AI's theme door, where customers normally start.
  Guide for building on design.md (the brand visual guide, written deep by brand-capture) in a Shopify
  theme repo, extracting from a brand book or a reference store where one is given, and applying its tokens into the theme's settings_schema.json
  and settings_data.json. Brand agnostic. Covers the full token set a theme needs before pages get
  built on it: typography, color schemes, spacing, corner radius, shadows, buttons and component
  states. It also sets up the essentials a new theme needs to start building: logo and favicon,
  motion, input fields, variant pickers and swatches, and, if you opt in when it starts, brand
  styling on the starting theme's section templates. Non-destructive and only when needed: on a fresh theme it applies the whole
  brand look; on a theme that already has one it finds only the gaps (contrast, inconsistent fonts, colours or spacing,
  weak line spacing) and changes only those; once the theme is built and consistent it does nothing until the user asks. If BRAND.md or design.md aren't available yet, it asks once to create them now with brand-capture (or to be told where they are), runs it, and waits for it to finish. Use whenever the user
  says "generate design tokens", "create design.md", "set up the brand's colors and fonts in the
  theme", "match the reference store's look", "build a style guide from this brand book", "what do
  we need before building pages", "set up the logo and favicon", "get the theme ready to build
  on", or when the style is not built yet (design.md missing, theme still the starter's) or built but inconsistent. Built and consistent means nothing to do. A thin design.md alone does not start it.
user-invocable: false
---

# Styles Builder (brand agnostic)

`page-studio` and `page-audit` take visual values from `design.md`, the brand's visual guide.
When it is missing they stop and ask for it, and they never invent a value. This skill takes
brand-capture's deep `design.md` (plus a brand book or reference store, if the person gives one) and **applies the tokens into the theme's settings**, so every later page build
starts from the same values instead of re-deriving them section by section. Applying them to the theme
is the part no other skill in this marketplace does.

It holds no brand facts of its own and is reusable across any Shopify theme repo and any client.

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
  never carry on without it. With no person present, stop and report what is missing. If design.md is missing, Step 0 makes it
  through brand-capture first, as below.
- **Staging only.** Every change goes to the store's staging theme (an unpublished theme whose name contains
  "staging"), and to the `staging` branch when the theme is in a git repository. If none is remembered, settle
  it before the first change, offering to create "<live theme name> staging" (`references/theme-target.md` sections 3
  and 4). Never edit, push to or commit for the live theme.
- **Never overwrite a brand look that already exists.** Read the theme first (`references/modes.md`): a fresh theme
  gets the full build; an established one gets only the gaps found by measuring, shown as a table and approved before
  any write. When unsure, treat it as established.
- **Run only when needed.** It runs when the style is not built yet, or is built but inconsistent (a measured gap).
  When it is built and consistent, change nothing and say so. A thin design.md or a passing mention is not a reason
  to run (`references/modes.md`).
- **Live only when the person asks.** Never suggest, offer or schedule publishing. Only when the person asks in
  their own words in this chat, run the go-live gate (`references/ground-rules.md` section 3; `references/theme-target.md` section 7):
  checks first, then two confirmations, the second typed. End every change with the preview link and "Your live
  store has not changed."

## What this skill is NOT

- **Not `brand-capture`.** Brand identity — voice, story, claims, competitors, proper names — lives in
  `BRAND.md` and `BRAND-VOICE.md` and is that skill's job, and this skill needs its files: if `BRAND.md`
  or `design.md` isn't available yet, this skill runs brand-capture itself first (Step 0), never alongside
  or after, and its content isn't duplicated here. This skill only owns **visual** tokens: color, type, spacing, radius, shadow, buttons,
  components.
- **Not a ClickUp workflow.** This is theme-repo and staging-theme work only.
- **Not ongoing page editing.** Once `design.md` exists, `page-studio` and `page-audit`
  read it for every subsequent build. This skill runs when the style is not built yet or is inconsistent, and stops once it is built and consistent (a
  rebrand or a new brand book counts as a new request). See `references/modes.md`.

## How this fits with brand-capture

brand-capture runs first whenever `BRAND.md` or its deep `design.md` isn't available yet (Step 0).
This skill runs it itself, waits for it to finish, and never starts without both files. Both skills write
to `design.md`, so know which one does what:

- **`brand-capture`** writes a deep `design.md` as part of brand setup: values measured on the live
  site (at 1440 and 390 wide), from the scan and from the theme's settings, labelled `(from site)` or
  `(inferred)`, covering palette, type, spacing, corners, components and imagery plus product, collection and
  cart page measurements, hover and focus states, input fields, logo and favicon, and motion. It never overwrites a `design.md` that already exists; it adopts it and points
  `BRAND.md`'s `design_doc` key at it.
- **This skill** adds what a brand book or a reference store the person gives it can settle (named
  color schemes, every button state, parity tolerances) and, only here, applies the tokens into the
  theme's `settings_schema.json` and `settings_data.json`. It never asks whether to deepen `design.md`:
  depth is settled in brand-capture.
- **If a `design.md` already exists** (brand-capture's, the client's, or an earlier run of this skill), it
  is already deep and is the starting point, not something to replace. Read it and go straight to applying
  its tokens (Step 0f). Edit it only when the person gave a new source in this run (a brand book or a
  reference store); then show what would change and wait for a yes first. If it lacks an item of the deep
  set, don't measure it here and don't ask whether to deepen it: say which item is missing and point back to
  brand-capture's add-design mode (Step 0e).
- **Same file either way.** Use the same flat front matter and origin labels brand-capture uses (Step 3)
  so the file reads the same whichever skill wrote it. Leave `BRAND.md` to brand-capture: if its
  `design_doc` key doesn't point at the file yet, say so in the summary and have brand-capture adopt the
  file instead of editing `BRAND.md` here.

## Why this runs before any page gets built

A theme has no visual identity of its own until something sets one. Build a page before that happens and
every section invents its own padding, its own button radius, its own shade of the brand color — small
differences that don't show up section by section but add up to a site that looks hand-assembled rather
than designed. This skill is the step that gives every later build the same values to pull from, so
`page-studio` is filling in content and layout, never guessing brand values.

## Inputs (ask which the user has, in this order of preference)

1. **A brand book / style guide file** (PDF, Figma export, brand guidelines doc) — most reliable, use
   this first if available. Read it directly (pdf/figma/image tools as appropriate).
2. **A reference live store URL** — an existing site (the client's current site, or a competitor/inspiration
   named in `BRAND.md`) to extract computed values from.
3. **Direct answers in chat** — only for values not covered by 1 or 2, e.g. the user states a specific hex
   code or confirms a font license.

Multiple inputs can combine: e.g. a brand book for colors/fonts plus a reference store to confirm computed
spacing/button states in practice. When sources conflict, ask the user which wins rather than guessing.

## Step 0: Make sure BRAND.md and design.md exist (run brand-capture if they don't)

This skill builds on brand-capture's two files and never replaces them. If either is missing, it asks
once, in the opening message, as `references/ground-rules.md` section 1 says: "Create it now
(Recommended)", which runs brand-capture here, or "I will tell you where it is". There is no option to
carry on without the file. On "create it now" it **runs brand-capture itself**, waits for it to finish,
and only then carries on. It doesn't ask the user to go and run it, and it doesn't start extracting
tokens in the meantime.

### Opening questions: one message, before any real work

At the start of the run, ask everything this run needs from the person **once, in a single message**, so
they can answer and leave it running (brand-capture alone can take 10 to 20 minutes). The lookups in 0a
and 0b are read-only and take seconds, so do them first if you need them (the theme lookup uses the same
files), then ask and do nothing else until the answers are in. The optional step is offered here and
nowhere later: not after brand-capture finishes, not between steps, not at the end. If 0b says
brand-capture has to run, end the message with the ask from Step 0 and the heads-up from 0d, so one
message covers the questions and what runs next.

1. **Theme.** Settle which theme this run applies tokens to, following `references/theme-target.md`: use
   the staging theme the person already chose in this conversation or recorded in `THEME-TARGET.md` and say
   so in one line, or list the store's themes and settle one (section 3): an existing staging theme, or
   create "<live theme name> staging" (never the live theme). When the theme is in a git repository, settle
   the `staging` branch too (section 4). Remember the answer for every other skill. Don't ask again unless the person names a different theme. Offer
   "no theme for now" as an answer too: it changes no theme (the default is to apply the tokens to the
   theme); ask for a theme then if the person later wants one changed. The live theme is never edited (section 1 of that file).
2. **The optional step**, off unless the person says yes (`references/section-styling.md`):
   - **Brand styling:** apply the brand's spacing, colour schemes, radius and padding to the existing
     sections of the starting theme's templates.
   - **Which templates:** home, product, collection, page, blog, article, cart, search, or all.
   Skip this question when the answer to 1 is "no theme for now": the step changes the theme.

If the request already answers part of this ("also style the home page sections"), take it and ask
only the rest. Send the questions as short numbered choices, the recommended answer first. Keep the
answers: when brand-capture finishes (or at 0f if it didn't run), say them back in one line and carry on
without asking again.

**When one message isn't possible.** Split the questions only when an answer can't be given yet:
- **The store isn't clear**, so its themes can't be listed: ask which store first, then send the rest as
  one message.
- **brand-capture's own questions** (what to work from, where to save, the four setup questions) can only
  be answered by the client and are asked by brand-capture right after this message. Don't fold them in,
  and never answer them.
- **Approvals and choices that need details found later** stay where they are: an upload, a font download,
  the first push of the staging branch, a conflict between sources, a design.md change to confirm. They depend on what the
  run finds, and they are not offers of the optional step.
- **No person present** (a scheduled or unattended run): ask nothing, run no optional step, and say in
  the summary that it wasn't offered.

If something later suggests the optional step (the starter sections still carry the theme's demo look,
say), don't ask mid-run: list it in the summary as something they can ask for next. A person who asks for
it at any point gets it.

### 0a Look for the files

Use brand-capture's lookup (`references/brand-context.md` in that plugin): the theme repo or project
root, then the user's local environment, then the central brand directory
(`$BRAND_AI_HOME/brands/<slug>/`, default `~/.brand-ai/brands/<slug>/`), which holds the files or a
`BRAND-HOME.md` naming the staging theme's folder where they are, then memory and connected knowledge.
Resolve each file separately, and confirm each belongs to this store (its front matter `brand` or
`site` matches); a file for another store counts as missing. A design guide saved under another case
in the theme repo (for example `DESIGN.md`) counts as the client's `design.md`: use it as the source,
tell brand-capture about it so it adopts that file, and never create a second one. Note each file's
path and where it was found.

**Check the run marker now.** If `design.md` has a `styles_built:` line, styles-builder already ran: the look was built before. Run `theme_state.py detect` (Step 0g): if it says nothing to refine, skip the
opening questions and the rest of Step 0, say so in one line with the date, and stop; if it counts gaps, carry on in established mode.

### 0b Decide

| BRAND.md | design.md | What to do |
|---|---|---|
| found | found | Carry on: this is an update (0f). |
| found | missing | Run brand-capture. Its add-design mode writes only `design.md` and updates `BRAND.md` only to point `design_doc` at it (the Visual identity pointer, Sources, revision and change log); the rest of `BRAND.md` is untouched. |
| missing | found | Run brand-capture. It writes `BRAND.md` and `BRAND-VOICE.md`, adopts the existing `design.md` without overwriting it, and points `design_doc` at it. |
| missing | missing | Run brand-capture. A full run writes `BRAND.md`, `BRAND-VOICE.md` and `design.md`. |

### 0c Check that brand-capture can run

It needs four things. If any is missing, stop, say which, and do not write a `design.md` of your own.

- **The skill is available.** Check the session's skill list. If it isn't there, say so and give the
  install command for Brand AI, which includes it (`/plugin install brand-ai@brand-ai`).
- **A site or a brand book to work from.** Take a site URL from the request, then from the repo
  (README, theme config, a design doc), to pass along as a first guess; brand-capture asks the person
  for the site and any brand book itself. It reads a public site or a brand book, so a brand with
  neither yet can't be captured: say so, and ask for one (a public staging site works).
- **A person present.** It asks what to work from (a site, a brand book), which staging theme to save
  the files in, and four short setup questions (top 3 competitors, inspiration brands, who approves
  things, anything never to say) that only the client can answer. In an unattended or scheduled run,
  stop and say a person is needed.
- **The right setting.** brand-capture asks for Claude Opus 5.5 at high effort or above and says not to
  run it below that. If this session is below it, say so before starting and ask the user to switch; don't
  run it anyway.

### 0d Tell the user, then run it

Say it plainly before starting (at the end of the opening message, if it hasn't been sent yet): "BRAND.md
and design.md don't exist yet, so I'm running brand-capture
first. It asks what it can work from (a site, a brand book) and which staging theme to save the files
in, scans the site, asks you four short questions, and writes both files. For a typical store that is
about 10 to 20 minutes of working time (20 to 40 for a large site) and roughly USD 3 to 6 at its
recommended setting, not counting the time you take to answer." Those are brand-capture's own
estimates; check its effort section if they matter. Then invoke brand-capture with the Skill tool,
passing: the site URL, the theme repo path, the staging theme and folder if one is already settled (see
the opening questions), any brand book the user has already given you, and that the next step needs
`design.md` (so it must write or adopt one). brand-capture asks the person for the sources and the
staging theme itself, always, and saves the files in that staging theme's folder, so don't answer for them
or tell it to save anywhere else.

While it runs: relay its questions to the user, never answer them yourself, and never run this skill's
extraction alongside it or before it finishes. Keep the answers to the opening questions meanwhile: they
are carried out at 0f without asking again.

### 0e Check what came back

Before moving on, confirm that `BRAND.md` and `design.md` both exist at paths you can name; that
`BRAND.md`'s `design_doc` points at `design.md`; and each file's `status` (draft or approved). Carry any
visual questions still open in `BRAND-QUESTIONS.md` into Step 2, since they are gaps this skill may settle.
If brand-capture stopped early, couldn't render the site, or produced no `design.md`, stop and report
exactly what is missing; never fill the gap with a `design.md` written here.

Then check the deep set against `design.md`: product, collection and cart page measurements, hover and focus
states, input fields, logo and favicon, motion, and the §12 Shopify theme settings map (every settings group with a
value, the type scale complete from H1 to H6). Each must be present, or said plainly to be absent
("No animation"). If one is missing, say which, and ask brand-capture to fill it in (its add-design mode, which
measures only the missing items); don't ask the person whether to deepen `design.md`, and don't measure it here.

### 0f Then plan the work

1. A `design.md` now exists and is already deep: read it first and go straight to the next step. Change
   it only for a new source the person gave in this run (a brand book or a reference store): show what would
   change, wait for a yes, and only touch the sections that source affects. Update it where it lives.
2. **Settle the mode first (Step 0g, `references/modes.md`).** Carry out the answer to the opening question
   on the theme in **fresh** mode only; in established mode it is the gap fixes the person approves. Note the repo and staging
   branch. Fresh mode: either
   apply the tokens into `config/settings_schema.json` and `config/settings_data.json` on the staging theme
   (the default; never the live theme) through the theme's settings and the brand stylesheet, never by editing a
   base file, because a `design.md` with no theme applied recreates the gap this skill exists to close, or,
   if the answer was "no theme for now", change no theme. Don't ask again.
3. Say the plan back in one line, from the opening answers: the theme, whether tokens are applied, and
   whether the optional brand styling of the existing section templates runs (Step 7) and on which
   templates, or that it wasn't chosen. Don't offer it now: if it wasn't chosen it is skipped, and a run with
   no opening answers (nobody present) skips it.

## Step 0g: Settle the mode (fresh, established or completed)

Read `references/modes.md` and run `python scripts/theme_state.py detect <staging theme folder> --design <design.md>`.
The mode is measured from the staging theme, not asked (only "ambiguous" is asked, with "fill gaps only" first).
Say it in one line with the evidence, then:

- **completed** (a `styles_built` line in `design.md` or a styles-builder marker in the brand stylesheet): the look was
  built before. The script counts the measured gaps. None: stop, say it is built and consistent (with the date), change nothing.
  Some: established mode on those gaps only. A thin-looking design.md alone is not a gap; carry on with the original task without this skill.
- **fresh:** do the full build below, Steps 0.5 to 6 (every token into the settings, plus the brand stylesheet for custom CSS and
  fonts, with the font-file ask).
- **established:** do not apply `design.md` over the theme. Find gaps only (`modes.md` section "Established mode"):
  measure with `theme_state.py gaps` and the rendered theme at desktop and mobile, show the gap table (gap, where, now, proposed, why),
  wait for a yes, change only the approved rows in the lightest layer, prove nothing else moved. Steps 0.5 to 3 become the
  checklist the gaps are measured against, not a to-do list; Step 4 applies only the approved rows; Step 7 is skipped unless asked for.

## Step 0.5: The initial token set — what "ready to build on" means

Before a theme is ready for `page-studio` to build or edit pages against, these are the
things that need a settled value. Treat this as the checklist for Step 1's extraction and Step 3's
`design.md`. design.md is complete (brand-capture `design-template.md` §12): every item has a measured, stated,
inferred or `(proposed)` value, so the theme gets a full set of settings however little the brand book covers. Only
items that need a file or licence (logo, favicon, font files) stay `unconfirmed`, and the summary lists them.

- **Color schemes** — not just "the brand colors," but how they group into the named sets a Shopify
  theme actually uses (a scheme defines roles: text, background, button, border — see Step 4). At minimum:
  a primary/light scheme, and a dark or inverse scheme if the brand's site or book uses one anywhere
  (a footer, a promo band, a dark hero). Each scheme needs its role colors identified, not just a swatch list.
- **Typography** — font family per role (heading, body, and accent/display if the brand uses one),
  weights actually used (don't carry over every weight a font file ships with — list only the ones that
  appear), a complete type scale (H1 through H6, plus body and small/caption sizes, at desktop and mobile), line height per role,
  letter-spacing where the brand uses it (often headings only), and casing convention (sentence case,
  title case, or uppercase for eyebrows/labels).
- **Spacing and layout rhythm** — section vertical padding (desktop and mobile — these are almost always
  different), the gap between stacked elements within a section, the max container width(s) the brand's
  layout uses, and the grid/column gap for multi-column layouts (card grids, feature grids).
- **Corner radius** — a single brand radius is common, but check for more than one scale (e.g. a tight
  radius on buttons and inputs, a larger one on cards or image containers) rather than assuming one value
  covers every component.
- **Shadows** — many brands use none at all; confirm this rather than skipping it silently. If the brand
  does use elevation (cards, dropdowns, hover states), capture the actual shadow values (offset, blur,
  spread, color and opacity), not just "subtle shadow."
- **Buttons** — every variant the brand uses (primary, secondary, tertiary/text-link-style), and for each:
  default, hover, focus, and disabled states. A brand book often only shows the default state — note which
  states are inferred vs. shown.
- **Other components** — anything the brand treats consistently enough to be a token rather than a
  one-off: form inputs (border, focus ring, radius — often shares the button radius), badges/tags, dividers,
  the announcement bar if one exists. Don't invent a component the brand doesn't visibly have a convention
  for; a reference store with one styled form field is evidence, one styled anything-else is not.
- **Imagery** — aspect ratios by use (hero, card, product gallery), crop behaviour, and whether images
  get a consistent treatment (corner radius, border, duotone, grayscale on hover).
- **Logo and favicon** — the logo files (primary, and an inverse version if the brand uses a light logo on dark), the display height on desktop and mobile, clear space and minimum size if the brand book states them, and a square favicon. See `references/logo-favicon.md`.
- **Motion** — whether the brand uses any (page transitions, hover effects on cards and images, button transitions, add-to-cart feedback, scroll reveals), with durations and easing where it does and an explicit "no animation" where it doesn't. See `references/motion.md`.
- **Input fields** — background, text, border colour and width, radius, height and padding, placeholder colour, focus ring, error state and labels, plus checkboxes, radios and selects if the brand styles them.
- **Variant pickers and swatches** — pill or button style, radius and border; default, hover, selected, selected-hover and unavailable states; swatch shape and size; whether variant images show.
- **Everything else the theme exposes** — badges, prices, cart and drawers, product cards, popovers, search, icons. Walk the theme's own settings groups (`references/starter-setup.md`) and say which are set, which stay at the theme default with the brand's agreement, and which stay at the default with no evidence.

This list is what makes Step 1's extraction systematic instead of "grab whatever's easy to see." Work
through it in order; it's also the order `design.md`'s sections should follow (Step 3).

## Step 1: Extract tokens from the source

### From a brand book file
Read every page. Pull out, verbatim where stated:
- Primary/secondary/accent colors with hex/RGB values, and which named scheme each belongs to (e.g. "Scheme
  1: Light", "Scheme 2: Dark/Inverse") if the book defines schemes; if it only shows swatches with no scheme
  mapping, propose a mapping and flag it as inferred.
- Font families (headings vs. body vs. accent/display), with weights and license/source named if stated.
- Any defined type scale (e.g. H1 48px/1.1, H2 32px/1.2) — if the book only shows samples without sizes,
  measure proportions and flag as inferred.
- Button styles: primary/secondary/tertiary variants, corner radius, border treatment.
- Spacing/grid guidance if present.
- Imagery treatment: crop ratios, filters, radius, any consistent treatment shown across examples.

### From a reference live store
Do not eyeball rendered colors or guess font names from how text looks — measure them:
- Capture desktop and mobile widths (brand-capture measures at 1440 and 390); scroll slowly so lazy
  content loads (same capture discipline as the reference capture in `page-studio` Step 3b).
- Read **computed values** with `getComputedStyle` (or equivalent) for: background/text/border/link colors
  per distinct visual section (to infer named color schemes), font-family/size/weight/line-height/
  letter-spacing per heading level and body text, container max-width and section padding/gaps, button
  background/text/border color in default, hover, focus and disabled states, image aspect ratios and corner
  radius actually rendered.
- Note which colors repeat together as a set — that's a "scheme" even if the reference site never names it
  as one. Name schemes descriptively (e.g. "Light", "Dark/Inverse", "Accent") unless the user has names
  already in mind.
- Identify each font from the page, not from how it looks: the computed `font-family` stack, the
  `@font-face` rules (family name, weight, style, source host) and any font-service stylesheet link.
  Record the weights and styles actually used.
- **Font file check, now, not at the end.** For each family, note whether it is free and in Shopify's
  font library, and whether its files are already in the working directory. Any family that is
  neither (a paid or custom font, or a free font not in the library with no file on hand) goes on one
  list, and the person is asked for those files once, using rung 2 of "Sourcing a font that isn't in
  the theme or Shopify's library", before Step 4.
- Also measure: the logo's rendered height and file at desktop and mobile; the favicon links in the page head; transitions and hover effects (see `references/motion.md`); a real form's input styles in every state; and, on a product page with variants, every variant-picker and swatch state.
- If no rendered view is possible, say so plainly and name what failed — do not guess values from a
  text-only fetch, exactly as `page-studio` requires for its own captures.

### From direct chat answers
Only to fill specific named gaps (a hex code, a confirmed license) — never as the primary source when a
file or reference store is available.

## Step 2: Resolve conflicts and gaps

- When brand book and reference store disagree (e.g. book says one blue, live site renders a slightly
  different blue), ask the user which is current/authoritative — brand books go stale, live sites
  sometimes drift from guidelines.
- Fill every gap, and label it. A value no source covers gets a `(proposed)` value derived by brand-capture's
  rules (`design-template.md` §12: follow the brand's own pattern, complete the type scale on one ratio, one spacing
  unit, states from the palette, else the theme default named as such), with its reason in the same row. Apply
  proposed values to the theme like any other: they are theme settings, easy to change, and a blank setting would
  leave the theme's demo look in place. List them in the summary for the designer or approver to confirm.
- Never present a proposal as a brand fact, never propose a colour outside the brand's palette or a font family the
  brand didn't name (or name as a fallback), and never propose a licence, a logo or a font file. Those stay
  `unconfirmed` in `design.md` — `page-studio` checks a new font's licence with the Site Editor before using it, and
  that check is only as honest as this file.
- Flag anything inferred (a scheme mapping, a measured-not-stated type scale) as `(inferred)`, anything measured on
  a live store as `(from site)`, and anything filled by the rules as `(proposed)`, matching brand-capture's origin
  labels for the same situations.

## Step 3: Write design.md

`page-studio` and `page-audit` find this file through `BRAND.md`'s `design_doc` key and treat it
as the source for every visual value, so write it the way brand-capture's `design.md` is written
(lowercase name, same front matter and origin labels, below), covering:

- **Colour palette** — every named scheme, which colours it contains, where each is used (background,
  text, border, accent, link, button).
- **Typography** — families (heading/body/accent), the full scale from H1 to H6 plus body, small, button and
  label (size, line height, letter spacing, case, at desktop and mobile), weights, casing conventions, font
  licence status per family. For an asset-based font: file names, weights and styles, source URL,
  licence name, date downloaded and who approved.
- **Spacing and container widths** — section padding (desktop and mobile), gaps, max container width(s),
  grid/breakpoint values.
- **Corner radius** — per component family (buttons/inputs vs. cards/images) if the brand uses more than
  one scale; otherwise the single brand radius.
- **Shadows** — the actual values if the brand uses elevation, or an explicit "no shadows — flat design"
  line if it confirmed doesn't.
- **Buttons** — every variant (primary/secondary/tertiary/link-style), and default/hover/focus/disabled
  states for each.
- **Components** — form inputs, badges, dividers and any other element the brand treats consistently.
- **Imagery** — aspect ratios by use (hero, card, PDP gallery, etc.), crop behaviour, corner radius,
  consistent treatment (duotone, border, shadow).
- **Logo and favicon** — files, dimensions, display heights, minimum size and clear space, source and rights.
- **Motion** — each effect with where, duration, easing and source, or an explicit "No animation".
- **Input fields** — every measured property and state.
- **Variant pickers and swatches** — every state, shape, radius and border.
- **Shared styling contract** — the rule that sections of the same page family (e.g. all PLP card grids,
  all hero banners) must share these values, so future builds stay consistent without re-deriving them.
- **Shopify theme settings** — brand-capture's §12 map: every settings group with a value and its origin, so
  Step 4 applies a complete set.
- **Parity tolerances** — how close a rebuilt page must measure to a reference (pixel/percent tolerance on
  spacing, color delta tolerance) — propose sensible defaults (e.g. ±4px spacing, ΔE < 2 for color) and
  ask the user to confirm or adjust.

Front matter: the same flat `key: value` lines brand-capture's `design.md` uses (no nesting, no quotes):
`brand`, `parent_doc: BRAND.md`, `status` (draft or approved, same as `BRAND.md`), `revision` (+1 on every
write), `last_updated`, `measured` (date and viewports, or "not measured"), `styles_built` (written at the end of a run: date, theme id and mode), and `source` (the brand book
file or reference store URL). Label a value `(from site)` when measured on a live store, `(inferred)` when
concluded from the sources, and `(proposed)` (with its reason) when it fills a gap; values taken as stated from a
brand book are labelled `(from brand book)`. Leave any `(client)` line
as the user wrote it. Keep brand identity content (voice, claims, competitor names) out entirely — link to
`BRAND.md` instead of repeating it.

## Step 4: Apply to the theme

In **established** mode this step applies only the gap rows the person approved, never the whole token set (`references/modes.md`); every rule below still applies to each change.
Read this whole step before writing anything. Shopify's settings system has specific shapes for each
kind of token, and treating them all the same way is the most common way this step goes wrong.

### What Shopify actually gives you to work with

- **Colors have three different setting types, and they're not interchangeable.** A theme has exactly
  one `color_palette` (lives only in `settings_schema.json`, 2–20 named colors, keyed by *usage* —
  `primary`, `accent` — never by appearance like `blue`). Sections reference a palette color as
  `settings.colors.<key>`, so editing the palette's hex value propagates everywhere that key is used — this
  is the lever to pull for "change the brand's primary color everywhere." Separately, a
  `color_scheme_group` defines named *schemes* (Dawn's convention: something like Background 1, Background
  2, Inverse, Accent 1, Accent 2 — there's no fixed platform limit, but more than 5 or so gets hard for a
  site editor to pick between meaningfully), and each scheme maps **roles** — text, background, buttons,
  borders — to actual colors. Sections and blocks then pick a `color_scheme` by reference. **This is why
  color work is the highest-risk part of this step**: remapping brand colors into existing scheme slots
  changes every section that references that scheme, and Shopify's theme editor does not check contrast
  when you do it. Check every role combination a scheme produces (text-on-background, text-on-button)
  against WCAG AA (4.5:1 for body text) before calling a scheme done — a scheme that looked fine as
  swatches can produce unreadable text once applied.
- **Spacing, corner radius and shadows have no dedicated setting type.** Unlike colors and fonts, Shopify
  doesn't have a `spacing` or `border_radius` or `shadow` input type. These are built with plain `range`
  settings (numeric, in px or rem) that feed CSS custom properties in the theme's stylesheet. This means
  two things: first, the schema enforces nothing about what's a *reasonable* value beyond the `min`/`max`/
  `step` you set — a radius range with no sane max will happily accept a value that breaks the button's
  layout, so set bounds that reflect the brand's actual scale, not arbitrary ones; second, the Liquid
  setting and the CSS variable it feeds can drift out of sync if a section's CSS hardcodes a value instead
  of reading the custom property. Don't fix that by editing the section: override it with a scoped rule in
  the brand stylesheet (see `references/theme-code-standards.md`), and edit the base file only if nothing
  else works, fenced and registered.
- **Typography is font-picker only.** The `font_picker` setting type draws from Shopify's font library —
  it can't point at an arbitrary custom font file. If the brand's typeface isn't in Shopify's library, it
  has to be uploaded as a custom theme asset and referenced via `@font-face` in the theme's CSS, which
  means it sits outside the normal settings/presets system — note this in `design.md` so `page-studio`
  knows the font isn't swappable via the theme editor the way a `font_picker` value is.
- **Buttons and components still have no native type.** They're `range`/`select`/`color` settings read
  into CSS, same as spacing — the guardrails above apply equally.

### Before writing

1. Pull the latest staging theme (`shopify theme pull --theme <staging theme id>`, or the repo's own
   command from `AGENTS.md`) and check `git status` first — Admin edits can be stale otherwise.
2. When the theme is in a git repository, work on the `staging` branch (or a `staging-<slug>` branch
   merged into it), never the live branch, and bring it up to date with the live branch first
   (`references/theme-target.md` section 4).
3. **Grep before you add.** Before creating any new setting ID, search the existing
   `settings_schema.json` and the section Liquid/CSS for something that already covers the token (an
   existing radius range, an existing color scheme slot). Reusing an existing ID means every section
   already wired to it picks up the new brand value for free; adding a parallel new ID means you now have
   to go find and update every place that should use it, and anything missed quietly keeps the old look.
4. Read `references/theme-code-standards.md`.

### Mapping tokens in

- **Color schemes** → remap into the theme's existing `color_scheme_group` slots first (Dawn-based themes
  already define several; reuse the slots and change their role colors rather than inventing new scheme
  names) unless the user explicitly wants a full reset with new scheme names. After remapping, check every
  scheme's role combinations for contrast (see above) — this is not optional, because a silent contrast
  failure is invisible until a real visitor can't read the button text.
- **Typography** → the theme's existing type settings (`font_picker` values, base size and scale-ratio
  `range` settings) in `settings_schema.json`/`settings_data.json`. Keep the number of distinct weights
  actually enabled small — each additional weight/family Shopify's font library serves is extra page
  weight; a brand book listing six weights of one family doesn't mean the theme should load all six if the
  site only uses two of them in practice. See `references/theme-code-standards.md` for writing these files.
- **Spacing, radius, shadows, buttons** → same reuse-first rule. Set `range` `min`/`max`/`step` to bound
  values the brand's own scale would plausibly need, not platform maximums — a reviewer two years from now
  should be able to tell from the schema's bounds roughly what this brand's scale looks like.
- Never hardcode a token into Liquid/CSS where a theme setting already exists to hold it — this is the
  same rule `page-studio` enforces, and it applies doubly here since this skill is what makes
  those settings exist in the first place.
- If a brand font isn't already in the theme or Shopify's font library, or it is a free font whose
  files are not yet in the working directory, follow "Sourcing a font that isn't in the theme or
  Shopify's library" below, which starts by asking the person for the font files. Never substitute a lookalike silently, and flag the
  font in `design.md` as an asset-based font, not a `font_picker` value.

### Logo and favicon

Follow `references/logo-favicon.md`. The pickers only take files from the store's Files area, so an upload is a store-level change that needs the user's explicit yes naming file, source, size and rights. Set the logo heights from measured numbers.

### Motion

Follow `references/motion.md`. Use the theme's own animation settings first, turn them off for a brand with no animation, and always honour reduced motion.

### Input fields, variant pickers and swatches

Find the theme's own settings for them (ids differ by theme version; `references/starter-setup.md`), set them from the measured states, and check contrast for every state in every colour scheme, including selected and unavailable variants.

### Sourcing a font that isn't in the theme or Shopify's library

Work down this ladder and stop at the first rung that works. Never skip to a lookalike.

1. **Already there.** Check the theme's `assets/` and the repo's font notes. Then check whether the
   family is in Shopify's font library (search for it in the theme editor's font picker; if you
   can't check, say so and treat it as not confirmed). If it is, set it with the existing
   `font_picker` setting: nothing to download, and it stays swappable in the theme editor.
2. **Files supplied, or ask for them.** Look for the font files in the working directory (the
   theme's `assets/`, the brand book package, the repo's font folder). If the family is not a free
   font that Shopify's library serves, **and** its files are not in the working directory, stop and
   ask the person for the files. Do this for every family in that state, in one message, before
   writing the font into the theme. Say, in plain words:
   - which family and which weights and styles are needed (only those the brand uses);
   - why: "This font is not in Shopify's free library, so the theme needs its own copy";
   - what to send: `woff2` files preferred (`woff` or `ttf` also work), one per weight and style,
     with the licence or purchase proof, from the brand's designer, the foundry or the brand book
     package;
   - where to put them: the working folder, or paste the file path. Give numbered steps if they
     need to find or move the files.

   Also offer the free route (rung 3) when the family is free and open-licence, and "use a named
   substitute" (rung 4) if they have no files. Wait for the answer. If they don't answer, mark the
   family `unconfirmed` in `design.md`, keep the theme's current font and say so in the summary;
   never guess or swap silently. Once files arrive, confirm they are licensed for web use and for
   this store, then install them (next subsection).
3. **Free and exact, found online, only with permission.** Only for a free, open-licence family
   when the person prefers it to supplying files. Do this only when every point holds:
   - **Identify the exact family** from the brand book or from the live site: the computed
     `font-family`, the `@font-face` rules and the font URLs it loads. Match the same family, the same
     weights and the same styles the brand actually uses. A near match is a lookalike, so it doesn't
     count.
   - **Check the licence.** It must be free to self-host and redistribute: SIL Open Font License,
     Apache 2.0 or Ubuntu Font License. The source must be official: the family's own page or
     repository on Google Fonts, the foundry's own free download, or an official open-source
     package. A commercial, trial, demo or unknown-licence font stops here: mark the family
     `unconfirmed` and go to rung 4.
   - **Ask before downloading.** Tell the user the file names, the exact source URL, the size and
     the licence, and wait for an explicit yes. Download into the scratch folder, not the repo.
   - **Check what you got:** the file type (prefer `woff2`), that it has the weights and styles
     needed, and that the licence text came with it.
4. **Can't be sourced legitimately.** Say so plainly and offer two choices: the user supplies
   licensed files (asked for again, with the same details as rung 2), or approves a named free substitute. A substitute is a deviation: record it in
   `design.md` with the reason, who approved it and the date. Never choose one silently, and never
   download an unlicensed copy.

### Installing a font as a theme asset

Follow the repo's own font steps in `AGENTS.md` first; where it is silent:

- Use the theme's `assets/`, not the store's Files area, which is store-level. Add only the weights
  and styles in use, named as the repo's asset naming requires, and keep the licence text in the repo
  if the licence requires it.
- Add one `@font-face` per file in the repo's stylesheet (family, weight, style, `font-display: swap`,
  a `woff2` source through the theme's asset URL), then point the `--font-*` tokens at the family.
  Don't hardcode the family anywhere a token already holds it.
- Edit only the staging theme settled in Step 0, and push only the touched files. Never the live theme (`references/theme-target.md`).
- Verify on the rendered page, not the file: the computed font-family and weight on a heading and on
  body text, each font file returning HTTP 200, no flash of unstyled text on a fresh load, mobile too,
  and the `theme check` count unchanged.
- Record it in `design.md` as an asset-based font: file names, weights and styles, source URL, licence
  name, date downloaded, and who approved. The `font_picker` setting is unchanged, and the font is not
  swappable in the theme editor.

## Step 5: Verify

- **Desktop and mobile, always.** Every check of how something looks (a page, section, draft, style or screenshot) is done at both desktop (1440x900) and mobile (375x812), never one alone. Name the viewport beside each visual result. If one can't be loaded, mark that check "Can't tell" and say so; never assume one view from the other.
- Load the theme in `shopify theme dev` (or the repo's dev command) and visually confirm colors/fonts/
  buttons/radius/shadows actually render as specified — reading the JSON back is not verification.
- Spot-check at least one page in each defined color scheme and at least one button in each state
  (default/hover/focus/disabled). Check text-on-background and text-on-button contrast visually in each
  scheme, not just the one the homepage happens to use.
- Check at least one narrow mobile width (375px or similar) specifically for spacing and button radius —
  CSS overrides for these tend to break first at narrow widths, not on desktop.
- Favicon in a fresh private window's tab; logo at both heights with no layout shift; motion with reduced motion on; input focus and error states; every variant-picker state, including selected and unavailable.
- Re-run `shopify theme check` (or the repo's equivalent) and compare against the baseline from before this
  change — flag anything that changed count.

## Step 6: Push, log, summarize

- Push only to the staging theme settled in Step 0, scoped to the exact files touched. It is never the
  live theme. When the theme is in a git repository, commit only those files on the `staging` branch and
  push only that branch. Same rule as every other theme-affecting skill in this roster
  (`references/theme-target.md` sections 1 and 4).
- **Write the run marker** (`references/modes.md`, "When it runs, and when it stops"), only if this run changed something: `styles_built: <date> (theme <id>, mode <mode>)` in `design.md`'s
  front matter and the `styles-builder: completed` comment at the top of the brand stylesheet. It records that the look was built; whether to refine it is decided by measuring, not by the marker.
- Log an entry in the repo's QA log if one exists, noting the source (brand book file name, or reference
  store URL) and what was applied vs. only documented.
- Final summary, short: what `design.md` now contains, what was and wasn't applied to the staging theme's settings, anything left `unconfirmed` that the user should resolve, any contrast issues found and how
  they were resolved, whether brand-capture had to run in this session (its mode and where its files are), whether
  `BRAND.md` points at the file through `design_doc` (if not, have brand-capture adopt it), which fonts were installed as theme assets (from where,
  under which licence), which of logo, favicon, motion, inputs and variant pickers were set and which groups stayed at the theme default, whether the optional section styling in Step 7 ran (what changed on which templates; if it didn't, one line saying they can ask for it next), which starting-theme files, if any, were edited and where they are registered, the "Implementing this in the theme" section written in `design.md`. End with the hand-over line (`references/theme-target.md` section 6): "Done on the preview (your staging theme, <name>). Preview: <link>. Your live store has not changed." Say nothing about publishing unless the person asks.

## Step 7 (optional): Brand styling on the existing section templates

Only if the person said yes to it in the opening questions (or asked for it in the request); it is never offered later. Fresh mode only, unless the person asks for it by name in established mode. Follow `references/section-styling.md`: apply the brand's spacing, colour schemes, radius and padding to the existing section templates. It runs on the staging theme settled in Step 0 (never the live theme; `references/theme-target.md`), is limited to the templates the user named, shows a table first, and verifies against a baseline. It changes how the sections look, never what they say or show: copy and images are `page-edit-content`'s job, and section order is `page-edit-design`'s. Template JSON is written by the theme editor too: follow `references/theme-code-standards.md` before changing it.

## Never

Do not overwrite a brand look that already exists: on an established theme, change only the gap rows the person approved, add rather than replace, and leave on-brand, consistent values and the person's own custom CSS as they are. Do not guess a theme is fresh; when unsure, treat it as established. Do not run when the theme is built and consistent: change nothing and say so. Do not start because design.md looks thin. Do not skip writing the run marker after a run that changed something.
Do not leave a theme setting without a value because the sources are silent: fill it with a labelled `(proposed)`
value and its reason. Do not present a proposal as a brand fact, propose a colour outside the brand's palette or a
font family the brand didn't name, or propose a licence, logo or font file — those stay `unconfirmed`. Do not start, or write a `design.md` of your own, when `BRAND.md` or brand-capture's `design.md` is
missing: ask once (create it now, or tell me where it is), then run brand-capture yourself on "create it now" and wait for it to finish. Do not answer brand-capture's setup
questions for the user, and do not run it below the setting it asks for. Do not duplicate brand identity content that belongs in `BRAND.md`. Do not create a new theme
setting id where an existing one already covers the token. Do not remap a color scheme without checking
its role combinations for contrast. Never edit or push to the live theme, and never suggest or offer publishing (`references/theme-target.md`); do not ask which theme again once it is settled, unless they name another. Do not claim a visual check passed without having loaded the actual rendered theme. Do not download a
font without the user's explicit yes naming the file, source, size and licence. Do not download one that
isn't free to self-host from its official source, and do not use a lookalike without the user's recorded
approval. Do not upload anything to the store's Files area without the user's explicit yes naming the file, source, size and rights. Do not ask whether to deepen `design.md` or measure the deep set here; brand-capture owns that, so name a missing item and point back to it. Do not offer the optional step after the opening questions, and do not ask the opening questions one at a time. Do not change section settings outside the templates the user named, and do not change copy, images, section order or section count. Do not edit a file the starting theme owns to change a styling value an override can do. Fence and register any unavoidable edit. Do not rename, reorder or delete existing setting ids.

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
