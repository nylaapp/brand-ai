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
| A campaign in a sentence, with or without materials: "Launch our Black Friday sale: 25% off sitewide, 27 to 30 November", "Launch a campaign", "We're launching a new product" | Plan and ready | Section 2, then `shopify-storefront:campaign-launcher` |
| One change for a campaign: "Put the sale on the homepage", "Add a countdown" | Quick change | `shopify-storefront:campaign-launcher` (its quick path) |
| "Launch the campaign", "Stop the campaign", "The sale is over", "Take the sale down" | Launch or Stop | `shopify-storefront:campaign-launcher` |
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
the cro-audit add-on when that is installed, read-only. Without it, it says how to add the add-on and offers to
compare numbers the person shares (visits to the campaign page, orders from it, the store's usual conversion rate).
It never guesses numbers.

## 4. Hand off and finish

Hand off as `../start/references/doors.md` section 5 says. When campaign-launcher finishes, keep its hand-over (the
plan, the preview link, "Your live store has not changed.") and add the next step: "Show me the preview".

## Checklist before finishing

- [ ] The person's sentence passed on exactly; facts only, no approvals
- [ ] For a new campaign, the templates helper checked the library and its answer was said in one line
- [ ] Next step given as words to type; nothing about going live
