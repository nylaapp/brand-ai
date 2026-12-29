#!/usr/bin/env python3
"""Facts the Brand AI doors and helpers read from a store's project folder. Read only; standard library only.

    python brand_ai.py status    [--dir DIR] [--json]   what exists: brand files, preview, styling, page reviews, campaigns
    python brand_ai.py preview   [--dir DIR] [--json]   the preview (staging) theme and its link
    python brand_ai.py templates [--dir DIR] [--for "black friday sale"] [--kind campaign] [--json]
                                                        the theme's templates, best match for a request first

DIR is the folder to start from (default: the current folder). Files are found the way the ground rules say: this
folder and up to three levels down (only the folder itself when it is the home folder or above it, as in a chat with
no folder of its own: personal folders are never listed), then ~/ and ~/.claude/, then the central brand directory
($BRAND_AI_HOME/brands/<slug>/, default ~/.brand-ai/brands/<slug>/, following BRAND-HOME.md). Nothing is written.
"""
import argparse
import json
import os
import re
import sys
from datetime import date, datetime
from pathlib import Path

SKIP_DIRS = {".git", "node_modules", "__pycache__", ".venv", "venv", "assets", "locales", "snippets", "sections",
             "blocks", "layout"}
DONE_STATUSES = {"done", "dropped", "rejected", "handed-off", "handed off", "won't do", "wont do", "closed"}
CAMPAIGN_STATUS_ORDER = {"live": 3, "exists": 2, "new": 1}


# ----------------------------------------------------------------------------------------------- reading files

def read(path):
    try:
        return Path(path).read_text(encoding="utf-8-sig", errors="replace")
    except OSError:
        return ""


def front_matter(text):
    """The flat `key: value` lines between the first two --- lines."""
    m = re.match(r"\s*---\s*\n(.*?)\n---\s*(\n|$)", text, re.S)
    out = {}
    if not m:
        return out
    for line in m.group(1).splitlines():
        km = re.match(r"([A-Za-z0-9_\-]+)\s*:\s*(.*)$", line)
        if km and not line.startswith((" ", "\t")):
            value = re.sub(r"\s+#.*$", "", km.group(2)).strip().strip('"').strip("'")
            out[km.group(1)] = value
    return out


def section(text, heading):
    """The body of a `## heading` section, up to the next `## `."""
    m = re.search(r"^##\s+%s\s*$(.*?)(?=^##\s|\Z)" % re.escape(heading), text, re.M | re.S)
    return m.group(1).strip() if m else ""


def mtime(path):
    try:
        return datetime.fromtimestamp(Path(path).stat().st_mtime).date().isoformat()
    except OSError:
        return None


# --------------------------------------------------------------------------------------------- finding files

def holds_home(folder):
    """The home folder, or a folder above it (/Users, C:\\, /): never searched (ground-rules.md section 1c). Listing
    Music or Pictures makes a Mac ask to let Claude into Apple Music or Photos."""
    folder, home = Path(folder).resolve(), Path.home().resolve()
    return folder == home or folder in home.parents or folder.parent == folder


def walk(start, depth=3):
    """Folders from `start` down to `depth` levels, shallowest first, skipping theme and tool folders."""
    start = Path(start)
    if holds_home(start):
        yield start
        return
    level = [start]
    for _ in range(depth + 1):
        nxt = []
        for folder in level:
            yield folder
            try:
                for child in sorted(folder.iterdir()):
                    if child.is_dir() and child.name not in SKIP_DIRS and not child.name.startswith("."):
                        nxt.append(child)
            except OSError:
                continue
        level = nxt


def central_dirs():
    home = Path(os.environ.get("BRAND_AI_HOME", Path.home() / ".brand-ai")) / "brands"
    out = []
    if home.is_dir():
        for slug in sorted(home.iterdir()):
            if not slug.is_dir():
                continue
            pointer = slug / "BRAND-HOME.md"
            target = front_matter(read(pointer)).get("path") if pointer.exists() else None
            if target and Path(target).is_dir():
                out.append(Path(target))
            out.append(slug)
    return out


def find_brand_dir(start):
    """The folder holding BRAND.md, in lookup order; None when there is none."""
    for folder in walk(start):
        if (folder / "BRAND.md").is_file():
            return folder
    for folder in [Path.home(), Path.home() / ".claude"] + central_dirs():
        if (folder / "BRAND.md").is_file():
            return folder
    return None


def find_file(name, places):
    for folder in places:
        if folder and (Path(folder) / name).is_file():
            return Path(folder) / name
    return None


def search_places(start, brand_dir):
    places = [Path(start)]
    if brand_dir:
        places.append(brand_dir)
    places += [f for f in walk(start, 3)]
    seen, out = set(), []
    for p in places:
        key = str(Path(p).resolve()).lower()
        if key not in seen:
            seen.add(key)
            out.append(Path(p))
    return out


def find_theme_folder(start, brand_dir):
    """The local copy of the preview theme: a folder with config/settings_schema.json and templates/."""
    candidates = ([brand_dir] if brand_dir else []) + list(walk(brand_dir or start, 2)) + list(walk(start, 3))
    for folder in candidates:
        if folder and (folder / "templates").is_dir() and (folder / "config" / "settings_schema.json").is_file():
            return folder
    return None


# ------------------------------------------------------------------------------------------------ the facts

def preview_facts(start):
    brand_dir = find_brand_dir(start)
    places = search_places(start, brand_dir)
    target = find_file("THEME-TARGET.md", places)
    if not target:
        return {"found": False}
    fm = front_matter(read(target))
    store = fm.get("store", "")
    theme_id = re.sub(r"\D", "", fm.get("theme_id", ""))
    url = "https://%s/?preview_theme_id=%s" % (store, theme_id) if store and theme_id else None
    return {"found": True, "file": str(target), "store": store, "theme_id": theme_id,
            "theme_name": fm.get("theme_name", ""), "role": fm.get("role", ""),
            "last_checked": fm.get("last_checked", ""), "url": url,
            "github_connected": fm.get("github_connected", "")}


def open_questions(text):
    """Questions (**Q-nn ...**) with no line starting "Answered"; "Partly answered" still counts as open."""
    count = 0
    for block in re.split(r"(?=^\*\*Q-\d+)", text, flags=re.M):
        if re.match(r"\*\*Q-\d+", block) and not re.search(r"^Answered\s", block, re.M | re.I):
            count += 1
    return count


def page_audit_facts(path):
    text = read(path)
    fm = front_matter(text)
    rows = section(text, "4. Recommendations") or section(text, "Recommendations")
    open_rows = 0
    header = None
    for line in rows.splitlines():
        if not line.strip().startswith("|") or re.match(r"^\|\s*-", line.strip()):
            continue
        cells = [c.strip().lower() for c in line.strip().strip("|").split("|")]
        if header is None:
            header = cells
            continue
        status = cells[header.index("status")] if "status" in header and header.index("status") < len(cells) else ""
        if status and status not in DONE_STATUSES:
            open_rows += 1
    pages = fm.get("pages", "").strip("[]")
    return {"file": str(path), "last_audit": fm.get("last_audit", "") or mtime(path),
            "pages": [p.strip() for p in pages.split(",") if p.strip()], "open_fixes": open_rows}


def campaign_facts(path):
    text = read(path)
    heading = re.search(r"^#\s+(.+)$", text, re.M)
    name = heading.group(1).strip() if heading else Path(path).parent.name
    name = re.sub(r":\s*campaign hand-over\s*$", "", name, flags=re.I)
    status_line = re.search(r"^\**Status\b.*$", text, re.M | re.I)
    status = re.search(r"\b(live|exists|new|ended|stopped|draft)\b", status_line.group(0), re.I) if status_line else None
    line = re.search(r"^Campaign:\s*(.+)$", text, re.M)
    dates = re.search(r"(\d{4}-\d{2}-\d{2}).{0,40}?(?:to|-|–)\s*(\d{4}-\d{2}-\d{2})", text)
    return {"slug": Path(path).parent.name, "name": name, "file": str(path),
            "status": status.group(1).lower() if status else "",
            "summary": line.group(1).strip() if line else "",
            "start": dates.group(1) if dates else "", "end": dates.group(2) if dates else ""}


def find_campaigns(start, brand_dir):
    seen, out = set(), []
    for folder in search_places(start, brand_dir):
        for path in sorted(Path(folder).glob("campaigns/*/campaign.md")):
            key = str(path.resolve()).lower()
            if key not in seen:
                seen.add(key)
                out.append(campaign_facts(path))
    return out


def theme_styled(start, brand_dir, target_file):
    evidence = []
    for folder in search_places(start, brand_dir)[:2]:
        evidence += [str(p) for p in sorted(Path(folder).glob("brand-theme-*.md"))]
    if target_file:
        history = section(read(target_file), "History")
        if re.search(r"theme-editor|styles-builder", history, re.I):
            evidence.append(str(target_file) + " (History)")
    return evidence


def status(start):
    brand_dir = find_brand_dir(start)
    places = search_places(start, brand_dir)
    out = {"start": str(Path(start).resolve()), "brand_dir": str(brand_dir) if brand_dir else None}
    brand = {"found": False}
    if brand_dir:
        fm = front_matter(read(brand_dir / "BRAND.md"))
        brand = {"found": True, "file": str(brand_dir / "BRAND.md"), "brand": fm.get("brand", ""),
                 "site": fm.get("site", ""), "store": fm.get("store", ""), "status": fm.get("status", ""),
                 "revision": fm.get("revision", ""),
                 "updated": fm.get("last_updated", "") or fm.get("captured", "") or mtime(brand_dir / "BRAND.md")}
        questions = find_file("BRAND-QUESTIONS.md", [brand_dir]) or find_file("brand-questions.md", [brand_dir])
        brand["open_questions"] = open_questions(read(questions)) if questions else 0
    out["brand"] = brand

    voice_file = find_file("BRAND-VOICE.md", [brand_dir] if brand_dir else [])
    if voice_file:
        rev = front_matter(read(voice_file)).get("revision", "")
        out["voice"] = {"found": True, "revision": rev,
                        "state": "first draft" if rev in ("", "1") else "set"}
    else:
        out["voice"] = {"found": False, "state": "not yet"}

    design = find_file("design.md", [brand_dir]) or find_file("DESIGN.md", [brand_dir]) if brand_dir else None
    out["design"] = {"found": bool(design), "file": str(design) if design else None}
    competitors = find_file("COMPETITORS.md", [brand_dir] if brand_dir else [])
    out["competitors"] = {"found": bool(competitors),
                          "date": (front_matter(read(competitors)).get("researched")
                                   or front_matter(read(competitors)).get("last_updated")
                                   or mtime(competitors)) if competitors else None}

    preview = preview_facts(start)
    out["preview"] = preview
    styled = theme_styled(start, brand_dir, preview.get("file"))
    out["theme_styled"] = {"done": bool(styled), "evidence": styled}

    audit = find_file("PAGE-AUDIT.md", places)
    out["page_reviews"] = page_audit_facts(audit) if audit else {"file": None, "pages": [], "open_fixes": 0}
    out["campaigns"] = find_campaigns(start, brand_dir)
    out["next"] = next_phrase(out)
    return out


def next_phrase(facts):
    brand = facts["brand"]
    if not brand.get("found"):
        return "Set up my brand from <your store address>"
    if not facts["theme_styled"]["done"]:
        return "Make the site match our brand"
    if not facts["page_reviews"].get("file"):
        return "Tighten up the homepage"
    return "Launch a campaign"


# ------------------------------------------------------------------------------------------------- templates

def load_template(path):
    text = read(path)
    text = re.sub(r"^\s*/\*.*?\*/", "", text, flags=re.S)  # the editor's comment header
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return None


def template_kind(name):
    stem = name[:-5] if name.endswith(".json") else name
    base, _, suffix = stem.partition(".")
    if base == "page" and suffix.startswith("campaign"):
        return "campaign"
    return base


WORDS = re.compile(r"[a-z0-9]+")
CAMPAIGN_WORDS = {"sale", "launch", "promo", "promotion", "discount", "seasonal", "holiday", "gift", "gifts",
                  "guide", "black", "friday", "cyber", "monday", "bfcm", "christmas", "valentine", "valentines",
                  "mothers", "fathers", "summer", "spring", "winter", "fall", "new", "drop"}


# Words that say what kind of thing is wanted, not which one: they never count as a match on their own.
NOT_A_MATCH = {"page", "pages", "template", "templates", "layout", "layouts", "landing", "the", "and", "for", "with",
               "new", "make", "create", "build", "our", "your", "this", "that", "product", "products", "collection",
               "collections", "blog", "article", "index", "home", "homepage"}
# Words that mean the same thing for picking a template, by their stem (see stem()).
SAME_AS = {}
for group, members in {
        "appointment": ("appoint", "book", "consult", "visit", "schedul", "reserv"),
        "bridal": ("bridal", "bride", "wedd", "engag", "ceremon", "proposal"),
        "about": ("about", "story", "mission", "founder"),
        "faq": ("faq", "question"),
        "sale": ("sale", "discount", "promo", "promot", "offer", "deal"),
        "contact": ("contact", "enquir", "inquir")}.items():
    for member in members:
        SAME_AS[member] = group


def stem(word):
    """A rough stem, the same on both sides: appointments/appointment -> appoint, booking/book -> book."""
    for suffix in ("ations", "ation", "ments", "ment", "ings", "ing", "ies", "es", "s"):
        if word.endswith(suffix) and len(word) - len(suffix) >= 4:
            word = word[:-len(suffix)]
            break
    for prefix, group in SAME_AS.items():
        if word.startswith(prefix):
            return group
    return word


def words(text):
    return {w for w in WORDS.findall(text.lower()) if len(w) > 2 or w.isdigit()}


def match_words(text):
    """The words that can make a match: no kind words, stemmed, synonyms folded together."""
    return {stem(w) for w in words(text) if w not in NOT_A_MATCH}


def templates(start, request="", kind=None):
    brand_dir = find_brand_dir(start)
    theme = find_theme_folder(start, brand_dir)
    if not theme:
        return {"theme_folder": None, "templates": [],
                "note": "No local copy of the preview theme was found, so the library can't be read here."}
    campaigns = {c["slug"]: c for c in find_campaigns(start, brand_dir)}
    asked_raw = words(request)
    asked = match_words(request)
    rows = []
    for path in sorted((theme / "templates").glob("*.json")):
        data = load_template(path)
        tkind = template_kind(path.name)
        if kind and tkind != kind:
            continue
        sections = len((data or {}).get("order") or (data or {}).get("sections") or [])
        slug = path.stem.split("campaign-", 1)[1] if tkind == "campaign" else None
        record = campaigns.get(slug) if slug else None
        text = path.stem.replace("-", " ").replace(".", " ")
        if record:
            text += " " + record["name"] + " " + record["summary"]
        named = match_words(text)
        overlap = sorted(asked & named)
        score = len(overlap) * 10
        if overlap:
            score -= len(named - asked)  # a closer name wins a tie: "book-an-appointment" over "appointment-faq-old"
        if asked_raw & CAMPAIGN_WORDS and tkind == "campaign":
            score += 5
        if record:
            score += CAMPAIGN_STATUS_ORDER.get(record["status"], 0)
        rows.append({"file": "templates/" + path.name, "kind": tkind, "sections": sections,
                     "readable": data is not None, "modified": mtime(path),
                     "campaign": record["name"] if record else None,
                     "campaign_status": record["status"] if record else None,
                     "matches": overlap, "score": score})
    rows.sort(key=lambda r: (-r["score"], r["modified"] and -int(r["modified"].replace("-", "")) or 0, r["file"]))
    best = None
    if asked and rows and rows[0]["matches"] and rows[0]["readable"]:
        best = rows[0]["file"]
    return {"theme_folder": str(theme), "request": request, "best": best, "templates": rows}


# ---------------------------------------------------------------------------------------------------- output

def print_status(f):
    b = f["brand"]
    print("Brand file: " + ("revision %s, %s, %s%s" % (b["revision"] or "?", b["status"] or "no status", b["updated"],
                                                       ", %d open questions" % b["open_questions"]
                                                       if b.get("open_questions") else "")
                            if b.get("found") else "not yet"))
    print("Brand voice: " + f["voice"]["state"])
    print("Design guide: " + ("yes" if f["design"]["found"] else "not yet"))
    print("Competitor research: " + (f["competitors"]["date"] or "yes" if f["competitors"]["found"] else "not yet"))
    p = f["preview"]
    print("Preview: " + ("%s (%s) %s" % (p["theme_name"], p["theme_id"], p["url"] or "") if p.get("found")
                         else "none yet"))
    print("Site styled to the brand: " + ("done" if f["theme_styled"]["done"] else "not yet"))
    r = f["page_reviews"]
    print("Page reviews: " + ("%s on %s, %d open fixes" % (", ".join(r["pages"]) or "pages", r["last_audit"],
                                                          r["open_fixes"]) if r.get("file") else "none yet"))
    if f["campaigns"]:
        for c in f["campaigns"]:
            print("Campaign: %s (%s)%s" % (c["name"], c["status"] or "no status",
                                          " " + c["start"] + " to " + c["end"] if c["start"] else ""))
    else:
        print("Campaigns: none yet")
    print('Next, type: "%s"' % f["next"])


def print_templates(t):
    if not t["theme_folder"]:
        print(t["note"])
        return
    print("Theme folder: " + t["theme_folder"])
    if t["request"]:
        print("Best match for %r: %s" % (t["request"], t["best"] or "none"))
    for r in t["templates"]:
        extra = ", campaign: %s (%s)" % (r["campaign"], r["campaign_status"] or "no status") if r["campaign"] else ""
        print("- %s  [%s, %d sections, %s%s]%s" % (r["file"], r["kind"], r["sections"], r["modified"], extra,
                                                  "  unreadable" if not r["readable"] else ""))


def main():
    ap = argparse.ArgumentParser(description="Read-only facts for the Brand AI doors and helpers.")
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name in ("status", "preview", "templates"):
        p = sub.add_parser(name)
        p.add_argument("--dir", default=".", help="folder to start from (default: current folder)")
        p.add_argument("--json", action="store_true")
        if name == "templates":
            p.add_argument("--for", dest="request", default="", help="what the template is for, in plain words")
            p.add_argument("--kind", help="campaign, page, product, collection, index ...")
    args = ap.parse_args()
    start = Path(args.dir)
    if not start.is_dir():
        sys.exit("Not a folder: %s" % start)
    if args.cmd == "status":
        facts = status(start)
        print(json.dumps(facts, indent=2)) if args.json else print_status(facts)
    elif args.cmd == "preview":
        facts = preview_facts(start)
        if args.json:
            print(json.dumps(facts, indent=2))
        elif facts["found"] and facts["url"]:
            print("Preview of %s: %s" % (facts["theme_name"], facts["url"]))
        else:
            print("No preview theme recorded yet (no THEME-TARGET.md found).")
    else:
        facts = templates(start, args.request, args.kind)
        print(json.dumps(facts, indent=2)) if args.json else print_templates(facts)


if __name__ == "__main__":
    main()
