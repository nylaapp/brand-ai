# Store defaults: the setup questions and STORE.md

Some answers almost never change: whether shipping is free, how discounts apply, who approves. Asked once at setup and
saved in `STORE.md`, they stop every later skill (campaign-launcher, campaign-page, the blog skills) from asking them
again. A skill reads the file, uses the answers silently, shows them in its one-line plan, and asks only what the
file doesn't settle.

`STORE.md` sits next to `BRAND.md` in the staging theme's folder. It is separate from BRAND.md on purpose: BRAND.md is
the brand's identity and only changes through `BRAND-REQUESTS.md` and an apply-answers run; store defaults are
practical settings that the person can change in one sentence (section 4).

## 1. When they are asked

- **New capture:** Step 1, after the four setup questions, as **Calls 3 to 6** (the tool takes at most 4 questions
  per call), skipping any question the scan or the earlier answers already settle with certainty, and offering the
  scan's answer first where it found one. Before asking, say in one line: "A few questions about how
  your store runs, so I never have to ask them during a campaign. Skip any you'd rather answer later."
- **Store-defaults run:** `BRAND.md` exists and the person asks to "set up store defaults", "add the store questions",
  or a skill offered it. Ask only these questions, write `STORE.md`, and don't touch BRAND.md.
- **Offered by another skill:** a skill that finds no `STORE.md` works as before (asks what it needs), and at the end
  offers once: "Save these answers as your store's defaults, so I don't ask next time?" On a yes it writes `STORE.md`
  with what was answered, every other line `not set`.
- **No person present:** never ask. A missing STORE.md is not an error; it is never a required file.

Every answer is optional. "Skip for now" leaves the line `not set`, and the first skill that needs it asks then, and
offers to save the answer.

## 2. The questions

Header in brackets, then the question and its options. Prefill from the scan where it shows the answer (an
announcement bar that says "Free shipping on all orders", the store's shipping countries, an existing returns
policy), as the first option, marked "(what your site shows)". Plain words; never ids or file names in the question.

**Call 3: shipping and offers**

1. **[Shipping]** S-01. "Is shipping always free?" Options: "Always free", "Free over an amount (type it)", "We charge
   for shipping", "Skip for now".
2. **[Ships to]** S-02. "Where do you ship?" Options: "Our own country only", "Our country and a few others (type
   them)", "Worldwide", "Skip for now".
3. **[Holidays]** S-03. "Do you give customers an order-by date for holiday delivery?" Options: "Yes, usually around
   (type the date)", "We decide it each year: ask me then", "We don't promise holiday delivery", "Skip for now".
4. **[Discounts]** S-04. "How do your discounts usually apply?" Options: "Automatically at checkout", "With a code",
   "It depends on the campaign: ask me each time", "Skip for now".

**Call 4: offers and campaigns**

5. **[Combining]** S-05. "Can a discount be combined with another one?" Options: "Never", "Only with free shipping",
   "Yes", "Skip for now".
6. **[Never on sale]** S-06. "Is anything never discounted? (Gift cards are never discounted by Shopify anyway.)"
   Options: "Nothing else", "Yes (type which products or collections)", "Skip for now".
7. **[Gifts]** S-07. "Do you give a gift with purchase?" Options: "Never", "Sometimes, we decide per campaign",
   "Always (type the gift and from what amount)", "Skip for now".
8. **[Countdown]** S-08. "Should sales get a countdown and a 'last chance' push near the end?" Options: "Every sale",
   "Only sales of 3 days or more", "Never", "Skip for now".

**Call 5: timing, buttons, email and approval**

9. **[After a sale]** S-09. "When a sale ends late at night, when should the website go back to normal?" Options:
   "Right away", "The next morning at 9:00", "Skip for now".
10. **[Buttons]** S-10. "Where should sale buttons send people by default?" Options: "A page made for the campaign",
    "All products", "Best sellers (or another collection: type it)", "Skip for now".
11. **[Email]** S-11. "Which tool do you send campaign emails with?" Options: "Klaviyo", "Shopify Email", "Another
    tool (type it)", "We don't send emails".
12. **[Approval]** S-12. "Who approves campaigns and posts before they go live?" Options: the brand approver from
    question 3 of the setup ("<name> only"), "<name>, or (type a name) for small changes", "Skip for now". Skip this
    question when the setup's approver question already answered it; copy that answer.

**Call 6: required lines and the blog**

13. **[Must say]** S-13. "Is there a line every promotion must carry?" Options: "No", "Yes (type it, for example '21+
    only', 'Final sale', 'While supplies last')", "Skip for now".
14. **[Byline]** S-14. "Whose name should go on blog posts?" Options: the founder or brand approver, "Our marketer
    (type the name)", "The <brand> team", "Skip for now".

(Calls 5 and 6 can be merged when the scan answered enough of the others to fit 4.)

## 3. The STORE.md template

Front matter, then one line per answer under fixed headings. Each line says the answer and where it came from:
`(client, <date>)`, `(from site, <date>)` or `not set`. A `from site` answer is used like a client answer but shown
in every plan line until someone confirms it.

```markdown
---
store_md_schema: 1.0
brand: <brand>
site: <site>
store: <store>.myshopify.com
revision: 1
last_updated: <YYYY-MM-DD>
---

# <Brand> store defaults

> Settings that rarely change. Every skill reads this file and doesn't ask what it answers; each plan shows the
> defaults it used. To change one for a single campaign, say so in the request. To change it from now on, say
> "from now on, ..." to any skill: it updates this file and adds a line to the Change log.

## Shipping
- **Free shipping (S-01):** <always free | free over $<n> | charged> <source>
- **Ships to (S-02):** <countries> <source>
- **Holiday order-by date (S-03):** <date, e.g. Dec 15 | ask each year | no holiday promise> <source>

## Offers
- **How discounts apply (S-04):** <automatic | code | ask each campaign> <source>
- **Combining (S-05):** <never | only with free shipping | yes> <source>
- **Never discounted (S-06):** <gift cards (always), plus ...> <source>
- **Gift with purchase (S-07):** <never | per campaign | always: <gift> over $<n>> <source>
- **Countdown and last chance (S-08):** <every sale | 3+ day sales | never> <source>

## Timing
- **Website back to normal after a late end (S-09):** <right away | next morning 9:00> <source>

## Campaign defaults
- **Sale buttons go to (S-10):** <campaign page | /collections/all | /collections/<handle>> <source>
- **Email tool (S-11):** <Klaviyo | Shopify Email | other | none> <source>
- **Approval (S-12):** <name, role; who may approve small changes> <source>

## Required lines
- **Every promotion carries (S-13):** <none | exact text> <source>

## Blog
- **Byline (S-14):** <name> <source>

## Change log
| Rev | Date | Changed | From | To | Asked by |
|---|---|---|---|---|---|
| 1 | <date> | all | | first setup | <who answered> |
```

## 4. Reading it and changing it (every skill)

The rules every skill follows are in `ground-rules.md` section 1b. In short:

- **Use it, don't ask it.** A question the file answers is never asked. A `not set` line is asked when the job needs it.
- **Show what was used.** The plan line names the defaults it applied ("free shipping as always · automatic at
  checkout · no gift"), so a wrong one is fixed with one reply.
- **Just this once:** a different value in the request ("this time, free shipping only over $50") applies to that
  job only. The file doesn't change. The plan says "(this campaign only)".
- **From now on:** "from now on, free shipping over $75", "change the default to...", or a yes to "Save this as the
  default?" Update the line with `(client, <date>)`, bump `revision`, add a Change log row (what, from, to, who), and
  confirm in one line: "Saved: free shipping is now over $75 for every future campaign." No setup run is needed.
- **Shopify disagrees:** when the store can be read (shipping rates, active discounts) and it contradicts the file,
  don't guess and don't change either: say both in one line and ask which is right; then update the file on a "from
  now on" answer.
- **A new situation:** a question the file has no line for is asked once, then offered as a new default.
