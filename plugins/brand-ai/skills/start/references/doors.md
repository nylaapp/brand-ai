# Brand AI: the shared map of doors and helpers

Every door and helper in the `brand-ai` plugin reads this file. It says which door owns which request, which helper
or skill does the work, how hand-offs work, and what to suggest next. Doors and helpers do no store work themselves:
the skills behind them do, with their own checks, approvals and hand-over.

Paths: `references/ground-rules.md` is the reading skill's own copy (every door and helper has one).
`theme-target.md` lives only in the templates helper: `../templates/references/theme-target.md` from any other skill.
The shared script is `scripts/brand_ai.py` at the plugin's root (`${CLAUDE_PLUGIN_ROOT}/scripts/brand_ai.py`, or two
folders up from a skill's folder).

## 1. The words

Use these words with the person, in every door and helper, every time. They are also the words the docs and the demo
use.

| Word | Means | Instead of |
|---|---|---|
| brand file | BRAND.md, BRAND-VOICE.md and design.md together | file names, "brand context" |
| preview | the staging theme, where every change lands first | staging theme, draft theme, unpublished theme |
| template | a reusable page layout whose sections swap in one switch | JSON template, page template file |
| campaign | one named push with an exact start and end | promo, launch plan |
| go live | publish the preview to the live store, after the go-live checks | publish, push live, deploy |
| undo | put the preview back as it was before the last change | revert, roll back |

Say a file name only when the person needs to open the file, and then once.

## 2. Three layers

```
Customer types a sentence
  -> a DOOR (start, brand, theme, voice, page, campaign, blog): picks the job and the mode
       -> a HELPER (competitors, scraper, fact-check, templates, analytics, a11y): a shared ability
       -> or an ENGINE (brand-capture, theme-editor, page-create, campaign-launcher ...): does the work
  HELPER -> ENGINE
```

- **Doors** are what customers type their way into. Six do the jobs; start is the front desk.
- **Helpers** are shared abilities several doors need. They are hidden from the `/` menu, but a direct sentence
  ("Can we say this?", "Is the product page accessible?") reaches them too.
- **Engines** are the existing skills that do the work. They are hidden from the `/` menu and keep their own rules.
- **Calls go one way.** A door calls a helper or an engine. A helper calls an engine. Nothing calls a door, and a
  helper never calls another helper. So one sentence reaches one door at most.

| Job | Doors | What the customer gets |
|---|---|---|
| 1. Make the site match the brand | brand, theme, voice | The brand file, a site styled to it, and a voice |
| 2. Improve pages for conversion | page | Pages reviewed and tightened, and reusable templates |
| 3. Launch marketing faster | campaign | A dated plan, the campaign on the preview, channel drafts |
| (outside the three jobs) | blog | Blog posts as hidden drafts |
| (anywhere) | start | What exists, what to type next, and the way to preview, undo and go live |

## 3. Who does the work

Every id below is `brand-ai:<skill>`: the doors, the helpers and the skills that do the work all ship inside the
brand-ai plugin, so one install brings them all. Only the analytics and cro-audit add-ons are separate
(`analytics:<skill>`, `cro-audit:cro-audit`): they aren't in the marketplace, and the team that set up Brand AI adds
them where they're used. Where an app lists skills without the plugin part, use the part after
the colon.

| Door | Mode | The person says, for example | Hand to | It requires |
|---|---|---|---|---|
| brand | Set up or update | "Set up my brand from example.com", "Here's our brand book", "Here are the answers to the brand questions", "We are rebranding" | `brand-ai:brand-capture` | A person present to answer questions |
| brand | Store defaults | "Set up our store defaults", "Add the store questions" | `brand-ai:brand-capture` (store-defaults run: writes STORE.md, never touches the brand file) | A person present to answer questions |
| brand | Competitors | "Research our competitors", "How do we compare?" | `brand-ai:competitors` | BRAND.md |
| brand | Show | "Show me our brand", "What's in our brand file?" | No skill: the brand door reads the file itself | BRAND.md |
| theme | Quick change | "Make the buttons our brand green", "Use our dark green on the newsletter band" | `brand-ai:theme-editor` (its quick path) | BRAND.md, design.md |
| theme | Colours and fonts | "Make the site match our brand", "Apply the new branding", "Use our brand fonts" | `brand-ai:theme-editor` | BRAND.md, design.md |
| theme | Full style setup | "Set up the full style", "Get the theme ready to build on", spacing, type scale, buttons, inputs, logo, favicon | `brand-ai:styles-builder` | BRAND.md, design.md; the Shopify CLI |
| theme | Accessibility and contrast | "Check contrast across the site", "Is the site accessible?" | `brand-ai:a11y` | Nothing required |
| voice | Build | "Make it sound like us", "Set up the brand voice", "Refine the voice" (the voice itself, no piece of text named) | `brand-ai:voice-builder` | BRAND.md |
| voice | Write | "Write the hero copy", "Write the launch email", "Write captions for …", "The copy is too generic"; a named product, collection or page description: "Make the description of <product> sound more like us", "Rewrite the <collection> description" | `brand-ai:copywriter` | BRAND.md, BRAND-VOICE.md |
| voice | Check a claim | "Can we say …?" about copy | `brand-ai:fact-check` | Nothing required |
| page | Tighten up | "Tighten up the homepage", "Improve the product page" | `brand-ai:page-studio`, asked to review first and then apply only the fixes the person picks | BRAND.md, BRAND-VOICE.md, design.md |
| page | Review only | "What should we fix on the product page?", "Audit the about page" | `brand-ai:page-audit` | as above |
| page | Look at a page | "What does the homepage look like on mobile?", "Is there a popup on the first screen?" | `brand-ai:scraper` | Nothing required |
| page | Find old info | "Where does the site still say 19 Bleecker?", "We moved: find the old address" | `brand-ai:scraper` (site-reader's whole-site search); fixes the person picks go to Change | Nothing required |
| page | Change | Words, images, links: "Change the headline to …". Layout, order, style of one page or section: "Move the reviews up" | `brand-ai:page-edit-content` or `brand-ai:page-edit-design`; both at once: `brand-ai:page-studio` | as above |
| page | New template | Sale, launch, seasonal, gift guide or other campaign layout | First `brand-ai:templates` (is there one to start from?), then `brand-ai:campaign-page` | BRAND.md, BRAND-VOICE.md, design.md |
| page | New page or section | "Make a page for our new collection", "Add a testimonials section" | First `brand-ai:templates`, then `brand-ai:page-create` | as above |
| page | Full conversion audit | "Run a full CRO audit", "Why isn't this converting?", "Plan an A/B test" | `brand-ai:analytics` | The cro-audit add-on |
| page | Accessibility or speed | "Is this page accessible?", "Why is the product page slow?" | `brand-ai:a11y` | Nothing required |
| campaign | Plan, ready, launch, stop | "Launch a campaign", "Plan our Black Friday sale", "Put the sale on the homepage", "The sale is over" | First `brand-ai:templates` for a new campaign, then `brand-ai:campaign-launcher` | BRAND.md, BRAND-VOICE.md, design.md |
| campaign | Results | "How did the campaign do?" | `brand-ai:analytics` | The cro-audit add-on, or numbers the person shares |
| blog | Write | "Write a blog post about …", "Write a buying guide for …" | `brand-ai:blog-generator` | BRAND.md |
| blog | Rewrite | "Rewrite this article in our voice", "Put this guest post on brand" | `brand-ai:blog-rewriter` | BRAND.md, BRAND-VOICE.md |
| blog | Plan | "What should we blog about this week?", "Set up blogging on a schedule" | `brand-ai:blog-autopilot` | BRAND.md |
| blog | Check a live post | "I published the post", "Did the post get indexed?" | `brand-ai:seo-audit` | Nothing required |
| blog | Check the facts | "Fact-check this post" | `brand-ai:fact-check` | Nothing required |
| start | Menu | "What can you do?", "Where do I start?" | Start itself, with `brand_ai.py status` | Nothing required |
| start | Preview, undo, go live | "Show me the preview", "Undo that", "Go live" | `brand-ai:templates` | Nothing required |
| start | Documentation | "Show the documentation" | `brand-ai:brand-docs` | Nothing required |
| start | Computer check | "Check my computer for Brand AI", "Set up Brand AI" | Start itself, with `references/computer-setup.md` | Nothing required |

**The line between theme and page.** A change to the whole brand look (every button, the palette, the fonts) is
theme. A change to one page or one section is page. "Make the buttons our green" is theme; "make this button green"
is page.

**The line between voice and page.** Voice writes words and hands them back. Page puts words on the site. "Write the
hero copy" is voice; "Change the hero headline to …" is page. **Text kept in the Shopify admin** (a product,
collection or page description) is voice, even when the person starts at the page door: the preview can't show it, so
copywriter finds the item (asking which when several match), writes the text and gives the steps to paste it. "Make
the description of <product> sound more like us" names the text, so no review comes first.

## 4. The helpers

| Helper | What it does | Called by | Hands to |
|---|---|---|---|
| `brand-ai:competitors` | Dated research on the competitors and inspiration brands in BRAND.md | brand | `brand-ai:competitor-research` |
| `brand-ai:scraper` | A quick look at a live page at desktop and mobile; which theme a preview shows; every place the whole site still says something out of date | page, start | `brand-ai:site-reader` |
| `brand-ai:fact-check` | Checks claims against sources and the brand's claim limits | voice, page, campaign, blog | `brand-ai:fact-checker` |
| `brand-ai:templates` | The preview link, the template library and the good-template check, undo, the go-live gate | start, page, campaign | `brand_ai.py`; the skill that made a change, for undo |
| `brand-ai:analytics` | Tracking audits and fixes, conversion research, campaign results | page, campaign | the `analytics` and `cro-audit` add-ons |
| `brand-ai:a11y` | Accessibility, speed and theme code checks, safe fixes on the preview | theme, page | `brand-ai:theme-audit` |

## 5. How a door hands off

1. **Pick the row** from section 3. If two rows fit, ask one question in the option window, best guess first and
   marked "(Recommended)". If none fits, say which door does and give its phrase to type.
2. **Say one line** in plain words, for example: "This is a theme change: colours and fonts. Starting it now."
3. **Invoke the helper or skill** with the Skill tool, by its id from the table. Pass the person's words as they
   wrote them, anything they attached or linked, the mode, and anything already known in this conversation (the
   store, the preview theme, where the brand files are). Pass facts only; never pass approvals.
4. **Let it run.** It checks its own brand files, setup and preview theme, and asks its own questions. Don't repeat
   those checks, don't answer its questions for the person, and don't shorten its approval steps.
5. **If the skill is not available**, say so in one line. Every skill except the two add-ons ships inside brand-ai,
   so this almost always means the chat was opened before Brand AI was installed or updated: a chat only sees the
   plugins that were on when it started. Give these steps and stop:
   1. In Claude, open **Customize**, then **Plugins**. Check that **Brand AI** is installed and switched on.
   2. Start a **new** chat (or a new task in Cowork). The chat you are in will not pick it up.
   3. Type the same request again.

   For the analytics or cro-audit add-on, give no steps: say it isn't part of Brand AI and the team that set up Brand AI can add it.
6. **One door per request.** A request that needs two jobs ("set up the brand and restyle the site") is done one door
   at a time: finish the first, then give the phrase for the second.

## 6. After the work finishes

Leave the skill's own hand-over as it is: its preview link and "Your live store has not changed." The ending follows
the "How the job ends" block at the bottom of every SKILL.md. Then add one line with the next step, written as the
exact words to type, chosen for the job just done. Never suggest going live.

| After | Next, type |
|---|---|
| Brand set up | "Make the site match our brand" |
| Competitors researched | "Tighten up the homepage" |
| Theme styled | "Tighten up the homepage" |
| Voice built | "Write the hero copy for the homepage" |
| Copy written | "Put this copy on the <page>" (the page door places it); for text pasted in the Shopify admin, none |
| Page reviewed (nothing changed) | "Do fixes 1 and 2" (the numbers of the top fixes) |
| Fixes done from a review | "Do fix <n>" for a top fix not done yet; when none is left, "Tighten up <the next page that matters>" |
| A page changed (words or design) | "Tighten up <that page>" |
| New page built | Its own last step first (adding its layout, `brand-ai:page-create` step 9); then none |
| Landing page template made for a campaign | "Launch <that campaign>" |
| Campaign ready on the preview | "Show me the preview" |
| Blog post drafted | (no next step: the person reviews the draft) |
| A helper answered a direct question | (no next step unless the answer points to a job) |

Never point to a campaign after page work unless the person brought one up.

Skip a step the store already has (for example, don't suggest the theme when the start menu shows it done).

## 7. Preview, undo, go live

The templates helper owns all three. Any door that hears "Show me the preview", "Undo that" or "Go live" hands the
request to `brand-ai:templates`, which gives the preview link, puts the last change back (itself, from the change's
saved copy, after saying "Undoing <the change> now."), or runs the go-live gate
(`../templates/references/theme-target.md` section 7) only when the person asked in their own words. Never suggest,
offer or schedule going live.
