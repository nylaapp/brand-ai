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
8. **Ask Claude**: a message box at the bottom for anything else.

## Requirements

- Claude Code with mod support (the build that loads `hooks/hooks.json` modules).
- Open, Show folder and page pictures work on macOS (`open`, `sips`), Windows (the default browser through
  `rundll32`, Explorer, PowerShell to shrink pictures) and Linux (`xdg-open`, ImageMagick's `convert`). Pictures need
  Google Chrome or Microsoft Edge; without either the picture frames say so and everything else works.
- Brand files are found in the working folder, in the folder `BRAND-HOME.md` names, or under `~/.brand-ai/brands/`
  (`%USERPROFILE%\.brand-ai\brands\` on Windows; `BRAND_AI_HOME` overrides it).

## Develop

```bash
claude plugin validate plugins/brand-ai
claude plugin test plugins/brand-ai
claude --plugin-dir plugins/brand-ai
```

The tests fake the disk with POSIX paths; on Windows the engine hands fs hooks `C:\...` paths, so the test's `key()`
helper reads both.
