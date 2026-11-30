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

Skill ids are `<plugin>:<skill>`; the helpers are `brand-ai:<helper>`. Where an app lists skills without the plugin
part, use the part after the colon.

| Door | Mode | The person says, for example | Hand to | It requires |
|---|---|---|---|---|
| brand | Set up or update | "Set up my brand from example.com", "Here's our brand book", "Here are the answers to the brand questions", "We are rebranding" | `brand-capture:brand-capture` | A person present to answer questions |
| brand | Competitors | "Research our competitors", "How do we compare?" | `brand-ai:competitors` | BRAND.md |
| brand | Show | "Show me our brand", "What's in our brand file?" | No skill: the brand door reads the file itself | BRAND.md |
| theme | Quick change | "Make the buttons our brand green", "Use our dark green on the newsletter band" | `shopify-storefront:theme-editor` (its quick path) | BRAND.md, design.md |
| theme | Colours and fonts | "Make the site match our brand", "Apply the new branding", "Use our brand fonts" | `shopify-storefront:theme-editor` | BRAND.md, design.md |
| theme | Full style setup | "Set up the full style", "Get the theme ready to build on", spacing, type scale, buttons, inputs, logo, favicon | `styles-builder:styles-builder` | BRAND.md, design.md; the Shopify CLI |
| theme | Accessibility and contrast | "Check contrast across the site", "Is the site accessible?" | `brand-ai:a11y` | Nothing required |
| voice | Build | "Make it sound like us", "Set up the brand voice", "Refine the voice" | `brand-voice:voice-builder` | BRAND.md |
| voice | Write | "Write the hero copy", "Write the launch email", "Write captions for …", "The copy is too generic" | `brand-voice:copywriter` | BRAND.md, BRAND-VOICE.md |
| voice | Check a claim | "Can we say …?" about copy | `brand-ai:fact-check` | Nothing required |
| page | Tighten up | "Tighten up the homepage", "Improve the product page" | `page-studio:page-studio`, asked to review first and then apply only the fixes the person picks | BRAND.md, BRAND-VOICE.md, design.md |
| page | Review only | "What should we fix on the product page?", "Audit the about page" | `page-studio:page-audit` | as above |
| page | Look at a page | "What does the homepage look like on mobile?", "Is there a popup on the first screen?" | `brand-ai:scraper` | Nothing required |
| page | Change | Words, images, links: "Change the headline to …". Layout, order, style of one page or section: "Move the reviews up" | `page-studio:page-edit-content` or `page-studio:page-edit-design`; both at once: `page-studio:page-studio` | as above |
| page | New template | Sale, launch, seasonal, gift guide or other campaign layout | First `brand-ai:templates` (is there one to start from?), then `shopify-storefront:campaign-page` | BRAND.md, BRAND-VOICE.md, design.md |
| page | New page or section | "Make a page for our new collection", "Add a testimonials section" | First `brand-ai:templates`, then `page-studio:page-create` | as above |
| page | Full conversion audit | "Run a full CRO audit", "Why isn't this converting?", "Plan an A/B test" | `brand-ai:analytics` | The cro-audit add-on |
| page | Accessibility or speed | "Is this page accessible?", "Why is the product page slow?" | `brand-ai:a11y` | Nothing required |
| campaign | Plan, ready, launch, stop | "Launch a campaign", "Plan our Black Friday sale", "Put the sale on the homepage", "The sale is over" | First `brand-ai:templates` for a new campaign, then `shopify-storefront:campaign-launcher` | BRAND.md, BRAND-VOICE.md, design.md |
| campaign | Results | "How did the campaign do?" | `brand-ai:analytics` | The cro-audit add-on, or numbers the person shares |
| blog | Write | "Write a blog post about …", "Write a buying guide for …" | `blog-generator:blog-generator` | BRAND.md |
| blog | Rewrite | "Rewrite this article in our voice", "Put this guest post on brand" | `blog-rewriter:blog-rewriter` | BRAND.md, BRAND-VOICE.md |
| blog | Plan | "What should we blog about this week?", "Set up blogging on a schedule" | `blog-autopilot:blog-autopilot` | BRAND.md |
| blog | Check a live post | "I published the post", "Did the post get indexed?" | `seo-audit:seo-audit` | Nothing required |
| blog | Check the facts | "Fact-check this post" | `brand-ai:fact-check` | Nothing required |
| start | Menu | "What can you do?", "Where do I start?" | Start itself, with `brand_ai.py status` | Nothing required |
| start | Preview, undo, go live | "Show me the preview", "Undo that", "Go live" | `brand-ai:templates` | Nothing required |
| start | Documentation | "Show the documentation" | `brand-docs:brand-docs` | Nothing required |

**The line between theme and page.** A change to the whole brand look (every button, the palette, the fonts) is
theme. A change to one page or one section is page. "Make the buttons our green" is theme; "make this button green"
is page.

**The line between voice and page.** Voice writes words and hands them back. Page puts words on the site. "Write the
hero copy" is voice; "Change the hero headline to …" is page.

## 4. The helpers

| Helper | What it does | Called by | Hands to |
|---|---|---|---|
| `brand-ai:competitors` | Dated research on the competitors and inspiration brands in BRAND.md | brand | `competitor-research:competitor-research` |
| `brand-ai:scraper` | A quick look at a live page at desktop and mobile; which theme a preview shows | page, start | `site-reader:site-reader` |
| `brand-ai:fact-check` | Checks claims against sources and the brand's claim limits | voice, page, campaign, blog | `fact-check:fact-check` |
| `brand-ai:templates` | The preview link, the template library and the good-template check, undo, the go-live gate | start, page, campaign | `brand_ai.py`; the skill that made a change, for undo |
| `brand-ai:analytics` | Tracking audits and fixes, conversion research, campaign results | page, campaign | the `analytics` and `cro-audit` add-ons |
| `brand-ai:a11y` | Accessibility, speed and theme code checks, safe fixes on the preview | theme, page | `theme-audit:theme-audit` |

## 5. How a door hands off

1. **Pick the row** from section 3. If two rows fit, ask one question in the option window, best guess first and
   marked "(Recommended)". If none fits, say which door does and give its phrase to type.
2. **Say one line** in plain words, for example: "This is a theme change: colours and fonts. Starting it now."
3. **Invoke the helper or skill** with the Skill tool, by its id from the table. Pass the person's words as they
   wrote them, anything they attached or linked, the mode, and anything already known in this conversation (the
   store, the preview theme, where the brand files are). Pass facts only; never pass approvals.
4. **Let it run.** It checks its own brand files, setup and preview theme, and asks its own questions. Don't repeat
   those checks, don't answer its questions for the person, and don't shorten its approval steps.
5. **If the skill is not available**, it normally installs with brand-ai (the analytics and cro-audit add-ons don't).
   Give these steps and stop:
   1. In Claude, open **Customize**, then **Plugins**.
   2. Find **<plugin>** under the Brand AI marketplace and select **Install**.
   3. Start a new task and type the same request again.
6. **One door per request.** A request that needs two jobs ("set up the brand and restyle the site") is done one door
   at a time: finish the first, then give the phrase for the second.

## 6. After the work finishes

Leave the skill's own hand-over as it is: its preview link and "Your live store has not changed." Then add one line
with the next step, written as the exact words to type. Never suggest going live.

| After | Next, type |
|---|---|
| Brand set up | "Make the site match our brand" |
| Competitors researched | "Tighten up the homepage" |
| Theme styled | "Tighten up the homepage" |
| Voice built | "Write the hero copy for the homepage" |
| Copy written | "Put this copy on the <page>" (the page door places it) |
| Page tightened or created | "Launch a campaign" |
| Campaign ready on the preview | "Show me the preview" |
| Blog post drafted | (no next step: the person reviews the draft) |
| A helper answered a direct question | (no next step unless the answer points to a job) |

Skip a step the store already has (for example, don't suggest the theme when the start menu shows it done).

## 7. Preview, undo, go live

The templates helper owns all three. Any door that hears "Show me the preview", "Undo that" or "Go live" hands the
request to `brand-ai:templates`, which gives the preview link, puts the last change back, or runs the go-live gate
(`../templates/references/theme-target.md` section 7) only when the person asked in their own words. Never suggest,
offer or schedule going live.
