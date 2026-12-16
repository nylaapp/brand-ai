# Baseline and change pack

The record carried through one change. The editing skill (`page-create`, `page-edit-content` or
`page-edit-design`) captures the baseline and starts it, the shared verify step (`verify.md`) adds
the results, and the shared ship step (`ship-to-draft.md`) adds the ship record. This file owns
the format.

The **baseline** is what the page looked like before any edit, so "nothing else moved" can be
proven. The **change pack** is one small file that carries the request, the baseline, the
intended change, the files touched and the results from one step to the next.

It is the same on both routes (`setup-check.md` section 2). The **CLI route** keeps a working copy
of the whole theme next to the pack. The **connector route** (`connector-route.md`) has no local
copy of the theme: only `baseline/` (each file as it was, before the first edit) and `work/` (each
file as it will be written). Lines marked **Connector route** say what changes.

## Where it lives

In the change's own folder, `theme-changes/<YYYY-MM-DD>-<what>/` next to `THEME-TARGET.md` (for example
`theme-changes/2026-10-27-homepage-hero/change-pack.md`). The same folder holds the saved copies and `record.json`
written by `theme_push.py` (CLI route), or `baseline/` and `work/` (connector route). It is a working file, not a client file:
don't commit it, and never put passwords, tokens, customer data or analytics identifiers in it.
Tell the person its path. If there is a `PAGE-AUDIT.md`, rows are referenced by ID only.

## 1. Capture the baseline (before the first edit)

Follow `../../page-audit/references/observation-recipes.md` (real viewport, theme id confirmed,
slow scroll, overlays noted). Capture at desktop (1440x900) and mobile (375x812):

| Item | How | Why it is needed later |
|---|---|---|
| Theme id, name and role (unpublished staging, or live) | The theme list and the id the page reports | Proves the right theme was changed |
| Section inventory: id, top, height, first words | Section snippet in the recipes | Proves nothing else moved |
| Total page height | `document.body.scrollHeight` | A quick whole-page check |
| `theme check` offense count for the working copy | `theme check`. Connector route: it can't run; record "Can't tell: the code checker needs the Shopify CLI" | The count must not grow (connector route: not provable; `verify.md`) |
| Heading outline and h1 count | Headings snippet | Catches a second h1 or a skipped level |
| Link map for the links in scope (label, destination, position) | Link map snippet | Proves tracked links did not change |
| Overlays seen at 1 s and about 15 s | Overlay snippet | Separates the change from consent or pop-up noise |
| Page errors and failed requests | The site reader's counts, or the browser console | Lets check 11 tell an error the change caused from one that was already there |
| Files that will be edited, with a copy of each | `python ../scripts/theme_push.py save --store <store> --theme <staging id> --copy <change folder> --only <file> ...`, naming every file you may touch, new ones included (it records that they don't exist yet). It writes `before/` and `record.json`; add a file later with another `save`; a saved copy is never overwritten. Connector route: read each through the connector, save it exactly as received, and check its md5 equals the store's `checksumMd5` (`connector-route.md` section 4) | Lets the ship step revert exactly (`revert-mode.md`) |
| Theme manifest: every file's name, checksum and size (connector route only) | `connector-route.md` section 2, saved as `baseline/manifest.json` | Proves nobody edited the touched files, and that only they changed |
| For an update: the exact thing that will change | A screenshot or the text before | Proves the change happened |

For a **new page**, the baseline is the list of existing templates and the same site-wide
numbers, because the new page has no "before". For **verifying someone else's change**, capture
the current state now and say that anything wrong before this point can't be detected.

## 2. Change pack format

```markdown
---
change_pack_schema: 1.0
page: <homepage | about | ...>
rows: [<PAGE-AUDIT row IDs, or "none (named change)">]
target_theme: <id, name, role>
live_theme: <id, name>   # reference only: never edited or pushed to by these skills
created: <YYYY-MM-DD>
skill: page-create | page-edit-content | page-edit-design
route: cli | connector   # which way files are read and written (setup-check.md section 2)
---

## 1. Request
<what was asked, in the person's words; hard limits that must not change>

## 2. Baseline (desktop and mobile)
<the table above, filled in; section inventory as a table>
Saved copies: <change folder> (CLI route: before/ and record.json; connector route: baseline/)

## 3. Intended change
<exact edits: file, setting or lines, before and after>
Approval: <who agreed to this exact change, when, where given>
Pre-write checks (connector route only): <the source checks in `verify.md`, "On the connector route": passed or failed. Not verification>

## 4. Files touched
| File | Change | Lines +/- |
|---|---|---|

## 5. Verification (written in the verify step)
| Check | Result | Number or evidence | Viewport |
|---|---|---|---|

## 6. Ship record (written in the ship step)
- Sent with `theme_push.py push`: <date, files, theme id, exit code>. Pulled back: <identical | differences>.
  Connector route: written with `themeFilesUpsert`; read back and compared (checksum or body):
  <identical | differences>; whole-theme manifest compared: <only the section 4 files differ | differences>.
- Theme: <staging theme name and id; never the live theme>.
- Published: no. Going live happens only when the person asks (`theme-target.md` section 7).
- QA log entry: <path or "in chat">.

## 7. Must-dos (marked as you go)
<the list "Must-dos for a page change" from the skill's SKILL.md, M1 to M15, each line `done` or `skipped: <reason>`>
```

## 3. Who writes what

- The editing skill writes sections 1 to 4 before and during the edit, and section 7 all through the job: each
  must-do marked as it is done, or skipped with the reason. The hand back waits until every line is marked.
- The verify step writes section 5 and never edits a theme file.
- The ship step reads sections 1 to 5, writes section 6, and updates audit row status.
- Connector route: the order is reversed for sections 5 and 6. The ship step writes the files to
  the staging theme first and fills section 6; the verify step then fills section 5 there. The ship
  step reads sections 1 to 4 and the pre-write checks line in section 3.
- If sections 3 and 4 disagree with the files in the working copy, stop: the pack is stale.
  Re-capture or ask the person.
- A pack is valid only for the theme and working copy named in its front matter. If the theme was
  edited in the admin after the baseline, the baseline no longer describes it; say so and
  re-capture before verifying.

## 4. What "verified" means

A change is verified only when the verify step loaded the rendered page on the target theme at
desktop and mobile and every check in its section 5 table passed or is marked "Can't tell" with
a reason that the person accepted. A source diff is never verification. On the connector route the
page can only be loaded on the staging theme after the files are written, so "verified" there
means checked on the staging theme after the write; the pre-write checks are not verification.
