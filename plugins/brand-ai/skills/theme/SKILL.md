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
| One named change to the whole look: "Make the buttons our brand green", "Use our dark green on the newsletter band" | Quick change | `shopify-storefront:theme-editor`, asking for its quick path |
| The brand's colours (and fonts, when named) across the site: "Make the site match our brand", "Apply the new branding", "Use our brand fonts", hex codes or a palette | Colours and fonts | `shopify-storefront:theme-editor` |
| The full style: type scale, spacing, corners, shadows, buttons and their states, inputs, variant pickers, logo, favicon, motion; "Set up the full style", "Get the theme ready to build on", "Generate design tokens", "Match the reference store's look" | Full style setup | `styles-builder:styles-builder` |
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
