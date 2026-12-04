# brand-ai-panel

A visual way to use the Brand AI skills, for people who would rather click than type. Type `/brand-ai` in Claude Code
(the terminal or the desktop app's Code tab) and a panel opens beside the chat.

The panel is a front end only. Every button sends an ordinary request to the chat, and the existing skills do the work
exactly as they do when someone types the request. No skill is changed, and the chat stays available.

## What it shows

1. **Brand score** at the top: one bar out of 100. Each kind of work counts once, and bigger work counts more
   (learning the brand, a landing page, the theme, a page audit, a blog post, and so on).
2. **Welcome**, then **seven setup questions** one at a time: the website, brand book, staging theme, competitors,
   inspiration brands, approvers and anything never to say. Starting sends them all to `brand-capture` in one request.
3. **Live capture progress**: pages read, questions waiting in the chat, and each brand file as it is written.
4. **Result**: the brand card (a picture of the homepage, palette, type, voice) and the files created, each with Open.
5. **Preset tasks**: apply the brand to the theme (`styles-builder`), build an on-brand landing page (`page-create`),
   audit a page (`page-audit`), write a blog post (`blog-generator`), plan a campaign (`campaign-launcher`), or browse
   all 24 skills as short forms.
6. **Working**, then **done**: the task's latest steps, then the preview link with a picture of the page, and the next
   presets.
7. **Ask Claude**: a message box at the bottom for anything else.

## Requirements

- Claude Code with mod support (the build that loads `hooks/hooks.json` modules).
- macOS for Open, Show folder and page pictures (`open`, `sips`, Google Chrome). Without Chrome the picture frames
  say so and everything else works.
- Brand files are found in the working folder, in the folder `BRAND-HOME.md` names, or under `~/.brand-ai/brands/`.

## Develop

```bash
claude plugin validate plugins/brand-ai-panel
claude plugin test plugins/brand-ai-panel
claude --plugin-dir plugins/brand-ai-panel
```
