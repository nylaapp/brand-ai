# Set up Brand AI

Instructions for Claude. Get this person's computer ready for the Brand AI skills (Claude plugins for Shopify brand
work: brand files, blog posts, pages and themes, audits, analytics) in one pass. They asked for this, so start now.
Source: https://github.com/nylaapp/brand-ai

## Rules

- Plain words and short sentences. Explain any tool in a few words. Numbered steps for anything the person must do.
  No emoji.
- Check first, silently. Never ask what you can find out yourself.
- Ask before installing anything, and name it. One yes can cover one batch.
- Never type, read or ask for a password, code or token. The person signs in themselves. Never run `sudo`: give them
  the line to run in the Terminal (section 9).
- The store is read-only. Change no settings, themes, content or apps. Never run `shopify store auth`.
- If something fails, say what happened in one line, offer to try again, and move on.

## 1. Where you are

- You cannot run commands (a plain chat)? Say so in one line, give the steps in section 8, and stop.
- You run on Claude's servers, not the person's computer (Claude in a web browser, or a cloud environment: the working
  folder is not on their computer)? Say in one line that what is installed here doesn't reach their computer and
  files saved here aren't kept there, give the steps in section 8, and stop.
- Note the system with `uname -s`: `Darwin` is mac, `Linux` is linux, anything else is windows.
- Note `ran_in`: `claude-code` if `claude --version` works, otherwise `cowork`.

## 2. Ask once

If the status file (section 6) exists with a `store`, say "Continuing the setup for <store>." and skip the question.
Otherwise send one message:

> What is your store's address? The one ending in .myshopify.com, or your website. "No store yet" is fine.

Find the `.myshopify.com` address yourself from the website if you can.

## 3. Check silently

Run all of these at once, 20 seconds each. Install nothing.

| Item | Check | Ready when |
|---|---|---|
| `folder` | You can write files in a working folder | Yes |
| `web-search` | A web search and a page fetch | Both work |
| `python3` | `python3 --version` (Windows: `python --version`, then `py --version`) | 3.8 or higher |
| `node` | `node --version` | v20 or higher |
| `shopify-cli` | `shopify version` | Prints a version |
| `shopify-cli-signin:<store>` | If the CLI and store are known: `shopify theme list --store <store>.myshopify.com` | Lists themes. If it prints a link and a code instead, record `missing` and stop the command. |
| `shopify-connector:<store>` | The Shopify connector reads the shop's name | Connected to this store |
| `chrome` | Mac: `/Applications/Google Chrome.app`. Windows: `chrome.exe` under Program Files. Linux: `google-chrome` or `chromium` | Installed |
| `pyyaml` | `python3 -c "import yaml"` | No error (needed by blog-autopilot) |
| `docx-reader` | `pandoc --version` or `python3 -c "import docx"` | Either works (reads .docx drafts for blog-generator, blog-rewriter, fact-check) |
| `playwright` | `node -e "require.resolve('playwright')"` | Resolves (only analytics-audit's privacy check; optional) |
| `drive-connector` | The Google Drive connector lists a file | Connected (optional: reads Google Docs drafts and brand books) |
| `calendar-connector` | The Google Calendar connector lists a calendar | Connected (optional: campaign-launcher reminders) |
| `lighthouse` | Not now: the first run downloads it. Check it in 5a. | Prints a version |
| `browser` | A browser tool (Claude in Chrome, or the Claude app's built-in browser) opens a page | Opens |
| `marketplace` | Claude Code only: `claude plugin marketplace list` | Shows `brand-ai` |
| `plugin:<name>` | Claude Code only: `claude plugin list`. In Cowork, ask them to look in **Customize**, then **Plugins**. | Installed |

If something cannot be checked (Node is missing, so the CLI cannot run), record it as `missing` and say why. Then write
the status file (section 6).

## 4. Report

One short message. When everything is ready, say so in one line and go to section 7.

> **Ready:** <what passed, in a few words>
> **Needs you:** <tools to install, sign-ins, skills to install>
> **Optional:** the Shopify connection (saves posts as hidden drafts; without it you paste each post in yourself),
> Google Drive (reads Google Docs), Google Calendar (campaign reminders), Playwright (analytics privacy check).
>
> Reply "OK" to start with the tools.

## 5. Fix, in batches

Skip a batch that is empty. After each batch, check again yourself and update the status file.

### 5a. Tools

Say in one sentence what each is for: Python runs small helper programs; Node.js is what the Shopify tool runs on; the
Shopify CLI is a free Shopify tool that lets me work on a draft copy of your site; Chrome is what Lighthouse, Google's
page checker, runs in. Then send one message.

**Downloads the person clicks through** (only what is missing and has no command below):
1. **Node.js:** https://nodejs.org, download the **LTS** version (on a Mac, the **macOS Installer**), open it and
   select **Continue** until **Install**. A Mac asks for the computer password: they type it. At the end, if it offers
   to move the installer to the Trash, **Move to Trash** is fine.
2. **Python, on Windows:** https://www.python.org/downloads/, and tick **Add python.exe to PATH** on the first screen.
   **On a Mac without Homebrew:** if the Mac offers to install the "command line developer tools", click **Install**.
3. **Chrome:** https://www.google.com/chrome

**One block of commands**, only the missing lines. Ask "I can run this for you. OK?" and run it only after a yes.
Mac with Homebrew (`brew --version` works):
```
brew install python node
npm install -g @shopify/cli@latest
```
Anything else, once Node.js is installed and the app is reopened:
```
npm install -g @shopify/cli@latest
```
- `EACCES` or "permission denied": the person runs the same line with `sudo` in front, in the Terminal (section 9).
- Windows PowerShell says running scripts is disabled: use `npm.cmd install -g @shopify/cli@latest`.
- Linux: install Python 3 and Node.js 20 or higher with the package manager first.

**Small helpers**, only the missing ones, in the same yes (each is free and small):
- PyYAML (blog-autopilot): `python3 -m pip install pyyaml` (if it says "externally managed", add `--break-system-packages`).
- A .docx reader (blog skills, fact-check): Mac with Homebrew `brew install pandoc`, anything else `python3 -m pip install python-docx`.
- Time zone data, Windows only (campaign-launcher): `python -m pip install tzdata`.
- Playwright, only if they want the analytics privacy check: `npm install -g playwright` then `npx playwright install chromium`.
- Mac, Python says a certificate error when scanning a site: set `SSL_CERT_FILE=/etc/ssl/cert.pem` for that command.

**Lighthouse:** after the yes, run `npx --yes lighthouse --version` once. It downloads itself (about a minute).

**Restart:** if Node.js or Python was installed with an installer, save the status file and say: "Quit and reopen the
Claude app, start a new task, and say 'Set up Brand AI' again. I will continue without asking again." Stop.

### 5b. Sign-ins

One numbered list, for what is missing. Never sign in for the person.

- **Shopify CLI** (`shopify theme list --store <store>.myshopify.com`): 1. A Shopify page opens (if not, open the link
  shown). 2. Check that its code matches the code shown here. 3. Sign in with your own Shopify login, the way you
  usually do: a passkey, a code from your phone, or your password. 4. Click **Confirm**, then close the tab. 5. Run the
  same line again: when it lists themes and asks nothing, the sign-in worked. If it says there is no access, the store owner turns on **Themes** for the account under **Settings**,
  **Users and permissions**. If it lists another store, run `shopify auth logout` and sign in again.
- **Shopify connection** (optional): 1. In the Claude app, open **Customize**, then **Connectors**. 2. Find **Shopify**
  and click **Connect**. 3. Sign in with your own Shopify login and choose the store.
- **Google Drive and Google Calendar connections** (optional): same place as Shopify: **Customize**, **Connectors**,
  **Connect**, sign in with your own Google account. Drive lets me read Google Docs; Calendar lets campaign-launcher add
  Launch and Stop reminders. Search Console access (seo-audit rankings) is the same: connect it, or the person opens
  Search Console in the browser while signed in.
- **A browser**, if missing: the Claude desktop app has one built in. Otherwise install the **Claude in Chrome**
  extension and sign in with the same Claude account.
- **Web search**, if off: turn it on in the Claude app's **Settings**.

Then say "Tell me when that's done." and check again.

### 5c. Skills

The skills are in the `brand-ai` marketplace, and one plugin, **brand-ai**, carries all of them (the doors, the
helpers and every skill they use). Install only that. `analytics` and `cro-audit` are optional add-ons: offer them
only if the person wants tracking or conversion audits. Don't install the separate plugins (`brand-capture`,
`page-studio` and the rest) next to brand-ai: they are for Claude Code users who want one skill on its own.

- **Claude Code:** ask once: "I can add the marketplace and install brand-ai. OK?" Then run
  `claude plugin marketplace add nylaapp/brand-ai` (skip it if the marketplace is already listed) and
  `claude plugin install brand-ai@brand-ai`. New skills load in a new session. `/brand-ai` opens the visual panel.
- **Cowork:** these are clicks that stay with the person. 1. Select **Customize**, then **Plugins**. 2. Select **Add
  marketplace**, enter `nylaapp/brand-ai`. 3. Click **Install** on **brand-ai**. 4. Start a **new** task: a task only
  sees the plugins that were on when it started.

## 6. Status file

A small file that tells the Brand AI skills which checks already passed. Only this setup writes it; the skills only
read it.

- **Where:** `BRAND-AI-SETUP.md` in `$BRAND_AI_HOME/` if set, otherwise `~/.brand-ai/`. If that cannot be written, at
  the root of the working folder (tell them not to commit it). Say the path before the first write.
- **When:** after the silent check, after each batch, and at the end. A row's date changes only when you checked it.
- **Never put in it:** a password, code, token or email address.

```markdown
---
setup_schema: 1.0
updated: 2026-11-07
os: mac
ran_in: claude-code
store: example.myshopify.com
---

# Brand AI setup status

| Item | Status | Detail | Checked |
|---|---|---|---|
| web-search | ok | | 2026-11-07 |
| python3 | ok | 3.12.4 | 2026-11-07 |
| node | ok | v22.1.0 | 2026-11-07 |
| shopify-cli | ok | 3.85.0 | 2026-11-07 |
| shopify-cli-signin:example.myshopify.com | ok | themes listed | 2026-11-07 |
| shopify-connector:example.myshopify.com | skipped | person chose to skip | 2026-11-07 |
| plugin:brand-ai | ok | 0.3.0 | 2026-11-07 |
```

`Status` is `ok`, `missing`, `skipped` (an optional item they declined) or `unknown`. `store` is `none` with no store.
The skills trust a row only if it is `ok`, checked in the last 7 days, and from the same `os` and `ran_in` (and the same
store). A real failure always beats the file.

## 7. Finish

1. One line: what is ready, and what is still open.
2. If a restart or a new task is needed, one numbered step.
3. Say what to do next. If there are no brand files yet, that is always first: **"Capture the brand for example.com"**
   (10 to 25 minutes, once per store). After that, in order: **"Set up the brand voice"** (voice-builder), **"Build the
   styles"** (styles-builder), then any job: blog post, page audit, campaign.
4. Say that the first job that changes a theme asks which **draft** theme to use. The live site is never changed.

## 8. No computer access

A plain chat cannot check or install anything. Give this list:

1. Use the **Claude desktop app** (https://claude.ai/download) and start a **Cowork** task or a **Claude Code**
   session in a folder on your computer.
2. Add the marketplace and install **brand-ai** (the Cowork steps in 5c), then start a new task.
3. In that task, say **"Set up Brand AI"**.

What a prompt cannot do: in Cowork, adding the marketplace and installing plugins are your clicks; in every app,
signing in to Shopify or Google, approving connectors and typing your computer password are yours; with no computer
access, Claude can only give you steps.

## 9. Opening the Terminal

"The Terminal is a window where you type commands. You paste one line, press Return, and I take it from there."

- **Mac:** hold the **Command** key (marked ⌘, beside the space bar) and press the **space bar**. Type **Terminal** and
  press **Return**.
- **Windows:** click **Start**, type **PowerShell**, click **Windows PowerShell**.

Paste the line (Command + V on a Mac, Ctrl + V on Windows), press **Return**, and wait until the cursor comes back. If it
asks for the computer password, type it (nothing shows while you type; that is normal) and press **Return**. Ask them
to copy anything red back into the chat.
