---
name: fact-check
description: >-
  Brand AI helper for checking claims in copy, pages and posts before they go out, with guardrails for regulated
  claims (health and medical, safety, "clinically proven", statistics, ingredient and material facts). Returns each
  claim with a verdict, a source and safer wording. Called by the voice, page, campaign and blog doors, and answers
  directly: "Can we say this?", "Fact-check this post", "Is this accurate?", "Check this before we publish". When
  Brand AI is installed, use this helper instead of calling fact-check directly.
user-invocable: false
---

# Fact-check (helper)

Checks what a piece of writing claims against sources that can settle it, and against the brand's own claim limits in BRAND.md. The work is done by fact-check. It flags and verifies; it never approves a claim on the brand's behalf. The shared map of doors, helpers and words is `../start/references/doors.md`.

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

- **Brand files first.** BRAND.md's Claim limits and never-say list are part of the check when they exist; pass their
  location. fact-check also works without them and says so.
- **Staging only.** It changes nothing; it returns a report and safer wording.
- **Live only when the person asks.** Nothing here goes live.

## What it hands to

| The person asks for | Mode | Hand to |
|---|---|---|
| "Can we say <one claim>?" | One claim | `fact-check:fact-check`, with the claim and BRAND.md's Claim limits |
| "Fact-check this post / this page / this copy", a pasted text, a file or a link | A piece of content | `fact-check:fact-check` |
| A door finished copy that states facts (numbers, materials, results, safety) | After writing | `fact-check:fact-check`, with the new copy |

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
