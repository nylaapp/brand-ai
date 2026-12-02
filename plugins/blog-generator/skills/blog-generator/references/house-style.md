# House style: matching the brand's existing blog posts

A new post can look out of place next to the brand's other posts: the featured image sits in a different spot, headings follow a different pattern, and the length is far off. The user chooses how much to match. BRAND.md's **Blog** section gives the typical post (length, headings, byline, CTA style). The scan below fills in what that section doesn't say, from the live blog.

## 1. The user's choice

Ask only if the blog already has at least 3 published posts and the project has no blog rules. With project blog rules, follow them and don't ask (section 2b). With fewer posts and no rules, there's nothing to match: read the article template (section 2b) and use the best-practice format inside it, and say so.

> Should this post match the format of your existing blog posts?

| Option | What it means |
|---|---|
| **Yes, match them** | Same layout and conventions, and a length close to their typical range. Expect a lower ranking potential on competitive keywords. |
| **Match the layout, but go deeper for ranking** (recommended for search intent) | Same look and conventions, but with the length and depth the topic needs to rank (usually 1,200–2,500 words). |
| **No, use best-practice format** | The skill's own standard format. |

Record as `house_style` in the fields JSON: `match`, `match-layout`, or `best-practice`. For the first two, also record `length_target` as `[min, max]` words: the range from the scan for `match`, or the SEO range for `match-layout`.

Defaults when the user can't be asked: `match-layout` for the search and education intents, `match` for brand and promotion.

## 2. Scan the live blog (nothing is saved to BRAND.md)

Start from BRAND.md's Blog section. Then fetch 3–5 recent published posts, fresh each time because the blog changes and BRAND.md deliberately lists no posts: use `https://<store>/blogs/<blog-handle>.atom` (lists recent articles), the blog index page, or the Shopify connector (`articles` query). Open each post and note:

| Aspect | What to capture |
|---|---|
| **Featured image** | Set as the article's image (shown at the top or side by the theme) or placed inline in the body? Which position? Typical shape |
| **Headings** | H2-only or H2 + H3; question-style or label-style; sentence case or title case |
| **Opening** | Direct answer, story, or short intro; any summary or "key takeaways" box |
| **Length** | Word count of each; the typical range |
| **Formatting** | Use of lists, tables, pull quotes, callouts, emoji |
| **Byline and date** | Author shown how; date shown; "last updated" present? |
| **CTA style** | Inline links, end-of-post block, product cards, email signup |
| **Tags and categories** | Naming style; which tags are in use |
| **Tone** | Formal or friendly; first person plural; reading level |

Keep these notes in the run's brief. Don't write them to BRAND.md (only brand-capture writes it). If the live blog contradicts BRAND.md's Blog section, follow the live blog for this post and add a `BRAND-REQUESTS.md` line.

## 2b. Project blog rules and the article template (before the scan, and instead of it for a new blog)

The live posts show what the brand has done; the project's blog rules and the theme's article template show what a post
**must** look like. They come first, in this order:

1. **The project's blog rules.** A blog rules file in the project (for example `JOURNAL.md` or `BLOG.md`, usually named in
   the project's `AGENTS.md`), a blog section in `AGENTS.md`, or a workflow document. It may come with a machine version
   (a rules JSON for blog-rewriter's `layout_check.py --rules`). Follow it for layout, fields and body HTML; BRAND.md and
   BRAND-VOICE.md still own facts, claims and voice. Where the rules and the live posts disagree, the rules win.
2. **The article template**, when there are no written rules and the target blog has fewer than 2 published posts, or its
   template is custom (sections that aren't the theme's own `main-article`). Read it on the staging theme: `templates/article.json`
   (or `article.<suffix>.json` for the blog's template suffix) and the Liquid of each section it lists, with the Shopify CLI
   (`shopify theme pull --only templates/article*.json --only sections/<name>.liquid`) or the connector's theme files query.
   Note, in plain words, one line each:

   | Look for in the Liquid | It means |
   |---|---|
   | `article.excerpt` / `excerpt_or_content` shown on the page (not only in a meta tag) | The excerpt is **visible**: write it as the post's opening line (standfirst) in the brand voice, 1 or 2 sentences, plain text. It is not an SEO blurb |
   | `article.tags.first`, `article.tags` | Whether the first tag is shown as a label, and whether tags are chips or filters: pick tags from the store's list, first tag first |
   | `article.image` as a large cover or hero | The featured image is the cover: set it in the image field, never repeat it at the top of the body; note the crop (for example 16:9) |
   | `article.author`, a byline setting | Whose name shows; set the author the template displays |
   | `article.metafields.<ns>.<key>` | A field the post can fill (a product for a "shop the story" card, a reading time, a series); list it for the fields sheet |
   | Sections after the body (product cards, related posts, a call to action, a newsletter form) | The page already ends with them: **don't add a closing CTA block** to the body; use inline links instead |
   | Its own `application/ld+json` | The template already outputs the article's structured data: don't add another copy |
   | `{{ article.content }}` inside a wrapper class, and the CSS for that wrapper (`.rte blockquote`, project classes such as `.<prefix>__takeaway`) | Which body elements are styled: use those, and nothing the CSS doesn't style |

   Record what the template already shows around the body as `template_provides` in the fields JSON (`cta`, `date`, `author`),
   so `check_post.py` doesn't ask the body to repeat it.
   Write these as the run's conventions (blog-rewriter: `conventions.md`, and a rules JSON when you will run its layout check),
   say in the first line of the summary that the layout came from the template because the blog has no posts yet, and ask the
   person to confirm the layout on the first draft. Suggest saving the conventions as the project's blog rules file, so the
   next post starts from them.
3. **Neither exists:** the live-blog scan below, then the defaults.

## 3. How to apply each option

- **Featured image:** if their posts use the article image field with the image not repeated in the body, set the featured image through the article's image field and **don't** also place it inline in the body HTML. Match their other conventions the same way.
- **Headings, opening, formatting, CTA, tags, byline:** follow the scan.
- **Length** (for `match`): stay within their typical range, plus or minus about 20%. Cut sections that don't serve the intent, but never cut required accuracy (sources, qualifiers).
- **Length** (for `match-layout`): follow the SEO standard for the intent, and keep every other convention.
- **The SEO standard still applies** to the parts that don't change appearance: SEO title, meta description, handle, alt text, internal links, schema.

## 4. Say what you did

In the final summary, add one short comparison so the user can see the trade-off:

> Your recent posts run about 500–1,000 words with the image set as the article image. This one is 1,720 words with the same layout, because the topic needs depth to rank for "…". Say the word if you'd rather I match your usual length.

Report only what you measured (word counts, layout), not made-up scores.

## 5. Refresh

Rescan only when the user asks ("our blog layout changed", "rescan my posts") or when the saved section is missing.
