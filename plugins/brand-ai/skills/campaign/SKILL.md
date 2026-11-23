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
site and the drafts. Before handing off, this door checks whether a campaign template already exists, so the new
campaign page starts from it. The shared map of doors, words and hand-offs is `../start/references/doors.md`.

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
  (`../start/references/theme-target.md`). This door only reads.
- **Live only when the person asks.** Never suggest, offer or schedule going live. Launch reminders are reminders,
  not publishing. If the person asks to go live, follow `../start/references/doors.md` section 6.

## 1. Which mode

| The person says | Mode | Hand to |
|---|---|---|
| A campaign in a sentence, with or without materials: "Launch our Black Friday sale: 25% off sitewide, 27 to 30 November", "Launch a campaign", "We're launching a new product" | Plan and ready | Section 2, then `shopify-storefront:campaign-launcher` |
| One change for a campaign: "Put the sale on the homepage", "Add a countdown" | Quick change | `shopify-storefront:campaign-launcher` (its quick path) |
| "Launch the campaign", "Stop the campaign", "The sale is over", "Take the sale down" | Launch or Stop | `shopify-storefront:campaign-launcher` |
| "How did the campaign do?" | Results | Section 3 |

Pass the person's sentence exactly as written. When it already names the offer and the dates, campaign-launcher skips
its question and goes straight to the plan.

## 2. Is there a good campaign template?

Do this before handing off a new campaign, in a few seconds, by reading files only.

1. Find the preview theme's folder: the folder that holds `THEME-TARGET.md` or the brand files. If there is no such
   folder on this computer (the store is reached only through the Shopify connector), skip to step 4.
2. List `templates/page.campaign-*.json` in that folder, and read `campaigns/*/campaign.md` for each one's campaign
   type and dates.
3. A template is a good start when it was made for the same kind of campaign (sale, product launch, seasonal, gift
   guide). Prefer one whose campaign record shows it reached the preview or went live (`Status: exists` or `live`).
   Pick the most recent good one.
4. Say one line to the person and pass the same fact to campaign-launcher:
   - found: "Found the template from <campaign>. The new campaign page starts from it."
   - none: "No campaign template yet. This campaign creates one, and the next campaign starts from it."
   - not checked (no folder): say nothing; campaign-launcher checks existing campaigns itself.

The template itself is never edited for the new campaign: each campaign gets its own template, built from the
structure of the one found.

## 3. How did the campaign do?

Measuring results is not built into Brand AI yet. Say so in one line. Then:
- If the conversion audit add-on (`cro-audit:cro-audit`) is available, offer it for the campaign page, read-only.
- Otherwise, offer to compare numbers the person shares: visits to the campaign page, orders from it, and the
  store's usual conversion rate for the same period. Never guess the numbers.

## 4. Hand off and finish

Hand off as `../start/references/doors.md` section 4 says. When campaign-launcher finishes, keep its hand-over (the
plan, the preview link, "Your live store has not changed.") and add the next step: "Show me the preview".

## Checklist before finishing

- [ ] The person's sentence passed on exactly; facts only, no approvals
- [ ] Template check done (or skipped because there is no folder) and said in one line
- [ ] Next step given as words to type; nothing about going live
