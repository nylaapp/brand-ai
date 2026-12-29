#!/usr/bin/env python3
r"""Find every place on a site that still says something out of date: an old address, phone number, name or price.

Standard library only. Read-only: it reads the site's public pages (and, when given, a theme folder on this computer)
and changes nothing.

  python site_find.py https://example.com "19 Bleecker" --out site-find/old-address
  python site_find.py example.com "19 Bleecker" "Bleecker St" --theme ./theme --out site-find/old-address
  python site_find.py example.com "555-0100" --max-pages 800

How it reads:
  catalog   on a Shopify store, every product and collection in bulk, 250 at a time (/products.json,
            /collections.json): titles, descriptions, tags. A store with thousands of products is read in seconds.
            Some stores refuse one of these lists (HTTP 429) while their pages open normally: then those products or
            collections are read as pages, last, for as long as --minutes allows, and the notes say how many were read.
  pages     the site's sitemap.xml: every page and blog post, the home page, the contact page and the store
            policies, plus a few products and collections for the words their template adds. Read one by one at a
            polite pace: a Shopify store refuses readers that go faster (HTTP 429). With --all-pages, every address
            the sitemap lists (slow on a big store). A site that isn't Shopify is read page by page.
            Each page is read as plain HTML, like the fetch layer of site_read.py: no browser, so words a page only
            shows after scripts run (some apps, reviews, maps) are not seen. Read such a page with site_read.py's
            layout layer when it matters.
  where     each match says where on the page it is: page text, header, footer, announcement bar, menu, page title,
            meta description, social preview, structured data (what Google reads for the business: address,
            phone), image alt text or a link address (a Google Maps link, for example).
  theme     with --theme, the theme folder's text files too (sections, blocks, snippets, templates, settings,
            translations), with the line, so a site-wide match can be traced to the one file that holds it.

The same match on most pages (a footer, a header, an announcement bar) is reported once, as site-wide: it is fixed in
one place, not on every page. Each match carries `fix_in`, a first guess at where it is changed (the theme editor, a
page, a product, a blog post, the store policies, the menus), to confirm before changing anything.

What it can't see is listed under `not_checked`: the store's own settings (the address in checkout, order emails and
notifications), Google Business Profile and Maps, social profiles, PDFs and text inside images.

Prints a short JSON summary; with --out also writes found.json (everything) and found.md (a readable report).
Phrases are matched without regard to case, spacing or punctuation between words: "19 Bleecker" also finds
"19, Bleecker" and "19  BLEECKER". Give each spelling that differs in letters ("Bleecker St", "Bleecker Street").
"""
import argparse
import concurrent.futures
import difflib
import html as htmllib
import json
import os
import re
import ssl
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser

UA = "Mozilla/5.0 (compatible; brand-ai-site-find/0.1; read-only)"


def http_get(url, timeout=25, max_bytes=5_000_000):
    """One GET, redirects followed, no waiting and no retry (the Pace below decides those).
    Returns (status, final_url, headers, text, [])."""
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html,application/json,*/*;q=0.8"})

    def go(ctx):
        try:
            res = urllib.request.urlopen(req, timeout=timeout, context=ctx)
        except urllib.error.HTTPError as e:
            res = e
        raw = res.read(max_bytes)
        m = re.search(r"charset=([\w-]+)", res.headers.get("Content-Type", ""))
        return res.status if hasattr(res, "status") else res.code, res.geturl(), dict(res.headers), raw.decode(m.group(1) if m else "utf-8", "replace"), []

    try:
        return go(ssl.create_default_context())
    except (ssl.SSLError, urllib.error.URLError) as e:
        if "CERTIFICATE" in str(e).upper() and os.path.exists("/etc/ssl/cert.pem"):
            return go(ssl.create_default_context(cafile="/etc/ssl/cert.pem"))
        raise

# Pages every Shopify store has that a sitemap may leave out.
ALWAYS = ["/", "/pages/contact", "/policies/privacy-policy", "/policies/refund-policy", "/policies/shipping-policy",
          "/policies/terms-of-service", "/policies/contact-information", "/policies/legal-notice"]
NOT_CHECKED = [
    "The store's own settings in the Shopify admin (Settings, Store details): the address on checkout, order "
    "confirmations, invoices and notification emails.",
    "Google Business Profile and Google Maps, Apple Maps, Yelp and other listings.",
    "Social profiles (Instagram, Facebook, TikTok bios).",
    "Words that appear only after scripts run (some apps, reviews, store locators, embedded maps).",
    "PDFs, and text inside images.",
]
TEXT_EXT = {".liquid", ".json", ".js", ".css", ".scss", ".svg", ".txt", ".md", ".html"}
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}
SKIP = {"script", "style", "noscript", "template", "svg"}
# Where a part of the page belongs, told by its tag or by a class or id Shopify themes use for it.
REGIONS = [
    ("announcement bar", re.compile(r"announcement", re.I)),
    ("footer", re.compile(r"footer", re.I)),
    ("header", re.compile(r"(^|[-_\s])header($|[-_\s])|header-group", re.I)),
    ("menu", re.compile(r"(^|[-_\s])(menu|nav|navigation|drawer)($|[-_\s])", re.I)),
]


# ----------------------------------------------------------------------------------------- matching

def pattern(phrase):
    """A phrase as a pattern: case, spacing and punctuation between its words don't matter."""
    words = re.findall(r"\w+", phrase, re.UNICODE)
    if not words:
        return None
    body = r"[\W_]*".join(re.escape(w) for w in words)
    return re.compile(r"(?<!\w)" + body + r"(?!\w)", re.I | re.UNICODE)


def squash(text):
    return re.sub(r"\s+", " ", text or "").strip()


def snippet(text, m, around=70):
    a, b = max(0, m.start() - around), min(len(text), m.end() + around)
    return ("…" if a else "") + text[a:b].strip() + ("…" if b < len(text) else "")


# ----------------------------------------------------------------------------------------- a page's parts

class Parts(HTMLParser):
    """A page split into the places a phrase can be: (where, text) pairs."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []          # (where, text)
        self.stack = []          # (tag, region or None)
        self.skip = 0
        self.ld = False
        self.buf = []
        self.in_title = False
        self.title = []
        self.text = {}           # region -> [chunks]

    def region(self):
        for _, r in reversed(self.stack):
            if r:
                return r
        return "page text"

    def handle_starttag(self, tag, attrs):
        a = {k: (v or "") for k, v in attrs}
        if tag == "title":
            self.in_title = True
        if tag == "meta":
            name = (a.get("name") or a.get("property") or "").lower()
            if name == "description":
                self.parts.append(("meta description", a.get("content", "")))
            elif name.startswith("og:") or name.startswith("twitter:"):
                self.parts.append(("social preview", a.get("content", "")))
        if tag == "script":
            self.ld = a.get("type", "").lower() == "application/ld+json"
            self.buf = []
        if tag in SKIP:
            self.skip += 1
        region = None
        if tag in ("header", "footer", "nav"):
            region = {"header": "header", "footer": "footer", "nav": "menu"}[tag]
        hint = " ".join([a.get("class", ""), a.get("id", "")])
        for name, rx in REGIONS:
            if hint and rx.search(hint):
                region = name
                break
        if not self.skip:
            if a.get("alt"):
                self.parts.append(("image alt text", a["alt"]))
            if tag == "a" and a.get("href"):
                href = urllib.parse.unquote_plus(a["href"])
                if re.search(r"maps|goo\.gl|tel:|mailto:", href, re.I):
                    self.parts.append(("link address", href))
            for k in ("title", "aria-label", "placeholder"):
                if a.get(k):
                    self.parts.append((self.region(), a[k]))
        if tag not in VOID:
            self.stack.append((tag, region))
        if tag in ("p", "div", "li", "br", "h1", "h2", "h3", "h4", "h5", "h6", "section", "td", "address"):
            self.text.setdefault(self.region(), []).append("\n")

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
        if tag == "script":
            if self.ld:
                self.parts.append(("structured data", "".join(self.buf)))
            self.ld = False
        if tag in SKIP and self.skip:
            self.skip -= 1
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                del self.stack[i:]
                break

    def handle_data(self, data):
        if self.in_title:
            self.title.append(data)
            return
        if self.ld:
            self.buf.append(data)
            return
        if self.skip:
            return
        self.text.setdefault(self.region(), []).append(data)

    def all_parts(self):
        out = [("page title", squash("".join(self.title)))] if self.title else []
        out += [(w, squash(t)) for w, t in self.parts]
        for region, chunks in self.text.items():
            for block in "".join(chunks).split("\n"):
                if block.strip():
                    out.append((region, squash(block)))
        return out


def page_matches(html, patterns):
    """Every match on one page: (phrase, where, snippet)."""
    p = Parts()
    try:
        p.feed(html)
        p.close()
    except Exception:
        pass
    found = []
    for where, text in p.all_parts():
        for phrase, rx in patterns:
            for m in rx.finditer(text):
                found.append((phrase, where, snippet(text, m)))
    seen, out = set(), []
    for f in found:
        if f not in seen:
            seen.add(f)
            out.append(f)
    return out


# ----------------------------------------------------------------------------------------- where to fix it

def kind_of(url):
    path = urllib.parse.urlsplit(url).path.rstrip("/") or "/"
    for prefix, kind in (("/products/", "product"), ("/collections/", "collection"), ("/blogs/", "blog post"),
                         ("/pages/", "page"), ("/policies/", "policy")):
        if path.startswith(prefix) or re.search(r"^/[a-z]{2}(-[a-z]{2})?" + re.escape(prefix), path):
            return kind
    return "home" if path == "/" else "other"


def fix_in(url, where, site_wide):
    editor = "the theme editor (Online Store, Themes, Customize)"
    if where in ("header", "footer", "announcement bar"):
        return f"{editor}: the {where}"
    if where == "menu":
        return "the menus (Online Store, Navigation), or the theme editor's header"
    if site_wide:
        return f"{editor}: the part every page shows (its header, footer or announcement bar)"
    if where == "structured data" and kind_of(url) == "blog post":
        return "the blog post (Online Store, Blog posts): its text or its excerpt"
    if where == "structured data":
        return "the theme's structured data, an SEO app, or Settings, Store details (find which with --theme)"
    if where in ("meta description", "social preview", "page title"):
        k = kind_of(url)
        return {"product": "the product's search engine listing (Products)", "collection": "the collection's search engine listing (Collections)",
                "blog post": "the post's search engine listing (Blog posts)", "page": "the page's search engine listing (Online Store, Pages)",
                }.get(k, "Online Store, Preferences (home page title and description), or the theme")
    return {"product": "the product (Products)", "collection": "the collection (Collections)",
            "blog post": "the blog post (Online Store, Blog posts)", "page": "the page (Online Store, Pages)",
            "policy": "the store policies (Settings, Policies)", "home": "the theme editor (Online Store, Themes, Customize)",
            }.get(kind_of(url), "the theme editor, or the app that shows it")


# ----------------------------------------------------------------------------------------- the pages

def sitemap_urls(base, limit, notes, pace):
    """Page addresses from sitemap.xml and the sitemaps it lists, up to `limit`."""
    urls, todo, done = [], [urllib.parse.urljoin(base, "/sitemap.xml")], set()
    while todo and len(urls) < limit and len(done) < 60:
        sm = todo.pop(0)
        if sm in done:
            continue
        done.add(sm)
        status, _, body, why = fetch(sm, pace, timeout=20, max_bytes=8_000_000)
        if why == "time":
            notes.append("Stopped before the whole sitemap was read: some pages are missing from this list.")
            break
        if status != 200:
            if status in (0, 429):
                notes.append(f"Couldn't read {sm} ({why}): the pages it lists were not read.")
            elif sm.endswith("/sitemap.xml"):
                notes.append(f"No sitemap ({status}): only the home page, the contact page and the policies were read.")
            continue
        locs = [l.strip() for l in re.findall(r"<loc>\s*(.*?)\s*</loc>", body, re.S)]
        locs = [re.sub(r"&amp;", "&", l) for l in locs]
        if "<sitemapindex" in body:
            todo += locs
        else:
            urls += locs
    return urls[:limit]


def same_site(url, base):
    host = lambda u: re.sub(r"^www\.", "", urllib.parse.urlsplit(u).netloc.lower())
    return host(url) == host(base)


class Pace:
    """One request at a time across all readers, `gap` seconds apart; slower after the site says too many (429), and
    back towards `gap` as it keeps answering."""

    def __init__(self, gap, deadline, rest=10):
        self.gap, self.at, self.lock, self.deadline, self.rest = gap, 0.0, threading.Lock(), deadline, rest
        self.base, self.good = gap, 0
        self.refused = 0   # refusals in a row

    def pause(self):
        with self.lock:
            self.at = max(self.at, time.time() + self.rest)

    def answered(self):
        with self.lock:
            if self.refused < 6:   # once given up, stay stopped
                self.refused = 0
            self.good += 1
            if self.good >= 15 and self.gap > self.base:
                self.gap, self.good = max(self.base, self.gap / 2), 0

    def wait(self):
        with self.lock:
            now = time.time()
            go = max(now, self.at)
            self.at = go + self.gap
        time.sleep(max(0.0, go - now))

    def slow_down(self):
        with self.lock:
            self.refused += 1
            self.good = 0
            self.gap = max(self.gap, min(0.4 * self.rest, max(0.05 * self.rest, self.gap * 2)))   # 0.5 to 4 seconds
            self.at = max(self.at, time.time() + self.rest)

    def over(self):
        """Out of time, or the site has refused six times in a row: stop asking and report what was read."""
        return time.time() > self.deadline or self.refused >= 6


def fetch(url, pace, timeout=25, max_bytes=5_000_000):
    """One address at the site's pace, tried up to three times while it answers 429.
    Returns (status, headers, text, why): why is None for a 200, "time" when the reading is over."""
    for attempt in range(3):
        if pace.over():
            return 0, {}, "", "time"
        pace.wait()
        try:
            status, _, headers, body, _ = http_get(url, timeout=timeout, max_bytes=max_bytes)
        except Exception as e:
            return 0, {}, "", type(e).__name__
        if status == 429:
            pace.slow_down()
            continue
        pace.answered()
        return status, headers, body, None if status == 200 else f"HTTP {status}"
    return 429, {}, "", "HTTP 429"


def read_page(url, patterns, pace):
    _, headers, body, why = fetch(url, pace)
    if why:
        return url, None, why
    if "html" not in (headers.get("Content-Type") or headers.get("content-type") or "html").lower():
        return url, [], None
    return url, page_matches(body, patterns), None


def plain(html):
    return squash(htmllib.unescape(re.sub(r"<[^>]+>", " ", html or "")))


def catalog(site, patterns, pace):
    """A Shopify store's products and collections in bulk. Returns ({url: [(phrase, where, snippet)]}, counts, refused),
    or (None, {}, set()) when the site has no such list (not Shopify, or the list is turned off). `refused` holds the
    kinds whose list the store wouldn't give (429 twice, or an error): a store can refuse one list and still open its
    pages, so this never counts against the pages."""
    hits, counts, refused = {}, {}, set()
    for kind, key in (("product", "products"), ("collection", "collections")):
        counts[key] = 0
        page, tried = 0, False
        while page < 80:
            page += 1
            if pace.over():
                refused.add(kind)
                break
            pace.wait()
            try:
                status, _, _, body, _ = http_get(f"{site}{key}.json?limit=250&page={page}", timeout=40, max_bytes=40_000_000)
                items = json.loads(body).get(key) if status == 200 else None
            except Exception:
                status, items = 0, None
            if status == 429 and not tried:
                tried = True
                pace.pause()
                page -= 1   # the same page once more, after a rest
                continue
            if items is None:
                if page == 1 and kind == "product" and status != 429:
                    return None, {}, set()   # no catalog list: not Shopify, or turned off
                refused.add(kind)
                break
            tried = False
            if not items:
                break
            counts[key] += len(items)
            for it in items:
                url = urllib.parse.urljoin(site, f"/{key}/{it.get('handle', '')}")
                tags = it.get("tags") or []
                parts = [(f"{kind} title", it.get("title") or ""), (f"{kind} description", plain(it.get("body_html")))]
                if kind == "product":
                    parts.append(("product tags", ", ".join(tags) if isinstance(tags, list) else str(tags)))
                    parts += [("product option", str(v.get("title") or "")) for v in it.get("variants") or []]
                for where, text in parts:
                    for phrase, rx in patterns:
                        for m in rx.finditer(text):
                            hit = (phrase, where, snippet(text, m))
                            if hit not in hits.setdefault(url, []):
                                hits[url].append(hit)
    return hits, counts, refused


def theme_matches(folder, patterns):
    """Matches in a theme folder's text files: (phrase, file, line, snippet)."""
    out = []
    for root, dirs, files in os.walk(folder):
        dirs[:] = [d for d in dirs if not d.startswith(".") and d != "node_modules"]
        for name in files:
            if os.path.splitext(name)[1].lower() not in TEXT_EXT:
                continue
            path = os.path.join(root, name)
            try:
                with open(path, encoding="utf-8", errors="replace") as f:
                    lines = f.read().splitlines()
            except OSError:
                continue
            rel = os.path.relpath(path, folder).replace("\\", "/")
            for n, line in enumerate(lines, 1):
                flat = squash(line)
                for phrase, rx in patterns:
                    for m in rx.finditer(flat):
                        out.append((phrase, rel, n, snippet(flat, m, 60)))
    return out


# ----------------------------------------------------------------------------------------- the report

def without_copies(matches):
    """One page's matches without the hidden copies of its own words: a blog post's text repeated in its structured
    data, a meta description repeated for social previews. They change with the original, so they are not another fix.
    A copy shares the words around the phrase too; an address on its own in the structured data stays."""
    letters = lambda t: re.sub(r"[\W_]+", "", re.sub(r"\\[nrt]", " ", t)).lower()
    originals = {"structured data": ("page text", "product description", "collection description"),
                 "social preview": ("meta description",)}
    out = []
    for phrase, where, snip in matches:
        mine, need = letters(snip), len(letters(phrase)) + 10
        same = lambda other: difflib.SequenceMatcher(None, mine, other, autojunk=False).find_longest_match(0, len(mine), 0, len(other)).size
        if not any(p == phrase and w in originals.get(where, ()) and same(letters(t)) >= need for p, w, t in matches):
            out.append((phrase, where, snip))
    return out


def on_host(url, base):
    """The same address on `base`'s host: example.com and www.example.com are one site, so one page."""
    b, u = urllib.parse.urlsplit(base), urllib.parse.urlsplit(url)
    return urllib.parse.urlunsplit((b.scheme, b.netloc, u.path or "/", u.query, ""))


def group(results, scanned, from_catalog=None):
    """Matches grouped: the same words in the same place on many pages are one site-wide finding. The same words in
    many products' descriptions are many fixes, one per product, never site-wide."""
    groups = {}
    for source in (results, from_catalog or {}):
        for url, matches in source.items():
            for phrase, where, snip in matches:
                urls = groups.setdefault((phrase, where, snip), [])
                if url not in urls:
                    urls.append(url)
    out = []
    for (phrase, where, snip), urls in groups.items():
        page_part = not where.startswith(("product ", "collection "))
        site_wide = page_part and len(urls) >= 3 and len(urls) >= 0.3 * max(1, scanned)
        urls = sorted(urls, key=lambda u: (len(u), u))
        out.append({"phrase": phrase, "where": where, "words": snip, "pages": len(urls), "site_wide": site_wide,
                    "fix_in": fix_in(urls[0], where, site_wide), "urls": urls if not site_wide else urls[:5]})
    out.sort(key=lambda g: (not g["site_wide"], -g["pages"], g["urls"][0]))
    return out


def report_md(r):
    lines = [f"# Where the site still says {', '.join(repr(p) for p in r['phrases'])}", "",
             f"Read {r['scanned']} pages of {r['site']} on {r['read_at']}"
             + "".join(f", and {n} {key} from the store's catalog" for key, n in (r.get("catalog") or {}).items() if n)
             + (f" ({len(r['failed'])} pages couldn't be read)" if r["failed"] else "") + ".", ""]
    lines += [f"> {n}" for n in r["notes"]] + ([""] if r["notes"] else [])
    if not r["found"] and not r["theme"]:
        lines += ["Not found on any page that was read.", ""]
    for g in r["found"]:
        head = f"## {'Every page' if g['site_wide'] else str(g['pages']) + ' page' + ('s' if g['pages'] > 1 else '')} · {g['where']}"
        lines += [head, "", f"> {g['words']}", "", f"Fix it in: {g['fix_in']}.", ""]
        lines += [f"- {u}" for u in g["urls"][:30]]
        if g["site_wide"]:
            lines.append(f"- … and {g['pages'] - len(g['urls'])} more pages" if g["pages"] > len(g["urls"]) else "")
        lines.append("")
    if r["theme"]:
        lines += ["## In the theme's files", ""]
        lines += [f"- `{t['file']}` line {t['line']}: {t['words']}" for t in r["theme"]]
        lines.append("")
    lines += ["## Not checked here", ""] + [f"- {x}" for x in r["not_checked"]]
    if r["failed"]:
        lines += ["", "## Pages that couldn't be read", ""] + [f"- {u} ({why})" for u, why in r["failed"][:50]]
    return "\n".join(l for l in lines if l is not None) + "\n"


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("site", help="the site's address, for example example.com")
    ap.add_argument("phrases", nargs="+", help="what to find; one argument per spelling")
    ap.add_argument("--theme", help="a theme folder on this computer to search too")
    ap.add_argument("--all-pages", action="store_true", help="read every address the sitemap lists, not just the pages with their own words")
    ap.add_argument("--max-pages", type=int, default=2000, help="pages to read at most (default 2000; --minutes usually ends it first)")
    ap.add_argument("--gap", type=float, default=0.5, help="seconds between two requests (default 0.5)")
    ap.add_argument("--minutes", type=float, default=8, help="stop reading pages after this long and report (default 8)")
    ap.add_argument("--rest", type=float, default=10, help="seconds to wait after the site says too many requests (default 10)")
    ap.add_argument("--out", help="folder for found.json and found.md (created)")
    a = ap.parse_args()
    site = a.site if re.match(r"https?://", a.site) else "https://" + a.site
    site = site.rstrip("/") + "/"
    patterns = [(p, pattern(p)) for p in a.phrases if pattern(p)]
    if not patterns:
        print(json.dumps({"error": "Nothing to find: give a phrase with letters or numbers."}))
        sys.exit(2)
    notes = []
    pace = Pace(max(0.0, a.gap), time.time() + a.minutes * 60, max(0.0, a.rest))
    from_catalog, counts, refused = catalog(site, patterns, pace)
    listed = list(dict.fromkeys(u for u in sitemap_urls(site, 100000, notes, pace) if same_site(u, site)))
    home = listed[0] if listed else site   # the host the site lists its pages on (with or without www)
    listed = list(dict.fromkeys(on_host(u, home) for u in listed))
    from_catalog = from_catalog and {on_host(u, home): m for u, m in from_catalog.items()}
    urls = [on_host(urllib.parse.urljoin(site, p), home) for p in ALWAYS]
    if from_catalog is None or a.all_pages:
        wanted = listed
    else:
        # The catalog has every product's and collection's own words: read only a few of each as pages, for the
        # words their template adds (and the header and footer), and every other page in full.
        products = [u for u in listed if kind_of(u) == "product"]
        collections = [u for u in listed if kind_of(u) == "collection"]
        wanted = [u for u in listed if kind_of(u) not in ("product", "collection")] + products[:3] + collections[:3]
        # A list the store refused: those are read as pages, after everything else.
        wanted += (products[3:] if "product" in refused else []) + (collections[3:] if "collection" in refused else [])
    for u in wanted:
        if u not in urls:
            urls.append(u)
    if len(urls) > a.max_pages:
        notes.append(f"The site lists {len(urls)} pages to read; read the first {a.max_pages}. Run again with --max-pages to read more.")
        urls = urls[:a.max_pages]
    results, failed, unread = {}, [], []
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        for url, matches, why in pool.map(lambda u: read_page(u, patterns, pace), urls):
            if matches is not None:
                results[url] = without_copies(matches)
            elif why == "time":
                unread.append(url)
            elif not (why == "HTTP 404" and urllib.parse.urlsplit(url).path in ALWAYS):
                # A store page that isn't there (a policy the store doesn't have) is not a failure worth naming
                failed.append((url, why))
    if unread and pace.refused >= 6:
        notes.append(f"The store kept asking to slow down (HTTP 429), so reading stopped with {len(unread)} pages not read. "
                     "Wait 15 minutes and run again with a bigger --gap (for example 2).")
    elif unread:
        notes.append(f"Stopped after {a.minutes:g} minutes with {len(unread)} pages not read yet. Run again with --minutes to read them.")
    if unread and len(unread) <= 10:
        notes.append("Not read: " + ", ".join(unread) + ".")
    for kind, key in (("product", "products"), ("collection", "collections")):
        if kind in refused:
            total = sum(1 for u in listed if kind_of(u) == kind)
            seen = sum(1 for u in results if kind_of(u) == kind)
            notes.append(f"The store didn't give its {key} list, so {key} were read as pages: {seen} of {total} read"
                         + (f" (and {counts[key]} from the part of the list it gave)" if counts[key] else "") + ".")
    theme = []
    if a.theme:
        folder, person = os.path.realpath(a.theme), os.path.realpath(os.path.expanduser("~"))
        if person == folder or person.startswith(folder.rstrip("\\/") + os.sep) or os.path.dirname(folder) == folder:
            notes.append(f"{a.theme} is the home folder or above it, so it was not searched. Give the theme's own folder.")
        elif os.path.isdir(a.theme):
            theme = [{"phrase": p, "file": f, "line": n, "words": s} for p, f, n, s in theme_matches(a.theme, patterns)]
        else:
            notes.append(f"No theme folder at {a.theme}: the theme's files were not searched.")
    found = group(results, len(results), from_catalog)
    r = {"site": site, "phrases": [p for p, _ in patterns], "read_at": time.strftime("%Y-%m-%d %H:%M"),
         "scanned": len(results), "catalog": counts or None, "pages_with_matches": sum(1 for m in results.values() if m), "found": found,
         "theme": theme, "failed": failed, "notes": notes, "not_checked": NOT_CHECKED}
    if a.out:
        os.makedirs(a.out, exist_ok=True)
        with open(os.path.join(a.out, "found.json"), "w", encoding="utf-8") as f:
            json.dump(r, f, indent=1, ensure_ascii=False)
        with open(os.path.join(a.out, "found.md"), "w", encoding="utf-8") as f:
            f.write(report_md(r))
        r["saved"] = [os.path.join(a.out, "found.md"), os.path.join(a.out, "found.json")]
    short = dict(r)
    short["found"] = [{**g, "urls": g["urls"][:5]} for g in found[:40]]
    short["failed"] = failed[:10]
    short["theme"] = theme[:40]
    print(json.dumps(short, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
