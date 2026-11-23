---
name: blog
description: >-
  Brand AI's door for the store's blog, delivered as hidden drafts. Writes a new post (SEO and AI-answer friendly),
  rewrites an existing article in the brand's voice, decides what to post and when, and checks a post after it is
  live. Use when the person says "Write a blog post about …", "Write a buying guide for …", "Rewrite this article in
  our voice", "Put this guest post on brand", "What should we blog about this week?", "Set up blogging on a schedule",
  "I published the post" or "Did the post get indexed?". When Brand AI is installed, use this door instead of calling
  blog-generator, blog-rewriter, blog-autopilot or seo-audit directly.
---

# Blog

Outside the three jobs, on the same brand file and voice: the blog. Four skills do this work today, one per stage of
a post's life. This door picks one. The shared map of doors, words and hand-offs is `../start/references/doors.md`.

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

- **Brand files first.** Writing and planning need BRAND.md; rewriting needs BRAND.md and BRAND-VOICE.md. The skill
  this door hands to checks them and stops to ask when one is missing. This door doesn't repeat the check.
- **Staging only.** Posts are saved hidden. No theme changes.
- **Live only when the person asks.** Never suggest, offer or schedule making a post visible. If the person asks, the
  skill that made the post runs the go-live gate (`references/ground-rules.md` section 3).

## 1. Which mode

| The person asks for | Mode | Hand to |
|---|---|---|
| A new post from a topic: "Write a blog post about …", "Write a buying guide for …", "Make a how-to about …" | Write | `blog-generator:blog-generator` |
| An existing article in the brand's voice: a link, a document or pasted text; "Rewrite this article in our voice", "Put this guest post on brand" | Rewrite | `blog-rewriter:blog-rewriter` |
| What to post and when: "What should we blog about this week?", "Set up blogging on a schedule", "Is anything worth a post right now?" | Plan | `blog-autopilot:blog-autopilot` |
| A post that is now live: "I published the post", "Check my new blog post", "Did the post get indexed?", "How is the post doing in Google?" | Check | `seo-audit:seo-audit` |

A request to check facts in a post ("Fact-check this post", "Can we say this?") goes to the fact-check skill
(`fact-check:fact-check`) directly; the writing and rewriting skills also call it themselves.

## 2. Hand off and finish

Hand off as `../start/references/doors.md` section 4 says. Pass the topic, the article or link, and anything the person
gave. When the skill finishes, keep its result (the hidden draft and its preview link, or paste-ready text). Add no
next step: the person reviews the draft.

## Checklist before finishing

- [ ] One mode chosen; the article, link or topic passed on as given
- [ ] Nothing made visible; nothing about going live
