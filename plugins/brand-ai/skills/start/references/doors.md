# Brand AI doors: the shared map

Every door in the `brand-ai` plugin reads this file. It says which door owns which request, which skill each door
hands the work to, how the hand-off works, and what to suggest next. Doors do no store work themselves: the skills
behind them do, with their own checks, approvals and hand-over.

Paths: `references/ground-rules.md` is the reading door's own copy (every door has one). `theme-target.md` lives only
in the start door: `references/theme-target.md` from start, `../start/references/theme-target.md` from any other door.

## 1. The words

Use these words with the person, in every door, every time. They are also the words the docs and the demo use.

| Word | Means | Instead of |
|---|---|---|
| brand file | BRAND.md, BRAND-VOICE.md and design.md together | file names, "brand context" |
| preview | the staging theme, where every change lands first | staging theme, draft theme, unpublished theme |
| template | a reusable page layout whose sections swap in one switch | JSON template, page template file |
| campaign | one named push with an exact start and end | promo, launch plan |
| go live | publish the preview to the live store, after the go-live checks | publish, push live, deploy |
| undo | put the preview back as it was before the last change | revert, roll back |

Say a file name only when the person needs to open the file, and then once.

## 2. The three jobs and the doors

| Job | Doors | What the customer gets |
|---|---|---|
| 1. Make the site match the brand | brand, theme, voice | The brand file, a site styled to it, and a voice |
| 2. Improve pages for conversion | page | Pages reviewed and tightened, and reusable templates |
| 3. Launch marketing faster | campaign | A dated plan, the campaign on the preview, channel drafts |
| (outside the three jobs) | blog | Blog posts as hidden drafts |
| (anywhere) | start | What exists, what to type next, preview, undo, go live |

## 3. Who does the work

Skill ids are `plugin:skill`. Where an app lists skills without the plugin part, use the part after the colon.

| Door | Mode | The person says, for example | Hand to | It requires |
|---|---|---|---|---|
| brand | Set up or update | "Set up my brand from example.com", "Here's our brand book", "Here are the answers to the brand questions", "We are rebranding" | `brand-capture:brand-capture` | A person present to answer questions |
| brand | Competitors | "Research our competitors", "Refresh the competitor research" | `competitor-research:competitor-research` | BRAND.md |
| brand | Show | "Show me our brand", "What's in our brand file?" | No skill: the brand door reads the file itself | BRAND.md |
| theme | Quick change | "Make the buttons our brand green", "Use our dark green on the newsletter band" | `shopify-storefront:theme-editor` (its quick path) | BRAND.md, design.md |
| theme | Colours and fonts | "Make the site match our brand", "Apply the new branding", "Use our brand fonts" | `shopify-storefront:theme-editor` | BRAND.md, design.md |
| theme | Full style setup | "Set up the full style", "Get the theme ready to build on", spacing, type scale, buttons, inputs, logo, favicon, design tokens | `styles-builder:styles-builder` | BRAND.md, design.md (it runs brand setup itself if they are missing); the Shopify CLI |
| voice | Build | "Make it sound like us", "Set up the brand voice", "Refine the voice" | `brand-voice:voice-builder` | BRAND.md |
| voice | Write | "Write the hero copy", "Write the launch email", "Write captions for …", "The copy is too generic" | `brand-voice:copywriter` | BRAND.md, BRAND-VOICE.md |
| page | Tighten up | "Tighten up the homepage", "Improve the product page" | `page-studio:page-studio`, asked to review first and then apply only the fixes the person picks | BRAND.md, BRAND-VOICE.md, design.md |
| page | Review only | "What should we fix on the product page?", "Audit the about page" | `page-studio:page-audit` | as above |
| page | Change | Words, images, links: "Change the headline to …". Layout, order, style of one page or section: "Move the reviews up" | `page-studio:page-edit-content` or `page-studio:page-edit-design`; both at once: `page-studio:page-studio` | as above |
| page | New template | Sale, launch, seasonal, gift guide or other campaign layout: "Make a landing page template for gift guides" | `shopify-storefront:campaign-page` | BRAND.md, BRAND-VOICE.md, design.md |
| page | New template or new page | Anything else new: "Make a page for our new collection", "Add a testimonials section" | `page-studio:page-create` | as above |
| page | Full conversion audit (add-on) | "Run a full CRO audit", "Why isn't this converting?", "Plan an A/B test" | `cro-audit:cro-audit` when installed | Nothing required |
| campaign | Plan, ready, launch, stop | "Launch a campaign", "Plan our Black Friday sale", "Put the sale on the homepage", "The sale is over" | `shopify-storefront:campaign-launcher` | BRAND.md, BRAND-VOICE.md, design.md |
| campaign | Results | "How did the campaign do?" | Not built yet (see the campaign door) | |
| blog | Write | "Write a blog post about …", "Write a buying guide for …" | `blog-generator:blog-generator` | BRAND.md |
| blog | Rewrite | "Rewrite this article in our voice", "Put this guest post on brand" | `blog-rewriter:blog-rewriter` | BRAND.md, BRAND-VOICE.md |
| blog | Plan | "What should we blog about this week?", "Set up blogging on a schedule" | `blog-autopilot:blog-autopilot` | BRAND.md |
| blog | Check | "I published the post", "Did the post get indexed?" | `seo-audit:seo-audit` | Nothing required |
| start | Menu, preview, undo, go live, documentation | "What can you do?", "Show me the preview", "Undo that", "Go live", "Show the documentation" | Start does these itself (section 6); documentation: `brand-docs:brand-docs` | |

**The line between theme and page.** A change to the whole brand look (every button, the palette, the fonts) is
theme. A change to one page or one section is page. "Make the buttons our green" is theme; "make this button green"
is page.

**The line between voice and page.** Voice writes words and hands them back. Page puts words on the site. "Write the
hero copy" is voice; "Change the hero headline to …" is page.

## 4. How a door hands off

1. **Pick the row** from the table. If two rows fit, ask one question in the option window, best guess first and
   marked "(Recommended)". If none fits, say which door does and give its phrase to type.
2. **Say one line** in plain words, for example: "This is a theme change: colours and fonts. Starting it now."
3. **Invoke the skill** with the Skill tool, by its id from the table. Pass the person's words as they wrote them,
   anything they attached or linked, the mode, and anything already known in this conversation (the store, the
   preview theme, where the brand files are). Pass facts only; never pass approvals.
4. **Let it run.** It checks its own brand files, setup and preview theme, and asks its own questions. Don't repeat
   those checks, don't answer its questions for the person, and don't shorten its approval steps.
5. **If the skill is not available**, it normally installs with brand-ai. Give these steps and stop:
   1. In Claude, open **Customize**, then **Plugins**.
   2. Find **<plugin>** under the Brand AI marketplace and select **Install**.
   3. Start a new task and type the same request again.
6. **One door per request.** Doors hand work to the skills behind them, never to another door. A request that needs
   two jobs ("set up the brand and restyle the site") is done one door at a time: finish the first, then give the
   phrase for the second.

## 5. After the skill finishes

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

Skip a step the store already has (for example, don't suggest the theme when the start menu shows it done).

## 6. Preview, undo, go live

These work from any door, and the start door handles them when the conversation has no other context.

**Show me the preview.** Find `THEME-TARGET.md` the way `references/ground-rules.md` section 1 finds brand files.
Read `store`, `theme_id` and `theme_name`. If store access is available, re-read the theme's role; it must still be
unpublished. Reply with:
> Preview of <theme_name>: https://<store>/?preview_theme_id=<theme_id>
> Open it on a computer and on a phone. Your live store has not changed.

With no `THEME-TARGET.md`, say there is no preview theme yet and that the first change sets one up.

**Undo that.** Hand to the skill that made the last change in this conversation: a page change to
`page-studio:page-studio` (its undo steps), a campaign to `shopify-storefront:campaign-launcher` ("Stop"), a theme
colour or font change back to `shopify-storefront:theme-editor` with its before values, a full style setup back to
`styles-builder:styles-builder`. With nothing in this conversation, ask which change, in the option window.

**Go live.** Only when the person asks in their own words in this chat (`references/ground-rules.md` section 3 says
what counts). Never suggest it, offer it or schedule it. For the preview theme, run the go-live gate in
`theme-target.md` section 7 (path above), every step, every time: checks, then two confirmations, the second typed.
For a hidden blog post or page content, hand to the skill that made it; it runs the same gate.
