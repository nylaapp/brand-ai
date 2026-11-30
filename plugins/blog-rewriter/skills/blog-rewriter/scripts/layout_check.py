#!/usr/bin/env python3
"""Compare a draft article's HTML with the store's article layout: its published articles, its written rules, or both.

    python3 layout_check.py --draft <post>.html [--samples samples.json] [--rules rules.json] [--image-set yes|no] [--json]

`samples.json` is a list of the store's newest published articles, from the Admin API
(`articles(first: 6, sortKey: PUBLISHED_AT, reverse: true, query: "published_status:published") { nodes { handle body image { url } } }`):
either a list of body strings, or objects with a `body` and an optional `image`. It learns what is typical (does the body start with a
figure, which attributes the images carry, where they are hosted, which heading levels and attributes appear, the closing block) and
reports where the draft differs.

`rules.json` is the project's written layout for article bodies (references/layout-conformance.md, section 0): what the body opens with,
the allowed tags and classes, heading levels, image markup and hosts, the closing block, paragraph and post length. Use it when the blog
is new (fewer than 2 published articles) or the article template is custom. When both are given, a rule wins over what the samples
show for the same aspect, and the samples still check the rest. Keys (all optional):

    lead: "paragraph" | "figure" | "any"         image_field: "required" | "optional" | "none"
    body_images: {max, wrapper, attrs[], hosts[]} allowed_tags[]   allowed_classes[]   heading_levels[]   heading_max_words
    max_paragraph_words                          blockquote: {max, max_words}
    closing: {class, required, position: "last", max}             words: [min, max]

It checks structure, not wording. Python 3 standard library only.
Exit codes: 0 no FAIL (warnings allowed), 1 at least one FAIL, 2 unreadable input or nothing to compare against.
"""
import argparse, json, re, sys
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

if hasattr(sys.stdout, "reconfigure"):  # Windows consoles default to cp1252 and crash on characters such as "≤"
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ALLOWED_CLASS = re.compile(r"^(post-cta|post-faq)")  # the blog-generator defaults; the store's own classes are learned from its samples
VOID = ("img", "br", "hr", "meta", "link", "input", "source", "wbr")


class Scan(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.first = None; self.tags = Counter(); self.imgs = []; self.attrs = Counter(); self.classes = Counter()
        self.stack = []; self.para_words = []; self._p = None; self.depth = 0; self.block_text = {}; self._blk = None; self._buf = []
        self.top_order = []; self.top_classes = []; self.words = 0
        self.headings = []; self._h = None; self.quotes = []; self._q = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if self.depth == 0:
            if self.first is None:
                self.first = tag
            self.top_order.append(tag)
            self.top_classes.append((a.get("class") or "").split())
            if tag == "div" and a.get("class"):
                self._blk, self._buf = a["class"], []
        self.tags[tag] += 1
        for k, v in attrs:
            self.attrs[(tag, k)] += 1
            if k == "class":
                for c in (v or "").split():
                    self.classes[c] += 1
        if tag == "img":
            a["_parents"] = list(self.stack)
            self.imgs.append(a)
        if tag == "p":
            self._p = []
        if re.fullmatch(r"h[1-6]", tag):
            self._h = [tag, []]
        if tag == "blockquote":
            self._q = []
        if tag not in VOID:
            self.depth += 1
            self.stack.append(tag)

    def handle_endtag(self, tag):
        if tag not in VOID:
            self.depth = max(0, self.depth - 1)
            if tag in self.stack:
                while self.stack and self.stack.pop() != tag:
                    pass
        if tag == "p" and self._p is not None:
            self.para_words.append(len(" ".join(self._p).split())); self._p = None
        if self._h is not None and tag == self._h[0]:
            self.headings.append((self._h[0], " ".join(" ".join(self._h[1]).split()))); self._h = None
        if tag == "blockquote" and self._q is not None:
            self.quotes.append(len(" ".join(self._q).split())); self._q = None
        if self.depth == 0 and self._blk is not None and tag == "div":
            self.block_text[self._blk] = " ".join(" ".join(self._buf).split()); self._blk = None

    def handle_data(self, d):
        self.words += len(d.split())
        if self._p is not None:
            self._p.append(d)
        if self._blk is not None:
            self._buf.append(d)
        if self._h is not None:
            self._h[1].append(d)
        if self._q is not None:
            self._q.append(d)


def scan(html):
    s = Scan(); s.feed(html); return s


def host(u):
    return urlsplit(u).netloc.lower().removeprefix("www.")


def shopify_host(h):
    return h.endswith("shopify.com") or h.endswith("shopifycdn.com")


def group(check):
    """'image 2 attributes' -> 'image attributes', 'closing block .x' -> 'closing block'."""
    g = re.sub(r"\s\d+\s", " ", check)
    return "closing block" if g.startswith("closing block") else g


def sample_checks(S, D, image_set):
    res = []
    add = lambda l, c, d: res.append((l, c, d))
    n = len(S)
    with_img = [s for s in S if s.imgs]
    lead_rate = sum(1 for s in S if s.first == "figure") / n
    typical_closing = Counter(s.top_order[-1] for s in S if s.top_order).most_common(1)[0][0]
    # 1 lead figure
    if lead_rate >= 0.3:
        if D.first == "figure":
            add("PASS", "lead image", f"the body starts with a figure, like {int(lead_rate*100)}% of the store's articles")
        elif D.imgs:
            add("FAIL", "lead image", f"the store's articles with an image open the body with it ({int(lead_rate*100)}% of samples); this draft has images but does not start with a figure")
        else:
            add("FAIL", "lead image", f"no image in the body; {int(lead_rate*100)}% of the store's articles open with a lead figure. Add the source image or list it as missing input")
    else:
        add("INFO", "lead image", "the store's articles rarely open with a figure; not enforced")
    # 2 image attributes
    if with_img:
        need = [k for k in ("src", "alt", "width", "height", "loading") if sum(1 for s in with_img for i in s.imgs if k in i) / max(1, sum(len(s.imgs) for s in with_img)) >= 0.75]
        for i, img in enumerate(D.imgs, 1):
            miss = [k for k in need if not img.get(k) and not (k == "alt" and "alt" in img)]
            if miss:
                add("FAIL", f"image {i} attributes", "missing " + ", ".join(miss))
            elif img.get("alt", "") == "":
                add("WARN", f"image {i} alt text", "empty alt: the store's migrated articles do this, but a new post should describe the image")
            else:
                add("PASS", f"image {i} attributes", "has " + ", ".join(need))
        hosts = Counter(host(i["src"]) for s in with_img for i in s.imgs if i.get("src"))
        for h in {host(i["src"]) for i in D.imgs if i.get("src")}:
            if h in hosts or shopify_host(h):
                add("PASS", "image host", f"{h} (store hosts: {', '.join(f'{k} x{v}' for k, v in hosts.most_common())})")
            else:
                add("FAIL", "image host", f"{h} is not the store's own CDN: images must be uploaded to the store, not linked from the source site")
        dims = Counter((i.get("width"), i.get("height")) for s in with_img for i in s.imgs)
        if dims:
            add("INFO", "image size attributes", "samples use " + ", ".join(f"{w}x{h} (x{c})" for (w, h), c in dims.most_common(3)) + "; the draft uses the real file size")
        if len(D.imgs) > 1 and max((len(s.imgs) for s in S), default=0) <= 1:
            add("WARN", "number of images", "the store's articles carry one image; this draft has several: check the store's multi-image rule before keeping them")
    # image field
    if image_set == "no" and D.imgs:
        add("WARN", "article image field", "the body has an image but the article's image field is empty (used for blog cards and social previews)")
    elif image_set == "yes":
        add("PASS", "article image field", "set")
    # 3 classes (forbidden tags are checked once, in common_checks)
    sample_classes = set(c for s in S for c in s.classes)
    odd = sorted(c for c in set(D.classes) if c not in sample_classes and not ALLOWED_CLASS.match(c))
    add("FAIL" if odd else "PASS", "classes", ("classes the store's articles never use: " + ", ".join(odd)) if odd else "only classes the store's own articles use")
    # 4 headings
    sh = Counter(t for s in S for t in s.tags if re.fullmatch(r"h[1-6]", t))
    dh = {t: c for t, c in D.tags.items() if re.fullmatch(r"h[1-6]", t)}
    if sh:
        extra = [t for t in dh if t not in sh and t != "h2"]
        add("WARN" if extra else "PASS", "heading levels", f"samples use {dict(sh)}; draft uses {dh or 'none'}" + (f" (new levels: {', '.join(extra)})" if extra else ""))
    else:
        add("INFO", "heading levels", f"the samples have no subheadings; draft uses {dh or 'none'}. The theme styles h2 to h4 compactly")
    # 5 closing block
    for cls in {c for s in S for c in s.block_text if "disclaimer" in c}:
        ref = Counter(s.block_text.get(cls) for s in S if cls in s.block_text).most_common(1)[0][0]
        got = D.block_text.get(cls)
        if got is None:
            add("FAIL", f"closing block .{cls}", "missing")
        elif got != ref:
            add("FAIL", f"closing block .{cls}", "text differs from the store's standard block")
        else:
            add("PASS", f"closing block .{cls}", "identical to the store's standard text")
        if D.top_order and D.top_order[-1] != typical_closing:
            add("FAIL", "closing position", f"the last element should be the {typical_closing} block")
        elif D.top_order:
            add("PASS", "closing position", "the block is last")
    # 6 paragraphs and lists
    mx = max((max(s.para_words) for s in S if s.para_words), default=0)
    if D.para_words and max(D.para_words) > max(150, mx):
        add("WARN", "paragraph length", f"longest paragraph {max(D.para_words)} words (samples up to {mx})")
    sl = sum(1 for s in S if s.tags["ul"] or s.tags["ol"]) / n
    add("INFO", "lists", f"{int(sl*100)}% of samples use lists; the draft has {D.tags['ul'] + D.tags['ol']}")
    return res


def rule_checks(R, D, image_set):
    """Checks from the project's written rules. Returns (results, groups the rules cover)."""
    res, covered = [], set()
    add = lambda l, c, d: res.append((l, c, d))
    lead = R.get("lead")
    if lead and lead != "any":
        covered.add("lead image")
        want = "figure" if lead == "figure" else "p"
        if D.first == want:
            add("PASS", "lead image", f"the body opens with a {'figure' if want == 'figure' else 'paragraph'}, as the project's rules ask")
        else:
            why = " (the template shows the cover image above the body, so the body must not repeat it)" if want == "p" and D.first == "figure" else ""
            add("FAIL", "lead image", f"the project's rules say the body opens with a {'figure' if want == 'figure' else 'paragraph'}; this draft opens with <{D.first}>{why}")
    if R.get("image_field"):
        covered.add("article image field")
        f = R["image_field"]
        if f == "required":
            add({"yes": "PASS", "no": "FAIL", "unknown": "WARN"}[image_set], "article image field",
                {"yes": "set", "no": "required by the project's rules (the template shows it as the cover and on blog cards); set the featured image",
                 "unknown": "required by the project's rules; confirm the featured image is set (--image-set yes)"}[image_set])
        elif f == "none" and image_set == "yes":
            add("WARN", "article image field", "the project's rules say posts carry no featured image")
    bi = R.get("body_images")
    if bi is not None:
        covered |= {"image attributes", "image host", "number of images", "image size attributes", "image alt text"}
        if "max" in bi and len(D.imgs) > bi["max"]:
            add("FAIL", "number of images", f"{len(D.imgs)} images in the body; the project's rules allow {bi['max']}")
        hosts = [h.lower() for h in bi.get("hosts", [])]
        for i, img in enumerate(D.imgs, 1):
            miss = [k for k in bi.get("attrs", []) if not img.get(k) and not (k == "alt" and "alt" in img)]
            if bi.get("wrapper") and bi["wrapper"] not in img["_parents"]:
                miss.append(f"<{bi['wrapper']}> around it")
            add("FAIL" if miss else "PASS", f"image {i} attributes", ("missing " + ", ".join(miss)) if miss else "markup as the rules ask")
            if img.get("alt", "x") == "":
                add("WARN", f"image {i} alt text", "empty alt: describe the image")
            h = host(img.get("src", ""))
            if h and not (shopify_host(h) or h in hosts):
                add("FAIL", f"image {i} host", f"{h} is not the store's own CDN: upload the image to the store's Files")
    if R.get("allowed_tags"):
        covered.add("tags")
        allowed = set(R["allowed_tags"])
        bad = sorted(t for t in D.tags if t not in allowed)
        add("FAIL" if bad else "PASS", "tags", ("tags the project's rules don't allow: " + ", ".join(bad)) if bad else "only the tags the project's rules allow")
    if "allowed_classes" in R:
        covered.add("classes")
        odd = sorted(c for c in set(D.classes) if c not in set(R["allowed_classes"]))
        add("FAIL" if odd else "PASS", "classes", ("classes the project's rules don't allow: " + ", ".join(odd)) if odd else "only the classes the project's rules allow")
    if R.get("heading_levels"):
        covered.add("heading levels")
        dh = sorted({t for t in D.tags if re.fullmatch(r"h[1-6]", t)})
        bad = [t for t in dh if t not in R["heading_levels"]]
        add("FAIL" if bad else "PASS", "heading levels", f"draft uses {dh or 'none'}; the rules allow {R['heading_levels']}" + (f" (not allowed: {', '.join(bad)})" if bad else ""))
    if R.get("heading_max_words"):
        long = [t for _, t in D.headings if len(t.split()) > R["heading_max_words"]]
        if long:
            add("WARN", "heading length", f"{len(long)} heading(s) over {R['heading_max_words']} words: " + "; ".join(f'"{t}"' for t in long[:3]))
    if R.get("max_paragraph_words"):
        covered.add("paragraph length")
        mx = max(D.para_words, default=0)
        add("WARN" if mx > R["max_paragraph_words"] else "PASS", "paragraph length", f"longest paragraph {mx} words (rules: {R['max_paragraph_words']} at most)")
    bq = R.get("blockquote")
    if bq:
        if "max" in bq and len(D.quotes) > bq["max"]:
            add("FAIL", "pull quotes", f"{len(D.quotes)} blockquotes; the rules allow {bq['max']}")
        if bq.get("max_words") and any(w > bq["max_words"] for w in D.quotes):
            add("WARN", "pull quotes", f"a pull quote runs over {bq['max_words']} words")
    cl = R.get("closing")
    if cl and cl.get("class"):
        covered |= {"closing block", "closing position"}
        cls = cl["class"]
        idx = [i for i, cs in enumerate(D.top_classes) if cls in cs]
        if not idx:
            add("FAIL" if cl.get("required") else "INFO", "closing block", f".{cls} " + ("missing (required)" if cl.get("required") else "not used (optional)"))
        else:
            if "max" in cl and len(idx) > cl["max"]:
                add("FAIL", "closing block", f".{cls} used {len(idx)} times; the rules allow {cl['max']}")
            if cl.get("position") == "last" and idx[-1] != len(D.top_order) - 1:
                add("FAIL", "closing position", f".{cls} must be the last element of the body")
            else:
                add("PASS", "closing block", f".{cls} in place")
    if R.get("words"):
        lo, hi = R["words"]
        add("PASS" if lo <= D.words <= hi else "WARN", "length", f"{D.words} words (rules: {lo} to {hi})")
    return res, covered


def common_checks(D):
    res = []
    bad = [t for t in ("h1", "script", "iframe", "style", "form") if D.tags[t]]
    res.append(("FAIL", "forbidden tags", ", ".join(bad)) if bad else ("PASS", "forbidden tags", "no h1, script, iframe, style or form"))
    if any(k == "style" for (_, k) in D.attrs) or any(k.startswith("data-") for (_, k) in D.attrs):
        res.append(("FAIL", "inline style or data attributes", "remove them; the theme styles the article"))
    return res


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--draft", required=True)
    ap.add_argument("--samples", help="the store's newest published articles (JSON)")
    ap.add_argument("--rules", help="the project's written article layout rules (JSON)")
    ap.add_argument("--image-set", choices=["yes", "no", "unknown"], default="unknown", help="is the article's image field set on the draft?")
    ap.add_argument("--json", action="store_true")
    a = ap.parse_args()
    try:
        draft = Path(a.draft).read_text(encoding="utf-8")
        S = []
        if a.samples:
            raw = json.loads(Path(a.samples).read_text(encoding="utf-8"))
            S = [scan(b) for b in ((x if isinstance(x, str) else x.get("body", "")) for x in raw) if b.strip()]
        R = json.loads(Path(a.rules).read_text(encoding="utf-8")) if a.rules else None
    except Exception as e:
        print(f"cannot read input: {e}", file=sys.stderr); return 2
    if len(S) < 2 and not R:
        print("need at least 2 published samples to learn a layout, or the project's rules (--rules)", file=sys.stderr); return 2
    D = scan(draft)
    res = common_checks(D)
    covered = set()
    if R:
        rr, covered = rule_checks(R, D, a.image_set)
        res += rr
    if len(S) >= 2:
        res += [r for r in sample_checks(S, D, a.image_set) if group(r[1]) not in covered]
    basis = " and ".join(x for x in ((f"{len(S)} published articles" if len(S) >= 2 else ""), ("the project's rules" if R else "")) if x)
    out = {"basis": basis, "samples": len(S), "rules": bool(R), "checks": [{"level": l, "check": c, "detail": d} for l, c, d in res],
           "fail": sum(1 for r in res if r[0] == "FAIL"), "warn": sum(1 for r in res if r[0] == "WARN")}
    if a.json:
        print(json.dumps(out, indent=2))
    else:
        print(f"layout check against {basis}")
        if R and len(S) < 2 and a.samples:
            print("  [INFO] samples: fewer than 2 published articles; checked against the project's rules only")
        for l, c, d in res:
            print(f"  [{l}] {c}: {d}")
        print("RESULT:", "FAIL" if out["fail"] else ("PASS with warnings" if out["warn"] else "PASS"))
    return 1 if out["fail"] else 0


if __name__ == "__main__":
    sys.exit(main())
