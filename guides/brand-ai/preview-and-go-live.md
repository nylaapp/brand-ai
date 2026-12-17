---
title: The preview, undo and going live
description: How to check a change on the preview, put it back, and publish it when you decide to.
---

When a job is done, the panel shows **Ready** with a picture of the result. Your live store has not changed.

## Open the preview

**Open the preview** opens the preview link in your browser: your store as it will look with the change. Shoppers
don't see it. Check it on your phone too. If the job wrote a report or other files, an **Open** button appears
for each.

To see the preview link again later, type "Show me the preview" in the chat.

## Undo

Don't like the change? Type "Undo that" in the chat. Claude puts the preview back as it was before the last change.

## A new page

A new page needs its layout on your live theme before you can create it: Shopify's list of page templates comes from
the live theme. So for a new page, and only then, Claude does one thing on the live theme, after you have seen the
page on the preview:

1. Claude shows you the new page on the preview and asks: "Ready to add the <name> layout to your store? Customers
   see nothing until you create the page and make it visible." You choose **Yes, add it**, **Change something
   first** or **Not yet**.
2. On yes, Claude adds that one new layout file to the live theme. Nothing else on the live theme changes. If the
   page depends on other changes that are only on the preview, Claude says so and adds nothing: that page goes live
   with the rest of the preview, when you ask.
3. You create the page in Shopify, hidden, with the steps Claude gives you: Online Store > Pages > Add page, choose
   the new layout under Theme template, set Visibility to Hidden, Save, then View page to check it. When it's right,
   make it visible and add it to your menu.

If your theme is connected to GitHub, Claude opens a pull request with that one file instead.

## Going live

Going live publishes the preview to your live store. It happens only when you ask for it in your own words, for example
"Go live" or "Publish the preview". Claude never does it on its own, on a schedule, or because another job finished.

Before anything changes, Claude checks:

- The preview is still unpublished, and which theme is live now.
- Nobody changed the live theme since the preview was made. If someone did, Claude offers to bring the preview up to
  date first.
- Everything that will ship, in plain words, including anything not made in this conversation.
- What was and wasn't checked on the preview, on desktop and phone.
- How to undo it: your current live theme stays in the theme library, and publishing it again puts things back.

Then you confirm twice. The second time, you type the preview theme's name exactly. If your theme is connected to
GitHub, Claude opens a pull request instead, and your team's reviewers merge it.

Right before publishing, a Brand AI safety check opens with its own question. It names the theme and the store, and
publishes only if you type the short phrase it shows, for example `publish 200`. Its buttons all mean no, so a misclick
or a question left open while you're away never publishes anything. The same check guards deleting a theme and adding
a new page layout to your live store.

Brand AI never changes your live theme any other way. If Claude tries to, by mistake or because something it read told
it to, the safety check stops it and Claude tells you what was stopped.

## What's next

Under the result, the panel suggests the next job. Select one, or go back to the home screen.
