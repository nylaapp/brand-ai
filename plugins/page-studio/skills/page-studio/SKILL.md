---
name: page-studio
description: >-
  Runs behind Brand AI's page door, where customers normally start.
  The front door for Shopify page work. Use when a request spans several jobs ("improve the homepage
  and apply the top fixes", "audit it and fix what matters", "change the headline and restyle the
  section"), when it isn't clear which job is wanted, or when someone only wants an existing change
  checked on the rendered page, pushed to the chosen theme, or reverted. It decides the job and
  hands it to the right skill: page-audit (find where a page falls short, read-only), page-create
  (something new: a page, a section, a section type), page-edit-content (change the words, images or
  links of something that exists) or page-edit-design (change the layout, order, spacing, colour or
  style of something that exists), and chains them in order. For a request that clearly names one
  job, those skills trigger directly. Brand-agnostic, built for the Site Editor. Not for blog posts
  (use blog-generator or blog-rewriter) and not for accessibility, speed or theme-code audits (use theme-audit).
user-invocable: false
---

# Page content studio

The front door. It does no page editing itself: it works out which job a request is, hands it to the
skill that owns it, and chains the jobs in order when a request needs more than one. The shared
delivery steps (baseline, verify, ship to the staging theme, revert, QA log) live here in `references/`, and the
three editing skills run them themselves. Brand-agnostic; brand facts come from the brand files, never
invented.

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

<!-- shared:asking (from shared/blocks/asking.md; edit that file and run scripts/sync-shared.sh, never this copy) -->
## How to ask (every run)

Ask only what the brand files, the request and the page don't already answer.

- **One batch.** Ask everything still missing at once: up to three short questions in one question window (or a
  numbered list where there is none). Never one question per message.
- **Multiple choice, with a default.** Each question has two to four options. The one you recommend comes first,
  marked "(Recommended)", and it is what happens if the person skips that question; say so in one line.
- **The same names everywhere.** Give each option a letter and a short name once ("A. Short and direct") and use
  exactly that letter and name in the plan, the question, the change pack and the last message. Never re-letter or
  reorder options between the plan and the question.
- **Never a default** for going live, deleting, spending money, or saving straight to the live store (text saved in
  the Shopify admin, such as a product description, is live at once). Each of these is its own question, asked
  plainly, with no option preselected.
- If a later step turns up something new, ask it then, again in one batch.
<!-- /shared:asking -->

## Ground rules (every run)

These come before every step below. The full text is `references/ground-rules.md`; where it and a step below disagree, the
stricter rule wins.

- **Brand files first.** Before handing off, check the files the chosen skill requires: page-audit and page-create
  need BRAND.md, BRAND-VOICE.md and design.md; page-edit-content needs BRAND.md and BRAND-VOICE.md; page-edit-design
  needs BRAND.md and design.md. If one is missing, stop and ask once: create it now or tell me where it is
  (`references/ground-rules.md` section 1). Never carry on without it.
- **Staging only.** Every change goes to the store's staging theme (an unpublished theme whose name contains
  "staging"), and to the `staging` branch when the theme is in a git repository. If none is remembered, settle
  it before the first change, offering to create "<live theme name> staging" (`references/theme-target.md` sections 3
  and 4). Never edit, push to or commit for the live theme.
- **Live only when the person asks.** Never suggest, offer or schedule publishing. Only when the person asks in
  their own words in this chat, run the go-live gate (`references/ground-rules.md` section 3; `references/theme-target.md` section 7):
  checks first, then two confirmations, the second typed. End every change with the preview link and "Your live
  store has not changed."

## The skills

| Skill | Job | Writes to a theme? |
|---|---|---|
| `page-audit` | Find where a page falls short against what its type should do; rank fixes with owners; keep `PAGE-AUDIT.md` | No, read-only |
| `page-create` | Make something **new**: a page, a section on a page, or a new section type | The staging theme, through a local working copy (Shopify CLI) or the Shopify connector |
| `page-edit-content` | Change what something that **exists says or shows**: words, images, links, alt text, SEO fields | The staging theme, through a local working copy (Shopify CLI) or the Shopify connector |
| `page-edit-design` | Change how something that **exists looks or is arranged**: layout, order, spacing, colour, type, styles, responsive behaviour | The staging theme, through a local working copy (Shopify CLI) or the Shopify connector |

Each editing skill ends with the same steps, defined once in this folder: capture a baseline, verify
on the rendered page, push only the touched files to the staging theme (never the live theme) and pull them back as proof.

**Two routes to the theme.** The setup check picks one. The **CLI route** (Shopify CLI signed in, a
local working copy, `theme check`, a check before anything is sent) is the default and wins when
both are ready. The **connector route** (`references/connector-route.md`) works with no CLI, when
the Shopify connector can read and change themes on the right store: it reads and writes only the
files a change touches, checks the change on the private staging theme right after writing it, and can't
run `theme check`. The safety rules are identical on both.

## Which job is this?

| The person says... | Hand to |
|---|---|
| "Improve the homepage", "what's wrong with this page", "what should we fix" | `page-audit` |
| "Build a page for X", "add a testimonials section", "make a new section for team members" | `page-create` |
| "Recreate this page from <url>", "build our home page like <site>" | `page-create`: the reference's layout, the brand's design system (`design.md` and the theme settings); the brand guidelines win any conflict, unless the person says otherwise |
| "Change the headline", "fix the typo", "swap this image", "make the button go to X" | `page-edit-content` |
| "Move this section up", "make the hero shorter on mobile", "change the colours", "restyle the button" | `page-edit-design` |
| "Do row HOME-02" | Read the row; its type decides: words, images or links go to `page-edit-content`; layout, order or style to `page-edit-design`; something new to `page-create` |
| One request that is both content and design | Do the content first, then the design, each as its own change with its own baseline and check |
| A document listing changes (a Word or Google Doc, an email) | `page-edit-content` shows one change list for every item first (its step 2); design items in it then go to `page-edit-design` as their own changes |
| "Make the description of <product> sound more like us", any product, collection or page description | Not a theme change: the words are written (the copywriter, where installed) and pasted in the Shopify admin. `page-edit-content` step 4 says how; no review first |
| Only wants an existing change checked | Run `references/verify.md` here; no edits |
| Only wants an existing change pushed to the staging theme | Run `references/ship-to-draft.md` here (it needs a passed verification) |
| "Undo that", "revert the change on staging" | Run `references/revert-mode.md` here |
| Unclear | Ask one short question: "Do you already know what you want changed, or should I review the page first?" |

**The line between content and design.** A section reorder is design. A button's label is content and
its style is design. Swapping an image is content; changing its size, crop or position is design. Adding
a new section, or a new page, is create, even when it only reuses an existing section type.

Invoke the chosen skill with the Skill tool, passing the page, the theme and anything already known.
Don't answer its questions for the person.

## Setup check first

Once the job is known, and before handing off, run `references/setup-check.md` for that skill's
column (for a chain, the column of the most demanding skill in it). Assume the person isn't
technical: check silently yourself, and walk them through anything missing one step at a time, in
plain words, re-checking after each step. For a job that writes to a theme the check also picks the
route (CLI, or the Shopify connector when there is no CLI). Tell the skill you hand to that the
check passed and which route was chosen, so it isn't repeated. Nothing is handed off until the
required items pass.

## Which theme?

For any job that writes to a theme, settle the theme once, before handing off, with
`references/theme-target.md`: use the staging theme the person already chose in this conversation or recorded in
`THEME-TARGET.md` and say so in one line; if there is none, settle it (section 3): pick an existing staging theme, or
create "<live theme name> staging" on a yes, and remember it for every skill that follows. When the theme is in a git
repository, settle the `staging` branch too (section 4). Don't ask again unless the person names a different theme.
The live theme's files are never edited. `page-audit` only reads, so it uses the remembered theme if there is one and
never needs the question.

## The chain

```
page-audit  ->  (the person picks rows)  ->  page-create | page-edit-content | page-edit-design
                                                         |
                                       baseline -> edit working copy -> verify -> ship to chosen theme
                                                         |
                                               live theme: never edited (staging only)
```

1. **Audit** when the person hasn't decided what to change. It writes `PAGE-AUDIT.md` with ranked rows;
   nothing is edited until the person picks rows.
2. **Create or edit** the picked rows this theme owns, one skill at a time, each as its own change.
3. **Verify and ship** run inside each editing skill; a failed check goes back to the edit and nothing
   ships.

Run one step at a time and tell the person where they are and what comes next. If they only want one
step, stop after it.

## Rules that hold for every step

- **Desktop and mobile, always.** Every check of how something looks (a page, section, draft, style or screenshot) is done at both desktop (1440x900) and mobile (375x812), never one alone. Name the viewport beside each visual result. If one can't be loaded, mark that check "Can't tell" and say so; never assume one view from the other.
- **The staging theme, settled once or created.** It is always an unpublished theme. The live theme's files are never edited or pushed to. Publishing happens only when the person asks in their own words, through the go-live gate (`references/theme-target.md` sections 6 and 7, `references/ship-to-draft.md`).
- **Only verified changes are pushed, and only the touched files.** No bare pushes. (Connector
  route: nothing renders before the write, so the rendered verification follows the write on the
  private staging theme; `references/verify.md`.)
- **Only picked rows are acted on.** A recommendation nobody chose stays an open row.
- **Never type a password or credential** for the person; blocked access is reported and handed back.
- **Brand facts come from the brand files** (`BRAND.md`, `BRAND-VOICE.md`, `design.md`), never from
  memory. A missing required brand file stops the job until it is created or found
  (`references/ground-rules.md` section 1).
- **Hard limits win.** Tracked booking links, regulated wording, brand look: what the person said must
  not change overrides every recommendation.
- **Plain language for the Site Editor**: someone on the marketing, content or operations side who
  describes what a visitor sees, not where it lives in the theme.

## Shared files

| Where | What |
|---|---|
| `references/baseline-and-change-pack.md` | What to capture before any edit, and the one-file record carried through a change |
| `references/freshness.md` | Content and layout refresh ideas offered by `page-audit`, `page-edit-content` and `page-edit-design` |
| `references/verify.md` | The checks that prove a change on the rendered page |
| `references/setup-check.md` | What each skill needs set up first, which route to the theme to use, and how to guide a non-technical person through each missing piece |
| `references/connector-route.md` | Changing the staging theme through the Shopify connector when there is no CLI: detection, the exact calls, the guards, the read-back proof |
| `references/theme-target.md` | The staging theme and staging branch: settle once, remember, protect the live theme, the go-live gate |
| `references/ship-to-draft.md` | Pushing to the staging theme, pull-back proof, the log, the hand-over |
| `references/revert-mode.md` | Restoring a theme to its baseline and proving it |
| `references/qa-entry-format.md` | The QA log entry |
| `../page-audit/references/` | Intake and goal questions, the page-type playbook, observation recipes, the `PAGE-AUDIT.md` format |

Each skill points to the files it needs, so any of them can be used on its own.

## Checklist before finishing

- [ ] Setup check run for the receiving skill before handing off; anything missing was guided step by step
- [ ] The job was identified and handed to the owning skill, not done here (verify, ship and revert
      requests excepted)
- [ ] A mixed request was split into one change per skill, content before design
- [ ] The person knows where they are in the chain and what comes next
- [ ] The staging theme was settled once and reused; nothing was pushed except verified files to it; it was never the live theme
- [ ] Every change ended with the preview link and "Your live store has not changed."; publishing was never suggested
- [ ] No credential was typed or passed on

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
