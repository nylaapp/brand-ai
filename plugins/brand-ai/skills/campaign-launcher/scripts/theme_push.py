#!/usr/bin/env python3
"""Change theme files safely with the Shopify CLI: save a copy first, send only the named files, never to the live
theme, prove what landed, and undo exactly. Standard library only. Every skill that changes theme files on the CLI
route uses it (theme-target.md section 5); the connector route has its own guards (connector-route.md).

    python theme_push.py role    --store STORE --theme ID
    python theme_push.py save    --store STORE --theme ID --copy CHANGE --only FILE [--only FILE ...]
    python theme_push.py push    --store STORE --theme ID --copy CHANGE --from THEME --only FILE ... [--delete FILE ...]
    python theme_push.py restore --store STORE --theme ID --copy CHANGE --from THEME [--to before|change]
    python theme_push.py add-layout-live --store STORE --theme LIVE_ID --staging STAGING_ID --copy CHANGE --from THEME
                                         --layout templates/page.<name>.json --approved "<who, when>"

STORE  the store's myshopify domain, e.g. example.myshopify.com.
ID     the theme's id, always given: the helper never picks a theme.
CHANGE the change's own folder, one per change: theme-changes/<YYYY-MM-DD>-<what>/ next to THEME-TARGET.md.
         before/      each file as it was on the theme before the change (new files are only listed in record.json)
         after/       each file as this change last left it on the theme
         record.json  the store, the theme, every file, and every push and undo
THEME  the local working copy of the theme (a full pull), which the files are sent from.
FILE   a theme path such as templates/page.about.json, named exactly (no wildcards).

What it enforces, whatever the caller asks:
- The theme is named by id, and its role is read from the store before reading and again right before writing. A
  live theme, or an id the store doesn't have, is refused. No option allows writing to the live theme.
- A file is saved before it is first sent, and a saved copy is never overwritten.
- Before writing, each file on the theme must be exactly what the helper last saw or left there. If someone edited
  it since, nothing is written.
- Only the named files are sent (one --only each, with --nodelete). A file is deleted only when named with --delete,
  or on undo when the change created it.
- After writing, the files are pulled into a new folder and compared with what was sent. Any difference is a failure.

restore --to before undoes the change; restore --to change puts it back ("Put it back the way you had it").
Both write the files into THEME first, so the working copy matches the theme.
--overwrite-edits (push and restore) writes even over edits made on the theme since: only after the person, told
which files changed, said in this chat to overwrite them. The record names the files.

add-layout-live is the one write to the live theme (theme-target.md section 7b): a NEW page layout the person approved
on the preview, which customers can't see until a page uses it. It refuses unless the layout is an alternate
template (templates/<page|product|collection|blog|article>.<name>.json), is not on the live theme yet, is on the
staging theme exactly as in THEME, and everything it uses (sections, blocks, snippets, assets, colour schemes) is the
same on live as on staging. It sends that one file and nothing else, then pulls it back from live.

push and add-layout-live also print the hidden sections and blocks in a layout they send, and buttons styled as text
links, so each can be confirmed as intended.

Exit codes: 0 done; 2 could not run (bad input, CLI error, the pull wrote nothing); 3 refused (live or unknown theme,
or the wrong store or theme for this change); 4 stopped (the files on the theme changed since the helper last saw
them); 5 the read-back does not match what was sent.
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
from datetime import datetime
from pathlib import Path, PurePosixPath

WRITABLE_ROLES = {"unpublished", "development"}
LIVE_ROLES = {"live", "main"}
THEME_FOLDERS = {"assets", "blocks", "config", "layout", "locales", "sections", "snippets", "templates"}
CANARY = "layout/theme.liquid"  # every theme has it: if a pull didn't write it, the pull wrote nothing
NEVER = {"--allow-live", "-a", "--live", "-l", "--publish", "--force", "-f"}
OK, ERROR, REFUSED, DRIFT, MISMATCH = 0, 2, 3, 4, 5
LAYOUT_RE = re.compile(r"^templates/(page|product|collection|blog|article)\.[a-z0-9][a-z0-9_-]*\.json$")
REFS = [  # what a Liquid file uses: (pattern, the theme file it names)
    (re.compile(r"""(?:render|include)\s+['"]([\w-]+)['"]"""), "snippets/%s.liquid"),
    (re.compile(r"""\{%-?\s*section\s+['"]([\w-]+)['"]"""), "sections/%s.liquid"),
    (re.compile(r"""\{%-?\s*sections\s+['"]([\w-]+)['"]"""), "sections/%s.json"),
    (re.compile(r"""content_for\s+['"]block['"]\s*,\s*type:\s*['"]([\w-]+)['"]"""), "blocks/%s.liquid"),
    (re.compile(r"""['"]([\w.-]+\.(?:css|js|svg|png|jpe?g|gif|webp|woff2?))['"]\s*\|\s*asset_url"""), "assets/%s"),
]


class Stop(Exception):
    def __init__(self, code, message, details=()):
        super().__init__(message)
        self.code = code
        self.details = list(details)


# ------------------------------------------------------------------------------------------------- the Shopify CLI

def cli_command():
    override = os.environ.get("BRAND_AI_SHOPIFY_CLI")  # tests point this at a fake CLI
    if override:
        return [sys.executable, override] if override.endswith(".py") else [override]
    found = shutil.which("shopify")
    if not found:
        raise Stop(ERROR, "The Shopify CLI isn't installed or isn't on the PATH, so nothing was read or changed.")
    return [found]


def run_cli(args, timeout=900, live_layout=None):
    banned = NEVER & set(args)
    if (live_layout and banned == {"--allow-live"} and LAYOUT_RE.match(live_layout) and args[:2] == ["theme", "push"]
            and args.count("--only") == 1 and args[args.index("--only") + 1] == live_layout and "--nodelete" in args):
        banned = set()  # the one live write: a single new layout, never deleting (add-layout-live)
    if banned:
        raise Stop(ERROR, "Refusing a CLI flag this helper never uses: %s" % ", ".join(sorted(banned)))
    try:
        proc = subprocess.run(cli_command() + args, stdin=subprocess.DEVNULL, capture_output=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        raise Stop(ERROR, "The Shopify CLI didn't finish within %d seconds (%s)." % (timeout, " ".join(args[:2])))
    return proc.returncode, proc.stdout.decode("utf-8", "replace"), proc.stderr.decode("utf-8", "replace")


def last_words(*texts):
    lines = [l.strip(" │╭╮╰╯─") for t in texts for l in (t or "").splitlines()]
    lines = [l for l in lines if l]
    return " ".join(lines[-3:])[:400] or "no message"


def parse_json(text):
    try:
        return json.loads(text)
    except ValueError:
        pass
    m = re.search(r"^\s*[\[{]", text, re.M)  # the CLI can print a notice before the JSON
    if m:
        try:
            return json.loads(text[m.start():])
        except ValueError:
            pass
    raise Stop(ERROR, "Couldn't read the theme list from the Shopify CLI: %s" % last_words(text))


def norm_store(store):
    s = store.strip().lower()
    for prefix in ("https://", "http://"):
        if s.startswith(prefix):
            s = s[len(prefix):]
    return s.rstrip("/")


def theme_list(store):
    code, out, err = run_cli(["theme", "list", "--store", store, "--json"])
    if code != 0:
        raise Stop(ERROR, "Couldn't list the themes on %s: %s" % (store, last_words(err, out)))
    data = parse_json(out)
    if isinstance(data, dict):
        data = data.get("themes", [])
    return [{"id": str(t.get("id")), "name": t.get("name", ""), "role": str(t.get("role", "")).lower()} for t in data]


def check_role(store, theme_id, write=True):
    themes = theme_list(store)
    live = next((t for t in themes if t["role"] in LIVE_ROLES), None)
    target = next((t for t in themes if t["id"] == str(theme_id)), None)
    if target is None:
        raise Stop(REFUSED, "There's no theme with id %s on %s. Nothing was changed." % (theme_id, store))
    if write and target["role"] not in WRITABLE_ROLES:
        what = "the LIVE theme" if target["role"] in LIVE_ROLES else "a %s theme" % target["role"]
        raise Stop(REFUSED, "%s (%s) is %s, so I won't write to it. Nothing was changed. Settle a staging theme "
                            "first (theme-target.md section 3)." % (target["name"], target["id"], what))
    return target, live


def fs(path):
    """The path as Python opens it. On Windows, the long-path form: the change folder's work folders nest deep, and
    with a long brand folder path a file passes 260 characters. The Shopify CLI writes it there; Python can't open it
    without this (seen 2026-12-16: a fresh pull read as "missing", reported as an edit made in the admin)."""
    if os.name != "nt":
        return Path(path)
    p = str(path)
    if p.startswith("\\\\?\\"):
        return Path(p)
    p = os.path.abspath(p)
    return Path("\\\\?\\UNC\\" + p[2:] if p.startswith("\\\\") else "\\\\?\\" + p)


def pull(store, theme_id, files, dest):
    fs(dest).mkdir(parents=True)
    args = ["theme", "pull", "--store", store, "--theme", str(theme_id), "--path", str(dest), "--nodelete"]
    for f in sorted(set(files) | {CANARY}):
        args += ["--only", f]
    code, out, err = run_cli(args)
    if code != 0:
        raise Stop(ERROR, "Reading files from theme %s failed: %s" % (theme_id, last_words(err, out)))
    if not fs(dest / CANARY).is_file():
        raise Stop(ERROR, "The pull from theme %s reported no error but wrote nothing (%s is missing), so nothing "
                          "could be compared. Nothing was changed." % (theme_id, CANARY))
    return {f: fs(dest / f).read_bytes() if fs(dest / f).is_file() else None for f in files}


def send(store, theme_id, src, files, delete=False):
    """One push of exactly these files. delete=True sends files absent from src, which deletes them on the theme."""
    args = ["theme", "push", "--store", store, "--theme", str(theme_id), "--path", str(src)]
    for f in files:
        args += ["--only", f]
    if not delete:
        args.append("--nodelete")
    code, out, err = run_cli(args)
    return code == 0, last_words(err, out)


# ------------------------------------------------------------------------------------------------- files and record

def theme_path(name):
    p = name.replace("\\", "/").strip()
    p = p[2:] if p.startswith("./") else p
    pp = PurePosixPath(p)
    if (not p or pp.is_absolute() or ".." in pp.parts or len(pp.parts) < 2 or pp.parts[0] not in THEME_FOLDERS
            or re.search(r"[*?\[\]{}]", p)):
        raise Stop(ERROR, "Not a theme file path: %r. Name each file exactly, like templates/page.about.json." % name)
    return str(pp)


def md5(data):
    return None if data is None else hashlib.md5(data).hexdigest()


def read_json(data):
    """A theme JSON file's content (bytes), without Shopify's header comment; None if it isn't JSON."""
    if data is None:
        return None
    text = data.decode("utf-8-sig", "replace").strip()
    if text.startswith("/*") and "*/" in text:
        text = text[text.find("*/") + 2:]
    try:
        return json.loads(text)
    except ValueError:
        return None


def shopify_form(data):
    """A layout or section group as Shopify saves it: every section and block gets "settings": {} if it had none,
    and "disabled": false is dropped (seen on a real theme, 2026-12-14). Nothing else is filled in or dropped."""
    def section_or_block(node):
        node = dict(node)
        node.setdefault("settings", {})
        if node.get("disabled") is False:
            del node["disabled"]
        if isinstance(node.get("blocks"), dict):
            node["blocks"] = {k: section_or_block(v) if isinstance(v, dict) else v for k, v in node["blocks"].items()}
        return node
    if not isinstance(data, dict) or not isinstance(data.get("sections"), dict):
        return data
    data = dict(data)
    data["sections"] = {k: section_or_block(v) if isinstance(v, dict) else v for k, v in data["sections"].items()}
    return data


def same_content(a, b, name):
    """(same, note). JSON files that differ only in formatting, Shopify's header comment or the defaults Shopify
    fills in when it saves a layout count as the same."""
    if a == b:
        return True, ""
    if name.endswith(".json"):
        pa, pb = read_json(a), read_json(b)
        if pa is not None and pa == pb:
            return True, "same content, formatted differently by Shopify"
        if pa is not None and pb is not None and shopify_form(pa) == shopify_form(pb):
            return True, "same content, with the empty defaults Shopify adds"
    return False, ""


# ------------------------------------------------------------------------------------------------- layouts

WORDY = ("text", "heading", "title", "label", "caption", "content", "subheading", "description", "quote")


def first_words(settings):
    """The words a section or block shows, to name it: a heading, text or label first, never a layout value
    such as "column" or a Liquid placeholder."""
    def words(value):
        if not isinstance(value, str) or value.startswith(("shopify://", "#")) or "{{" in value or "{%" in value:
            return ""
        text = " ".join(re.sub(r"<[^>]+>", " ", value).split())
        return text if re.search(r"[A-Za-z]{3}", text) else ""
    def wordy(key):  # judged by the key's last part: "button_label" is words, "content_direction" isn't
        return key.replace("-", "_").split("_")[-1] in WORDY
    items = sorted((settings or {}).items(), key=lambda kv: not wordy(kv[0]))
    for key, value in items:
        text = words(value)
        if text and (wordy(key) or " " in text):
            return " \"%s\"" % text[:50]
    return ""


def layout_checks(name, data):
    """Hidden sections and blocks, and buttons styled as text links: things a copied layout carries unnoticed."""
    if not isinstance(data, dict):
        return []
    notes, sections = [], data.get("sections") or {}

    def blocks(section_id, holder):
        for block_id, b in ((holder or {}).get("blocks") or {}).items():
            if not isinstance(b, dict):
                continue
            kind = b.get("type", "")
            if b.get("disabled"):
                notes.append("%s: block %s (%s) in section %s is hidden%s" % (name, block_id, kind, section_id,
                                                                             first_words(b.get("settings"))))
            styles = [v for k, v in (b.get("settings") or {}).items() if "style" in k and v == "link"]
            if "button" in kind and styles:
                notes.append("%s: button %s in section %s shows as a text link, not a button%s"
                             % (name, block_id, section_id, first_words(b.get("settings"))))
            blocks(section_id, b)

    for section_id, s in sections.items():
        if not isinstance(s, dict):
            continue
        if s.get("disabled"):
            notes.append("%s: section %s (%s) is hidden%s" % (name, section_id, s.get("type"),
                                                             first_words(s.get("settings"))))
        blocks(section_id, s)
    return notes


def layout_uses(src, data):
    """Every theme file a layout needs: its sections and theme blocks, then what those render, recursively."""
    kinds = {"sections": set(), "blocks": set()}

    def walk(holder):
        for b in ((holder or {}).get("blocks") or {}).values():
            if isinstance(b, dict) and b.get("type") and not b["type"].startswith("@"):
                kinds["blocks"].add(b["type"])
                walk(b)

    for s in (data.get("sections") or {}).values():
        if isinstance(s, dict) and s.get("type"):
            kinds["sections"].add(s["type"])
            walk(s)
    need = {"sections/%s.liquid" % k for k in kinds["sections"]}
    need |= {"blocks/%s.liquid" % k for k in kinds["blocks"] if (src / "blocks" / ("%s.liquid" % k)).is_file()}
    if isinstance(data.get("layout"), str):
        need.add("layout/%s.liquid" % data["layout"])
    todo = sorted(need)
    while todo:
        path = src / todo.pop()
        if path.suffix != ".liquid" or not path.is_file():
            continue
        text = path.read_text("utf-8", "replace")
        for pattern, template in REFS:
            for found in pattern.findall(text):
                dep = template % found
                if dep not in need:
                    need.add(dep)
                    todo.append(dep)
    return sorted(need)


def color_schemes(data):
    """Colour scheme ids a layout's settings name (scheme-1, scheme-5 ...)."""
    found = set()

    def walk(value):
        if isinstance(value, dict):
            for v in value.values():
                walk(v)
        elif isinstance(value, list):
            for v in value:
                walk(v)
        elif isinstance(value, str) and re.match(r"^scheme-[\w-]+$", value):
            found.add(value)
    walk(data)
    return found


def schemes_in(settings_data):
    current = (settings_data or {}).get("current")
    return (current.get("color_schemes") or {}) if isinstance(current, dict) else {}


def now():
    return datetime.now().isoformat(timespec="seconds")


def load_record(change):
    p = change / "record.json"
    return json.loads(fs(p).read_text("utf-8")) if fs(p).is_file() else None


def save_record(change, rec):
    fs(change).mkdir(parents=True, exist_ok=True)
    fs(change / "record.json").write_text(json.dumps(rec, indent=2) + "\n", encoding="utf-8")


def scratch(change, action):
    base = change / ".work" / ("%s-%s" % (action, datetime.now().strftime("%Y%m%d-%H%M%S-%f")))
    fs(base).mkdir(parents=True)
    return base


def put_file(root, name, data):
    path = fs(root / name)
    if data is None:
        if path.exists():
            path.unlink()
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)


def record_for(change, store, theme_id):
    rec = load_record(change)
    if rec is None:
        raise Stop(ERROR, "No saved copy in %s. Run save first, so the change can be undone." % change)
    if rec["store"] != store or rec["theme"]["id"] != str(theme_id):
        raise Stop(REFUSED, "This change was saved from theme %s on %s, not theme %s on %s. Nothing was changed."
                   % (rec["theme"]["id"], rec["store"], theme_id, store))
    return rec


def check_theme_folder(src):
    if not (src / CANARY).is_file():
        raise Stop(ERROR, "%s isn't a theme working copy (%s is missing). Pull the theme first." % (src, CANARY))


def drift(rec, current, files):
    """Files whose content on the theme is not what the helper last saw or left there."""
    return [f for f in files if md5(current[f]) != rec["files"][f]["on_theme"]]


# ------------------------------------------------------------------------------------------------- commands

def cmd_role(a):
    target, live = check_role(norm_store(a.store), a.theme, write=False)
    writable = target["role"] in WRITABLE_ROLES
    lines = ["Theme %s (%s) is %s." % (target["name"], target["id"], target["role"]),
             "Live theme: %s (%s)." % (live["name"], live["id"]) if live else "No live theme found.",
             "Writable: yes." if writable else "Writable: NO. Never write to it."]
    return (OK if writable else REFUSED), {"theme": target, "live": live, "writable": writable}, lines


def cmd_save(a):
    store, change = norm_store(a.store), Path(a.copy)
    files = list(dict.fromkeys(theme_path(f) for f in a.only))
    rec = load_record(change)
    if rec and (rec["store"] != store or rec["theme"]["id"] != str(a.theme)):
        raise Stop(ERROR, "%s already holds a saved copy from theme %s on %s. Use a new folder for this change."
                   % (change, rec["theme"]["id"], rec["store"]))
    target, live = check_role(store, a.theme, write=False)
    new = [f for f in files if not rec or f not in rec["files"]]
    kept = [f for f in files if rec and f in rec["files"]]
    lines = []
    if new:
        work = scratch(change, "save")
        got = pull(store, a.theme, new, work / "theme")
        rec = rec or {"schema": 1, "store": store, "created": now(), "events": [], "files": {},
                      "theme": {"id": target["id"], "name": target["name"], "role_when_saved": target["role"]}}
        for f in new:
            put_file(change / "before", f, got[f])
            rec["files"][f] = {"existed_before": got[f] is not None, "md5_before": md5(got[f]),
                               "on_theme": md5(got[f]), "md5_change": None, "pushed": False}
            lines.append("Saved %s" % f if got[f] is not None else "Saved %s (new: not on the theme yet)" % f)
        rec["events"].append({"at": now(), "action": "save", "files": new})
        save_record(change, rec)
        shutil.rmtree(work, ignore_errors=True)
    lines += ["Already saved, kept as it was: %s" % f for f in kept]
    lines.insert(0, "Saved copy from %s (%s, %s) in %s:" % (target["name"], target["id"], target["role"], change))
    return OK, {"saved": new, "kept": kept, "theme": target, "live": live}, lines


def preflight(store, rec, change, files, action, overwrite):
    """Role check, then the drift check. Nothing is written here."""
    target, _ = check_role(store, rec["theme"]["id"])
    work = scratch(change, action)
    current = pull(store, rec["theme"]["id"], files, work / "theme-before-writing")
    changed = drift(rec, current, files)
    if changed and not overwrite:
        how = ["%s (%s)" % (f, "no longer on the theme" if current[f] is None
                            else "added on the theme" if rec["files"][f]["on_theme"] is None else "changed")
               for f in changed]
        raise Stop(DRIFT, "These files on %s (%s) changed since I last saw them, probably in the admin, so I wrote "
                          "nothing. Writing now would erase those changes. Their current versions are in %s:"
                   % (target["name"], target["id"], work / "theme-before-writing"), how)
    return work, changed


def deliver(store, rec, src, uploads, deletes, action, work, overwritten):
    """Role check again, right before writing; send; pull back into a new folder; compare; record."""
    theme_id = rec["theme"]["id"]
    target, live = check_role(store, theme_id)
    files = uploads + deletes
    sent = {f: fs(src / f).read_bytes() for f in uploads}
    failures = []
    if uploads:
        ok, msg = send(store, theme_id, src, uploads)
        if not ok:
            failures.append("Sending the files failed: %s" % msg)
    if deletes and not failures:
        ok, msg = send(store, theme_id, src, deletes, delete=True)
        if not ok:
            failures.append("Deleting the files failed: %s" % msg)
    back = pull(store, theme_id, files, work / "read-back")
    problems, notes = list(failures), []
    for f in uploads:
        if back[f] is None:
            problems.append("%s: not on the theme after sending" % f)
            continue
        same, note = same_content(sent[f], back[f], f)
        if not same:
            problems.append("%s: on the theme, but different from what was sent" % f)
        elif note:
            notes.append("%s: %s" % (f, note))
    problems += ["%s: still on the theme" % f for f in deletes if back[f] is not None]
    for f in files:  # what the theme holds now, whatever happened, so the next drift check is right
        rec["files"][f]["on_theme"] = md5(back[f])
    rec["events"].append({"at": now(), "action": action, "theme": theme_id, "sent": uploads, "deleted": deletes,
                          "overwrote_edits_in": overwritten, "result": "differences" if problems else "identical",
                          "problems": problems})
    if not problems:
        shutil.rmtree(work, ignore_errors=True)
    live_words = "%s (%s)" % (live["name"], live["id"]) if live else "none found"
    lines = ["Theme %s (%s, %s). Live theme %s: not touched." % (target["name"], target["id"], target["role"],
                                                                 live_words)]
    lines += ["Sent: %s" % f for f in uploads] + ["Deleted: %s" % f for f in deletes]
    lines += ["Overwrote edits made since: %s" % f for f in overwritten] + ["Note: %s" % n for n in notes]
    result = {"theme": target, "live": live, "sent": uploads, "deleted": deletes, "notes": notes,
              "overwrote_edits_in": overwritten, "problems": problems, "cli_failed": bool(failures),
              "read_back": str(work / "read-back") if problems else None}
    return sent, result, lines, problems


def cmd_push(a):
    store, change, src = norm_store(a.store), Path(a.copy), Path(getattr(a, "from"))
    uploads = list(dict.fromkeys(theme_path(f) for f in a.only or []))
    deletes = list(dict.fromkeys(theme_path(f) for f in a.delete or []))
    if not uploads and not deletes:
        raise Stop(ERROR, "Name the files to send with --only (or to delete with --delete).")
    if set(uploads) & set(deletes):
        raise Stop(ERROR, "A file can't be both sent and deleted: %s" % ", ".join(sorted(set(uploads) & set(deletes))))
    rec = record_for(change, store, a.theme)
    check_theme_folder(src)
    unsaved = [f for f in uploads + deletes if f not in rec["files"]]
    if unsaved:
        raise Stop(ERROR, "Save these first (save --only ...), so they can be undone:", unsaved)
    missing = [f for f in uploads if not fs(src / f).is_file()]
    if missing:
        raise Stop(ERROR, "Not in %s, so they can't be sent:" % src, missing)
    present = [f for f in deletes if fs(src / f).exists()]
    if present:
        raise Stop(ERROR, "Named to delete but still in %s. Remove them from the working copy first:" % src, present)
    work, overwritten = preflight(store, rec, change, uploads + deletes, "push", a.overwrite_edits)
    sent, result, lines, problems = deliver(store, rec, src, uploads, deletes, "push", work, overwritten)
    for f in uploads + deletes:  # the change as sent: what "put it back" restores
        put_file(change / "after", f, sent.get(f))
        # As the theme holds it when it arrived intact (Shopify may fill in defaults), so "put back" knows it's there.
        rec["files"][f]["md5_change"] = rec["files"][f]["on_theme"] if not problems else md5(sent.get(f))
        rec["files"][f]["pushed"] = True
    save_record(change, rec)
    if problems:
        raise Stop(ERROR if result["cli_failed"] else MISMATCH, "The theme doesn't hold what was sent. What it holds "
                   "now was pulled into %s and is recorded, so the next run starts from it:" % result["read_back"],
                   problems)
    checks = [c for f in uploads if f.startswith("templates/") and f.endswith(".json")
              for c in layout_checks(f, read_json(sent[f]))]
    result["checks"] = checks
    lines += ["Check (on purpose?): %s" % c for c in checks]
    lines.append("Pulled back into a new folder and compared: identical. Saved copy and record: %s" % change)
    return OK, result, lines


def cmd_restore(a):
    store, change, src = norm_store(a.store), Path(a.copy), Path(getattr(a, "from"))
    rec = record_for(change, store, a.theme)
    check_theme_folder(src)
    to_before = a.to == "before"
    word = "undo" if to_before else "put back"
    files = [f for f, i in rec["files"].items() if i["pushed"]]
    if not files:
        return OK, {"sent": [], "deleted": []}, ["Nothing to %s: this change never sent a file." % word]
    folder = change / ("before" if to_before else "after")
    goal = {f: rec["files"][f]["md5_before" if to_before else "md5_change"] for f in files}
    todo = [f for f in files if rec["files"][f]["on_theme"] != goal[f]]
    if not todo:
        return OK, {"sent": [], "deleted": []}, ["Nothing to %s: the theme already has that version." % word]
    lost = [f for f in todo if goal[f] is not None and not fs(folder / f).is_file()]
    if lost:
        raise Stop(ERROR, "The saved copies needed are missing from %s, so I can't %s exactly:" % (folder, word), lost)
    action = "undo" if to_before else "put-back"
    work, overwritten = preflight(store, rec, change, todo, action, a.overwrite_edits)
    for f in todo:  # the working copy first, so it matches the theme afterwards
        put_file(src, f, fs(folder / f).read_bytes() if goal[f] is not None else None)
    uploads = [f for f in todo if goal[f] is not None]
    deletes = [f for f in todo if goal[f] is None]
    _, result, lines, problems = deliver(store, rec, src, uploads, deletes, action, work, overwritten)
    save_record(change, rec)
    if problems:
        raise Stop(ERROR if result["cli_failed"] else MISMATCH, "The theme doesn't hold the %s version. What it "
                   "holds now was pulled into %s and is recorded:" % ("saved" if to_before else "changed",
                                                                    result["read_back"]), problems)
    lines.append("Pulled back and compared with the %s: identical." %
                 ("saved copy from before the change" if to_before else "change as it was sent"))
    return OK, result, lines


def live_and_staging(store, live_id, staging_id):
    themes = theme_list(store)
    live = next((t for t in themes if t["id"] == str(live_id)), None)
    staging = next((t for t in themes if t["id"] == str(staging_id)), None)
    if live is None or live["role"] not in LIVE_ROLES:
        raise Stop(REFUSED, "Theme %s isn't the live theme on %s now. Nothing was changed." % (live_id, store))
    if staging is None or staging["role"] not in WRITABLE_ROLES:
        raise Stop(REFUSED, "Theme %s isn't an unpublished staging theme on %s now. Nothing was changed."
                   % (staging_id, store))
    return live, staging


def cmd_add_layout_live(a):
    store, change, src = norm_store(a.store), Path(a.copy), Path(getattr(a, "from"))
    layout = theme_path(a.layout)
    if not LAYOUT_RE.match(layout):
        raise Stop(REFUSED, "Only a new page layout can be added to the live theme this way "
                            "(templates/<page|product|collection|blog|article>.<name>.json); %s isn't one. Nothing "
                            "was changed." % layout)
    if not a.approved.strip():
        raise Stop(ERROR, "Say who approved the preview, and when (--approved).")
    if load_record(change):
        raise Stop(ERROR, "%s already holds a change. Use a new folder to add the layout to live." % change)
    check_theme_folder(src)
    if not fs(src / layout).is_file():
        raise Stop(ERROR, "%s isn't in %s." % (layout, src))
    sent = fs(src / layout).read_bytes()
    data = read_json(sent)
    if not isinstance(data, dict):
        raise Stop(ERROR, "%s isn't a JSON layout." % layout)
    live, staging = live_and_staging(store, a.theme, a.staging)
    uses = layout_uses(src, data)
    locales = sorted(str(p.relative_to(src)).replace("\\", "/") for p in (src / "locales").glob("*.default*.json"))
    files = [layout] + uses + ["config/settings_data.json"] + locales
    work = scratch(change, "add-layout-live")
    on_staging = pull(store, staging["id"], files, work / "staging")
    on_live = pull(store, live["id"], files, work / "live")
    if on_live[layout] is not None:
        raise Stop(REFUSED, "%s is already on the live theme. Changing a layout customers may already see goes through "
                            "the full go-live checks (theme-target.md section 7). Nothing was changed." % layout)
    if on_staging[layout] is None or not same_content(sent, on_staging[layout], layout)[0]:
        raise Stop(ERROR, "The layout in %s isn't the one on the preview theme %s (%s). Send it to the preview and "
                          "have it checked first. Nothing was changed." % (src, staging["name"], staging["id"]))
    blockers, warnings = [], []
    for f in uses:
        if on_staging[f] is None:
            continue  # not on the preview either: a name the scan guessed, so nothing the page renders
        if on_live[f] is None:
            blockers.append("%s: only on the preview theme" % f)
        elif not same_content(on_staging[f], on_live[f], f)[0]:
            blockers.append("%s: different on the live theme" % f)
    staging_settings = read_json(on_staging["config/settings_data.json"])
    live_settings = read_json(on_live["config/settings_data.json"])
    staging_schemes, live_schemes = schemes_in(staging_settings), schemes_in(live_settings)
    for scheme in sorted(color_schemes(data)):
        if scheme in staging_schemes and scheme not in live_schemes:
            blockers.append("colour scheme %s: only on the preview theme" % scheme)
        elif scheme in staging_schemes and live_schemes.get(scheme) != staging_schemes[scheme]:
            warnings.append("colour scheme %s has different colours on the live theme" % scheme)
    if blockers:
        raise Stop(REFUSED, "This layout uses things that are only on the preview theme, or different on live, so "
                            "adding the layout alone could break the page. It can go live only with the rest of the "
                            "preview (theme-target.md section 7), when the person asks. Nothing was changed:", blockers)
    if staging_settings != live_settings:
        warnings.append("the theme settings (colours, fonts, spacing) differ between the preview and live: the page "
                        "will use the live store's")
    for f in locales:
        if on_staging[f] and on_live[f] and not same_content(on_staging[f], on_live[f], f)[0]:
            warnings.append("%s differs between the preview and live: some theme words may read differently" % f)
    live, staging = live_and_staging(store, a.theme, a.staging)  # again, right before writing
    if pull(store, live["id"], [layout], work / "live-again")[layout] is not None:
        raise Stop(REFUSED, "%s appeared on the live theme meanwhile. Nothing was changed." % layout)
    args = ["theme", "push", "--store", store, "--theme", live["id"], "--path", str(src), "--only", layout,
            "--nodelete", "--allow-live"]
    code, out, err = run_cli(args, live_layout=layout)
    back = pull(store, live["id"], [layout], work / "read-back")[layout]
    problems = [] if code == 0 else ["Sending failed: %s" % last_words(err, out)]
    if back is None:
        problems.append("%s: not on the live theme after sending" % layout)
    elif not same_content(sent, back, layout)[0]:
        problems.append("%s: on the live theme, but different from what was sent" % layout)
    name = layout[len("templates/"):-len(".json")].split(".", 1)[1]
    rec = {"schema": 1, "store": store, "created": now(),
           "theme": {"id": live["id"], "name": live["name"], "role_when_saved": live["role"]},
           "live_layout": {"layout": layout, "template_name": name, "staging": staging["id"], "approved": a.approved},
           "files": {layout: {"existed_before": False, "md5_before": None, "on_theme": md5(back),
                              "md5_change": md5(sent), "pushed": True}},
           "events": [{"at": now(), "action": "add-layout-live", "theme": live["id"], "sent": [layout],
                       "approved": a.approved, "uses": uses, "warnings": warnings,
                       "result": "differences" if problems else "identical", "problems": problems}]}
    put_file(change / "after", layout, sent)
    save_record(change, rec)
    if problems:
        raise Stop(ERROR if code != 0 else MISMATCH, "The live theme doesn't hold the layout as sent (kept in %s):"
                   % (work / "read-back"), problems)
    shutil.rmtree(work, ignore_errors=True)
    checks = layout_checks(layout, data)
    lines = ["Added %s to the live theme %s (%s). Nothing else on the live theme changed, and customers see nothing "
             "until a page uses this layout." % (layout, live["name"], live["id"]),
             "Template name to pick in the admin: %s" % name,
             "Checked first: the layout matches the preview theme %s (%s); the %d theme files it uses are the same on "
             "live." % (staging["name"], staging["id"], len(uses))]
    lines += ["Note: %s" % w for w in warnings] + ["Check (on purpose?): %s" % c for c in checks]
    lines.append("Pulled back from the live theme and compared: identical. Record: %s" % change)
    return OK, {"layout": layout, "template_name": name, "live": live, "staging": staging, "uses": uses,
                "warnings": warnings, "checks": checks}, lines


# ------------------------------------------------------------------------------------------------- command line

def main(argv=None):
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except (AttributeError, ValueError):
            pass
    ap = argparse.ArgumentParser(description="Change theme files safely with the Shopify CLI (see the file's top).")
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name in ("role", "save", "push", "restore", "add-layout-live"):
        p = sub.add_parser(name)
        p.add_argument("--store", required=True, help="the store's myshopify domain")
        p.add_argument("--theme", required=True, help="the theme id (add-layout-live: the live theme's)")
        p.add_argument("--json", action="store_true")
        if name != "role":
            p.add_argument("--copy", required=True, help="the change's folder: theme-changes/<date>-<what>/")
        if name in ("push", "restore", "add-layout-live"):
            p.add_argument("--from", required=True, help="the theme's local working copy")
        if name in ("save", "push"):
            p.add_argument("--only", action="append", required=(name == "save"), help="a theme file, exactly")
        if name == "push":
            p.add_argument("--delete", action="append", help="a theme file to delete, exactly")
        if name in ("push", "restore"):
            p.add_argument("--overwrite-edits", action="store_true",
                           help="only after the person, told which files changed since, said to overwrite them")
        if name == "add-layout-live":
            p.add_argument("--staging", required=True, help="the staging theme id the layout was checked on")
            p.add_argument("--layout", required=True, help="templates/<type>.<name>.json, new on the live theme")
            p.add_argument("--approved", required=True, help="who approved the preview, when and where")
        if name == "restore":
            p.add_argument("--to", choices=("before", "change"), default="before",
                           help="before: undo the change (default); change: put it back")
    a = ap.parse_args(argv)
    commands = {"role": cmd_role, "save": cmd_save, "push": cmd_push, "restore": cmd_restore,
                "add-layout-live": cmd_add_layout_live}
    try:
        code, result, lines = commands[a.cmd](a)
        message = None
    except Stop as stop:
        code, result, lines, message = stop.code, {"details": stop.details}, ["- %s" % d for d in stop.details], str(stop)
    if a.json:
        result = dict(result, exit=code, stopped=message)
        print(json.dumps(result, indent=2))
    else:
        if message:
            print(("STOPPED: " if code in (REFUSED, DRIFT) else "FAILED: ") + message)
        if lines:
            print("\n".join(lines))
    return code


if __name__ == "__main__":
    sys.exit(main())
