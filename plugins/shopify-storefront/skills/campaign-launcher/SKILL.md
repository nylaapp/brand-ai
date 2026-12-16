---
name: campaign-launcher
description: Runs behind Brand AI's campaign door, where customers normally start. Plans and runs a time-boxed campaign (seasonal, product launch, discount or promotion, or a mix) from one sentence, uploaded materials or links. It shows a one-line plan (name, type, exact dates, channels) and a calendar file, then readies the website on the store's staging theme (announcement bar, homepage hero, optional countdown, and a campaign landing page that sells, with phases and tagged links per channel) in the brand's voice, drafts email, SMS and ads as stubs, and plans Launch and Stop with calendar reminders. Nothing goes live unless the owner asks. Works through the Shopify connector in a normal Claude chat (no terminal) or the Shopify CLI. Requires BRAND.md, BRAND-VOICE.md and design.md. Use whenever someone says "new campaign", "plan a campaign", "put the sale on the homepage", "we're launching a new product", "launch the promo", "BFCM or holiday sale prep", "add a countdown", "launch or stop the campaign", "take the sale down", "the sale's over", or sends a campaign brief, graphic or video, even without saying "theme" or "Shopify".
user-invocable: false
---

# Campaign launcher

Turn a campaign idea, or a folder of campaign materials, into a plan the owner can check in one line. Then get every
channel as ready as it can be on its own, and launch and stop the campaign on time. The person using this is usually
a solo founder with ten minutes: ask one question, show one plan, come back with something ready to approve, and
keep them out of the JSON.

## Ground rules (every run)

These come before every step below. The full text is `references/ground-rules.md`; where it and a step below disagree, the
stricter rule wins.

- **Brand files first (required: BRAND.md, BRAND-VOICE.md and design.md).** Read them before any work and follow them: words follow
  BRAND-VOICE.md and stay inside BRAND.md's claim limits; visuals use design.md's values. If one is missing or
  belongs to another store, stop and ask once: create it now (brand-capture, voice-builder or styles-builder,
  `references/ground-rules.md` section 1) or tell me where it is. Never work from memory or the live site instead, and
  never carry on without it. With no person present, stop and report what is missing.
- **Store defaults (STORE.md, optional).** Read it next to BRAND.md when it exists. Never ask what it answers
  (shipping, how discounts apply and combine, exclusions, gifts, countdowns, button links, email tool, approval,
  required lines); name the defaults used in the plan; a different value in the request is for this job only;
  "from now on ..." updates it (`references/ground-rules.md` section 1b).
- **Staging only.** Every change goes to the store's staging theme (an unpublished theme whose name contains
  "staging"), and to the `staging` branch when the theme is in a git repository. If none is remembered, settle
  it before the first change, offering to create "<live theme name> staging" (`references/theme-target.md` sections 3
  and 4). Never edit, push to or commit for the live theme.
- **Live only when the person asks.** Never suggest, offer or schedule publishing. Only when the person asks in
  their own words in this chat, run the go-live gate (`references/ground-rules.md` section 3; `references/theme-target.md` section 7):
  checks first, then two confirmations, the second typed. End every change with the preview link and "Your live
  store has not changed."
  A discount that turns itself on at a date is a scheduled go-live: create it only when the person asks for it, and
  run the gate first, naming the date it starts.

## Words

- **Campaign:** one named push with an exact start and end, on one or more channels.
- **Launch / Stop:** make it visible to shoppers / take it down and put everything back (`references/launch-stop.md`).
- **Staging theme:** the store's one unpublished theme whose name contains "staging", shared by every skill
  (`references/theme-target.md`). All website work happens there; the live theme is never edited. If this campaign
  must be kept apart from other work on staging, the owner can ask for a separate theme whose name still contains
  "staging" ("<live theme name> staging <campaign>").
- **Ready / Draft route:** materials final, so prepare everything on staging, ready for when the owner wants it
  live / materials still in progress, so stage and draft only.

## Effort

| | One change on a ready preview (quick path) | Plan step only | Full campaign (plan, website, stub drafts, schedule) |
|---|---|---|---|
| Time | target 1 to 2 minutes (not yet measured) | about 3 minutes, measured 2026-11-13 (one fresh offline run, 17 tool calls) | website part 4 to 6 minutes, measured 2026-11-12 (offline dry runs); stubs and schedule not yet measured |
| Tokens | not yet measured | about 130,000, mostly reading the project the first time | about 125,000 to 135,000 for the website part |

Use Opus 5.5 at high effort or above: dates, claims and "everything vs sitewide" are what weaker settings get wrong
(inferred from the AYA brand runs, not measured for this skill). If the run passes 15 minutes, something is looping:
stop and say what's blocking.

## What good looks like

- **One question, one plan, one yes** before any work starts. The plan line is right: name, type or types, an exact
  start and end with time and time zone, and channels.
- **Every surface and draft tells the same story** with the same facts: offer, dates, link. A shopper never sees
  "35% off" in the hero and "Free shipping" alone in the bar.
- The copy sounds like the brand (BRAND-VOICE.md) and never over-claims (BRAND.md → Claim limits).
- **The landing spot sells.** Wherever the buttons, ads and emails land, the first screen on a phone shows the
  offer in concrete terms ("25% off sitewide", never "Our biggest sale"), the end date, the code or "applied at
  checkout", and one button. It repeats what the ad or email said.
- **The landing spot looks designed.** With no reference from the owner, it comes from a study of similar live pages
  (a competitor, an inspiration brand and a same-industry brand doing the same kind of campaign) read against the
  store's own design system, a layout recipe for the campaign type and the visual rules in `campaign-page` →
  `references/visual-design.md`: no theme placeholder in the hero, uniform images, a clear hierarchy, and a screenshot
  check at phone and desktop width taken after the fade-in settles.
- **Only what was planned.** Extras (countdown, badges, sale colours) are offered as a short list, never added
  unasked.
- **Nothing goes live unless the owner asks.** The live theme is never edited. It changes only when the owner
  publishes the staging theme in the admin, or asks Claude in their own words and the go-live gate passes (on a
  store whose live theme is connected to GitHub, a merge of `staging` into the live branch:
  `references/github-stores.md`).
- **Launch and Stop each have a time and a way of happening**, and Stop puts the site back exactly as it was.

## Step 0: Read the project

1. **Files.** Look for these:
   - `AGENTS.md` / `CLAUDE.md`: the store, the live theme id and the house rules;
   - `BRAND.md`, `BRAND-VOICE.md` and `design.md` (all three required);
   - `STORE.md` (optional): the store's defaults (shipping, how discounts apply and combine, what's never discounted,
     gifts with purchase, countdowns, when the site goes back, where buttons go, the email tool, approval, required
     lines). Every fact it answers is used, never asked (`references/ground-rules.md` section 1b);
   - `THEME-SPECIFICS.md`.

   Look where `references/ground-rules.md` section 1 says, in the chat project's files, or in what's attached to the
   message. If any of the three is missing or belongs to another store, stop and ask once: create it now
   (brand-capture, voice-builder or styles-builder) or tell me where it is. An unattended run stops and reports what
   is missing.
2. **Store access:** read `references/store-access.md` and pick connector, CLI or offline. Say which in one line.
   Find the staging theme (`references/theme-target.md` sections 2 and 5) and say "Using the staging theme <name>
   (<id>)". If none is remembered, settle it before the first change (section 3).
3. **Theme:** read `theme_info` in `config/settings_schema.json`. Read `THEME-SPECIFICS.md` if the project has one: it
   records this store's quirks and every code change already made, so don't undo them. Then read the theme
   reference: **Honey** (Archer Commerce) → `references/honey.md`; anything else → `references/other-themes.md`.
4. **Existing campaigns.** Check what already exists, so you never ask what you can look up:
   - `campaigns/*/campaign.md`;
   - campaign work already on the staging theme, and any older unpublished theme named for a campaign;
   - discounts, if the connector can read them;
   - what the live site's announcement bar and hero say right now (offline: use the latest pulled theme and say how
     old it is).

   This answers the first two questions: does this campaign already exist, and is it live?
5. **Store time zone.** Every date in the plan is in it.
   - Connector: `query { shop { ianaTimezone } }`.
   - CLI or offline: AGENTS.md or BRAND.md, if they say.
   - Otherwise it's one of the plan's open questions, with the likeliest zone first. Never copy the zone from an
     example in this skill.

## Step 1: One open question

If the message already describes the campaign or includes materials or links, skip straight to Step 2. Otherwise ask
exactly one question, in plain chat text (it's open-ended, so no option window):

> What's the campaign? Describe it in a sentence, and drop in anything you already have: a brief, copy, images, a
> video, or links.

Any mix of a description, uploads and links is enough. Read all of it:
- video frames and any text burned into them;
- text in images;
- copy documents;
- linked pages (a landing page, a social post).

**To read a video:** take about one frame per second with `ffmpeg`. If it isn't installed, Python's
`imageio_ffmpeg.get_ffmpeg_exe()` often provides it. Tile the frames into one image and look at it. Write the
frames to a scratch or temporary folder, never into the project or theme folder. If nothing can read the video, use
what the project files say about it, or ask what it says.

Ask nothing else yet. A sentence plus one graphic usually answers everything Step 2 needs.

## Step 2: The plan (one screen, one yes)

Work out each fact from what they gave, the project, STORE.md and the store. Ask only for what's still missing or
ambiguous. **A fact STORE.md answers is never asked** (shipping, how the discount applies, combining, exclusions, a
gift, countdown and last chance, stop time, button link, email tool, the required promotion line): use it, and name it
in the plan's "Defaults" line. A different value in the request applies to this campaign only; "from now on ..."
updates STORE.md (`ground-rules.md` section 1b).

| Fact | Values | Rule |
|---|---|---|
| Name | e.g. "Autumn Stroll Sale" | From the materials; otherwise suggest one |
| Status | New · Exists, not live (where) · Live now (since when, which channels) | From Step 0.4. Never ask what you can see |
| Type | **One or more** of: Seasonal · Product launch (a new or changed product or line) · Discount or promotion | Multi-select. A Thanksgiving 35% off sale is Seasonal + Discount |
| Dates | Start date and time, end date and time, store time zone (Step 0.5) | **Exact calendar dates only.** Turn "a week from now, for three days" into real dates and show them. **Date ranges are inclusive, and this is never asked:** "Nov 27 to Dec 1" runs from Nov 27 at 00:00 through Dec 1 at 23:59 in the store time zone, so the sale is on for the whole of the last day. "Dec 1 at midnight", "through Dec 1" and "ends Dec 1" mean the same end. Only a time the owner states (like "starts at 6am") replaces 00:00 or 23:59. The countdown, the copy and the discount all end at that same moment |
| Stop time | When the website goes back | STORE.md S-09 when set ("right away" or "next morning at 9:00"). Otherwise the end, by default; if the end is after 9 pm, offer the next morning at 9:00 as an option. The discount and the countdown still end on time |
| Offer | What, how it applies (automatic or code), exclusions, whether it stacks, any gift | Discount type only. How it applies, whether it stacks, what's excluded and any gift with purchase come from STORE.md (S-04 to S-07) when set; a gift is never added unless STORE.md or the request says so. Prefer automatic: nothing to copy. For a code, every channel links through Shopify's shareable discount link (`/discount/<CODE>?redirect=<landing path>`) so the code applies itself. Shopify discounts never apply to gift cards, so on any store that sells them say "sitewide", never "everything". A code must appear in the copy, so if neither the materials nor the store show whether there's a code, ask it as an open question (options: "Automatic at checkout" and "A code"). Check the discount exists if the connector can read discounts; otherwise it goes in the owner's to-do. A sale banner over a checkout that charges full price is the worst outcome of this skill |
| Channels | Website · Email · SMS · Ads, and which ad platforms | **From the brand file** (BRAND.md → Channels), never all four by default: a brand that doesn't text its customers gets no SMS draft, and Ads gets one set per platform the brand runs (for example Instagram and TikTok). If the brand file doesn't say, ask once with the four as options. The email tool comes from STORE.md S-11 (the email draft is written for that tool; "We don't send emails" drops Email). If it names who runs a channel (a marketer or an agency), the plan's Brief is written for that person. Only the website is connected; the rest are drafts (`references/channels.md`) |
| Materials | Final · In progress · None | Decides the route |
| Link | Where the buttons go: a collection, a product or a campaign page | STORE.md S-10 is the default when set. An existing collection or product: check it exists. **Recommend a campaign page** when ads or email are in the channels, or when the offer needs terms (exclusions, stacking, a shipping cutoff). Paid and email traffic should land on a page that repeats their offer, not on a plain catalog |
| Phases | None · Coming soon · Early access · Live · Last chance · Ended | Optional, multi-select; Live and Ended are implied. Each phase is a dated swap of the bar, hero and countdown on the same URL, scheduled like Launch and Stop. Early access needs a gated code or customer segment (store data). Countdown and "Last chance" follow STORE.md S-08 when set; otherwise offer "Last chance" for a discount of three days or more |
| Shipping | Free shipping line; "Order by Dec 15 for delivery by Christmas" | Free shipping (S-01) and the holiday order-by date (S-03) from STORE.md when set; the cutoff for seasonal and gifting campaigns only. Otherwise from the owner or the store's shipping policy. Never guessed: if unknown, it's an open question or a `[confirm: …]`. A required promotion line (S-13) goes in every channel's copy |
| Media | What the hero will show | Look at what the live hero already plays first: owners often uploaded a clean cut of the same footage, which works better behind theme text than a video with words burned in. A new file has to be uploaded by the owner to Content → Files (neither the connector nor the CLI uploads local files) |

**When the request and the materials disagree** (for example "Thanksgiving week" in the request, but "Nov 10 to
17" in the video), never pick one silently. Ask, with one option from each source. If the answer is a new campaign,
re-plan it: its materials may need a new version.

**Route.**
- **Ready:** the materials are final and the facts are known. Prepare everything, then come back with one approval
  to launch. This is the critical path.
- **Draft:** the materials are still in progress or missing. Stage and draft everything you can, list what's missing,
  and schedule nothing to launch until the owner says the materials are final.

**Show the plan** in this shape. Make the first line, the calendar line, with
`python scripts/campaign_calendar.py --name ... --types ... --start ... --end ... --tz ...` (no `--out`), so its
format never varies. Where Python can't run, write it by hand in the same format.

**The plan is one artifact.** Everything for the campaign lives in a single document that you create once and keep
updating, never spread across several files, tabs or messages. Where the Artifact tool exists (a Claude chat, the
desktop app, Claude Code), create it as one Artifact page and republish the same one on every change, so the link
never changes; load the artifact-design skill first. Only with no Artifact tool, keep one
`campaigns/<slug>/campaign.md`. Email, SMS and ad drafts, the swap map and the hand-over are sections of it, never
separate `email.md` or `ads.md` files unless the owner asks for files. Its sections, in order:
1. **Brief:** written so the owner can forward it as is to whoever makes the creative or runs the ads: campaign,
   type, offer and how it applies, exact dates, channels and ad platforms, the core message, the recommended copy,
   which creative is needed in which shapes, and each platform's rules (for example a stricter TikTok set);
2. **Plan:** the lines below;
3. **Website:** the before → after table and the preview link;
4. **Copy:** the recommended lines and the alternatives;
5. **Drafts:** one section per channel in the plan;
6. **Links per channel**, **Before launch**, **Launch and Stop**;
7. **Calendar:** the invite, as add-to-calendar links and the `.ics` file (below).

Show the plan lines in the chat as well, then ask the question below.

```
Campaign: Autumn Stroll Sale · Seasonal + Discount · Nov 10 2026, 00:00 to Nov 17 2026, 23:59 (America/New_York) · Website, Email, Ads (Instagram, TikTok)
Status: new · Route: ready (materials final)
Website: homepage hero, announcement bar and campaign page /pages/autumn-stroll (countdown offered as an extra)
Phases: coming soon Nov 3 · live Nov 10 · last chance Nov 16 · ended Nov 18 (leave the line out when there are none)
Email, Ads (Instagram, TikTok): not connected yet, so I'll draft them for you or your marketer to send
Launch: Nov 10, 00:00 · Stop: Nov 18, 09:00 (nothing goes live until you ask)
Defaults: free shipping as always · automatic at checkout · no gift · back to normal next morning (from STORE.md; reply to change one)
Assumed: <anything not confirmed yet, e.g. whether the discount is automatic or a code>
```

Keep the same lines when the campaign already exists or is live, but say what's already done and what's left. For
example, "Website: already on the staging theme #<id>; only a drift check is left" or "Launch: already live since
Nov 10".

Then ask once, in the option window (`AskUserQuestion` in Claude Code and the desktop app; load it with ToolSearch if
it's only listed by name; in a plain chat, one short numbered message):
- "Does this plan look right?" Options: "Yes, go (Recommended)" and "Change something".
- Each fact that's still open as its own question in the same call, with options (up to 4 questions per call).

The yes approves the plan and the work on the staging theme and the drafts. It doesn't approve going live, or changes
to store data (discounts, product tags or metafields). Each connector write still shows its own confirmation. A
discount that turns itself on at a date is a scheduled go-live: create it only when the owner asks for it, and run
the go-live gate first, naming the date it starts.

**After the yes**, create the plan artifact (in a project folder, `campaigns/<slug>/campaign.md`). Use a short slug
(`autumn-stroll`): Windows refuses paths over 260 characters.

**Always generate the calendar invite, every campaign, never skipped, as soon as the dates are agreed.** With Python,
run `scripts/campaign_calendar.py ... --slug <slug> --plan-ref <the plan artifact's link> --links --out
campaigns/<slug>/<slug>.ics`. It writes the `.ics` (campaign, Launch and Stop, with reminders) and prints an
add-to-calendar link for each of the three events plus a link for the file. Put those in the artifact's Calendar
section as buttons ("Add campaign", "Add Launch", "Add Stop", "Download .ics"), so the owner adds them from the
plan itself. The three Google links are the reliable route (they are plain links). For "Download .ics", declare the
artifact's `downloads` capability (`capabilities: {downloads: true}`; load the artifact-capabilities skill first),
embed the `.ics` text in the page, and have the button call `downloads.save({filename: "<slug>.ics", data})`, hiding
the button where `claude.use("downloads")` returns null. A bare `data:` link is only a fallback: a sandboxed
artifact may block it, and it was not verified to download. Without Python (a plain chat
where scripts can't run), write the `.ics` by hand from `references/launch-stop.md` → Calendar invite. Also give
the file ("open it to add the campaign, Launch and Stop to your calendar"). If the plan changes later, make it again
and update the links.

## Step 3: Get every channel as ready as it can be

Work through the channels in order without stopping to check in: website first, then email, SMS and ads. If
something blocks a channel, note it, do what you can, and move on. Collect every question for the end.

### 3a. Website

**Staging theme and "before" values.** Never edit the live theme. Work on the staging theme
(`references/store-access.md`). The owner edits live in the editor, so staging and local files go stale fast: compare
live with staging for the files you'll touch, and if live changed, bring staging up to date first
(`references/theme-target.md` section 4 with git; otherwise say what changed). If staging holds other unfinished work,
say so before adding to it. Read the files you'll touch, and keep the original text of every file before changing
it:
- **Project folder available:** `python scripts/snapshot.py save <theme-folder> campaigns/<slug> <files...>` writes
  `campaigns/<slug>/before/` and a `manifest.json` (`restore` puts them back). Keep `campaigns/` outside the theme
  folder, so it's never pushed.
- **No folder (connector in a chat):** the before → after table in the hand-over must hold every old value.

**Surfaces.** Pick them from the campaign type (`references/channels.md`); the homepage always changes. For each
surface, decide: change, add or leave. Reuse what the owner built: an existing sale hero is a head start.
1. **Announcement bar:** offer, end date, link. It's on every page, so it does the most work. One line, under about
   60 characters on mobile. Make sure it stands apart from the header colour.
2. **Homepage hero:** a headline that states the offer in concrete terms (the campaign name only if it says the
   offer), one supporting line (end date, and the code or "applied at checkout") and one button. The text
   needs a scrim or enough contrast against the media. If the hero video is vertical, check its desktop height (theme
   reference).
3. **Product page** (product launch): the launched product's page and the collection it sits in.
4. **Countdown** (an extra unless asked for): only for a real deadline, and **only if it can look like the brand**.
   Before offering it, style it on the preview from the brand's palette and fonts (theme reference: Countdown), look
   at it at phone and desktop width, and show the owner how it looks. If the theme can't make it match the brand,
   say so and don't offer it: an off-brand timer hurts more than no timer. It hides when it completes, with an "on
   complete" message as a fallback.
5. **Sale colours** (an extra unless asked for): sale price and promo badge from the brand palette, badge text at
   least 4.5:1.
6. **Product badges and per-product timers** (an extra): product tags or metafields are store data. List exactly which
   products would change, and record them so Stop can remove them.
7. **Campaign page** (in the plan when the Link row says so, otherwise an extra): a landing page with one section
   per region, each swappable in the theme editor or by asking Claude, or a design draft with 2 to 3 layouts and
   copy options per region. Hand it to the `campaign-page` skill with the plan's facts, phases and shipping cutoff.
   Its `references/visual-design.md` sets how it must look (design basis, layout recipe per campaign type, visual
   rules, a screenshot check at 375, 768 and 1440 px), and its `references/effective-page.md` sets what the page must do: offer above the fold on mobile, curated products with
   the saving shown, trust near the button, FAQ, email signup, phases and one tagged URL per channel.

**Copy rules, in order:**
- the facts are identical everywhere;
- the brand's names are exact (BRAND.md → Terminology);
- Claim limits are respected (no "everything" with exclusions, no fake scarcity);
- the copy is unmistakably the brand's. If the `copywriter` skill (brand-voice plugin) is installed, hand it the
  plan's facts and the surfaces and use its copy. Otherwise **write it with `references/copywriting.md`**. Read all of BRAND-VOICE.md
  first, start from the campaign materials' own words and the signature phrases, draft three directions for the hero
  and the bar, recommend one, and run every line through its checks (the swap test, the three words, the do/don't
  pairs). Generic sale-speak ("Don't miss out", "Shop now and save") is a failure even when the facts are right;
- dates read the way shoppers read them ("Nov 10 to 17", never "11/17");
- no em dashes in customer copy.

**Freshness (up to 3 suggestions, never applied without a yes):** while reading the page, note anything that makes
the store look out of date and offer it. Examples: a past season's hero left enabled, an old offer in the bar, a
stale headline.

**Write, read back, look.**
1. **Edit the files.** Keep the `/* ... */` header comments and existing ids. New sections get a unique id and go in
   `order`. Then validate:
   - the JSON parses;
   - the section types exist;
   - every setting id exists in that section's schema;
   - dates match the theme's format.
2. **Write to the staging theme only** (`references/store-access.md`: section code before templates). Read the files
   back and confirm only the planned values changed. Stop on any error and quote it.
3. **Look at it on desktop and mobile**, for every visual change, every time. With a browser tool, open the preview
   at about 390, 768, 1440 and 1920 pixels wide and check:
   - no text is cut off;
   - the bar fits on one line on mobile;
   - the hero isn't several screens tall;
   - the button is visible.

   Without a browser, say the visual check wasn't run.
4. **Theme code changed?** This is rare: only when no setting can do it. Prefer settings and section Custom CSS over
   code. If you do change code:
   - mark it with a `Nyla:` comment;
   - save the file in `theme-mods/`;
   - add a row to `THEME-SPECIFICS.md` (create it if missing), so a theme update or another agent never loses it.

### 3b. Email, SMS and ads (stubs)

Follow `references/channels.md`: a short draft for each channel in the plan, in the plan artifact's Drafts section (no separate files),
the same facts and voice as the website, marked "not sent". Nothing is sent or scheduled on these channels in this version.

## Step 4: Come back with it ready

Send one message:
- the plan line again, with any changes;
- the plan artifact, brought up to date;
- **Website:** the before → after table (surface · before · after) and the editor link;
- **Stubs:** one line per drafted channel (what it is, where it is);
- extras you're offering, freshness suggestions, and anything you couldn't confirm (the discount, media);
- **Before launch** (`references/launch-stop.md` → Before launch): the owner's checks, one line each. These are a
  test order, discount stacking and exclusions, stock on featured products, and tracking events;
- **Links per channel:** the landing URL with UTM tags for each channel in the plan (`references/channels.md`);
- the state, which depends on the route (never a launch or publish question):
  - **Ready:** say everything is ready on the staging theme, and give the Launch and Stop times from the plan.
  - **Draft:** say everything is staged and list what's missing.

**End the message with the preview link and "Your live store has not changed."**, on the last two lines, after
everything else, so the owner sees exactly what to click. In a plain chat, put any numbered question above them.
Nothing comes after them (this applies to every message in this skill that has a preview link).

## Step 5: Launch and Stop

Read `references/launch-stop.md`. Launch and Stop both change the live site, so each is a go-live: it happens only
when the owner asks in their own words in this chat, through the go-live gate (Ground rules above). Approving the
plan, a calendar event or a scheduled task never counts.
- **Reminders (after the plan's yes):** the calendar file always, and, where available, one-time scheduled tasks
  that prepare Launch and Stop on staging, run the drift check and tell the owner. They never publish, merge or turn
  anything on. Record each one in the plan artifact.
- **The owner asks to launch** ("launch <name>"): run the gate. Its checks include the drift check and what ships,
  which is everything on staging, not only this campaign. After both confirmations, publish the staging theme (or
  merge, on a GitHub-connected store). If the connector can't publish, give the store-admin steps. Then confirm the
  discount is active.
- **Stop:** when the owner asks. Prepare it on staging and run the gate the same way. Mark campaign.md
  `Stopped <date>`.

Publishing staging replaces the live theme, so edits made to live since staging was last brought up to date would
be lost. The gate's drift check stops that (`references/launch-stop.md` → Drift check).

## Hand-over: the plan artifact

It is the plan artifact (or `campaigns/<slug>/campaign.md` with no Artifact tool). Keep the same one up to date; if there's neither, give the same content in the chat. It holds:
- the plan line;
- the facts;
- the before → after table;
- the staging theme name, id and links;
- each channel's state;
- Launch and Stop: the time and how each happens;
- the Stop steps.

Then tell the owner briefly:
- what changed (the table, not a diff);
- their to-do: check the preview; confirm the discount; upload media if needed; send the stub drafts;
- what happens at the end: a countdown hides itself, and everything else stays until Stop;
- last: the preview link, then "Your live store has not changed."

## Quick path (one change, demo mode)

When the request is a single change to one surface ("change the announcement bar to say free shipping on all
orders") rather than a new or changed campaign, skip Steps 1 and 2:
1. Read only the files for that surface.
2. Show the before → after for it and get the yes.
3. Write it to the staging theme, read it back, and end the message with the preview link and "Your live store has
   not changed."

That's about a minute of work. Everything else is an offer for later. The brand files are still required (Ground
rules above).

## Dry runs

"Dry run", "test" or offline: run every step, but write only local files (a theme copy and `campaigns/`). Never touch
the store and never create scheduled tasks.

The plan still comes first, and you still wait for the yes. There's one exception: when the request itself already
says to go ahead ("can you do it?", "go ahead", "just do it"), count that as the yes. Show the plan with your
assumptions marked and carry on to Step 4. Either way, stop at the Step 4 hand-over.

## Report format

```
Campaign: <name> · <type(s)> · <start> to <end> (<tz>) · <channels>
Status: <new | exists | live> · Route: <ready | draft>
Editor: <link>
Changed: <surface: before → after, one line each>
Drafted, not sent: <email / SMS / ads: file>
Offered, not done: <extras>
Phases: <phase: date, one per line, if any>
Links: <channel: tagged URL, one per line>
Owner to do: <check the preview / confirm discount / upload media / send drafts / before-launch checks>
Launch: <date time> · <how>   Stop: <date time> · <how>
Calendar: add-to-calendar links in the plan, and campaigns/<slug>/<slug>.ics · Plan: the plan artifact link
Preview: <link>
Your live store has not changed.
```

<!-- shared:ending (from shared/blocks/ending.md; edit that file and run scripts/sync-shared.sh, never this copy) -->
## How the job ends (every run)

The last message of a job is read by a store owner, not a developer. Only the skill that finishes the job the person
asked for writes it. When this skill runs as one step of another skill's job, hand its result back to that job.

Write it in this order, short and in plain words:

1. **What changed, or what you found**, in one or two sentences. Name only the final choice, never the options tried
   on the way.
2. **Where to see it:** the preview link, with "Your live store has not changed." On a store with its own web
   address, add once: "The link opens on your usual web address, but it shows the preview." Text the person pastes
   themselves (a product description, an email) goes in the message itself, never only in a file.
3. **Their steps**, numbered, one action each, when something is theirs to do (in the Shopify admin, for example).
   Steps still theirs from earlier in the job are given again, short: never "the steps are in my previous message".
4. **What to check before it goes out**, three things at most, the most important first. Ask in the second person:
   "Please read it before it goes out." Name the copy approver from BRAND.md only when you know the person you are
   talking to is someone else.
5. **"To undo, type: Undo that"**, when something on the preview changed. When they do, say "Undoing <the change>
   now." and undo from the change's saved copy (`theme_push.py restore`; the steps are in page-studio's
   `revert-mode.md`, or the templates helper's section 3 with Brand AI), never by rewriting files from memory.
   Check the page at the sizes the change was checked at, then end with "Undone on the preview: <link>. Your live
   store has not changed." and "To redo it, type: Redo that" (`restore --to change`).
6. **"Next, type:"** one sentence that follows from this job: after a review, "Do fixes 1 and 2"; after a change,
   "Tighten up <that page>"; after new words, "Put this copy on <the page>"; after an undo, the choice it leaves open
   in their words ("Make it two thirds of the screen on phones"). Leave it out when nothing follows.
   Never point to a campaign or to going live unless the person brought it up.

A review lists **five fixes at most** that the person can act on, ranked, grouped by who does each: Brand AI on the
preview, you in the Shopify admin, someone else (an app, a developer). Everything else stays in the record.

Never in that message: file or folder names, "see the file", pixel sizes or screen widths, code words (CSS, Liquid,
JSON, section or block ids, check codes, grades), commands or theme ids. They belong in the saved record. Mention the
record once at most, as "The full record is saved with your brand files."

**The Brand AI panel.** When the tool `mcp__brand-ai__show_result` is available, call it once, just before the last
message, with the same result: title, summary, preview, options, fixes, steps, checks, next, and the record's path.
The last message still has to say everything: many people never open the panel. Never mention the panel, whether it
opened, or the tool in the message.

With no person present (a scheduled run), write the report the run's own steps ask for instead.
<!-- /shared:ending -->
