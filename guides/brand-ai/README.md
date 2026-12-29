# Brand AI customer guides

The pages the **Help** button opens in the Brand AI panel, one per screen. They are written for the store owner:
plain words, the same words the panel and the doors use (brand file, preview, template, campaign, go live, undo).

| Screen | Page |
|---|---|
| Welcome | getting-started |
| Setup questions | brand-setup, at each question's heading |
| Setup running | brand-setup#while-it-runs |
| Brand and files | brand-files |
| Home | home |
| A job running | while-claude-works |
| A job done | preview-and-go-live |
| All doors and helpers | doors-and-helpers, at the door's heading |
| Open items | brand-files#open-items |

## Where they are published

`GUIDES_URL` in `plugins/brand-ai/hooks/register.tsx` is the address the panel opens: `<GUIDES_URL>/<page>#<heading>`.
Today that is this folder on GitHub, where the repository is public (the panel adds the `.md` ending there), so a change
here reaches customers when it lands on `main`. If the repository goes private, move the pages to another host and set
that one line, or set it to `''` and the panel shows no Help button. To try a draft site first, set
`BRAND_AI_GUIDES_URL` in the environment Claude starts in; it overrides the line.

Each page is Markdown with a `title` and `description` front matter, and links to the others by file name
(`home.md`), so GitHub and any docs host can serve the folder as it is.

## Before you change a page

- The panel links to the page names in the table and to these headings: the seven questions in brand-setup
  (Your website, Brand book, The preview theme, Competitors, Brands you admire, Who approves, Words and claims to avoid,
  While it runs) and the door names in doors-and-helpers (Brand analysis, Brand voice, Theme styling, Page editor,
  Campaign builder, Blog writer, Helpers). Rename one only together with the panel.
- `python -m unittest discover -s tests/brand_ai` checks every link the panel makes against these files.
- No client names, client data or screenshots of client stores. These pages are public.
- When a door's behaviour changes, update its section here in the same change.
