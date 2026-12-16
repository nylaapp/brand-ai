# PAGE-AUDIT.md template and readout format

Copy the skeleton below when creating the file (rules in `audit-file.md`). Keep placeholders
only where a fact is genuinely unknown, and delete sections that don't apply yet.

## File skeleton

````markdown
---
page_audit_schema: 1.0
site: <domain>
brand: <name>
brand_md_revision: <rev | none>
last_audit: <YYYY-MM-DD>
playbook: <date or plugin version>
theme_tested: <id, name, role>
pages: [homepage]
audited_by: page-audit <version>
---

# <Brand>: page audit

> What this file is: the evidence and ranked recommendations for the pages listed above.
> It reports what was observed on <date>; it does not prove what will improve results.
> Changes are made by page-create, page-edit-content and page-edit-design (each verifies and
> pushes to the staging theme itself), never by this audit.

## 1. Brief
**Homepage**
- Goal: <book / sell / promote / trust / inform / fix>. Audience: <...>. Open to: <small tweak / refresh / rebuild>.
- Must not change: <hard limits>. Business type: <catalog / service / both>.
- Assumptions made (no answer given): <...>

## 2. Observation log
| Date | Page | Viewport | Theme id confirmed | Overlays seen (1 s / 15 s) | Could not observe, and why |
|---|---|---|---|---|---|

## 3. Gap report
**Homepage** (Pass n, Partial n, Missing n, Can't tell n)
| Check | Status | What was observed | Viewport | Grade |
|---|---|---|---|---|

## 4. Recommendations
| ID | Page | Part | Playbook check | What could improve | Numbers (source) | Why | Impact | Effort | Owner | Goal fit | Type | Status | Baseline to re-check |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|

## 5. Out of scope and handed off
| ID | Owner | What was observed | What to ask them |
|---|---|---|---|

## 6. Questions
- <question>

## 7. Changelog
- <YYYY-MM-DD>: page-audit <version>. <homepage audited; n rows opened>.
````

## Readout to the person (chat)

The person reads this, not the file. Short, plain words, no tables, in this order:

1. **One line on what was checked:** the page, its goal, on a phone and a computer. Mark an assumed goal "(assumed)".
2. **The top fixes, five at most**, ranked and numbered 1 to 5, one line each: what to change and why it matters
   for the goal. Group them by who does each, keeping their numbers:
   - **Brand AI can do these on the preview** (the theme owns them)
   - **You do these in Shopify** (the admin: products, menus, settings)
   - **For someone else** (an app, a developer, a photographer)
3. **What couldn't be checked**, in one line, only when it changes the advice.
4. **The question:** "Which should I do? Type, for example: Do fixes 1 and 2".

Everything else stays in the file: grades, check codes, part ids, counts, effort sizes, "also noticed", the refresh
ideas, research and its sources. Write each fix's readout number beside its row (`readout #1`). Never present a
suggestion as a finding. When the person asks for more, offer "the full review" and give it from the file in plain
words.
