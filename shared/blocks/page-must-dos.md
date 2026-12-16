## Must-dos for a page change (every run, both routes)

These are the steps runs skip. Each is one line here; the file named after it has the detail (all in
`../page-studio/references/`), so open that file when a line isn't enough. Copy this list into the change pack as
its section 7, "Must-dos", and mark each line as you go: `done`, or `skipped: <reason>`. Don't hand back while a
line has neither: do it now, or say in plain words what was skipped and why.

**Before the first edit**

- **M1.** Setup check passed in this conversation: a browser, the page address, the brand files, a way to reach the theme
  (the Shopify CLI signed in, or the Shopify connector) and a work folder (`setup-check.md`).
- **M2.** The theme settled, and its role read by id just now: an unpublished staging theme, never the live theme
  (`theme-target.md`).
- **M3.** Every file you may touch saved before the first edit, new files included:
  `python ../page-studio/scripts/theme_push.py save` (connector route: `baseline/` and the theme manifest)
  (`baseline-and-change-pack.md`).
- **M4.** The baseline taken from the rendered staging page at desktop (1440x900) **and** mobile (375x812), plus tablet
  (768x1024) for any layout, spacing or phone-and-tablet change: the theme id the page reports, the section list
  (id, top, height, first words), total height, heading outline, the links in scope, and pop-ups at 1 s and about
  15 s. The same for every other page that uses shared code you will touch (`baseline-and-change-pack.md`). The
  site reader measures all three: `--devices desktop,mobile,tablet --expect-theme-id <staging id>`.
- **M5.** The `theme check` count for the working copy (connector route: "Can't tell"). On the CLI route it is never
  skipped: it takes seconds, and a setting such as Custom CSS is code too.
- **M6.** New words written with the `copywriter` skill when it is installed, in the brand's voice; claims, numbers and
  "best" wording sent to `fact-check`. Words the person wrote and approved are used exactly as written.
- **M7.** The exact change shown in plain words, and the yes recorded: who, when, where.

**Checked on the rendered page** (CLI route: before sending; connector route: right after sending, on the staging
theme). At desktop and mobile, each result with its number, in the change pack's section 5 (`verify.md`):

- **M8.** Every change: check 1 (the change is there), 2 (nothing else moved: section list and total height against the
  baseline), 3 (tracked links unchanged), 8 (`theme check` no higher than the baseline), 9 (one h1, no skipped
  heading levels, alt text, tap targets, contrast) and 11 (no new pop-up or console error).
- **M9.** Words, images or links changed: also 4 (each link and image loads) and 5 (the words exactly as approved).
- **M10.** Layout or style changed: also 6 (tablet, and each colour scheme the section offers), 7 (every other page that
  shares the code) and 12 (every value from `design.md`).
- **M11.** A new page or section: also 4, 5, 6, 12 and 10 (in the theme editor: add, remove, reorder and duplicate the
  new sections, empty fields, a very long heading; "Can't tell" without editor access).
- **M12.** A failed check goes back to the edit. Nothing is sent, or left on the preview, on a failed check.

**Sending and the record**

- **M13.** Sent with `theme_push.py push`, only the touched files, exit 0; each "Check (on purpose?)" line fixed or
  explained (`ship-to-draft.md`). When the helper stops, do what its message says. Never change the computer to get
  round an error (no drive letters, links, registry or system settings, nothing outside the brand folder and the
  working copy): say in plain words what failed, and stop.
- **M14.** The preview loaded again after sending, and the page reports the staging theme's id (`ship-to-draft.md`).
- **M15.** The QA entry written (`qa-entry-format.md`); audit rows set to `done` only when verified.
