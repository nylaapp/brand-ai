# The Brand AI panel

A visual way to use Brand AI, for people who would rather click than type. Type `/brand-ai` in Claude Code (the
terminal or the desktop app's Code tab) and a panel opens beside the chat. Reg built it as `brand-ai-panel`; it is now
part of the brand-ai plugin (`hooks/register.tsx`, `types/index.d.ts`, `tests/panel.test.tsx`), so the one install
brings it.

The panel is a front end only. Every button sends the same sentence a customer would type, so the doors pick the
skill exactly as they do in the chat (`skills/start/references/doors.md`). No skill is changed, and the chat stays
available. Cowork, claude.ai and the iPad app don't run panels: there, type the sentences.

## What it shows

1. **Brand score** at the top: one bar out of 100. Each kind of work counts once, and bigger work counts more
   (learning the brand, a landing page, the theme, a page audit, a blog post, and so on).
2. **Welcome**, then **seven setup questions** one at a time: the website, brand book, staging theme, competitors,
   inspiration brands, approvers and anything never to say. Starting sends them in one sentence to the brand door.
3. **Live capture progress**: pages read, questions waiting in the chat, and each brand file as it is written.
4. **Result**: the brand card (a picture of the homepage, palette, type, voice) and the files created, each with Open.
5. **Preset tasks**, each a door sentence: make the site match the brand (theme door), build an on-brand landing page
   (page door), review a page (page door), write a blog post (blog door), launch a campaign (campaign door).
6. **All doors and helpers**: a tab per door (Brand, Theme, Voice, Pages, Campaigns, Blog) and one for the helpers,
   each job a short form that sends that door's own words and says which door answers it.
7. **Working**, then **done**: the task's latest steps, then the preview link with a picture of the page, and the next
   presets.
8. **The result screen**: at the end of a job the skill calls the panel's `show_result` tool (the "How the job ends"
   block in every SKILL.md), and the panel opens on what she can use: the preview link, up to three text options
   as cards with "Use this one" and "Copy", a review's top five fixes grouped by who does each (she picks Brand AI's
   and sends them in one press), her own steps with "Open in Shopify", up to three things to check, "Undo that",
   the next step, and the full record behind one button. The chat ending says the same, for apps without the panel.
9. **Ask Claude**: a message box at the bottom for anything else.

Type `/brand-ai` alone to open the panel, or `/brand-ai` followed by a request ("/brand-ai make the Winter Blend
description sound like us") to open it and send the request as her own message.

**Copy** uses the app's clipboard where it can, and otherwise the computer's (PowerShell on Windows, `pbcopy` on
macOS, `wl-copy` or `xclip` on Linux).

## Requirements

- Claude Code with mod support (the build that loads `hooks/hooks.json` modules).
- Open, Show folder and page pictures work on macOS (`open`, `sips`), Windows (the default browser through
  `rundll32`, Explorer, PowerShell to shrink pictures) and Linux (`xdg-open`, ImageMagick's `convert`). Pictures need
  Google Chrome or Microsoft Edge; without either the picture frames say so and everything else works.
- Brand files are found in the working folder, in the folder `BRAND-HOME.md` names, or under `~/.brand-ai/brands/`
  (`%USERPROFILE%\.brand-ai\brands\` on Windows; `BRAND_AI_HOME` overrides it).

## The live-theme guard

`hooks/live-guard.ts`, registered first in `register.tsx`, enforces `theme-target.md` in code for every tool call in
the session, panel or not: no direct `shopify theme push`, no `--allow-live`/`--live` writes, no connector write
without reading the theme's role from the store first (the live theme, or a role it can't read, is refused), and
publish, delete, `add-layout-live`, `publish-changes` (sending picked changes to live) and `unpublish-changes`
only after the person types the phrase its dialog shows (`publish-changes --check` passes: it writes nothing). Every hook fails
closed. Its tests are `tests/live-guard.test.ts`. It covers Bash, PowerShell, Monitor and the app's terminal panel, and
reads a command the way its shell does: continued lines joined, comments dropped, `$(...)`, `bash -c "..."` and inline
Python or Node read too. Theme changes through `shopify store execute` or the Admin API are refused; a store change whose
content is in a file waits for the typed phrase `change the store`.

Store content has the same guard (`hooks/content-guard.ts`): a change customers can see at once, or one that deletes
something, waits for the typed phrase `change the store` or `delete from the store`, through the connector, `shopify
store execute` or the Admin API. It lists what stays hidden (a post or page with `isPublished: false`, a new product,
collection or menu, uploads) and asks about everything else, so a mutation Shopify adds later asks too. Through the
connector it reads whether a post, page or product is hidden now, and an edit to a hidden one passes. Its tests are
`tests/content-guard.test.ts`.

A script file run by name, or a
command assembled at run time, is not read, so it stops accidents, not a determined person.

## Develop

```bash
claude plugin validate plugins/brand-ai
claude plugin test plugins/brand-ai
claude --plugin-dir plugins/brand-ai
```

The tests fake the disk with POSIX paths; on Windows the engine hands fs hooks `C:\...` paths, so the test's `key()`
helper reads both.

Text fields: every `Input` takes its `value` through `seed(key, saved)` and its `onInput` through `typing(...)`. A
field shows the person's typing until the hook draws a different value, and each keystroke saves and redraws the pane,
so a field that drew the saved text would get older text back under the caret whenever a redraw landed a keystroke
late (letters out of order, the cursor jumping). The seed is the text the field appeared with and stays until a
finished screen no longer has the field. To change what a field on screen holds, draw it under a new key. A redraw
within two seconds of a keystroke reuses the brand files read just before, unless something else changed.

Work a drawing starts and leaves running (a page picture, the version lookup) goes through `later($, work)`, a
`$.clock.after(0)` timer: a drawing is pure, and a state write made while it is being drawn is refused, including
writes from a promise it started. Tests drive it with `mock.clock(on)` and `clock.advance(1)`.

On the screens where work starts (welcome, the first question, home) the panel says when the session runs on
Claude's servers (`session.info().isHosted` or `isWorkspaceRemote`) or stands in the home folder (a chat with no
folder). Its version (from its own plugin.json) is at the bottom, with a notice and update steps when the
marketplace's list on GitHub names a newer one (looked up once a session; nothing shown offline).
