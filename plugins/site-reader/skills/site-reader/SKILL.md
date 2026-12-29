---
name: site-reader
description: "Runs behind Brand AI's scraper helper, which the page and start doors call. Read a web page's text, structure and visual layout quickly and with few tokens, without opening the browser pane or an extension. One command returns a short summary: what the page says (title, headings, copy, links, structured data), how it is laid out at desktop and mobile (sections top to bottom with height, what the first screen shows, calls to action, popups in the way, fonts and colours as measured, small tap targets, broken images, sideways overflow) and, for Shopify, which theme id the page reports. Pictures are saved only when asked. Read-only. Use whenever a skill or person needs to look at a live page, a staging theme preview or a competitor page: \"what does this page look like\", \"check the homepage\", \"read this page\", \"compare desktop and mobile\", \"which theme is this\", \"what is in the first screen\", \"is there a popup\". Also finds every place a whole site still says something out of date (an old address, phone number, name or price) and where each one is fixed: \"where does the site still say <old address>\", \"find every page that mentions <old name>\". Not for logged-in pages, clicking through flows, or speed scores (use theme-audit)."
user-invocable: false
---

# Site reader

Look at a page without driving a browser. One command, a short answer, the same method every time.

## How to reply (every message)

Short and direct. Start with the answer. Plain words, no technical terms without a few words of explanation.
Say what you could not read ("Can't tell") instead of guessing.

## Ground rules (every run)

These come before every step below. The full text is `references/ground-rules.md`; where it and a step below disagree, the
stricter rule wins.

- **Brand files: not used.**
- **Read-only.** Changes nothing on the store, the theme or the repository, so it never asks for a staging theme
  and never publishes. It may read any theme, the live one included. Fixes it suggests are made by a skill that
  works on the staging theme.

## Run it

The script is `scripts/site_read.py` (Python 3, standard library only). It uses the Chrome or Chromium already on
the machine, headless, in a fresh private profile. Nothing is installed and nothing is clicked.

```bash
python <skill>/scripts/site_read.py https://example.com/ --out site-read/home
```

Several pages: run one command per page at the same time (in the background), not one after another; each takes
about a minute. A site that limits fast readers (HTTP 429) is waited on and tried again, and the summary says so.

It prints a summary of about 1,000 to 1,500 tokens for both devices and saves the full detail
(`report.json`) and a wireframe picture per device to `--out`. Read the summary first. Open the saved
detail or the pictures only when the summary does not answer the question.

| Need | Option |
|---|---|
| Text and structure only, fastest, no Chrome | `--layers fetch` |
| Layout and first screen at desktop and mobile (default) | none |
| The same at tablet too (768x1024), for layout and phone-and-tablet work | `--devices desktop,mobile,tablet` |
| A small picture of the first screen per device | `--shots` |
| A shrunk full-page picture per device | `--full` |
| Catch popups that appear late | `--late 15` |
| Prove it is the theme you were asked about (Shopify) | `--expect-theme-id <id>` |
| Everything as JSON | `--json` |

## Find words across the whole site

For "Where does the site still say <old address>?", "We moved: find every page with the old address", "Find every
mention of <old name>": `scripts/site_find.py` reads the whole site once and says where each mention is and where it
is fixed. Read-only, standard library, no Chrome.

```bash
python <skill>/scripts/site_find.py example.com "19 Bleecker" "Bleecker St" --out site-find/old-address
```

1. **What to look for.** Take the old words from the person. Give each spelling that differs in letters as its own
   phrase ("Bleecker St", "Bleecker Street"); case, spacing and punctuation already don't matter. Use the shortest
   words that are unique ("19 Bleecker", not the whole address), so "19 Bleecker St." and "19, Bleecker Street" are
   both found. Never search for the new words.
2. **The theme folder too**, when there is one on this computer (the staging theme's folder): add `--theme <folder>`.
   It names the file and line that hold a site-wide mention.
3. **Run it in the background.** On a Shopify store it reads every product and collection in bulk and every page and
   blog post one by one, at a pace the store accepts: usually 2 to 8 minutes. Some stores refuse the bulk list of
   products while their pages open normally: then the products are read as pages, last, and `notes` says how many of
   them were read. It stops by itself after `--minutes` (8), or when the store refuses six times in a row, and says so
   in `notes`: then say what was read and what was not, and offer to run it again (with more `--minutes` when time ran
   out, later when the store refused). Never make it faster than the default gap.
4. **The store's own records**, when the Shopify connector or the Shopify CLI is signed in: also search what the store
   keeps, read-only: pages, blog posts, products and collections (their text and search engine listings), the
   policies, the menus and the store's address under Settings, Store details (it shows on checkout and order emails).
   Name each record found.
5. **Report**, shortest first (save the whole list in `found.md`, beside the brand files or in the working folder):
   - **Site-wide** ("Every page · footer"): one fix, in the theme. Say where (the footer, the announcement bar).
   - **Each page, product, collection or post** that has it, grouped by where it is fixed (`fix_in`).
   - **Not checked here** (`not_checked`): the places a site read can't see (Google Business Profile and Maps,
     social profiles, checkout and emails when the store's records weren't searched). One line, so the person can
     check them.
   - "Not found" only for what was read: "Not found on the 212 pages read" is right; "the site never says it" is not.
6. **Changes are a separate step.** Offer them: text in the theme goes on the preview first (the page door's content
   change); text kept in the admin (a page, a product, a policy) gets steps or goes through the page door's admin
   text. Change nothing in this step.

## Rules

- **Desktop and mobile, always.** Any claim about how a page looks needs both devices. If only one was read,
  say so and mark the other "Can't tell". Don't read one device with `--devices` unless the question is not visual.
- **Read the summary before looking at pictures.** A picture costs more than the text and is usually not needed.
  Use `--shots` when something looks wrong in the numbers or the person wants to see it.
- **Say which layer a fact came from.** Text facts come from the HTTP read; positions, heights, fonts, colours,
  popups and tap targets come from the Chrome read. Copy the page's own words when you quote it.
- **"Can't tell", never a guess.** If Chrome is not found, the layout layer is skipped and the summary says
  so: set `CHROME_PATH`, or report the text read only. If the page is locked (a password page), it is reported as
  blocked: never type a password; ask the person to lift it or use a theme preview, and read the theme files.
- **Confirm which page you read.** Compare the final address and, on Shopify, the theme id with what you were
  asked to look at (`--expect-theme-id`). A preview link can redirect to the live theme.
- **Needs a browser?** If the summary says the page renders only in a browser, the layout layer already ran with
  a real render; if the layout is empty too, say the page is blocked or app-like, and ask.
- **Public pages, read-only.** It loads and scrolls. It does not log in, click, type or submit. A page that needs
  a login is not readable this way.
- **On a Mac with a Python SSL error**, set `SSL_CERT_FILE=/etc/ssl/cert.pem` (the script already tries it).

## Reading the summary

- `wireframe` lines: `top-bottom  kind:id  “heading or first words”  [media]  CTA: ...`. A dashed line marks where the
  first screen ends. Check that the offer, the main action and a picture sit above it, at both widths.
- `in the way`: fixed or sticky things that cover part of the first screen (cookie banners, country pickers,
  sign-up popups, chat). `covers n%` is how much of the screen.
- `tap targets under 44px`: links and buttons smaller than a finger, per device. High on mobile is a finding.
- `sideways overflow`: pixels of the page wider than the screen. Anything above 0 is a layout bug.
- `page errors` and `failed requests`: counts only; use the browser console if they matter.

## When this is not enough

| Need | Use |
|---|---|
| Speed, accessibility scores | `theme-audit` |
| The site refuses the reader (BLOCKED, or a note that a bot check was shown) | The built-in browser: open the page, read its text, then set the window to desktop (1440x900) and mobile (375x812). What neither can see is "Can't tell" |
| Click through a flow, a logged-in page, a form | A browser tool, with the person's permission |
| Theme files and settings | The Shopify CLI or connector |
| Analytics and tags | `analytics-audit` |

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
