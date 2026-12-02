---
name: brand
description: >-
  Brand AI's door for the brand file every other skill works from (BRAND.md, BRAND-VOICE.md, design.md). Sets up a
  new brand from the website and any brand book, applies the client's answers or a new brand book, researches the
  competitors, and shows what the brand file says. Use when the person says "Set up my brand", "Set up my brand from
  example.com", "Onboard a new client", "Here's our brand book", "Here are the answers to the brand questions", "We are
  rebranding", "Set up our store defaults", "Research our competitors", "Show me our brand" or "What's in our brand file?". When Brand AI is
  installed, use this door instead of calling brand-capture or competitor-research directly.
---

# Brand

Job 1, first step: the brand file. This door picks the mode and hands the work to brand setup, or to the
competitors helper for research; both do it with their own questions and checks. Showing the brand file it does
itself. The shared map of
doors, words and hand-offs is `../start/references/doors.md`.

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

- **Brand files first.** Brand setup makes the brand files; competitor research needs BRAND.md. Each skill checks its
  own files. Showing the brand file needs BRAND.md: if it is missing, say so and give the phrase that makes it.
- **Staging only.** Brand setup settles the preview theme at the start of a store project and saves the brand files
  in its folder. Nothing is pushed to the store. This door changes nothing itself.
- **Live only when the person asks.** Never suggest, offer or schedule going live. If the person asks, hand to
  `brand-ai:templates` (`../start/references/doors.md` section 7).

## 1. Which mode

| The person says | Mode | Hand to |
|---|---|---|
| "Set up my brand (from <site>)", "Onboard a new client", "Create the brand file" | Set up | `brand-ai:brand-capture` |
| "Here's our brand book" (attached or linked), "Use our brand guidelines" | Update from a document | `brand-ai:brand-capture` |
| "Here are the answers to the brand questions", the client's reply pasted in | Apply answers | `brand-ai:brand-capture` |
| "We are rebranding", a new name or direction | Fresh set up | `brand-ai:brand-capture` (it keeps the old file under a dated name) |
| "Set up our store defaults", "Add the store questions" (shipping, discounts, who approves, the blog byline) | Store defaults | `brand-ai:brand-capture` (its store-defaults run writes STORE.md and leaves the brand file alone) |
| "Change <something> in the brand file" | Request | `brand-ai:brand-capture` (it logs requests until the client confirms them) |
| "Research our competitors", "How do we compare?", "Refresh the competitor research" | Competitors | `brand-ai:competitors` (the competitors helper) |
| "Show me our brand", "What's in our brand file?", "What are our claim limits?" | Show | This door, section 2 |

Brand setup decides between its own modes (new, add-design, apply-answers and the rest); pass the person's words and
attachments, and let it choose. Brand setup needs a person present to answer its questions: never start it from a
scheduled or unattended run.

## 2. Show the brand file

1. Find `BRAND.md` with the lookup in `references/ground-rules.md` section 1, and confirm it is this store's.
2. If there is none, say: "There is no brand file for this store yet." and give the phrase: "Set up my brand from
   <your site>". Stop.
3. Otherwise reply with:
   - one line: where it is, its revision, date and status (draft or approved);
   - the **Quick reference** section of BRAND.md, as written;
   - one line per related file that exists: BRAND-VOICE.md (voice), design.md (look), COMPETITORS.md (date),
     BRAND-QUESTIONS.md (how many questions are open);
   - if `BRAND.html` sits next to BRAND.md: "For the full readable copy, open BRAND.html", with its path as a link.
4. For a specific question ("What are our claim limits?"), quote only that section. Change nothing.

## 3. Hand off and finish

Hand off as `../start/references/doors.md` section 5 says. When the skill finishes, keep its report and add the next
step from section 6 of the same file (after set up: "Make the site match our brand").

## Checklist before finishing

- [ ] One mode chosen; the person's words and attachments passed on as given
- [ ] No brand file written or changed by this door
- [ ] Next step given as words to type; nothing about going live
