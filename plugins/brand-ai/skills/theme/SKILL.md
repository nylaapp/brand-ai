---
name: theme
description: >-
  Brand AI's door for making the whole site look like the brand: colours, fonts, type scale, spacing, buttons,
  inputs, logo and favicon, set in the theme on the preview with a contrast check and a before and after table. Picks
  a quick change, colours and fonts, or the full style setup. Use when the person says "Make the site match our
  brand", "Make the site look on brand", "Apply the new branding", "Use our brand fonts", "Make the buttons our brand
  colour", "Set up the full style", "Get the theme ready to build on" or sends hex codes or a palette. When Brand AI is
  installed, use this door instead of calling theme-editor or styles-builder directly. Not for one page or one
  section (the page door).
---

# Theme

Job 1, second step: the site styled to the brand. Two skills do this today. theme-editor maps the brand's colours
and fonts onto the theme through the Shopify connector or the Shopify CLI, with a quick path for one change.
styles-builder sets the full style (type scale, spacing, corners, shadows, buttons, inputs, logo, favicon) through the
Shopify CLI. This door picks one. The shared map of doors, words and hand-offs is `../start/references/doors.md`.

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
- **Use the Brand AI words** in `../start/references/doors.md` section 1.

## Ground rules (every run)

These come before every step below. The full text is `references/ground-rules.md`; where it and a step below disagree,
the stricter rule wins.

- **Brand files first (required: BRAND.md and design.md).** The skill this door hands to checks them before any work
  and stops to ask when one is missing: create it now, or say where it is. This door doesn't repeat the check.
- **Staging only.** Every change goes to the preview (the staging theme), never the live theme
  (`../templates/references/theme-target.md`). This door changes nothing itself.
- **Live only when the person asks.** Never suggest, offer or schedule going live. If the person asks, hand to
  `brand-ai:templates` (`../start/references/doors.md` section 7).

## 1. Which mode

| The person asks for | Mode | Hand to |
|---|---|---|
| One named change to the whole look: "Make the buttons our brand green", "Use our dark green on the newsletter band" | Quick change | `brand-ai:theme-editor`, asking for its quick path |
| The brand's colours (and fonts, when named) across the site: "Make the site match our brand", "Apply the new branding", "Use our brand fonts", hex codes or a palette | Colours and fonts | `brand-ai:theme-editor` |
| The full style: type scale, spacing, corners, shadows, buttons and their states, inputs, variant pickers, logo, favicon, motion; "Set up the full style", "Get the theme ready to build on", "Generate design tokens", "Match the reference store's look" | Full style setup | `brand-ai:styles-builder` |
| Accessibility of the look: "Check contrast across the site", "Is the site accessible?" | Accessibility | `brand-ai:a11y` (the a11y helper; read only unless fixes are asked for) |

**When it is unclear**, ask one question in the option window:
- "Colours and fonts (Recommended)": a few minutes, works with the Shopify connector.
- "Full style setup": colours, fonts, type scale, spacing, buttons, inputs, logo and favicon; needs the Shopify CLI.

**One page or one section** ("make this button green", "change this section's colours") belongs to the page door:
say so and give the phrase.

## 2. Hand off and finish

Hand off as `../start/references/doors.md` section 5 says. Pass the mode, the person's words, and any brand book,
palette or reference store they gave. When the skill finishes, keep its hand-over (before and after table, preview
link, "Your live store has not changed.") and add the next step: "Tighten up the homepage". After colours and fonts,
also say once: "For the full style (type scale, spacing, buttons, logo), type: Set up the full style."

## Checklist before finishing

- [ ] One mode chosen; site-wide look only, not one page
- [ ] Brand book, palette or reference passed on as given
- [ ] Next step given as words to type; nothing about going live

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
