#!/usr/bin/env python3
r"""Find which of a store's products the person means, before writing or changing its description. Read-only.

Shared file: edit shared/scripts/find_products.py and run scripts/sync-shared.sh, never a copy in a skill.

  python find_products.py example-store.myshopify.com "Arden Five Stone Ring"
  python find_products.py https://www.example.com/products/some-handle        # the person gave the link: that one
  python find_products.py example.com "winter blend" --json

It reads the store's public search (the same one the search box on the site uses, at most 10 results), then each
match's public product data, and prints one lettered line per product with what sets it apart: the title, the price,
the options (sizes, metals), the first words of its description, its page and its Shopify admin link. Products that
share the same description are grouped, and products that share the same title are named, because a title alone
can't tell them apart.

What to do with it (the skills say the same):
  - One match, or the person gave the product's link: use it, and name it in the message.
  - Two to four: ask which, in one question, with these letters and the differences printed here, and "All that
    share description N" when several share the text. More than four: a short lettered list in the message, and
    ask for the letter or the product's link. Never pick one yourself, never from an earlier run's record.
  - None, or the store can't be read: say so in one line and ask for the product's link.
Hidden, draft and unlisted products are not on the public store: only the Shopify connection finds those.

Exit codes: 0 found at least one, 1 found none, 2 the store could not be read.
Standard library only.
"""
import argparse
import html
import json
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request

UA = "Mozilla/5.0 (compatible; brand-ai-find-products/0.1; read-only)"
LIMIT = 10  # the most the store's search suggestions return
FILLER = {"the", "a", "an", "our", "my", "of", "for", "and", "description", "product", "page", "text", "copy"}


class Unreadable(Exception):
    pass


def get(url, tries=4):
    """GET a URL; waits and tries again when the store says it is busy (it rate-limits fast readers)."""
    wait = 2.0
    for attempt in range(tries):
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json,text/html;q=0.9"})
        try:
            with urllib.request.urlopen(req, timeout=20) as r:
                body = r.read().decode("utf-8", "replace")
            if "local_rate_limited" in body[:200] and attempt < tries - 1:
                time.sleep(wait); wait *= 2; continue
            return body
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if e.code in (429, 430, 503) and attempt < tries - 1:
                time.sleep(wait); wait *= 2; continue
            raise Unreadable("%s answered %s" % (url, e.code))
        except (urllib.error.URLError, TimeoutError, OSError) as e:
            if attempt < tries - 1:
                time.sleep(wait); wait *= 2; continue
            raise Unreadable("%s could not be reached (%s)" % (url, e))
    raise Unreadable("%s stayed busy; try again in a minute" % url)


def plain(text):
    text = unicodedata.normalize("NFKD", text or "")
    return "".join(c for c in text if not unicodedata.combining(c)).lower()


def stem(word):
    return word[:-1] if len(word) > 3 and word.endswith("s") and not word.endswith("ss") else word


def name_words(name):
    return [stem(w) for w in re.findall(r"[a-z0-9]+", plain(name)) if w not in FILLER]


def title_matches(title, words):
    have = {stem(w) for w in re.findall(r"[a-z0-9]+", plain(title))}
    return all(w in have for w in words)


def text_of(description):
    t = re.sub(r"<(script|style)\b.*?</\1>", " ", description or "", flags=re.S | re.I)
    t = re.sub(r"<[^>]+>", " ", t)
    return re.sub(r"\s+", " ", html.unescape(t)).strip()


def money(cents):
    return "{:,.2f}".format((cents or 0) / 100).replace(".00", "")


def options_line(product):
    parts = []
    for o in product.get("options") or []:
        name, values = o.get("name", ""), [str(v) for v in o.get("values") or []]
        if name == "Title" and values == ["Default Title"]:
            continue
        shown = ", ".join(values) if len(values) <= 4 else "%s to %s (%d)" % (values[0], values[-1], len(values))
        parts.append("%s %s" % (name, shown))
    return "; ".join(parts)


def base_and_handle(store):
    if not re.match(r"https?://", store):
        store = "https://" + store
    u = urllib.parse.urlsplit(store)
    base = "%s://%s" % (u.scheme, u.netloc)
    m = re.match(r"/(?:[a-z]{2}(?:-[a-z]{2})?/)?products/([^/?#]+)", u.path)
    return base, (m.group(1) if m else None)


def admin_handle(base):
    host = urllib.parse.urlsplit(base).netloc
    if host.endswith(".myshopify.com"):
        return host[: -len(".myshopify.com")]
    try:
        page = get(base + "/") or ""
    except Unreadable:
        return None
    m = re.search(r"Shopify\.shop\s*=\s*['\"]([a-z0-9-]+)\.myshopify\.com", page)
    return m.group(1) if m else None


def find(store, name=""):
    base, handle = base_and_handle(store)
    result = {"store": base, "asked": name, "by_link": bool(handle), "products": [], "notes": []}
    if handle:
        handles = [handle]
    else:
        if not name_words(name):
            raise Unreadable("no product name to look for: give the name the person used, or the product's link")
        query = " ".join(w for w in name.split() if re.sub(r"\W", "", plain(w)) not in FILLER) or name
        q = urllib.parse.urlencode({"q": query, "resources[type]": "product", "resources[limit]": LIMIT,
                                    "resources[options][unavailable_products]": "last"})
        body = get("%s/search/suggest.json?%s" % (base, q))
        try:
            found = json.loads(body or "{}")["resources"]["results"]["products"]
        except (ValueError, KeyError, TypeError):
            raise Unreadable("the store's search did not answer as a Shopify store does")
        words = name_words(name)
        handles = [p["handle"] for p in found if title_matches(p.get("title", ""), words)]
        if found and not handles:
            result["notes"].append("No product title has every word of \"%s\"; these are the closest the store's "
                                   "search found." % name)
            handles = [p["handle"] for p in found]
        if len(found) >= LIMIT:
            result["notes"].append("The store's search shows %d at most, so there may be more: %s/search?%s"
                                   % (LIMIT, base, urllib.parse.urlencode({"q": query, "type": "product"})))
    shop = admin_handle(base)
    groups = {}
    for i, h in enumerate(handles):
        if i:
            time.sleep(0.3)  # gentle: the store rate-limits fast readers
        body = get("%s/products/%s.js" % (base, urllib.parse.quote(h)))
        if body is None:
            continue
        p = json.loads(body)
        text = text_of(p.get("description"))
        key = re.sub(r"\W+", " ", plain(text)).strip()
        if key not in groups:
            groups[key] = len(groups) + 1
        lo, hi = p.get("price_min", p.get("price")), p.get("price_max", p.get("price"))
        result["products"].append({
            "letter": chr(ord("A") + len(result["products"])),
            "title": p.get("title", ""), "handle": p.get("handle", h), "id": p.get("id"),
            "price": money(lo) if lo == hi else "%s to %s" % (money(lo), money(hi)),
            "options": options_line(p), "available": bool(p.get("available")),
            "description_group": groups[key] if key else 0,
            "first_words": " ".join(text.split()[:14]) + (" ..." if len(text.split()) > 14 else ""),
            "page": "%s/products/%s" % (base, p.get("handle", h)),
            "admin": "https://admin.shopify.com/store/%s/products/%s" % (shop, p.get("id")) if shop and p.get("id") else None,
        })
    by_title, by_group = {}, {}
    for p in result["products"]:
        by_title.setdefault(p["title"], []).append(p["letter"])
        if p["description_group"]:
            by_group.setdefault(p["description_group"], []).append(p["letter"])
    result["same_title"] = {t: ls for t, ls in by_title.items() if len(ls) > 1}
    result["same_description"] = {g: ls for g, ls in by_group.items() if len(ls) > 1}
    return result


def and_list(items):
    return items[0] if len(items) == 1 else ", ".join(items[:-1]) + " and " + items[-1]


def report(r):
    ps = r["products"]
    lines = []
    if r["by_link"]:
        lines.append("FOUND the product the person linked to on %s:" % r["store"])
    else:
        lines.append("FOUND %d product%s matching \"%s\" on %s:" % (len(ps), "" if len(ps) == 1 else "s", r["asked"], r["store"]))
    for p in ps:
        bits = [p["title"], "price " + p["price"]]
        if p["options"]:
            bits.append(p["options"])
        if not p["available"]:
            bits.append("sold out")
        bits.append("description %d" % p["description_group"] if p["description_group"] else "no description")
        lines.append("%s. %s" % (p["letter"], " | ".join(bits)))
        if p["first_words"]:
            lines.append("   starts: \"%s\"" % p["first_words"])
        lines.append("   page %s%s" % (p["page"], " | admin %s" % p["admin"] if p["admin"] else ""))
    for t, ls in r["same_title"].items():
        lines.append("SAME TITLE: %s are all \"%s\": tell them apart by price, options or description." % (and_list(ls), t))
    for g, ls in r["same_description"].items():
        lines.append("SAME DESCRIPTION: %s share description %d." % (and_list(ls), g))
    for n in r["notes"]:
        lines.append("NOTE: " + n)
    if r["by_link"] or len(ps) == 1:
        lines.append("NEXT: use %s, and name it in the message." % ("this product" if ps else "it"))
    elif not ps:
        lines.append("NEXT: none found on the public store. Say so in one line and ask for the product's link "
                     "(hidden and draft products only show through the Shopify connection).")
    elif len(ps) <= 4:
        lines.append("NEXT: ask which one, in one question, with these letters and what sets each apart%s. Never pick "
                     "one yourself." % (", and \"All that share description N\" as an option" if r["same_description"] else ""))
    else:
        lines.append("NEXT: more than four, so not in a question window: list them in the message, one short line each "
                     "(letter, what sets it apart, price), and ask them to type the letter or paste the product's link. "
                     "Never pick one yourself.")
    return "\n".join(lines)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("store", help="the store's address, or a product's link")
    ap.add_argument("name", nargs="?", default="", help="the product's name, as the person said it")
    ap.add_argument("--json", action="store_true")
    a = ap.parse_args()
    try:
        r = find(a.store, a.name)
    except Unreadable as e:
        print("NOT READ: %s. Say so in one line and ask for the product's link." % e)
        return 2
    print(json.dumps(r, indent=1, ensure_ascii=False) if a.json else report(r))
    return 0 if r["products"] else 1


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.exit(main())
