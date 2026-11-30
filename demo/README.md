# Demo store for testing the Brand AI doors

`demo-store/` is a **fictional** store, Lantern Lane, a candle shop on `lantern-lane.example`. Nothing in it describes
a real company. Open a Claude task in `demo-store/` to try the doors without touching a client's files:

- brand files: `BRAND.md` (revision 2), `BRAND-VOICE.md` (first draft), `design.md`, `BRAND-QUESTIONS.md` (2 open)
- the preview record: `THEME-TARGET.md` (a made-up store and theme id: the preview link won't open a real store)
- a local theme copy: `config/`, `templates/` (home, product, a gift guide page, a past campaign page)
- a past campaign: `campaigns/holiday-sale-2025/campaign.md` (status live)
- a page review: `PAGE-AUDIT.md` (homepage, 2 open fixes) and a styling record `brand-theme-2026-11-20.md`

Anything that writes to a real store (theme, page, campaign changes) needs a real development store, never a
client's. The scripts' tests in `tests/brand_ai/` read this folder.
