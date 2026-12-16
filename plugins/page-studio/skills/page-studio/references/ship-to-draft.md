# Ship to the staging theme

The shared delivery step. `page-create`, `page-edit-content` and `page-edit-design` run it
themselves after a change is verified, and the front door runs it when someone only wants an
already-made change pushed. It puts exactly the verified files on the staging theme (never the live
theme), proves they landed, logs it, and holds the gates that
protect the live site. These rules are the same whichever skill runs them; this file is their single
source. The file keeps its original name so existing links keep working.

Which theme to use, and how the live theme is protected, are set in `theme-target.md`. Read it first.

**Two routes.** The **CLI route** (the Shopify CLI, a local working copy) is the default and is
written out below. The **connector route** (no CLI: the Shopify connector changes the staging theme's files
directly) is chosen by `setup-check.md` only when the CLI isn't ready and the connector can change
themes. Its calls and guards are in `connector-route.md`; the paragraphs marked **Connector route**
below say what changes. Every rule is the same on both routes.

## Rules

- **The target is the staging theme the person chose**: named earlier in the conversation or remembered in
  `THEME-TARGET.md` (`theme-target.md`). Never switch themes silently.
- **Never the live theme.** Re-read the target's role from the store right before every pull, edit and
  push. If it is live, stop: never edit or push to it, whatever the person says. Settle a staging
  theme instead (`theme-target.md` section 3). Never use a flag that allows a live push (`--allow-live`). On the
  connector route, write only when the role read now is `UNPUBLISHED` or `DEVELOPMENT`, with the
  theme id passed explicitly in every call (`connector-route.md` section 3).
- **Push only what the change pack lists, through the helper.** On the CLI route every push goes through
  `../scripts/theme_push.py` (step 4), never `shopify theme push` typed by hand and never chained after a check.
  It names each file with `--only`; never a bare push that could carry unrelated work; keep other remote files (`--nodelete`) unless the change itself
  deletes a file. On the connector route, an explicit file list in every write is the same thing,
  and only `themeFilesUpsert` writes (it never deletes).
- **Verified first.** Push only a change `verify.md` passed. If the person insists on pushing an
  unverified change to the **staging theme**, explain the risk once; then it is their call. Record "pushed
  unverified at <name>'s request". On the connector route nothing can be rendered before the write,
  so the order is: pre-write checks, write to the staging theme, then the rendered verification there
  (`verify.md`, "On the connector route"). The person is told the work is ready only after that
  verification passed.
- **A success message is not proof.** The proof is the pulled-back files matching the working copy.
  On the connector route the write is asynchronous, so the proof is the read-back matching what was
  sent.
- **Never overwrite someone else's edits.** If the touched files changed on the theme since the
  baseline, stop.
- **Never suggest publishing.** The staging theme is published only when the person asks in their own
  words in this chat, through the go-live gate (section 8).
- **Git: the staging branch only.** When the theme is in a git repository, commit on the `staging` branch
  and push only that branch (`theme-target.md` section 4). Never commit, push or merge to the live branch.
- **Never type a password or credential** for the person.

## 1. Read the change pack

Confirm sections 1 to 4 are filled in, section 5 (verification) exists with the verdict "safe", and
the files in the working copy match section 4. If verification is missing or failed, go back to it;
don't push.

**Connector route:** section 5 does not exist yet; it is written after the write. Confirm sections 1
to 4 are filled in, the files in `work/` match section 4, and the pre-write checks in `verify.md`
("On the connector route") passed. If any failed, go back to the editing step; don't write.

## 2. Confirm the target

Name the target theme by id and role, and the live theme by id. Re-read the target's role from the
store now: a staging theme that has been published since is live. On the CLI route,
`python ../scripts/theme_push.py role --store <store> --theme <id>` prints both (the `scripts/` folder next to this
`references/` folder); exit 0 means writable, exit 3 means live or not on this store. (Connector route: the `theme` query in
`connector-route.md` section 2; continue only for `UNPUBLISHED` or `DEVELOPMENT`, and the store
domain still matches.)

- **Unpublished (the staging theme):** continue.
- **Live:** stop. Say "This is the LIVE theme, so I won't edit it." Settle a staging theme
  (`theme-target.md` section 3); the change pack carries over to it.

## 3. Check nobody edited since the baseline

**CLI route:** the helper's `push` (step 4) does this itself, right before sending: it pulls the files into a new
folder and compares each with the saved copy, or with what this change last sent. If someone edited the theme
(often in the admin) since, it writes nothing and exits 4. Tell the person which files differ, and ask whether to
keep their edits (save a fresh copy in a new change folder and redo the change on top) or overwrite them (run again
with `--overwrite-edits`, only on their yes). Keep the saved copies: they are the backup that makes an undo exact.

**Connector route:** read the touched files from the target (`connector-route.md` section 2) and
compare each one's `checksumMd5` (or, if there is none, its body) with the baseline copy. A file the
change pack says is new must not exist yet. Identical: continue. Different: stop, as above.

## 4. Push only the touched files

Send them with the helper, one command for the drift check, the push and the proof:

    python ../scripts/theme_push.py push --store <store> --theme <staging id> \
      --copy theme-changes/<YYYY-MM-DD>-<what> --from <working copy> --only <file> [--only <file> ...]

Name every file in section 4 of the change pack, and nothing else. A file the change deletes: remove it from the
working copy, then name it with `--delete <file>`. Every file must have been saved first (`save`, in the baseline
step); the helper refuses a file it has no copy of. It reads the role twice (the second time right before writing),
sends exactly those files with `--nodelete`, and never uses a live-theme flag. If the store repo's workflow names a
different command, follow it, with the same checks. Record the command (without any credentials) and the result.

| Exit | Meaning | What to do |
|---|---|---|
| 0 | Sent, pulled back, identical | Continue |
| 3 | The theme is live now, or isn't this change's theme | Stop. Nothing was written. Settle a staging theme |
| 4 | Someone edited these files since | Nothing was written. Step 3 says what to ask |
| 2 or 5 | The CLI failed, or the theme doesn't hold what was sent | A failed ship. Say what it printed; don't continue. Offer the undo (`revert-mode.md`) |

**Git:** when the theme is in a repository, bring the staging branch up to date with the live branch
first, then commit only the touched files on `staging` and push only `staging` (`theme-target.md`
section 4). On a GitHub-connected store, that push is how the change reaches the staging theme: don't also send
the files with the helper (Shopify would commit them back to the branch). `role` still checks the theme.

**Connector route:** send `themeFilesUpsert` with the target theme id and exactly the files in
section 4 of the change pack, whole files, at most 50 per call, files a template refers to before
the template. If the change deletes a file, `themeFilesDelete` with that file named, after the
templates that stop referencing it. No other mutation, never `themePublish`. Record the call
(theme id and file names, never credentials) and any `userErrors`. If Shopify refuses the first
write for access, nothing changed: tell the person plainly and go back to `setup-check.md`
section 2, step 3.

## 5. Pull back and diff

**CLI route:** the helper pulls the same files back into a new folder and compares them with what was sent; exit 0
means identical. That comparison is the proof the push landed, never the CLI's own success message. Any difference
is a failed ship (exit 5): say what differs and don't continue.

**Connector route:** read the written files back, retrying for up to about 30 seconds because the
write is asynchronous, and compare each with what was sent (checksum, then body). Then compare the
whole-theme manifest with the baseline manifest: only the files in section 4 of the change pack may
differ. The exact steps are in `connector-route.md` section 4. Any difference is a failed ship.

## 6. Re-check the page

Load the page on the target theme (the staging theme's preview) and confirm the changed thing and the key baseline numbers hold (section inventory, total
height, tracked links). Expect small differences from local (the preview bar, third-party scripts);
confirm rather than assume. If something is off, treat it as a failed ship and offer revert mode
(`revert-mode.md`).

**Connector route:** this is the first time the change is rendered, so run the whole of
`verify.md` here, on the staging theme's preview address (`connector-route.md` section 5), not only a
re-check. The change pack's section 5 is written now. A failed check means the change is not ready:
fix it with the same guards (steps 2 to 5 again for the files that change) or offer revert mode.
Visitors are never affected; the live theme was not touched.

## 7. Log it

Write the QA entry in `qa-entry-format.md` (or the store repo's own format if it names one): what
was asked, what controlled it, what changed, what was verified with the numbers, what the person
still has to do, and the goal and baseline if the change came from an audit. Fill section 6 of the
change pack. If the change came from `PAGE-AUDIT.md` rows, set each of those rows to `done` and add
a changelog line; change nothing else in that file.

## 8. Going live: only when the person asks

Never suggest, offer or schedule publishing. The summary (section 9) ends with the preview link and
"Your live store has not changed." If the person asks how to go live, explain both ways
(`theme-target.md` section 6): they publish it themselves in the store admin (Online Store > Themes >
the staging theme's "..." menu > **Publish**), or they ask Claude to do it. Suggest checking the
preview at desktop and mobile first, and offer the QA entry and change pack as the checklist.

Only when the person asks in their own words in this chat to publish the staging theme or merge the
staging branch, run the go-live gate in `theme-target.md` section 7, every step. Never run a publish
command outside it. Once the staging theme is published, it is live and no longer a target
(`theme-target.md` section 7, step 7).

## 9. Summary

Short and plain: what was pushed and where, how it was proved (pulled back and identical; on the
connector route, read back and identical), what the page shows, what was logged, anything flagged
but not done (on the connector route, always that `theme check` could not run), what to re-check and when, and
the hand-over line: "Done on the preview (your staging theme, <name>). Preview: <link>. Your live store has not
changed." (`theme-target.md` section 6).
