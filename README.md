# brand-ai

Brand AI: one plugin for brand setup, research and Shopify content, and the plugins it is built from.

## Install (Claude Cowork)

1. In Claude Cowork, select **Customize** in the sidebar, then **Plugins**.
2. Select **Add marketplace** and enter `nylaapp/brand-ai` (or `https://github.com/nylaapp/brand-ai`). Do this once.
3. Find **brand-ai** under the Brand AI marketplace and click **Install**. It is the only plugin the marketplace
   lists: every skill its doors use is inside it, so there is nothing else to install.
4. Start a **new** Cowork task in the client's project folder. A task only sees the plugins that were on when it
   started, so a task opened before the install says the skill "hasn't been installed": open a new one.
5. In that task, say "What can you do?", or go straight to "Set up my brand from example.com".

In Claude Code (the terminal or the desktop app's Code tab), type `/brand-ai` to open the visual panel beside the chat
([plugins/brand-ai/PANEL.md](plugins/brand-ai/PANEL.md)).

To pick up new versions, select **Check for updates** on the marketplace (or turn on **Sync automatically**). To see the documentation from inside Claude, say "Show the documentation". For a demo, see [DEMO.md](DEMO.md).

## Start here: doors and helpers

Customers type a sentence; a **door** picks the job and hands it on. Doors share six **helpers** for the abilities
several jobs need. The existing skills (**engines**) do the work. All of it is inside the `brand-ai` plugin: the engines
are generated copies of the separate plugins' skills (`scripts/build-bundle.py`, run by `scripts/sync-shared.sh`;
edit the source plugin, never the copy), so one install works in Cowork and claude.ai, which do not install
dependencies. Helpers and engines are hidden from the `/` menu (`user-invocable: false`) and still run when a door,
a helper or a direct sentence calls them.

```
sentence -> door (start, brand, theme, voice, page, campaign, blog)
              -> helper (competitors, scraper, fact-check, templates, analytics, a11y) -> engine
              -> or engine (brand-capture, theme-editor, page-create, campaign-launcher ...)
```

Calls go one way: a door calls a helper or an engine, a helper calls an engine, and nothing calls a door. So one
sentence reaches one door at most.

| Job | Door | The customer types | Hands the work to |
|---|---|---|---|
| Anywhere | `start` | "What can you do?", "Show me the preview", "Go live" | `brand_ai.py status`; the templates helper; `brand-docs` |
| 1. Make the site match the brand | `brand` | "Set up my brand from example.com", "Show me our brand", "Research our competitors" | `brand-capture`; the competitors helper |
| | `theme` | "Make the site match our brand", "Make the buttons our brand colour", "Set up the full style" | `theme-editor`, `styles-builder`; the a11y helper |
| | `voice` | "Make it sound like us", "Write the hero copy", "Can we say …?" | `voice-builder`, `copywriter`; the fact-check helper |
| 2. Improve pages for conversion | `page` | "Tighten up the homepage", "Change the headline to …", "Make a landing page template for gift guides" | `page-studio` and its four skills, `campaign-page`; the templates, scraper, analytics, a11y and fact-check helpers |
| 3. Launch marketing faster | `campaign` | "Launch our Black Friday sale", "Put the sale on the homepage", "How did the campaign do?" | `campaign-launcher`; the templates and analytics helpers |
| Outside the three jobs | `blog` | "Write a blog post about …", "Rewrite this article in our voice", "I published the post" | `blog-generator`, `blog-rewriter`, `blog-autopilot`, `seo-audit`; the fact-check helper |

| Helper | Does | Engine |
|---|---|---|
| `competitors` | Dated research on the competitors and inspiration brands in BRAND.md | `competitor-research` |
| `scraper` | A quick look at a live page at desktop and mobile; which theme a preview shows | `site-reader` |
| `fact-check` | Claims checked against sources and the brand's claim limits | `fact-check` |
| `templates` | The preview link, the template library and its "is there a good template?" check, undo, the go-live gate | `brand_ai.py`; the skill that made a change |
| `analytics` | Tracking audits and fixes, conversion research, campaign results | the `analytics` and `cro-audit` add-ons |
| `a11y` | Accessibility, speed and theme code checks, safe fixes on the preview | `theme-audit` |

The shared map (words, every phrase, hand-off rules, next steps) is `plugins/brand-ai/skills/start/references/doors.md`.
`plugins/brand-ai/scripts/brand_ai.py` (standard library, read only) gives the doors and helpers their facts: `status`,
`preview` and `templates`; its tests are `python -m unittest discover -s tests/brand_ai`, against the fictional store in
`demo/demo-store/`. `scripts/build-door-evals.py` writes a trigger test for every phrase (`plugins/brand-ai/evals/`;
run `claude plugin eval plugins/brand-ai --ablation none --no-publish` from a signed-in terminal). `analytics` and
`cro-audit` are optional add-ons, not in the marketplace: load one from its folder (`claude --plugin-dir
plugins/analytics`).

## The skills behind the doors

The marketplace lists only `brand-ai`. The plugins below are its sources (`scripts/build-bundle.py` copies their
skills into it) and the two add-ons. To try one on its own in Claude Code: `claude --plugin-dir plugins/<name>`.

| Plugin | Skills | What it does | Requires |
|---|---|---|---|
| brand-capture | `brand-capture` | One-time brand setup: always asks for the brand's site or store and any brand book, reads them, and writes BRAND.md, BRAND-VOICE.md, design.md, BRAND-QUESTIONS.md and STORE.md (store defaults that rarely change, such as shipping and how discounts apply, so other skills never ask them), saved in the folder of the staging theme you choose | none |
| competitor-research | `competitor-research` | Dated research on the top 3 competitors: writes COMPETITORS.md next to BRAND.md in the staging theme's folder (inspiration brands are covered by brand-capture) | brand-capture |
| fact-check | `fact-check` | Verify claims in copy, with regulated-claim guardrails | web search (checked first, with step-by-step setup help) |
| theme-audit | `theme-audit` | Full Lighthouse suite from the command line (speed, accessibility, best practices, SEO; phone and desktop; several runs; HTML reports saved), Shopify Theme Inspector (`shopify theme profile`: which theme files take the server longest) and Theme Check, presented as a plain-language readout like `cro-audit` (headline, scorecard, fix these first). Names who owns each problem; read-only audit mode, or fix mode on the staging theme with proof nothing visible changed. Accessibility to 1.00; speed as a median of several runs plus real-visitor data. Written to `THEME-AUDIT.md`. Replaces `accessibility-audit` | Node.js, Shopify CLI, Chrome (checked first, with step-by-step setup help) |
| seo-audit | `seo-audit` | Audit a live blog post (schema, PageSpeed, on-page) and track Search Console rankings at 2 and 4 weeks | a browser and Search Console access (checked first, with step-by-step setup help); pairs with blog-generator |
| blog-generator | `blog-generator` | Research and write SEO/AEO blog posts, deliver as hidden drafts | brand-capture; Shopify connected recommended (checked first, with step-by-step setup help) |
| blog-rewriter | `blog-rewriter` | Rewrite an existing article in a store's brand voice | blog-generator (setup checked first, with step-by-step help) |
| blog-autopilot | `blog-autopilot` | Decide when and what to blog, then hand off to the writer | blog-generator, brand-capture; a folder, Shopify connected, Python 3 (checked first, with step-by-step setup help) |
| styles-builder | `styles-builder` | Generate design.md (colors, type, spacing, radius, shadows, buttons, components) from a brand book or reference store, apply it and the starter setup (logo, favicon, motion, inputs, variant pickers) into the theme's settings, and optionally brand the starter section templates | brand-capture |
| page-studio | `page-audit`, `page-create`, `page-edit-content`, `page-edit-design`, `page-studio` | Page work in focused skills behind a thin front door: `page-audit` (read-only gap analysis, `PAGE-AUDIT.md`), `page-create` (new pages and sections), `page-edit-content` (words, images, links) and `page-edit-design` (layout, order, style). Each verifies on the rendered page and pushes only the touched files to the staging theme. Works through the Shopify CLI, or, with no CLI installed, through the Shopify connector when it is allowed to change themes (nothing renders before the write on that route, so the check runs on the private draft right after it, and Theme Check can't run) | brand-capture; to change pages either Node.js and the Shopify CLI, or the Shopify connector with permission to change themes (checked first, with step-by-step setup help) |
| analytics | `analytics-audit`, `analytics-cleanup`, `analytics-guardrails`, `analytics-setup` | Four skills sharing one `ANALYTICS.md` per client: `analytics-audit` (tagging audit, full audit across privacy states), `analytics-setup` (issue list to approved, verified fixes), `analytics-cleanup` (quick cleanup, zero-based deep tag cleanup), `analytics-guardrails` (dependency register, change checks, drift watch) | none (reads BRAND.md if present) |
| cro-audit | `cro-audit` | Full CRO audit suite, strictly read-only: technical and speed, heuristic and competitive review, Shopify Analytics read through the Shopify CLI (or supplied numbers) with data-validity checks, behavioural review, voice of customer, survey and user-test plans, prioritisation, experiment planning and an A/B result checker; written to `CRO-AUDIT.md` | none (uses analytics numbers, recordings, reviews if you have them) |
| site-reader | `site-reader` | Read a live page cheaply without the browser pane: text and structure over HTTP, then headless Chrome at desktop and mobile for sections, first screen, popups, type and colours, as a short summary. Pictures only on request. Read-only | Python 3 and Chrome or Chromium on the machine (no install) |
| brand-docs | `brand-docs` | Open this documentation inside Claude ("show the documentation"): every plugin and skill, example prompts and how they fit together | none |
| brand-ai | every skill above, behind seven doors and six helpers | Start here: one install with all of it, plus the visual panel beside the chat (`/brand-ai`): guided brand capture, the six doors as cards, every door and helper as a short form, live progress, the preview link and a brand score. The panel was the separate `brand-ai-panel` plugin; that name now installs `brand-ai` | Claude Code or Cowork; the panel needs Claude Code |

## How the skills reply

Every skill starts with a "How to reply" section that applies in Claude and in any other AI app: short and direct; no technical knowledge assumed, including of Shopify; numbered step-by-step guides for anything the person must set up or do; simple English with no figures of speech; formal and professional. It covers messages to the person only. Content written for the brand follows `BRAND-VOICE.md`.

## Layout

```
.claude-plugin/marketplace.json
plugins/<name>/.claude-plugin/plugin.json
plugins/<name>/skills/<skill>/SKILL.md
plugins/<name>/skills/<skill>/references/ground-rules.md   # copied from shared/references/
plugins/brand-ai/skills/start/references/doors.md      # the shared map of doors and helpers
plugins/brand-ai/scripts/brand_ai.py                   # status, preview and template facts (read only)
plugins/brand-ai/evals/<case>/                         # trigger tests, written by scripts/build-door-evals.py
demo/demo-store/                                       # a fictional store for tests and offline demos
tests/brand_ai/                                        # tests for brand_ai.py
shared/references/                                     # ground-rules.md, theme-target.md: edit here, then sync
shared/scripts/                                        # theme_push.py (safe theme writes), find_products.py (which product): edit here, then sync
tests/theme_push/, tests/find_products/, tests/site_reader/  # tests for the scripts (python -m unittest discover -s <folder>)
```

The `analytics` plugin holds four skills in one plugin (`plugins/analytics/skills/analytics-*/`) because they share a file contract, references and scripts; the shared references and scripts live in `analytics-audit`.

Validate with `claude plugin validate .` and `scripts/sync-shared.sh --check`.


## Brand files

Brand skills read and write `BRAND.md`, `BRAND-VOICE.md`, `design.md`, `COMPETITORS.md`, `BRAND-QUESTIONS.md` and `BRAND-REQUESTS.md`. They look in the project root, then `~/` and `~/.claude/`, then the central directory (`$BRAND_AI_HOME/brands/<slug>/`, default `~/.brand-ai/brands/<slug>/`), which holds the files or a `BRAND-HOME.md` that names the staging theme's folder where they are. Memory and connected knowledge can add supporting facts but never stand in for a required file: if one is missing, the skill stops and offers to create it. `brand-capture` asks which theme is the staging theme at the start of the project (offering to create one), and it and `competitor-research` save the brand files in that theme's folder on the computer, at its root beside `assets/`, `config/` and the rest (never inside the theme's own folders, and never in `assets/`, which is public), so later customization and every other skill finds them there. Nothing is pushed to the store. With no staging theme yet, or no Shopify store, they go in the central directory. Full rules: `plugins/brand-capture/skills/brand-capture/references/brand-context.md` and `brand-home.md`.

## Ground rules (every plugin, every skill)

Three rules hold for every skill in the marketplace. Each `SKILL.md` opens with a short **Ground rules** block that names
its required brand files; the full text is `references/ground-rules.md` in every skill.

1. **Brand files first.** A skill that writes, designs or judges anything for the brand reads the brand files it needs
   (`BRAND.md`, `BRAND-VOICE.md`, `design.md`, and `COMPETITORS.md` where used) before any work, and follows them. If a
   required file is missing or belongs to another store, the skill stops and asks: create it now (brand-capture,
   voice-builder or styles-builder) or say where it is. There is no "carry on without it", and memory or the live site
   never stand in for it. Unattended runs stop and report what is missing.
2. **Staging first.** Each store has one **staging theme**: an unpublished theme whose name contains "staging", chosen
   at the start of the store project (brand-capture asks in its Step 1) and remembered in `THEME-TARGET.md`. If there
   is none, the skill offers to create "<live theme name> staging". Every skill that changes a theme puts its changes
   there; the live theme is never edited directly, with one narrow exception: once the person approves a new page's
   preview, that page's new layout file, and nothing else, is added to the live theme so the page can be created
   (customers see nothing until the person creates the page and makes it visible; `shared/references/theme-target.md`
   section 7b). When the theme is in a git repository, work is committed on the
   `staging` branch (kept up to date with the live branch), never on the branch the live theme comes from. Store
   content (blog posts, pages) is created hidden. Read-only skills never ask for a staging theme.
3. **Going live is the person's decision.** No skill suggests, offers or schedules publishing. The person publishes in
   the store admin, or asks Claude in their own words; then the **go-live gate** runs: a drift check (was live edited
   since?), the full list of what ships, what was verified, how to undo it, then two confirmations, the second typed.
   Store content (a post, page, product, menu or discount) needs one: the phrase Brand AI's safety check asks for.
   Scheduled and automated runs never go live.

| | Applies to | Detail |
|---|---|---|
| Brand files | Every brand-dependent skill (blogs, copy, pages, campaigns, styles, CRO, fact-check) | `references/ground-rules.md` §1; lookup: `plugins/brand-capture/skills/brand-capture/references/brand-context.md` |
| Staging theme and branch | Skills that change a theme or save files in its folder: `brand-capture`, `competitor-research`, `voice-builder`, `styles-builder`, `page-studio` (create, edit content, edit design), `theme-audit` (fix mode), `shopify-storefront`, `analytics-setup` and `analytics-cleanup` (theme code) | `references/theme-target.md` §1 to §6 |
| Go-live gate | Every skill, when the person asks to publish a theme or merge to live (store content needs one confirmation) | `references/ground-rules.md` §3, `references/theme-target.md` §7 |

The `page-studio` editing skills can do the same work through the Shopify connector when the Shopify CLI isn't
installed (`plugins/page-studio/skills/page-studio/references/connector-route.md`): it needs the connector to read and
change themes on the right store, and writes only to the staging theme.

### Keeping the shared rules in sync

`ground-rules.md` and `theme-target.md` are written once in `shared/references/` and copied into each skill, because a
plugin can't read another plugin's folder. Edit only the files in `shared/`, then run:

```
scripts/sync-shared.sh          # copy into every skill
scripts/sync-shared.sh --check  # fail if a copy differs or a SKILL.md lacks its Ground rules block
```

## Analytics file

The analytics skills keep one `ANALYTICS.md` per client site: tracking plan, stack inventory, consent setup, site dependency register, findings, rules, load policy, verification baseline, questions and changelog. Lookup: project root (also the legacy name `ANALYTICS_GUARDRAILS.md`), then `~/` and `~/.claude/`, then `$BRAND_AI_HOME/brands/<slug>/ANALYTICS.md`. Full rules: `plugins/analytics/skills/analytics-audit/references/analytics-file.md`. Scripts need Python 3 (standard library); the privacy matrix needs Node and Playwright; the cost benchmark needs Node and Chrome (Lighthouse via npx). GA4 checks can use Google's Analytics MCP server.
