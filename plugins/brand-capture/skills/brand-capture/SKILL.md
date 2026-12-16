---
name: brand-capture
description: >-
  Runs behind Brand AI's brand door, where customers normally start.
  One-time brand setup for a new client. Always asks first whether the brand has an existing store
  or website and an existing brand book (or other brand documents) to work from, and which theme is
  the store's staging theme (offering to create one from the live theme when there is none), where
  the brand files are saved. Scans the brand's public website (About, story, mission and
  values pages, careers and news, locations, products with prices, types and colors, site colors and
  fonts, blog style, social links, disclaimers) and reads any brand book it is given, asks four
  short setup questions (top 3 competitors, 2 or 3 non-competitive inspiration brands, who approves
  brand-level decisions and who approves copy before it goes out, anything never to say or claim), then the store's
  defaults that rarely change (shipping, how discounts apply, gifts with purchase, where sale buttons go, the email
  tool, the blog byline) so campaign and blog skills never ask them again, studies each inspiration
  brand for what the brand can learn from it, then writes BRAND.md (the single
  source of truth for brand identity that every other skill reads) and BRAND-VOICE.md (how the brand
  sounds, kept in its own file), design.md (the brand's complete visual system, measured, stated or
  clearly proposed where the sources are silent: palette, the full H1 to H6 type scale, spacing,
  corners, components, imagery and a value for every Shopify theme setting), a readable BRAND.html copy for the client, and at
  most four follow-up questions, all saved in the staging theme's folder so later customization
  and every other skill find them there, with an optional shared copy of the non-confidential files
  for the rest of the team. Finally points the project's agent files and skills at
  BRAND.md. Works for any kind of store or business, in Claude Code, Cowork, Claude projects, Codex
  and ChatGPT. Use when the user says "capture the brand", "set up the brand file", "create
  BRAND.md", "onboard a new client", "brand setup", "set up the store defaults", or applies a client's
  answers to brand questions; and whenever another skill needs BRAND.md and it doesn't exist.
user-invocable: false
---

# Brand capture

Build `BRAND.md` once, at a client's setup, so no skill ever asks about the brand again. The brand's own material is
the source: its website, and any brand book it already has. Read them, don't interview the client. Always ask first
what exists (a site or store, a brand book) and which theme is the staging theme, and in the same message the four
things neither can say. What the reading can't settle becomes at most four follow-up questions. Every file is saved
in the staging theme's folder, so the brand files sit with the theme that every later change goes to first. Once they
are written, the person can also ask for a shared copy for the rest of the team; the staging theme's folder stays the
source of truth.

```
0. Locate → 1. Ask what to work from and where to save, then four setup questions and the store defaults
→ 2. Scan the site, read the brand book → 3. Read and judge
→ 4. Write BRAND.md, BRAND-VOICE.md, design.md, STORE.md + questions
→ 5. Validate → 6. Client copy (BRAND.html) → 6b. Optional shared copy → 7. Link the project → 8. Report
```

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
- **Every question goes in the option window.** Ask each question to the person with the question tool
  (`AskUserQuestion` in Claude Code and the Claude desktop app; load it first with ToolSearch if it is only
  listed by name). Never write a question as plain chat text with numbered lists or "reply same" when the tool
  exists. Each question gets a short header, 2 to 4 clear options with a one-line meaning each, the best
  guess first and marked "(Recommended)", and the tool's built-in "Other" for typed answers (a link, a name, a
  folder path). Put what a previous capture or the repo already shows into the options, so the person only
  clicks. The tool takes at most 4 questions per call, so split longer sets into calls of up to 4 (several
  calls in a row is fine). Only when the environment has no question tool (a plain chat, ChatGPT, Codex), write
  the questions as one numbered message instead. Applies to every question in this skill and its references:
  Step 0 folder, Step 1, Step 6b shared copy, Step 7 linking, and the mode choice when BRAND.md already exists.

## Ground rules (every run)

These come before every step below. The full text is `references/ground-rules.md`; where it and a step below disagree, the
stricter rule wins.

- **This skill makes the brand files** (BRAND.md, BRAND-VOICE.md, design.md) that every other skill requires. It
  reads any it finds first and never overwrites one without reading it.
- **The staging theme is settled here, at the start of the store project.** Step 1 (question C) asks which theme is
  the staging theme, offers to create "<live theme name> staging" when there is none, and settles the `staging`
  branch when the theme is in a git repository (`references/theme-target.md` sections 3 and 4). The brand files are
  saved in that theme's folder. Nothing is pushed to the store.
- **Live only when the person asks.** This skill never publishes, merges or pushes anything live, and never
  suggests it.

## Effort (read before starting)

Single use and high value: it runs once per client, and every other skill relies on the result.

**Model and effort:**
- **Use:** Claude Opus 5.5 at the highest effort available (xhigh or max).
- **Minimum for an acceptable result:** Claude Opus 5.5 at high effort. Below that, don't run it.
- **If you're running below the recommended setting** (Opus 5.5 at high, or another model), say so in the first
  message and in the report's "Run" line. Ask the reviewer to check the address, store and claim conflicts by
  hand: those are what lower settings miss first.

| | Typical store | Large or complex site |
|---|---|---|
| Working time, start to report (not counting waits for answers) | 10 to 20 minutes | 20 to 40 minutes |
| Of which the scan script | about 1 minute | 1 to 2 minutes |
| Web requests | 40 to 80 | 60 to 150 |
| Working context | about 80,000 tokens | about 150,000 tokens |
| Budget, Opus 5.5 at high or above | about USD 3 to 4 | about USD 4 to 6 |

Measured on Anna Sheffield (691 products, two stores, 10 known conflicts on the site) on 2026-10-05, same site and
same answers:

| Setting | Time | Cost (estimate) | Conflicts caught |
|---|---|---|---|
| Opus 5.5, xhigh | 36 min, including waits for answers and about 20 pages read by hand (before the scanner fixes) | about USD 3.60 | 10 of 10 |
| Opus 5.5, high | 10 min | about USD 3.20 | 8 of 10: missed a homepage still sending walk-ins to an old address, and the treated-stones disclosure |
| Sonnet 5.5, high | 6 min | about USD 1.50 | 8 of 10: missed treated stones and the gemstone-lore wording rule. Not recommended |

All three wrote a usable, category-correct file with 4 sensible questions; the difference is how many conflicts
reach the client. Cost is an estimate from token counts at API list prices, not a bill; on a Claude Pro plan,
expect a noticeable share of one 5-hour window. Stop and tell the person if the working time passes 40 minutes or
the cost passes USD 10: something is looping. Never run two captures in the same folder at once: they overwrite
each other's files.

| File | Read at |
|---|---|
| `references/discovery.md` | Steps 2 and 3: where facts live, the reading checklist, reading a brand book, conflicts, choosing the 4 questions, claim rules by category, competitors, studying inspiration brands |
| `references/brand-home.md` | Steps 0, 1, 6b and 7: asking for a local folder and the staging theme, finding and writing its folder, `BRAND-HOME.md`, moving existing files, the optional shared copy |
| `references/theme-target.md` | Step 1: choosing or creating the staging theme, the staging branch when the theme is in a git repository, and remembering both (the same file the theme skills use; sections 1 to 5 and 8 apply here) |
| `references/brand-context.md` | Step 0: the lookup order for files that already exist |
| `references/brand-template.md` | Step 4: the exact layout of BRAND.md (other skills depend on its headings) |
| `references/voice-template.md` | Step 4: the exact layout of BRAND-VOICE.md (the validator checks its headings) |
| `references/design-template.md` | Step 4: the layout of design.md, and where its values come from |
| `references/client-questions.md` | Step 4: the layout of BRAND-QUESTIONS.md, with worked examples |
| `references/report-template.md` | Step 8 |
| `references/brand-contract.md` | When someone asks how other skills should use BRAND.md |
| `scripts/scrape_site.py` | Step 2: the scan (Python 3 standard library, no installs) |
| `scripts/validate_brand.py` | Step 5 |
| `scripts/brand_html.py` | Step 6 |
| `scripts/link_brand.py` | Step 7 |
| `scripts/brand_section.py` | Prints one section or key, for skills that read BRAND.md; for Voice it also prints BRAND-VOICE.md |

## Rules

- **Desktop and mobile, always.** Every check of how something looks (a page, section, draft, style or screenshot) is done at both desktop (1440x900) and mobile (375x812), never one alone. Name the viewport beside each visual result. If one can't be loaded, mark that check "Can't tell" and say so; never assume one view from the other.
- **It's for any business.** Never ask a question or write a rule that only fits one category unless the scan
  found that category. A jewellery store gets no medical questions; a clinic gets no materials questions.
- **BRAND.md and BRAND-VOICE.md are identity only**, and only this skill writes them, only when the client asks.
  Site problems, post lists, procedures and deep competitor research live elsewhere (template: "What stays out").
- **Voice has one home.** The detail (how it sounds, signature phrases, do / don't pairs, words to avoid) is written
  in BRAND-VOICE.md only; BRAND.md's Voice section is a pointer plus the three words. Terminology and Claim limits
  stay in BRAND.md: they are naming and compliance rules, not tone.
- **One default voice, exceptions below it.** The brand's expression will and should vary by surface (web, email,
  social, a restricted ad platform), but BRAND-VOICE.md leads with the version of the brand that makes the most sense
  in general (How it sounds), and itemizes only the important exceptions under Where it changes ("Instagram: far less
  formal"). Never write a separate voice per channel.
- **Always ask what to work from.** Step 1 asks whether the brand has an existing store or site and an existing brand
  book, on every new capture and every add-design run, even when the request already names a site, the repo has one,
  or another skill called you. A brand book that is given is read and used; a site that looks like enough is never a
  reason to skip the question.
- **Always settle the staging theme.** Step 1 also asks which theme is the store's staging theme, on every new
  capture (a remembered staging theme is offered first), and offers to create "<live theme name> staging" when there
  is none. The brand files are written in that theme's folder, at its root: not in the theme's own folders, never in
  `assets/` (public), and nothing is pushed to the store. Without a staging theme ("Not now", or not a Shopify store),
  say so and use the central brand directory (`references/brand-home.md`).
- **A shared copy is only a copy.** Step 6b offers it once, after the files are written. The staging theme's folder
  stays the source of truth: copy, never move, and the local file wins if the two differ. Only BRAND.md,
  BRAND-VOICE.md, design.md, BRAND.html and COMPETITORS.md go; BRAND-QUESTIONS.md and BRAND-REQUESTS.md never leave
  the local folder (`references/brand-home.md` section 8).
- **Setup needs a person.** If no one can answer the setup questions (an unattended or scheduled run), don't
  start: say that brand-capture needs a person present, and stop.
- **Competitors and inspirations come from the client.** Never research or suggest other brands unless the
  person explicitly asks you to suggest.
- **Facts come from sources.** Quote mission, values and founding-story language verbatim (short quotes) with the page
  URL or document name, only from text saved in the evidence folder (page text, or a text copy of the brand book).
  Anything you conclude is labelled `(inferred)`; anything a brand book states is labelled `(from brand book)`.
- **Never invent** founders, dates, awards, prices, results, certifications or names. When two sources disagree (two
  pages, or the site and the brand book), write neither: it becomes a Q-id (`discovery.md` §3a).
- **A `(client)` line is never overwritten by a scan.** Client answers outrank the site.
- **Don't duplicate other docs.** design.md owns visual values; repo skills own procedures. BRAND.md links them.
- **design.md is complete, and honest about where each value comes from.** It is always a full design guide that a
  Shopify theme can be set from, however little the sources cover: every theme settings group and every type level
  (H1 to H6, body, small, button, label) has a value. Each value is measured on the live site `(from site)`, stated by
  the brand book `(from brand book)`, concluded from them `(inferred)`, or, where no source covers it, `(proposed)`:
  derived from the brand's own stated values by the rules in `design-template.md` §12, with the reason written next to
  it. A proposal is never presented as a brand fact, and it never adds a colour outside the brand's palette or a font
  family the brand didn't name (or name as a fallback). Only things that need a file or a licence (logo, favicon, font
  files) may stay open, and each says what the theme uses meanwhile. An existing design.md (the client's or the
  repo's) is never overwritten: it is the source, and BRAND.md points to it; a missing §12 is added in add-design mode.
- **Read only on the web.** Public pages, robots.txt honoured, fixed caps. Never sign in, never submit forms.
  Follow the host repo's own device and browser rules.
- **Scratch stays out of the repo.** The scan JSON and the evidence folder go to a temp or scratch folder.

## Step 0: Locate

1. **Site URL (a first guess only):** from the request; else from the repo (README, theme config, a design doc).
   Step 1 always asks the person to confirm it, so it is never taken as settled.
2. **Look for existing files first**, following `references/brand-context.md` (project root, user local environment,
   central brand directory and the folder its `BRAND-HOME.md` names; memory, CLAUDE.md and connected knowledge add
   supporting facts only and never count as an existing BRAND.md).
   **Where the files go:** the folder of the staging theme the person chooses or creates in Step 1 (question C;
   `references/brand-home.md`): BRAND.md, BRAND-VOICE.md, BRAND-QUESTIONS.md, BRAND-REQUESTS.md and BRAND.html in
   uppercase, and design.md (lowercase, as other docs already refer to it), all at that folder's root. Nothing is
   written until the theme is settled. If the folder already has a `design.md` (any case), it is the visual source:
   don't generate another (Step 4). Files found in the central directory or another folder are moved in only on the
   person's yes (`brand-home.md` section 7). With no staging theme (no Shopify store, or "Not now") or no filesystem
   (a chat), `brand-home.md` section 6 says where they go.
3. **A local folder to save in.** If item 2 found no remembered folder (no `BRAND-HOME.md` `path`, no
   `THEME-TARGET.md`) and the current folder isn't a theme's, ask once, before Step 1's message, for the person to
   create one and tell them where (`brand-home.md` section 2 has the wording). Create nothing, and no parent
   folders, without saying the exact path first. Once the folder exists and is remembered, never ask again for
   that project. Skip it with no file system, with no Shopify store, or when the person says "Not now" to a staging
   theme.
4. **Mode:**
   - **new:** no BRAND.md yet. Full run; it writes BRAND.md, BRAND-VOICE.md and design.md.
   - **add-design:** BRAND.md exists but no design.md does (`design_doc: none`, or the key is missing), or a design.md
     exists but lacks an item of the deep set (`design-template.md`, including the §12 theme settings map). In the second case, measure only the missing
     items, show the person what would be added, and on their yes append just those sections: existing values and
     `(client)` lines are never changed or overwritten, `revision` goes up and the file's Change log gets a row.
     The steps below are for the first case. Run Step 1's
     sources question, and its staging theme question if the files aren't already in a staging theme's folder (not
     the four setup questions), then Steps 2, 3 (visual part only), 4 (design.md), 5 and 6, then
     set `design_doc: design.md` in BRAND.md, replace its Visual identity with the pointer and summary, add a Visual
     identity row to Sources, bump `revision` and add a Change log row (Mode `add-design`, Sections: Visual identity,
     Sources). Nothing else in BRAND.md changes.
   - **apply-answers:** BRAND.md exists and the client's answers to BRAND-QUESTIONS.md (or the setup questions)
     have arrived. Change only the answered lines, label them `(client, <date>)`, mark each question
     `Answered <date>: <answer> (from <who>)`, bump `revision`, add a Change log row, and re-run Steps 5 to 6.
     A voice line goes in BRAND-VOICE.md: bump that file's `revision` and Change log too, and add a Voice row to
     BRAND.md's Change log so BRAND.md's revision moves with it. A visual answer goes in design.md the same way
     (its own revision and Change log, plus a Visual identity row in BRAND.md's).
     Set `status: approved` with `approved_by` and `approved_on` only when the approver says the file is right.
     Open lines in `BRAND-REQUESTS.md` are not answers: leave them alone unless the client's message confirms one;
     then apply it like an answer and mark the line `done <date>`. Unconfirmed requests can go to the client as
     questions in the next round.
   - **BRAND.md exists and the request is anything else:** don't rewrite it. A change of direction (a rebrand, a
     new name) is a new capture: rename the old file `BRAND-<YYYY-MM-DD>.md` and run **new**. Other change
     requests go to `BRAND-REQUESTS.md`, and are applied in an apply-answers run only once the client confirms
     them. (Verify, refresh and upgrade modes come in a later version.) When the request is ambiguous, ask in the
     option window: "Fresh capture (rename the old BRAND.md and start again)" or "Refresh only (check the site, log
     changes in BRAND-REQUESTS.md)".
   - **store-defaults:** BRAND.md exists and the person asks to set up (or redo) the store defaults, or another skill
     offered it. Ask only the store questions (`references/store-defaults.md` section 2, prefilled from STORE.md if it
     exists, from BRAND.md and the site otherwise), write or update `STORE.md` next to BRAND.md, and report. BRAND.md
     and the other files don't change. A single "from now on" change needs no run: any skill makes it
     (`references/ground-rules.md` section 1b).
   - **split-voice:** BRAND.md exists from before BRAND-VOICE.md did (no `voice_doc` in its front matter, Voice
     written out in full; the scan's `repo.brand_md.voice_doc` is empty) and the client or reviewer asks for the
     voice to be separated. Move, don't rewrite: create BRAND-VOICE.md from `references/voice-template.md` with the
     Voice lines carried over word for word (origin labels with them) and the "Rules that stay in BRAND.md" section
     filled in; replace BRAND.md's Voice with the pointer and the three words; add `voice_doc: BRAND-VOICE.md` to
     the front matter and `(full voice guide: BRAND-VOICE.md)` to the Quick reference line; add a Voice row to
     Sources; bump `revision` and add a Change log row (Mode `split-voice`, Sections: Voice, Quick reference,
     Sources). Confirm every moved line appears unchanged in BRAND-VOICE.md, then run Steps 5 to 6. Nothing is
     researched or reworded.

## Step 1: Ask what to work from and where to save, then the four setup questions

**Sources and the staging theme: always asked, first.** Ask on every new capture (add-design asks A and B, and C only
when the files aren't already in a staging theme's folder), before anything is read, even when the request names a site,
the repo has one, or another skill called you (then relay it to the person). A site that looks like enough is no
reason to skip A and B: a brand book often holds what a site can't (the mission as the brand wrote it, a voice guide,
logo rules, the exact palette) and settles conflicts the site leaves open. C settles the store's staging theme: the
theme every later change goes to first, and the folder where every file this run writes will live, so nothing is
written before it is answered (`references/brand-home.md`, `references/theme-target.md` section 3). If Step 0 asked
the person to create a folder, that is settled first, and C builds on it.

If a site URL is already known (Step 0), you may start Step 2's scan on it in the background while you ask (in Claude
Code, run it as a background command): a question tool usually waits for the answer, so a scan started after asking
would sit idle. If the answer names a different site, drop that scan and run it again on the right one. Likewise, if
the store is known (the repo's theme config, a connected store), list its themes now (`references/theme-target.md`
section 3, step 2) so C can offer them; if they can't be listed, ask for the staging theme's name or id through
"Other" and say you couldn't check its role. If the theme's folder is a git repository, also find its live branch
and any staging branch now (`theme-target.md` section 4) so D can offer them. Then ask with the question tool, in
**two calls** (the tool takes at most 4 questions each):

**Call 1: sources, the staging theme and the staging branch** (header, then the question and its options):

- **Site** (A). "Is <url> (<where it came from>) the site to read?" Options: "Yes, only this site
  (Recommended)", "This site and others (I will add links)", "No, a different site". With no known site:
  "Do you have a website or store?" Options: "Yes, I will send the link", "Not yet". Links come through "Other".
- **Brand book** (B). "Is there an existing brand book I can use?" Add a line saying what counts: brand
  guidelines, a style or voice guide, a logo or press kit, a messaging deck, a Google Doc or Figma export.
  Options: "Use the one from last time" (only when one was found in Step 0), "Yes, I will send a file or link",
  "Not yet".
- **Staging theme** (C). "Which theme should be your staging theme? Every change goes there first, so you can
  preview it before anything reaches your live store. The brand files are saved in its folder; nothing is sent to
  your store." Options, at most four (more themes go through "Other"; the live theme is never offered):
  - the one remembered from before, or the one matching the current folder, first;
  - each unpublished theme whose name contains "staging", marked "(Recommended)" when there is exactly one;
  - other unpublished themes, as "<name> (<id>)", the most recently updated first;
  - "Create a new staging theme: <live theme name> staging", marked "(Recommended)" when no theme's name contains
    "staging";
  - "Not now".
  Without a list, options "I will give the store address and theme name" and "Not now".
- **Staging branch** (D, only when the theme's folder is a git repository or the live theme is connected to
  GitHub). "Which branch should hold the staging work?" Options: the existing staging branch "(Recommended)",
  "Create a `staging` branch from <live branch>", and other branches (`theme-target.md` section 4). The live branch
  is never offered.

**Call 2: the four setup questions** (header, question, options):

1. **Competitors.** "Who are your top 3 competitors?" Options: "Use the list from last time" (only when
   COMPETITORS.md or BRAND.md has one; name them in the description), "I will type them (names or websites)",
   "Skip for now".
2. **Inspiration.** "Which 2 or 3 brands do you admire that don't compete with you? Any industry: for tone,
   look, or how they talk to customers." Options: "Use the list from last time" (only when one exists),
   "I will type them", "Skip for now".
3. **Approvers.** "Who approves brand-level decisions, and who approves copy before it goes out the door?"
   Options: "The same person approves both" (type the name and role), "Different people" (type both names and
   roles, brand first), "Nobody yet". The first goes in `brand_approver`, the second in `copy_approver`; when
   one person does both, both keys hold that name.
4. **Never say.** "Is there anything we should never say or claim about your brand or products?" Options:
   "Keep the current list" (only when one exists), "I will type words, claims or topics", "Nothing".

(An add-design run asks only A and B, and C and D only when the files aren't already in a staging theme's folder:
Call 1 only.) Then act on the answers to A, B, C and D:

| Answer | What to do |
|---|---|
| A site or store | It is the site for Step 2. The first is `site` in BRAND.md; others go in `other_domains` or the report |
| A brand book | Read it in Step 2 (`discovery.md` §2b) before judging anything. If it can't be opened (a private link, an unsupported format), say what failed and ask for another form; don't skip it |
| No brand book | Carry on from the site. The report says "no brand book provided" so the reviewer can ask the client again; a book that arrives later goes through `BRAND-REQUESTS.md` (Step 0) |
| No site yet, but a brand book | Skip the scan, set `site: none`, and capture from the book (`discovery.md` §2b) |
| Neither a site nor any document | There is nothing to capture from. Say so, ask for at least one site, document or set of social profiles, and stop until it arrives. Never write BRAND.md from memory |
| A or B left unanswered | Go on with the known site, if any, and put "sources not confirmed" in the report. With no known site, treat it as "Neither" |
| An existing theme as the staging theme (and its folder) | Confirm its role is not live (`theme-target.md` §3, step 7). Settle the folder (`brand-home.md` §2); every file this run writes goes there. Remember the theme in `THEME-TARGET.md` and write `BRAND-HOME.md` (§4). If brand files already exist elsewhere, offer once to move them in (§7) |
| "Create a new staging theme" | Duplicate the live theme and name the copy "<live theme name> staging" (`theme-target.md` §3, step 4). Say in one line that it is a private copy customers can't see; nothing on the live store changes. Then settle its folder and remember it, as in the row above |
| The live theme named as the staging theme | Say in one line that the live theme can't be the staging theme, and ask C again (`theme-target.md` §3, step 6) |
| Not now, not a Shopify store, or C left unanswered | Carry on and save in the central brand directory (`brand-home.md` §6). The report says "no staging theme yet"; the next skill that changes a theme asks again |
| A staging branch (D) | Use it, or create `staging` from the live branch on a yes (`theme-target.md` §4, step 3; pushing it is a separate yes). Remember both branches in `THEME-TARGET.md`. Never commit to the live branch |

**Calls 3 to 6: the store defaults** (`references/store-defaults.md` section 2). Say first, in one line, why: "A few
questions about how your store runs, so I never have to ask them during a campaign. Skip any you'd rather answer
later." Skip a question the scan or an earlier answer already settles with certainty; offer the scan's answer first
where it found one ("(what your site shows)"). The approval question copies the approvers answer above. Every answer
is optional: a skipped one stays `not set` in STORE.md and the first skill that needs it asks then. They are not
asked in an add-design run, and they never count toward the 4 follow-up questions.

Questions 1 to 4 are not asked in an add-design run. Unanswered or skipped ones become the first follow-up questions
(they count toward the 4). If the person answers on behalf of the client (an agency kickoff), record who in the Change
log.

## Step 2: Scan the site and read the brand book

With a site, run the scan below. With a brand book, also read it (2b, after the scan). With no site, skip the scan.

```bash
python3 scripts/scrape_site.py <site-url> --out <scratch>/brand-scrape.json --repo <theme-folder>
```

(`python` on Windows, where `python3` usually isn't installed. Omit `--repo` with no theme folder.) It saves every
page it reads as text under `<scratch>/evidence/`, records failures under `errors` instead of stopping, and covers:
story, careers, news, FAQ and contact pages; up to three location or store pages; custom and appointment pages;
financing, loyalty, returns and shipping pages; the terms page; the site's title, description and footer text
(`site-meta-and-footer.txt`, where legal names usually are); claim wording from product descriptions
(`product-claims.txt`); the full catalog on Shopify online stores (a sample elsewhere); colors and fonts; blogs and a
measured sample of posts; social links, structured data, regulated-category signals and disclaimers; and brand docs
already in the repo.

**Pages the reading checklist needs that the scan didn't pick:** run the scan again with `--extra-url <url>` for
each one (repeatable; about a minute), so their text is saved as evidence. Quotes may only come from saved pages.

**If the script can't read the site:** exit code 2 means the home page couldn't be fetched (no network, or the
site refuses scripts with HTTP 401 or 403); exit code 3 means it got a bot check ("verifying your browser") instead
of the page. Sandboxes that block network (Codex's default, ChatGPT, Claude chat): ask once to allow network for
this command. Otherwise read the site with your browser tool if you have one (it gets past most bot checks; never
solve a CAPTCHA or click through a challenge), else your web fetch tool, following `discovery.md` §2. Save each
page you read that way as a text file in the evidence folder, first line `URL: <url>`, so quotes can be checked.
If nothing works and there is no brand book either, stop and say what failed. Never write BRAND.md from memory.

### 2b. Read the brand book

Follow `references/discovery.md` §2b: read each document in full, save a text copy of it in the evidence folder (first
line `FILE: <name or link>`), and take its mission, values, voice, naming, palette, type and claim rules, each
labelled `(from brand book)`. Do this before Step 3, so any disagreement with the site shows up as a conflict.

## Step 3: Read and judge (no more questions)

Read `references/discovery.md` and complete its §2a reading checklist (and §2b, for a brand book). Where the book and
the site disagree, that is a conflict (§3a). Then fill each part of the template:
story in the brand's own words; voice with real examples (for BRAND-VOICE.md); names and brand architecture from every source;
catalog topics and price bands; claim limits for the categories the scan found, with the site's disclaimers
verbatim and the client's "never say" answer first; visual identity (or a pointer to design.md).

**Competitors: light research only** (`discovery.md` §6): site, feed, one line and overlap for each of the top 3,
about a minute each. Deep competitor research (pricing, offers, content cadence) is the competitor-research skill's
job; BRAND.md only points to `COMPETITORS.md` (front matter `competitors_doc`), which that skill writes.

**Inspiration brands: studied here, in full** (`discovery.md` §6b). This skill is the only one that asks for and
researches them; competitor-research covers competitors only. For each one, read the homepage, one story page and two
recent posts (about 2 minutes each), and write 2 or 3 patterns the brand can learn from, each tied to a page.

## Step 4: Write BRAND.md, BRAND-VOICE.md, design.md and BRAND-QUESTIONS.md

- **BRAND.md:** follow `references/brand-template.md` exactly: same front-matter keys and `##` headings, in
  order. Status `draft`, revision 1. Aim for 150 to 220 lines; every line should earn its place. Its Voice section is
  only the pointer and the three words.
- **BRAND-VOICE.md:** next to BRAND.md, following `references/voice-template.md` exactly. Same status as BRAND.md,
  revision 1, 40 to 70 lines. `voice_doc: BRAND-VOICE.md` in BRAND.md's front matter is what links the two. How it
  sounds is the default voice; channel differences the sources show (the site versus Instagram, a platform the client
  says is stricter) go under Where it changes, one line each.
- **design.md:** next to BRAND.md, following `references/design-template.md`. Same status as BRAND.md, revision 1.
  **Skip it if a design.md already exists** in the theme folder, the project or the central folder: set `design_doc`
  to it and write Visual identity as a pointer plus a 3 to 5 line summary that agrees with it. Otherwise measure
  first: with a browser tool, read computed values from the live site at 1440 and 390 (headings, body, nav, buttons
  and their hover and focus states, inputs in every state, images, section padding, container width), and measure
  the deep set the template requires: a real product page, collection page and cart (drawer or page), the logo's
  rendered height and the favicon links, and motion (transitions and hover effects). design.md is always written
  deep: a part of the deep set you could not reach is labelled `(inferred)` or said to be absent, and goes in
  BRAND-QUESTIONS.md or Held for later, never left out; add the scan's `visual` block and the
  theme's colour and font settings. With no browser tool, use the scan and CSS only, say so in `measured:`, and label
  guesses `(inferred)`. Take a brand book's stated palette, type and logo rules as `(from brand book)` and say in
  `measured:` that they are stated, not measured; where the live site measures differently, record both and ask. With
  no site, everything in design.md is stated, not measured. Set `design_doc: design.md` in BRAND.md, whose Visual
  identity is the pointer plus the summary. Font families named TRIAL or DEMO get a ⚠️ in Assets and a question in
  BRAND-QUESTIONS.md. **Then complete it** (`design-template.md` §12): fill every gap the sources leave with a
  `(proposed)` value and its reason, so the full type scale (H1 to H6 at desktop and mobile), spacing, every component
  state and every Shopify theme settings group has a value. List the proposed values in one "Proposed design values"
  item under Held for later in BRAND-QUESTIONS.md, for the designer or approver to confirm; they are not one of the 4
  client questions.
- **STORE.md:** next to BRAND.md, following `references/store-defaults.md` section 3: one line per store question,
  with its answer and source, or `not set`. Revision 1. It is written even when every answer was skipped, so the
  next skill finds it and fills it in as it goes.
- **BRAND-QUESTIONS.md:** follow `references/client-questions.md`. **At most 4 questions for the client**,
  chosen with `discovery.md` §3b; every other open item goes under "Held for later" for the reviewer.

## Step 5: Validate

```bash
python3 scripts/validate_brand.py BRAND.md --evidence <scratch>/evidence --questions BRAND-QUESTIONS.md
```

It checks BRAND.md and, through `voice_doc`, BRAND-VOICE.md. Check design.md by hand: the front-matter keys match
the template, every value is measured or labelled, every item of the deep set is present (product, collection and cart
measurements, hover and focus states, inputs, logo and favicon, motion, the theme settings map) or said plainly to be
absent, §12 has no blank value (H1 to H6 included), and BRAND.md's Visual identity summary agrees with it. Exit 0 is required before saving (warnings go in the
report). Fix and re-run on errors. Always pass
`--evidence`: a quote it can't find in the saved pages is unverified, so save that page (`--extra-url`) or drop
the quote, and report any warning that remains.

## Step 6: Client copy

```bash
python3 scripts/brand_html.py BRAND.md --questions BRAND-QUESTIONS.md
```

Writes `BRAND.html` next to BRAND.md: one self-contained page the client can open in any browser, share or print
to PDF. While in draft it opens with the questions for them. It includes the content of BRAND-VOICE.md under Voice,
so the client reads the whole voice in one place. design.md is shared as the file itself (it is a reference for
designers and developers, not for sign-off). Re-run it after every change to BRAND.md or BRAND-VOICE.md.

### 6b. Optional shared copy

Once BRAND.html is written, ask once whether the person also wants a shared copy for the rest of the team, and make
it if they do. `references/brand-home.md` section 8 has the question, the two places it can go (a shared Google
Drive folder, a `brand/` folder in the theme repo, both, or neither) and what is never copied. The staging theme's
folder stays the source of truth: the copy is only a copy. Record the answer as `shared_copy` in `BRAND-HOME.md`.
Don't ask in apply-answers, add-design or split-voice runs: after Step 6, update the copies `shared_copy` names, if
any. Skip it when the files were saved in the central brand directory or handed over for download
(`brand-home.md` section 6).

## Step 7: Link the project to BRAND.md

```bash
python3 scripts/link_brand.py <theme-folder>              # dry run: lists what it would change
python3 scripts/link_brand.py <theme-folder> --apply all  # after the person says yes
```

It adds one short marked pointer to the theme folder's agent files (AGENTS.md for Codex and similar tools, CLAUDE.md
for Claude Code, unless CLAUDE.md already imports AGENTS.md) and to every skill or workflow doc in it that writes
customer-facing words. Show the dry-run list, drop anything that doesn't write copy, and ask once: "Link these N files
to BRAND.md?" (option window: "Yes, link all", "Let me choose", "No") Apply only what they approve. It never edits skills installed outside the project, and `--remove` undoes
it exactly. In a Shopify theme repo, root-level files such as AGENTS.md and CLAUDE.md are not part of the theme, so
theme pushes never send them to the store. Where the project lives decides the rest:

| Where you run | BRAND.md lives | Also do |
|---|---|---|
| Claude Code, Codex (a repo) | the staging theme's folder (the repo root when the theme is checked out as a repo) | Suggest committing BRAND.md, BRAND-VOICE.md, design.md and the links, on the staging branch only (don't commit unless asked; BRAND-QUESTIONS.md and COMPETITORS.md are internal, `brand-home.md` section 3) |
| Cowork (a project with a local folder) | the staging theme's folder (the project's folder when the theme is connected as it) | Ask the person to paste into the project's Instructions: "Brand facts live in BRAND.md in the staging theme's folder (its voice is in BRAND-VOICE.md and its look in design.md, next to it); read them before writing anything customers will see." |
| Claude or ChatGPT project, or a plain chat (no folder) | handed over for download | Ask the person to save BRAND.md, BRAND-VOICE.md and design.md in the root of the staging theme's folder (`brand-home.md` section 6), add them to the project's files, and paste the same instruction line into the project instructions |

## Step 8: Report

Follow `references/report-template.md`: what it worked from (the site, the brand book, or that none was available),
which staging theme (and staging branch, if any) and folder the files were saved in (or that there was no staging
theme yet), where the shared copy
is (or that none was chosen), where everything was saved, the 3 or 4 most useful findings, the questions sent and
held, what the agency (not the client) should fix, what was linked, and the run time. End by offering the
competitor-research skill for COMPETITORS.md (the top 3 competitors only), which saves next to BRAND.md.

When another skill called this one, return to it as soon as BRAND.md is validated, with one line on what's still to
confirm and the staging theme and folder you settled.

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
