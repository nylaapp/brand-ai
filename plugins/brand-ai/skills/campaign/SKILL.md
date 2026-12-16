---
name: campaign
description: >-
  Brand AI's door for launching marketing faster. Turns one sentence about a sale, product launch or seasonal
  campaign into a dated plan, then readies the site on the preview (campaign page from a template, announcement bar,
  homepage hero, optional countdown), drafts email, SMS and ads, and sets Launch and Stop reminders. Use when the
  person says "Launch a campaign", "Launch our Black Friday sale", "Plan our holiday sale", "We're launching a new
  product", "Put the sale on the homepage", "Add a countdown", "Stop the campaign", "The sale is over" or "How did the
  campaign do?", or sends a campaign brief, graphic or video. When Brand AI is installed, use this door instead of
  calling campaign-launcher directly.
---

# Campaign

Job 3: launch marketing faster. campaign-launcher does the work: one question at most, one plan, one yes, then the
site and the drafts. Before handing off, the templates helper checks whether a campaign template already exists, so
the new campaign page starts from it. The analytics helper answers how a campaign did. The shared map of doors, words and hand-offs is `../start/references/doors.md`.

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

- **Brand files first (required: BRAND.md, BRAND-VOICE.md and design.md).** campaign-launcher checks them before any
  work and stops to ask when one is missing. This door doesn't repeat the check.
- **Staging only.** Every website change goes to the preview (the staging theme), never the live theme
  (`../templates/references/theme-target.md`). This door only reads.
- **Live only when the person asks.** Never suggest, offer or schedule going live. Launch reminders are reminders,
  not publishing. If the person asks to go live, hand to `brand-ai:templates` (`../start/references/doors.md`
  section 7).

## 1. Which mode

| The person says | Mode | Hand to |
|---|---|---|
| A campaign in a sentence, with or without materials: "Launch our Black Friday sale: 25% off sitewide, 27 to 30 November", "Launch a campaign", "We're launching a new product" | Plan and ready | Section 2, then `brand-ai:campaign-launcher` |
| One change for a campaign: "Put the sale on the homepage", "Add a countdown" | Quick change | `brand-ai:campaign-launcher` (its quick path) |
| "Launch the campaign", "Stop the campaign", "The sale is over", "Take the sale down" | Launch or Stop | `brand-ai:campaign-launcher` |
| "How did the campaign do?" | Results | `brand-ai:analytics` (section 3) |

Pass the person's sentence exactly as written. When it already names the offer and the dates, campaign-launcher skips
its question and goes straight to the plan.

## 2. Is there a good campaign template?

Before handing off a new campaign, ask the templates helper (`brand-ai:templates`, its template library) with the
campaign in the person's words, for example "Black Friday sale, 25% off sitewide". It reads files only and answers in
seconds:
- found: "Found the template from <campaign>. The new campaign page starts from it."
- none: "No campaign template yet. This campaign creates one, and the next campaign starts from it."
- no local copy of the theme: it says so; campaign-launcher checks existing campaigns itself.

Say its one line to the person and pass the same fact to campaign-launcher. The old template is never edited: each
campaign gets its own template, built from the structure of the one found. Skip the check for a quick change, a
launch or a stop.

## 3. How did the campaign do?

Hand to the analytics helper (`brand-ai:analytics`, campaign results). It reads the campaign page's numbers through
the cro-audit add-on when that is installed, read-only. Without it, it says who can add the add-on and offers to
compare numbers the person shares (visits to the campaign page, orders from it, the store's usual conversion rate).
It never guesses numbers.

## 4. Hand off and finish

Hand off as `../start/references/doors.md` section 5 says. When campaign-launcher finishes, keep its hand-over (the
plan, the preview link, "Your live store has not changed.") and add the next step: "Show me the preview".

## Checklist before finishing

- [ ] The person's sentence passed on exactly; facts only, no approvals
- [ ] For a new campaign, the templates helper checked the library and its answer was said in one line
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
