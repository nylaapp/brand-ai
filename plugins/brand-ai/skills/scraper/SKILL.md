---
name: scraper
description: >-
  Brand AI helper for looking at a live page quickly: what it says (title, headings, copy, links), how it is laid
  out at desktop and mobile (sections, first screen, calls to action, popups, fonts and colours as measured), and
  which theme a preview link really shows. Pictures only on request. Read only. Called by the page and start doors,
  and answers directly: "What does the homepage look like on mobile?", "Is there a popup on the first screen?",
  "Read this page", "Which theme is this preview showing?". When Brand AI is installed, use this helper instead of
  calling site-reader directly. Not for speed scores (the a11y helper).
user-invocable: false
---

# Scraper (helper)

A fast, cheap look at a live page, as text and measurements, so a door can decide what to do without opening a browser. The work is done by site-reader. A scan of a whole website for brand facts is part of brand setup (the brand door), not this helper. The shared map of doors, helpers and words is `../start/references/doors.md`.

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

- **Brand files first.** Not needed: this helper only reads public pages.
- **Staging only.** It changes nothing. It can confirm that a preview link shows the preview theme and not the live one.
- **Live only when the person asks.** Nothing here goes live.

## What it hands to

| The person asks for | Mode | Hand to |
|---|---|---|
| "What does <page> look like?", "Read this page", "Compare desktop and mobile" | Read a page | `site-reader:site-reader` |
| "Is there a popup on the first screen?", "What's above the fold on mobile?" | First screen | `site-reader:site-reader` |
| "Which theme is this preview showing?" | Check a preview | `site-reader:site-reader` (it reports the theme id) |
| "Show me a picture of it" | Pictures | `site-reader:site-reader`, asking for pictures |
| "Scan our whole site for the brand" | Not here | Say this is part of brand setup and give the phrase "Set up my brand from <your site>" |

## Hand off and hand back

Hand to the skill in the table with the Skill tool, by its id, passing what the person or the calling door gave
(the page, the text, the file, the mode) and anything already known in this conversation (the store, where the
brand files are). Pass facts only, never approvals. Let it ask its own questions and run its own checks. If it is
not available, give the install steps in `../start/references/doors.md` section 4 and stop.

When it finishes, keep its result and return to the door that called with one line on what came back. This helper
never calls a door or another helper.

## Checklist before finishing

- [ ] One mode chosen; what the person or the door gave passed on as given
- [ ] The skill behind it ran its own checks; nothing approved on anyone's behalf
- [ ] One line handed back to the calling door; nothing about going live
