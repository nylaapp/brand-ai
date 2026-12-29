# Theme target: the staging theme and staging branch, never the live theme

Applies to every skill that can change theme files or theme settings, save files in a theme's folder, commit to a
theme's git repository, or push a theme. It settles **which theme every change goes to** (the store's staging theme),
the matching **git branch** when the theme is in a repository, how both are remembered across skills, and the only
way anything reaches the live store: **when the person asks for it, through the go-live gate** (section 7).

The short version of these rules is in `ground-rules.md` (sections 2 and 3). This file is identical in every plugin
that has it. Its source is `shared/references/theme-target.md` in the brand-ai repository, and
`scripts/sync-shared.sh` copies it into each plugin. Change the source and re-sync; never edit a copy alone.

Read-only skills (audits, research) may look at any theme, the live one included, because they change nothing. They
never ask for a staging theme.

## 1. The rules

- **One staging theme per store.** An unpublished theme, chosen or created at the start of the store project, is
  where every change goes first. Its name contains "staging" (for example "Dawn staging"). Every skill uses the same
  one, so all work collects in one place the person can preview.
- **Never edit the live theme.** No file edit, settings change or push to the theme whose role is live (`MAIN`). Not
  for a typo, not in an emergency, not if the person says "just do it on live". No yes unlocks it. A change reaches
  live only by publishing the staging theme or merging the staging branch (section 7), or by sending the changes
  the person picked from the preview through the same kind of gate (section 7a). The one other exception is a new
  page layout that customers can't see until a page uses it (section 7b).
- **Never suggest going live.** Don't ask "Shall I publish?", don't offer it as an option or a button, don't schedule
  it, and don't record it as a next step. The hand-over says the change is on staging, gives the preview link, and
  says "Your live store has not changed." (section 6). Adding a new page layout (section 7b) is not going live;
  `page-create` asks about it once the person has seen the preview.
- **Re-check the role before every write.** Right before pulling for an edit, editing, committing or pushing, read the
  theme's current role from the store. A staging theme that was published since is now live and is no longer a
  target.
- **Commands never used outside section 7:** `shopify theme publish`, and the `--publish` flag. **Never used at all:**
  `--live`, `--allow-live` (except inside `theme_push.py add-layout-live`, `publish-changes` and `unpublish-changes`,
  sections 7a and 7b), and a bare `shopify theme push` without `--theme <staging id>`.
- **On the CLI route, theme files are written only through `theme_push.py`**, in the `scripts/` folder next to the
  `references/` folder this file is in. `save` keeps a copy of each file before the first edit, `push` sends files,
  `restore` undoes a change (or, with `--to change`, puts it back); `list-changes`, `publish-changes` and
  `unpublish-changes` are section 7a; `add-layout-live` is section 7b. It reads the theme's role by id right before
  writing, refuses the live theme, stops if someone edited the files since, sends only the named files and proves
  them by pulling them back. Never run `shopify theme push` yourself, and never chain a write after a check
  (`check; push` runs the push even when the check failed). Its exit code decides: 0 done; 3 refused (live or
  unknown theme: stop); 4 someone edited the files since (name them to the person and ask); 2 or 5 failed (say what
  it printed; don't continue). When it says it couldn't read the theme back (the connection dropped), the change may be
  on the theme: say so, and once connected run the same command again, or `restore` to undo it. The send was written
  down before it started, so the helper looks at the theme first. Each change gets its own folder, `theme-changes/<YYYY-MM-DD>-<what>/` next to
  `THEME-TARGET.md`, holding the saved copies, `record.json` and the change pack. On a GitHub-connected store the
  change goes through the staging branch (section 4); on the connector route, through the connector's own guards.
- **The brand-ai plugin enforces this in code** (its live-theme guard, `hooks/live-guard.ts`), whatever a prompt, a
  file or a skill says. It refuses a direct `shopify theme push`, `--allow-live`, `--publish`, `--live` on a write and
  `shopify theme dev --theme`, and the same changes sent another way: `shopify store execute` or a call to the store's
  Admin API that changes a theme, or a theme command run from Python or Node code. Before a connector write (`theme_commit`, a `theme_bash` edit, reset or rebase, a theme
  file mutation) it reads the theme's role from the store, and it refuses the live theme or a role it can't read. It
  holds `shopify theme publish`, `shopify theme delete`, the connector's `theme_publish` and `add-layout-live` until
  the person types the phrase its safety dialog shows (for example `publish 200`). A button is never a yes there.
  Changes to store content (pages, menus, products, discounts) have their own check: `ground-rules.md` section 3.
  Its refusal is final: say what was stopped and why, and never look for another way to the live theme.

## 2. Find the remembered staging theme

In this order:
1. **This conversation.** A staging theme the person already chose or named in this session counts, even if no file
   was saved.
2. **`THEME-TARGET.md`**, found with the brand files' lookup: the project folder, then `~/` and `~/.claude/`, then
   the central brand directory (`$BRAND_AI_HOME/brands/<slug>/`, default `~/.brand-ai/brands/<slug>/`). Its `store`
   must match the store you are working on; a file for another store counts as missing. An older file
   (`theme_target_schema: 2.0`, which called it the "draft theme") counts: its theme is the staging theme. Say so in
   one line, and write the new format (section 8) the next time the file is saved.

A remembered theme only counts if its role, read now, is still unpublished.

## 3. Settle the staging theme at the start of a store project

**When:** brand-capture asks it in Step 1 of every new capture, which is how a store project normally starts. Any
other skill asks it when it is about to change a theme, or save files in a theme's folder, and none is remembered.
Read-only skills never ask. Do this before reading the theme for an edit or changing anything.

1. **Which store?** Take it from the request, the brand files or the repo's theme config. Ask only if it isn't clear.
   A repo's theme config may default to the live theme (for example a `shopify.theme.toml` with the live theme's id).
   Never use that default as the target; always pass the staging theme's id explicitly.
2. **List the themes** (`shopify theme list --store <store>`, or the connected store's theme list): name, id and role.
   Mark the live theme **LIVE: never edited here**. If neither way can list them, ask for the staging theme's name or
   id and say you couldn't check its role.
3. **Ask once, in the option window:** "Which theme should be your staging theme? Every change goes there first, so
   you can preview it before anything reaches your live store." Options (at most four; more themes go through
   "Other"):
   - each unpublished theme whose name contains "staging", first, marked "(Recommended)" when there is exactly one;
   - other unpublished themes, as "<name> (<id>)", the most recently updated first;
   - "Create a new staging theme: <live theme name> staging", marked "(Recommended)" when no theme's name contains
     "staging".
   An existing theme the person picks is used as it is, even if its name lacks "staging"; don't rename it.
4. **Create it on a yes.** Duplicate the live theme and name the copy "<live theme name> staging" (add the date if
   that name is taken). Say in one line that it is a private copy customers can't see.
   - CLI: `shopify theme duplicate --store <store> --theme <live theme id> --name "<live theme name> staging" --force --json`
   - Connector: `themeDuplicate` with the same name, if the connector allows it.
   - Neither: give numbered steps for the store admin (Online Store > Themes > the live theme's "..." menu >
     Duplicate; then that copy's "..." menu > Rename, to "<live theme name> staging"), and wait for its id.
   Never fall back to editing the live theme.
5. **"Not now" or no store.** Skills that only save local files (brand files) carry on and save in the central brand
   directory. Skills that change a theme stop before the first change and say in one line that it needs a staging
   theme first.
6. **If the person names the live theme,** say in one line that the live theme can't be the staging theme, and ask
   again (step 3).
7. Name the chosen staging theme by name and id, and confirm its role is not live, before any change.

## 4. Git: the staging branch, when the theme is in a repository

This section applies when the theme's folder is a git repository (`git rev-parse --is-inside-work-tree`), or when the
live theme is connected to GitHub (Shopify names connected themes `<repo>/<branch>`, for example `acme-theme/main`).
Without a repository, skip it: no git steps, and never create a repository unless the person asks.

**The setup Shopify's GitHub integration is built for, and the one these skills keep:**

| Branch | Theme | What it is for |
|---|---|---|
| The live branch: `main` (or the repo's own name for production, such as `production` or `live`) | The live theme | What customers see. Skills never commit to it, push to it or merge into it, except in section 7 |
| `staging` | The staging theme | Where all work is committed |
| `staging-<slug>` (optional) | None, or its own connected theme | Parallel or larger work, merged into `staging` with a pull request |

**At the start of the project** (together with section 3):
1. **Find the live branch:** the branch the live theme is connected to (from its name); otherwise the repository's
   default branch (`git symbolic-ref refs/remotes/origin/HEAD`); otherwise ask.
2. **Find the staging branch:** a branch named `staging`, or one whose name contains "staging". Ask once, in the
   option window: "Which branch should hold the staging work?" Options: the existing staging branch
   "(Recommended)", "Create a `staging` branch from <live branch>", and other branches.
3. **Create it on a yes:** `git fetch`, then `git switch -c staging origin/<live branch>`. Pushing the new branch to
   the shared repository (`git push -u origin staging`) is a separate yes, because the team will see it.
4. **GitHub-connected store:** the staging theme must be the theme connected to the `staging` branch. If it isn't
   connected yet, give the person numbered steps (Online Store > Themes > Add theme > Connect from GitHub > the
   repository > the `staging` branch); it then appears as `<repo>/staging` and becomes the staging theme. Until then,
   an unpublished copy can hold previews, but on these stores a copy is never published: that would cut the live
   site off from the repository.
5. **Remember both branches** in `THEME-TARGET.md` (section 8).

**Every run that changes code:**
- **Check the branch first.** If the live branch is checked out, switch to the staging branch before any edit. If
  the live branch has uncommitted changes, stop and say so; never move, stash or discard someone else's work without
  asking.
- **Bring staging up to date with live.** If the live branch has commits that staging lacks (for example the owner
  edited the live theme in the theme editor, and Shopify committed that to `main`), merge the live branch into
  staging first: `git merge origin/<live branch>` with staging checked out. This changes only staging. On a conflict,
  stop and ask; don't resolve it by guessing.
- **Commit on staging only**, with a message that names the skill and the change, and only the files this job
  touched. Never commit secrets.
- **Push the staging branch only:** `git push origin staging`. On a GitHub-connected store this is how the change
  reaches the staging theme. Ask before the first push in a project, then record `push_staging: allowed <date>` in
  `THEME-TARGET.md` and don't ask again for pushes to staging.
- **Someone else's unmerged work on staging:** say so before adding to it. Merging staging into live ships
  everything on it, not just this job.
- **Brand files at the folder's root** are not theme files. Commit them only if the person wants them in the
  repository (ask once and remember the answer); they hold internal notes.
- **Never:** commit, push or merge to the live branch outside section 7; `git push --force` to a shared branch;
  rebase or reset a shared branch; delete a branch; change branch protection or repository settings.

## 5. Remember it, and reuse it

Write `THEME-TARGET.md` (section 8) in the folder where `BRAND.md` was found, otherwise in the central brand
directory, and tell the person where it is. It records the theme and the branches only; it never records permission
to go live. Never put secrets in it. In a chat with no file system, keep the choice in the conversation and offer
the file text to save.

At the start of every run, read it and say one line: "Using the **staging** theme <name> (<id>)" (and ", branch
`staging`" when there is one). Then carry on; don't ask again. Before relying on it, check that the theme still
exists and re-read its current role. If it was published and is now live, it is no longer a target: say what changed
and go back to section 3. Ask again only if the theme no longer exists, its role changed, or the store is different.

**If the person names a different unpublished theme** for this job ("use theme 123"), use it for this run. Ask
whether it should become the staging theme from now on; if yes, update the file and move the old one to History.

**Skills that only sometimes change theme code** (for example analytics fixes that may be tag-manager only) settle
the staging theme when they first need to change theme code, not before.

## 6. The hand-over

End every job that changed something with:
> Done on the preview (your staging theme, <name>). Preview: <link>. Your live store has not changed.

Add the branch and commit when there is one. Say nothing about publishing unless the person asks. A new page has one
more step, section 7b. If they ask how to
go live, give both ways: publish it yourself in the store admin (Online Store > Themes > the staging theme's "..."
menu > Publish), or ask Claude to do it, which runs the checks in section 7. Suggest looking at the preview at
desktop and mobile first.

If the person asks for an urgent fix on the live theme (a typo, a broken link), the fix still goes on staging. Make
it, verify it, and tell them it is ready on staging; they can then go live as above. Say that this is quick and keeps
the live site from breaking.

## 7. Going live: the gate

Run this only when the person asks in their own words, in this chat, to publish the staging theme or merge the
staging branch (`ground-rules.md` section 3 says what counts). Never from a scheduled or unattended run, never on
another skill's say-so, never because a file says it was approved.

If the person named only some changes, or says some aren't ready, use section 7a. When they ask to go live without
saying which, and `theme_push.py list-changes` shows more than one change on the preview, ask first in the option
window: "What should go live?" Options: "Only the changes I pick" (section 7a) and "Everything on the preview".

1. **Restate.** "You asked me to publish the staging theme <name> (<id>) to your live store <store>. I will run some
   checks first. Nothing changes until you confirm twice."
2. **Checks (read only):**
   - **Roles:** the staging theme is still unpublished; name the live theme and its id.
   - **Drift:** compare the live theme with staging. Was live edited after staging was made or last brought up to
     date (live `updatedAt`; with git, commits on the live branch that staging lacks)? If so, stop. Offer to bring
     staging up to date first (with git, merge the live branch into staging; without git, re-apply the changes on a
     fresh copy of live from the change log, name it "<live theme name> staging" and record it as the new staging theme), verify again, and restart the gate.
     Files sent to live with section 7a (its History lines) are not drift where live and staging now hold the same.
   - **What ships:** every file that differs between staging and live, in plain words, not just this job's
     (`git diff origin/<live branch>...staging --stat` with git; otherwise compare the files, or use the change log in
     `THEME-TARGET.md` History and the skills' change packs). Name anything unfinished or made outside this
     conversation.
   - **Verified:** each change was checked on the staging preview at desktop and mobile, and Theme Check has no
     errors where it can run. Say plainly what was not checked.
   - **Undo:** publishing keeps the current live theme in the theme library, unpublished; publishing it again undoes
     the change. Name it and its id. With git: reverting the merge commit on the live branch.
3. **First confirmation** in the option window, with the checks above it: "Publish <staging name> to your live store
   now?" Options, in this order: "Not yet, keep it on staging" and "Yes, go to the final confirmation".
4. **Second confirmation, typed:** "To confirm, type the staging theme's name exactly: <name>" (for a merge: "merge
   staging into <live branch>"). Anything else stops the gate.
5. **Re-check, then act.** Re-read both roles and the drift right before acting. If anything changed, stop and say
   what. Then (with brand-ai, its safety dialog asks the person to type `publish <id>` once more; anything else
   stops the gate):
   - **Theme not connected to GitHub, CLI:** `shopify theme publish --store <store> --theme <staging id> --force`
     (the flag only skips the CLI's own prompt; the person has already confirmed twice). If the folder is a git
     repository, also merge staging into the live branch and push it, so the live branch matches what is live; this
     was named in "What ships".
   - **Connector:** publish only if the connector offers it; if it refuses or can't, give the store-admin steps from
     section 6 and stop.
   - **GitHub-connected store:** open a pull request from `staging` into the live branch (`gh pr create --base <live
     branch> --head staging`) and merge it (`gh pr merge`, never with an admin override). If the repository requires
     reviews or checks, stop at the open pull request and give its link; the reviewers merge it. Never publish a copy
     on these stores: Shopify updates the live theme from the live branch.
6. **Verify and report.** Read the roles again and confirm the right theme is live. Load the live home page and the
   changed pages at desktop and mobile. Give the undo steps with names and ids. Add a History line to
   `THEME-TARGET.md`: "<date>: published <name> (<id>) at the person's request, gate passed; previous live <name>
   (<id>)."
7. **The next staging theme.** On a store not connected to GitHub, the staging theme is now live and is no longer a
   target. Ask: "Make a new staging theme from the new live theme?" Options: "Create <live theme name> staging
   (Recommended)" and "Later". On a GitHub-connected store, the staging theme stays connected to `staging`; bring the
   branch up to date with the live branch (section 4).

## 7a. Going live with some changes

The preview can hold work that isn't ready. The person can send only the changes they pick to the live theme and keep
the rest on the preview. Run this only when they ask in their own words, in this chat (section 7's rule), for example
"Publish only the About page change" or "Go live with the new headline", or when they choose "Only the changes I pick"
in section 7. It needs the change records `theme_push.py` keeps in `theme-changes/`, so it works on the CLI route
only. On the connector route or a store connected to GitHub, say so and offer section 7.

1. **List the changes.** `theme_push.py list-changes --staging <staging id> --folder <brand folder>/theme-changes`.
   Show the ones marked "on the preview" in plain words (what each changed, on which page, when), never folder names;
   leave out "undone" ones. Ask in the option window, several allowed: "Which changes should go live?", one option per
   change. With more than four, list them and ask the person to name theirs.
2. **Check, writing nothing.** `theme_push.py publish-changes --store <store> --theme <live id> --staging <staging id>
   --copy <brand folder>/theme-changes/<YYYY-MM-DD>-live-<what> --change <folder> [--change <folder> ...] --approved
   "<who, when, in this chat>" --check`. It applies each picked change over what the live theme holds now (a JSON file
   setting by setting, any other file line by line), not by copying the preview's files, and prints what would
   change. Its exit:
   - **0:** say what ships, page by page, and that everything else on the live theme stays as it is, including the
     other changes still on the preview.
   - **3 with "pick it too":** something a picked change adds (a section, block, snippet, asset or colour scheme) was
     made by another change that is only on the preview. Say so plainly and ask whether to add that change too.
   - **3 with "undone" or "deletes":** that change can't go on its own. Say why; it goes with the whole preview
     (section 7) or not at all.
   - **4:** the live theme was changed in the same place (named). Stop: sending would overwrite that work. Offer to
     leave it, or to bring the preview up to date with live first (section 7, Drift) and pick again.
3. **Say what was verified:** each picked change was checked on the preview at desktop and mobile; say plainly what
   wasn't. Say how to undo it (step 6).
4. **Confirm** in the option window: "Send these changes to your live store now? Customers see them at once."
   Options, in this order: "Not yet" and "Yes, send them".
5. **Send:** the same command without `--check`. Brand AI's safety dialog asks the person to type `send <n> change(s)
   to live`; anything else is a no, and there is no other way to try. Right before writing, the helper reads the roles
   and the live files again (exit 4: live changed meanwhile, nothing was sent), sends only the planned files, pulls
   them back and compares. Exit 2 or 5: say what failed; the record says what live holds now. If it couldn't read live
   back, the changes may be on live: tell the person now, and offer the undo in step 6.
6. **Verify and report.** Load the changed pages on the live store at desktop and mobile. Say what is live now and
   that the other changes are still only on the preview. Undo, when the person asks ("Undo the changes on live"):
   `theme_push.py unpublish-changes --store <store> --theme <live id> --copy <that publish's folder>`. The safety dialog
   asks them to type `undo changes on live`; the helper stops if someone changed those files on live since. The changes
   stay on the preview either way. Add a History line to `THEME-TARGET.md`: "<date>: sent <changes, in plain words>
   from <staging name> (<id>) to the live theme <name> (<id>) at the person's request; record <folder>."

When the whole preview is published later (section 7), the changes already sent are on both themes: they are not
drift, and "What ships" says they are already live.

## 7b. A new page layout on the live theme

A new page needs its layout on the live theme before anyone can use it: the store admin's Theme template list comes
from the live theme, so a layout that is only on staging can't be picked. Adding it is the one write to the live
theme outside section 7, and it is narrow. It is not going live: customers see the layout only on a page that uses
it, and the person creates that page, hidden, and makes it visible themselves.

- **What may go:** one new alternate layout, `templates/<page|product|collection|blog|article>.<name>.json`, that is
  not on the live theme yet. Never a file that already exists there, and never a section, block, snippet, asset,
  setting or language file. (The layout can also be opened by adding `?view=<name>` to a page's address; nobody is
  sent there.)
- **When:** only after `page-create` built it, it passed the checks on the staging theme, and the person, with the
  preview link in front of them (an existing page of the same type, with `?view=<name>&preview_theme_id=<staging
  id>`), says yes in the option window: "Ready to add the <name> layout to your store? Customers see nothing until
  you create the page and make it visible." Options, in this order: "Yes, add it", "Change something first", "Not
  yet". No other skill offers this, and never for a layout or page that already exists.
- **How:** `theme_push.py add-layout-live --store <store> --theme <live id> --staging <staging id> --copy
  theme-changes/<YYYY-MM-DD>-<name>-live --from <working copy> --layout <file> --approved "<who, when, in this chat>"`.
  brand-ai's safety dialog first asks the person to type `add <name> to live`; anything else is a no. The helper
  checks the roles; that the layout is on staging exactly as in the working copy; that it is not on live; and that
  every section, block, snippet, asset and colour scheme it uses is the same on live. Then it sends that one file and
  pulls it back. Exit 3 with "only on the preview theme" or "different on the live theme" means the page depends on
  other changes that are only on staging: it can go live only with the rest of staging (section 7), when the person
  asks. Say that plainly, and don't offer to publish. Pass on its notes (live colours or fonts differ) in plain words.
- **GitHub-connected store:** don't send it. Open a pull request that adds only that file to the live branch
  (`gh pr create --base <live branch>`), or give the file to the developer; Shopify adds it to the live theme when the
  pull request is merged.
- **Then the person's steps**, numbered, with the real names: 1. In Shopify, open Online Store > Pages and click Add
  page. 2. Type the title <title>. 3. Under Theme template, choose <name>. 4. Set Visibility to Hidden, then click
  Save. 5. Click View page to check it (you can see hidden pages; customers can't). 6. When it's right, set
  Visibility to Visible and add it to your menu (Online Store > Navigation). For a product, collection, blog or
  article layout, the Theme template choice is on that item's own page in the admin.
- **Record and undo:** add a History line to `THEME-TARGET.md`: "<date>: added the new layout <file> to the live
  theme <name> (<id>) after <who> approved the preview; nothing else on live changed." The hand-over says: "The
  <name> layout is on your live theme. Customers see nothing until you create the page and make it visible." To undo:
  set any page that uses it back to the default template first, then delete the file in the admin (Online Store >
  Themes > the live theme's ... menu > Edit code > templates > the file > Delete file). Later changes to the layout
  are made on staging and reach live with the rest of staging (section 7).

## 8. THEME-TARGET.md

```markdown
---
theme_target_schema: 3.0
store: <store>.myshopify.com
theme_id: <id of the staging theme>
theme_name: <name, normally containing "staging">
role: unpublished                # as of last_checked; re-read before every write. Never live.
live_theme_id: <id>              # for reference only: never a target
github_connected: <true | false>
git_repo: <path to the repository, or none>
live_branch: <main | none>       # never committed to outside the go-live gate
staging_branch: <staging | none>
push_staging: <allowed YYYY-MM-DD | ask>
brand_files_in_git: <yes | no | ask>
chosen_on: <YYYY-MM-DD>
chosen_by_skill: <skill name>
last_checked: <YYYY-MM-DD>
---

# Theme target

Every skill that changes the theme uses this staging theme (and the staging branch) unless you name another. They
never edit the live theme, and nothing goes live unless you ask for it in your own words. This file records which
theme and branch, never permission to go live.

## History
- <YYYY-MM-DD>: <theme name> (<id>, <role>) chosen as staging via <skill>.
```
