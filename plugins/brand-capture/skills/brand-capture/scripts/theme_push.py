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
    python theme_push.py list-changes --staging STAGING_ID --folder theme-changes
    python theme_push.py publish-changes --store STORE --theme LIVE_ID --staging STAGING_ID --copy CHANGE
                                         --change theme-changes/<one> [--change ...] --approved "<who, when>" [--check]
    python theme_push.py unpublish-changes --store STORE --theme LIVE_ID --copy CHANGE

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
  live theme, or an id the store doesn't have, is refused. Only add-layout-live, publish-changes and
  unpublish-changes write to the live theme, each only the files it checked (and brand-ai asks the person first).
- A file is saved before it is first sent, and a saved copy is never overwritten.
- Before writing, each file on the theme must be exactly what the helper last saw or left there. If someone edited
  it since, nothing is written.
- Only the named files are sent (one --only each, with --nodelete). A file is deleted only when named with --delete,
  or on undo when the change created it.
- After writing, the files are pulled into a new folder and compared with what was sent. Any difference is a failure.
- Every send is written into record.json before it starts ("pending"). If the connection drops before the check, the
  next command on that change first looks at what the theme holds, so an undo is never lost.

restore --to before undoes the change; restore --to change puts it back ("Put it back the way you had it").
Both write the files into THEME first, so the working copy matches the theme.
--overwrite-edits (push and restore) writes even over edits made on the theme since: only after the person, told
which files changed, said in this chat to overwrite them. The record names the files.

publish-changes sends only the changes the person picked from the preview to the live theme (theme-target.md section
7a). Each picked change is applied over what the live theme holds NOW, not copied from the preview: a JSON file is
merged setting by setting, any other text file line by line, so edits made on live meanwhile and other changes still
on the preview are kept out or kept, as they were. It stops, writing nothing, when the live theme and the change
touched the same setting or lines, when a change was undone on the preview, when a change deletes a file, or when what
a change adds uses a section, block, snippet, asset or colour scheme that is only on the preview (or different on
live) and not in the picked changes. --check prints the plan and writes nothing. CHANGE is a new folder: before/ holds
the live files as they were, after/ what was sent. unpublish-changes puts those files back on the live theme (and
deletes the files the publish added), only if nobody changed them on live since.

add-layout-live is a narrower write to the live theme (theme-target.md section 7b): a NEW page layout the person approved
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
import difflib
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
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


def run_cli(args, timeout=900, live_layout=None, live_files=None):
    """live_files: {file: "send" | "delete"}, the exact files publish-changes or unpublish-changes may write to the
    live theme. A push to live sends only "send" files (with --nodelete) or deletes only "delete" files."""
    banned = NEVER & set(args)
    named = [args[i + 1] for i, x in enumerate(args[:-1]) if x == "--only"]
    if banned == {"--allow-live"} and args[:2] == ["theme", "push"] and named:
        if live_layout and LAYOUT_RE.match(live_layout) and named == [live_layout] and "--nodelete" in args:
            banned = set()  # a single new layout, never deleting (add-layout-live)
        elif live_files:
            want = "send" if "--nodelete" in args else "delete"
            if all(live_files.get(f) == want for f in named):
                banned = set()  # the chosen changes' files, as checked (publish-changes, unpublish-changes)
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


# ------------------------------------------------------------------------------------------------- a send that was cut

UNKNOWN = "unknown"  # on_theme when the theme holds neither the earlier version nor what was sent: always a difference


def begin(change, rec, action, folder, files):
    """Write the send down before anything is sent, so a connection that drops (or a computer that sleeps) between
    the writing and the check can't lose the undo. `folder` ("before" or "after") holds what is being sent."""
    rec["pending"] = {"at": now(), "action": action, "folder": folder, "files": list(files)}
    save_record(change, rec)


def mark_changes(rec, copy, action, **more):
    """Note on each picked change that it went to the live theme, or came back from it."""
    for c in rec["live_publish"]["changes"]:
        crec = load_record(Path(c))
        if crec:
            crec["events"].append(dict({"at": now(), "action": action, "theme": rec["theme"]["id"], "copy": str(copy)},
                                       **more))
            save_record(Path(c), crec)


def settle(store, change, rec):
    """Finish a send that was written down but never checked: look at what the theme holds now. Reads only."""
    pending = rec.get("pending")
    if not pending:
        return
    work = scratch(change, "settle")
    current = pull(store, rec["theme"]["id"], pending["files"], work / "theme")
    key = "md5_before" if pending["folder"] == "before" else "md5_change"
    landed = []
    for f in pending["files"]:
        info = rec["files"][f]
        want = None if info[key] is None else fs(change / pending["folder"] / f).read_bytes()
        if (want is None and current[f] is None) or (
                want is not None and current[f] is not None and same_content(want, current[f], f)[0]):
            landed.append(f)
            info["on_theme"] = md5(current[f])
            if key == "md5_change":
                info["md5_change"] = info["on_theme"]
        elif md5(current[f]) != info["on_theme"]:
            info["on_theme"] = UNKNOWN
    rec["events"].append({"at": now(), "action": "checked-later", "of": pending["action"], "sent_at": pending["at"],
                          "arrived": landed, "not_arrived": [f for f in pending["files"] if f not in landed]})
    del rec["pending"]
    save_record(change, rec)
    if landed and pending["action"] == "publish-changes":
        mark_changes(rec, change, "published-live", result="checked later")
    if len(landed) == len(pending["files"]) and pending["action"] == "unpublish-changes":
        mark_changes(rec, change, "unpublished-live")
    shutil.rmtree(work, ignore_errors=True)


def read_back(store, theme_id, files, dest, next_step):
    """Pull what was just written. The store or the connection can fail for a moment, so it tries three times."""
    wait = float(os.environ.get("BRAND_AI_READ_BACK_WAIT", "3"))
    for last in (False, False, True):
        try:
            return pull(store, theme_id, files, dest)
        except Stop as stop:
            if last:
                why = str(stop).replace("Nothing was changed", "").rstrip(". ")
                raise Stop(ERROR, "I couldn't read theme %s back to check what I sent (%s). The change may be on the "
                                  "theme. It is written down, so it can be undone. %s" % (theme_id, why, next_step))
        time.sleep(wait)
        shutil.rmtree(fs(dest), ignore_errors=True)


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
    for f in changed:  # the person said to overwrite these: what is there now is what the change replaces
        rec["files"][f]["on_theme"] = md5(current[f])
    return work, changed


def deliver(store, change, rec, src, uploads, deletes, action, folder, work, overwritten):
    """Role check again, right before writing; write the send down; send; pull back into a new folder; compare."""
    theme_id = rec["theme"]["id"]
    target, live = check_role(store, theme_id)
    files = uploads + deletes
    sent = {f: fs(src / f).read_bytes() for f in uploads}
    if action == "push":  # the change as sent: what "put it back" restores
        for f in files:
            put_file(change / "after", f, sent.get(f))
            rec["files"][f].update(md5_change=md5(sent.get(f)), pushed=True)
    begin(change, rec, action, folder, files)
    failures = []
    if uploads:
        ok, msg = send(store, theme_id, src, uploads)
        if not ok:
            failures.append("Sending the files failed: %s" % msg)
    if deletes and not failures:
        ok, msg = send(store, theme_id, src, deletes, delete=True)
        if not ok:
            failures.append("Deleting the files failed: %s" % msg)
    back = read_back(store, theme_id, files, work / "read-back",
                     "Run the same command again, or restore to undo it: both look at the theme first.")
    del rec["pending"]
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
    settle(store, change, rec)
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
    sent, result, lines, problems = deliver(store, change, rec, src, uploads, deletes, "push", "after", work,
                                            overwritten)
    if not problems:
        # As the theme holds it when it arrived intact (Shopify may fill in defaults), so "put back" knows it's there.
        for f in uploads + deletes:
            rec["files"][f]["md5_change"] = rec["files"][f]["on_theme"]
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
    settle(store, change, rec)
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
    _, result, lines, problems = deliver(store, change, rec, src, uploads, deletes, action, folder.name, work,
                                         overwritten)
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
    name = layout[len("templates/"):-len(".json")].split(".", 1)[1]
    rec = {"schema": 1, "store": store, "created": now(),
           "theme": {"id": live["id"], "name": live["name"], "role_when_saved": live["role"]},
           "live_layout": {"layout": layout, "template_name": name, "staging": staging["id"], "approved": a.approved},
           "files": {layout: {"existed_before": False, "md5_before": None, "on_theme": None, "md5_change": md5(sent),
                              "pushed": True}},
           "events": []}
    put_file(change / "after", layout, sent)
    begin(change, rec, "add-layout-live", "after", [layout])
    code, out, err = run_cli(args, live_layout=layout)
    back = read_back(store, live["id"], [layout], work / "read-back",
                     "Customers see nothing until a page uses the layout. Run it again with a new folder: it says "
                     "whether the layout is on the live theme.")[layout]
    problems = [] if code == 0 else ["Sending failed: %s" % last_words(err, out)]
    if back is None:
        problems.append("%s: not on the live theme after sending" % layout)
    elif not same_content(sent, back, layout)[0]:
        problems.append("%s: on the live theme, but different from what was sent" % layout)
    del rec["pending"]
    rec["files"][layout]["on_theme"] = md5(back)
    rec["events"].append({"at": now(), "action": "add-layout-live", "theme": live["id"], "sent": [layout],
                          "approved": a.approved, "uses": uses, "warnings": warnings,
                          "result": "differences" if problems else "identical", "problems": problems})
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


# ------------------------------------------------------------------------------------------------- picked changes

MISSING = object()


def merge_json(base, mine, theirs, path, conflicts):
    """Three-way, setting by setting: base is the file before the change, mine after it, theirs the live file now.
    A list (such as a layout's section order) counts as one value."""
    if mine == base:
        return theirs
    if theirs == base or theirs == mine:
        return mine
    if base is MISSING and isinstance(mine, dict) and isinstance(theirs, dict):
        base = {}
    if isinstance(base, dict) and isinstance(mine, dict) and isinstance(theirs, dict):
        out = {}
        for k in list(theirs) + [k for k in mine if k not in theirs]:
            v = merge_json(base.get(k, MISSING), mine.get(k, MISSING), theirs.get(k, MISSING), path + [k], conflicts)
            if v is not MISSING:
                out[k] = v
        return out
    conflicts.append("/".join(str(p) for p in path) or "the whole file")
    return theirs


def merge_text(base, mine, theirs):
    """Three-way, line by line (diff3): (lines, the number of places both sides changed)."""
    def matches(a, b):
        found = {}
        for blk in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
            for k in range(blk.size):
                found[blk.a + k] = blk.b + k
        return found

    def chunk(b, m, t):
        if m == b:
            return t
        if t == b or t == m:
            return m
        return None

    ma, mt = matches(base, mine), matches(base, theirs)
    out, conflicts, i, im, it = [], 0, 0, 0, 0
    for j in range(len(base) + 1):
        end = j == len(base)
        if not end and not (j in ma and j in mt and ma[j] >= im and mt[j] >= it):
            continue
        jm, jt = (len(mine), len(theirs)) if end else (ma[j], mt[j])
        got = chunk(base[i:j], mine[im:jm], theirs[it:jt])
        if got is None:
            conflicts += 1
            got = theirs[it:jt]
        out += got
        if not end:
            out.append(base[j])
            i, im, it = j + 1, jm + 1, jt + 1
    return out, conflicts


def apply_change(name, base, mine, theirs):
    """What the live file `theirs` becomes when one change (base -> mine) is applied over it: (content, problem)."""
    same = lambda a, b: same_content(a, b, name)[0]  # noqa: E731
    if same(mine, base) or same(theirs, mine):
        return theirs, None
    if same(theirs, base):
        return mine, None
    if base is None:
        return theirs, "the change adds this file, and the live theme already has a different one"
    if theirs is None:
        return theirs, "the change edits this file, and it isn't on the live theme"
    if name.endswith(".json"):
        pb, pm, pt = read_json(base), read_json(mine), read_json(theirs)
        if None not in (pb, pm, pt):
            conflicts = []
            merged = merge_json(shopify_form(pb), shopify_form(pm), shopify_form(pt), [], conflicts)
            if conflicts:
                return theirs, "the live theme changed the same settings: %s" % ", ".join(conflicts[:5])
            return (json.dumps(merged, indent=2, ensure_ascii=False) + "\n").encode("utf-8"), None
    try:
        lb, lm, lt = (x.decode("utf-8").splitlines(keepends=True) for x in (base, mine, theirs))
    except UnicodeDecodeError:
        return theirs, "the live theme has a different version of this file"
    lines, conflicts = merge_text(lb, lm, lt)
    if conflicts:
        return theirs, "the live theme changed the same lines (%d place%s)" % (conflicts, "" if conflicts == 1 else "s")
    return "".join(lines).encode("utf-8"), None


def refs_of(name, data, src):
    """(theme files, colour schemes) a file names directly."""
    files, schemes = set(), set()
    if data is None:
        return files, schemes
    if name.endswith(".json"):
        parsed = read_json(data)
        if isinstance(parsed, dict) and isinstance(parsed.get("sections"), dict):
            kinds = {"sections": set(), "blocks": set()}

            def walk(holder):
                for b in ((holder or {}).get("blocks") or {}).values():
                    if isinstance(b, dict) and b.get("type") and not b["type"].startswith("@"):
                        kinds["blocks"].add(b["type"])
                        walk(b)
            for s in parsed["sections"].values():
                if isinstance(s, dict) and s.get("type"):
                    kinds["sections"].add(s["type"])
                    walk(s)
            files |= {"sections/%s.liquid" % k for k in kinds["sections"]}
            files |= {"blocks/%s.liquid" % k for k in kinds["blocks"] if fs(src / "blocks" / ("%s.liquid" % k)).is_file()}
            schemes = color_schemes(parsed)
    elif name.endswith(".liquid"):
        text = data.decode("utf-8", "replace")
        for pattern, template in REFS:
            files |= {template % found for found in pattern.findall(text)}
    return files, schemes


def change_name(change):
    return Path(change).name


def staging_changes(folder, store, staging_id):
    """Every change folder under `folder` made on this staging theme: [(path, record)]."""
    found = []
    for p in sorted(fs(folder).glob("*/record.json")) if fs(folder).is_dir() else []:
        rec = json.loads(p.read_text("utf-8"))
        if (store is None or rec.get("store") == store) and rec.get("theme", {}).get("id") == str(staging_id) \
                and not rec.get("live_layout") and not rec.get("live_publish"):
            found.append((Path(folder) / p.parent.name, rec))
    return found


def change_state(rec):
    if rec.get("pending"):
        return "sent, not checked"
    files = {f: i for f, i in rec["files"].items() if i.get("pushed")}
    if not files:
        return "never sent"
    if all(i["on_theme"] == i["md5_change"] for i in files.values()):
        live = [e for e in rec["events"] if e["action"] in ("published-live", "unpublished-live")]
        return "on the live theme too" if live and live[-1]["action"] == "published-live" else "on the preview"
    if all(i["on_theme"] == i["md5_before"] for i in files.values()):
        return "undone"
    return "partly undone"


def cmd_list_changes(a):
    rows = staging_changes(Path(a.folder), None, a.staging)
    result = [{"change": str(p), "name": p.name, "created": r.get("created"), "state": change_state(r),
               "files": [f for f, i in r["files"].items() if i.get("pushed")]} for p, r in rows]
    lines = ["%s  [%s]  %s" % (x["name"], x["state"], ", ".join(x["files"])) for x in result] or [
        "No changes for theme %s in %s." % (a.staging, a.folder)]
    return OK, {"changes": result}, lines


def plan_changes(store, live, staging, changes, work):
    """Read both themes and work out each file's new live content. Writes nothing to a theme."""
    recs, problems = [], []
    for c in changes:
        rec = load_record(c)
        if rec is None:
            raise Stop(ERROR, "No change record in %s." % c)
        if rec["store"] != store or rec["theme"]["id"] != staging["id"] or rec.get("live_layout") or rec.get("live_publish"):
            raise Stop(REFUSED, "%s wasn't made on the preview theme %s (%s) of %s. Nothing was changed."
                       % (change_name(c), staging["name"], staging["id"], store))
        settle(store, c, rec)
        state = change_state(rec)
        if state not in ("on the preview", "on the live theme too"):
            problems.append("%s: %s on the preview, so there's nothing to send" % (change_name(c), state))
        for f, i in rec["files"].items():
            if i.get("pushed") and i["md5_change"] is None:
                problems.append("%s: it deletes %s. A deletion goes live only with the whole preview (section 7)."
                                % (change_name(c), f))
        recs.append((c, rec))
    if problems:
        raise Stop(REFUSED, "These changes can't be sent on their own. Nothing was changed:", problems)
    recs.sort(key=lambda cr: cr[1].get("created", ""))
    files = list(dict.fromkeys(f for _, r in recs for f, i in r["files"].items() if i.get("pushed")))
    on_live = pull(store, live["id"], files, work / "live")
    target, how, conflicts = dict(on_live), {f: [] for f in files}, []
    for c, rec in recs:
        for f, i in rec["files"].items():
            if not i.get("pushed"):
                continue
            base = fs(c / "before" / f).read_bytes() if i["md5_before"] is not None else None
            mine = fs(c / "after" / f).read_bytes()
            new, problem = apply_change(f, base, mine, target[f])
            if problem:
                conflicts.append("%s, %s: %s" % (change_name(c), f, problem))
            elif not same_content(new, target[f], f)[0]:
                how[f].append(change_name(c))
            target[f] = new
    if conflicts:
        raise Stop(DRIFT, "The live theme was changed in the same places as these changes, so applying them would "
                          "overwrite that work. Nothing was changed:", conflicts)
    send = [f for f in files if how[f]]
    return recs, files, on_live, target, how, send


def check_uses(store, live, staging, recs, files, on_live, target, send, src, work):
    """What the new live files use that they didn't before must be the same on live as on the preview."""
    new_files, new_schemes = set(), set()
    for f in send:
        now_f, now_s = refs_of(f, on_live[f], src)
        then_f, then_s = refs_of(f, target[f], src)
        new_files |= then_f - now_f
        new_schemes |= then_s - now_s
    deps = sorted(new_files - set(files))
    extra = deps + ["config/settings_data.json"]
    on_staging = pull(store, staging["id"], extra, work / "staging-uses") if extra else {}
    live_now = pull(store, live["id"], extra, work / "live-uses") if extra else {}
    settings = target.get("config/settings_data.json") or live_now.get("config/settings_data.json")
    live_schemes, staging_schemes = schemes_in(read_json(settings)), schemes_in(read_json(on_staging.get("config/settings_data.json")))
    blockers = []
    others = staging_changes(next(iter(recs))[0].parent, store, staging["id"])
    picked = {str(c) for c, _ in recs}

    def who(f):
        names = [p.name for p, r in others if str(p) not in picked and f in r["files"] and change_state(r) != "undone"]
        return " (made by %s: pick it too)" % ", ".join(names) if names else ""
    for f in deps:
        if on_staging.get(f) is None:
            continue  # not on the preview either: nothing the page renders
        if live_now.get(f) is None:
            blockers.append("%s: only on the preview theme%s" % (f, who(f)))
        elif not same_content(on_staging[f], live_now[f], f)[0]:
            blockers.append("%s: different on the live theme%s" % (f, who(f)))
    for s in sorted(new_schemes):
        if s in staging_schemes and s not in live_schemes:
            blockers.append("colour scheme %s: only on the preview theme%s" % (s, who("config/settings_data.json")))
    return blockers


def plain_plan(send, how, on_live, target, files):
    lines = []
    for f in send:
        verb = "added" if on_live[f] is None else "changed"
        lines.append("%s: %s by %s" % (f, verb, ", ".join(how[f])))
    lines += ["%s: already the same on the live theme, not sent" % f for f in files if f not in send]
    return lines


def cmd_publish_changes(a):
    store, copy = norm_store(a.store), Path(a.copy)
    changes = [Path(c) for c in dict.fromkeys(a.change)]
    if not a.approved.strip():
        raise Stop(ERROR, "Say who picked these changes and approved them, and when (--approved).")
    if load_record(copy) or (not a.check and fs(copy).exists()):
        raise Stop(ERROR, "%s already exists. Use a new folder for this publish." % copy)
    live, staging = live_and_staging(store, a.theme, a.staging)
    work = Path(tempfile.mkdtemp(prefix="brand-ai-publish-"))  # the record folder is made only when sending
    src = work / "uses-scan"  # block files are looked up on the preview as it is now
    recs, files, on_live, target, how, send = plan_changes(store, live, staging, changes, work)
    fs(src).mkdir(parents=True, exist_ok=True)
    block_files = sorted({"blocks/%s.liquid" % t for f in send for t in json_block_types(target[f])})
    if block_files:
        got = pull(store, staging["id"], block_files, work / "staging-blocks")
        for f, data in got.items():
            put_file(src, f, data)
    blockers = check_uses(store, live, staging, recs, files, on_live, target, send, src, work)
    plan = plain_plan(send, how, on_live, target, files)
    result = {"live": live, "staging": staging, "changes": [c.name for c, _ in recs], "send": send, "plan": plan,
              "blockers": blockers}
    if blockers:
        raise Stop(REFUSED, "What these changes add uses things that are only on the preview theme, or different on "
                            "live, so sending them alone could break the page. Nothing was changed:", blockers)
    if not send:
        shutil.rmtree(work, ignore_errors=True)
        return OK, result, ["Nothing to send: the live theme %s (%s) already has these changes." % (live["name"], live["id"])]
    if a.check:
        shutil.rmtree(work, ignore_errors=True)
        return OK, result, (["Check only, nothing was changed. Sending to the live theme %s (%s) would do this:"
                             % (live["name"], live["id"])] + plan)
    # Right before writing: the roles again, and the live files exactly as planned from.
    live, staging = live_and_staging(store, a.theme, a.staging)
    again = pull(store, live["id"], send, work / "live-again")
    moved = [f for f in send if not same_content(again[f], on_live[f], f)[0]]
    if moved:
        raise Stop(DRIFT, "These files on the live theme changed while I was checking. Nothing was changed:", moved)
    out = work / "send"
    for d in ("config", "layout", "sections", "templates"):  # the CLI wants a theme folder
        fs(out / d).mkdir(parents=True, exist_ok=True)
    for f in send:
        put_file(copy / "before", f, on_live[f])
        put_file(copy / "after", f, target[f])
        put_file(out, f, target[f])
    args = ["theme", "push", "--store", store, "--theme", live["id"], "--path", str(out)]
    for f in send:
        args += ["--only", f]
    rec = {"schema": 1, "store": store, "created": now(),
           "theme": {"id": live["id"], "name": live["name"], "role_when_saved": live["role"]},
           "live_publish": {"changes": [str(c) for c, _ in recs], "staging": staging["id"], "approved": a.approved},
           "files": {f: {"existed_before": on_live[f] is not None, "md5_before": md5(on_live[f]),
                         "on_theme": md5(again[f]), "md5_change": md5(target[f]), "pushed": True} for f in send},
           "events": []}
    begin(copy, rec, "publish-changes", "after", send)
    code, sout, serr = run_cli(args + ["--nodelete", "--allow-live"], live_files={f: "send" for f in send})
    back = read_back(store, live["id"], send, work / "read-back",
                     "Tell the person now. unpublish-changes with --copy %s undoes it; publish-changes --check with "
                     "a new folder says what is still missing on the live theme." % copy)
    problems = [] if code == 0 else ["Sending failed: %s" % last_words(serr, sout)]
    for f in send:
        if back[f] is None:
            problems.append("%s: not on the live theme after sending" % f)
        elif not same_content(target[f], back[f], f)[0]:
            problems.append("%s: on the live theme, but different from what was sent" % f)
    del rec["pending"]
    for f in send:
        rec["files"][f]["on_theme"] = md5(back[f])
        if not problems:
            rec["files"][f]["md5_change"] = md5(back[f])
    rec["events"].append({"at": now(), "action": "publish-changes", "theme": live["id"], "sent": send,
                          "changes": [c.name for c, _ in recs], "approved": a.approved,
                          "result": "differences" if problems else "identical", "problems": problems})
    save_record(copy, rec)
    mark_changes(rec, copy, "published-live", result="differences" if problems else "identical")
    if problems:
        raise Stop(ERROR if code != 0 else MISMATCH, "The live theme doesn't hold what was sent. Its files now are "
                   "in %s and recorded in %s:" % (work / "read-back", copy), problems)
    shutil.rmtree(work, ignore_errors=True)
    lines = ["Sent %d change%s to the live theme %s (%s). Nothing else on the live theme changed."
             % (len(recs), "" if len(recs) == 1 else "s", live["name"], live["id"])] + plan
    lines.append("Pulled back from the live theme and compared: identical. Record (and undo): %s" % copy)
    return OK, result, lines


def json_block_types(data):
    parsed = read_json(data)
    found = set()

    def walk(holder):
        for b in ((holder or {}).get("blocks") or {}).values():
            if isinstance(b, dict) and b.get("type") and not b["type"].startswith("@"):
                found.add(b["type"])
                walk(b)
    if isinstance(parsed, dict):
        for s in (parsed.get("sections") or {}).values():
            if isinstance(s, dict):
                walk(s)
    return found


def cmd_unpublish_changes(a):
    store, copy = norm_store(a.store), Path(a.copy)
    rec = load_record(copy)
    if rec is None or not rec.get("live_publish"):
        raise Stop(ERROR, "%s isn't a record of changes sent to the live theme." % copy)
    if rec["store"] != store or rec["theme"]["id"] != str(a.theme):
        raise Stop(REFUSED, "Those changes were sent to theme %s on %s, not theme %s on %s. Nothing was changed."
                   % (rec["theme"]["id"], rec["store"], a.theme, store))
    themes = theme_list(store)
    live = next((t for t in themes if t["id"] == str(a.theme)), None)
    if live is None or live["role"] not in LIVE_ROLES:
        raise Stop(REFUSED, "Theme %s isn't the live theme on %s now, so this doesn't undo anything customers see. "
                            "Nothing was changed." % (a.theme, store))
    settle(store, copy, rec)
    files = list(rec["files"])
    todo = [f for f in files if rec["files"][f]["on_theme"] != rec["files"][f]["md5_before"]]
    if not todo:
        return OK, {"sent": [], "deleted": []}, ["Nothing to undo: the live theme already has the earlier versions."]
    work = scratch(copy, "unpublish-changes")
    current = pull(store, live["id"], todo, work / "live-before-writing")
    changed = drift(rec, current, todo)
    if changed:
        raise Stop(DRIFT, "These files on the live theme changed since the changes were sent, so undoing would erase "
                          "that work. Nothing was changed. Their current versions are in %s:"
                   % (work / "live-before-writing"), changed)
    out = work / "send"
    for d in ("config", "layout", "sections", "templates"):
        fs(out / d).mkdir(parents=True, exist_ok=True)
    uploads = [f for f in todo if rec["files"][f]["md5_before"] is not None]
    deletes = [f for f in todo if rec["files"][f]["md5_before"] is None]
    for f in uploads:
        put_file(out, f, fs(copy / "before" / f).read_bytes())
    begin(copy, rec, "unpublish-changes", "before", todo)
    failures = []
    for group, mode in ((uploads, "send"), (deletes, "delete")):
        if not group or failures:
            continue
        args = ["theme", "push", "--store", store, "--theme", live["id"], "--path", str(out)]
        for f in group:
            args += ["--only", f]
        args += (["--nodelete"] if mode == "send" else []) + ["--allow-live"]
        code, sout, serr = run_cli(args, live_files={f: mode for f in group})
        if code != 0:
            failures.append("%s failed: %s" % ("Sending" if mode == "send" else "Deleting", last_words(serr, sout)))
    back = read_back(store, live["id"], todo, work / "read-back",
                     "Tell the person now, and run the same command again: it looks at the live theme first.")
    del rec["pending"]
    problems = list(failures)
    for f in uploads:
        if back[f] is None or not same_content(fs(copy / "before" / f).read_bytes(), back[f], f)[0]:
            problems.append("%s: not the earlier version on the live theme" % f)
    problems += ["%s: still on the live theme" % f for f in deletes if back[f] is not None]
    for f in todo:
        rec["files"][f]["on_theme"] = md5(back[f])
    rec["events"].append({"at": now(), "action": "unpublish-changes", "theme": live["id"], "sent": uploads,
                          "deleted": deletes, "result": "differences" if problems else "identical",
                          "problems": problems})
    save_record(copy, rec)
    if not problems:
        mark_changes(rec, copy, "unpublished-live")
    if problems:
        raise Stop(ERROR if failures else MISMATCH, "The live theme doesn't hold the earlier versions. What it holds "
                   "now is in %s and recorded:" % (work / "read-back"), problems)
    shutil.rmtree(work, ignore_errors=True)
    lines = ["Undid the changes on the live theme %s (%s):" % (live["name"], live["id"])]
    lines += ["Put back: %s" % f for f in uploads] + ["Removed (added by the publish): %s" % f for f in deletes]
    lines.append("Pulled back and compared: identical. The changes are still on the preview.")
    return OK, {"sent": uploads, "deleted": deletes, "live": live}, lines


# ------------------------------------------------------------------------------------------------- command line

def main(argv=None):
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except (AttributeError, ValueError):
            pass
    ap = argparse.ArgumentParser(description="Change theme files safely with the Shopify CLI (see the file's top).")
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("list-changes")
    p.add_argument("--staging", required=True, help="the staging theme id")
    p.add_argument("--folder", required=True, help="the theme-changes folder next to THEME-TARGET.md")
    p.add_argument("--json", action="store_true")
    for name in ("publish-changes", "unpublish-changes"):
        p = sub.add_parser(name)
        p.add_argument("--store", required=True, help="the store's myshopify domain")
        p.add_argument("--theme", required=True, help="the live theme's id")
        p.add_argument("--copy", required=True, help="publish-changes: a new folder for this publish's record")
        p.add_argument("--json", action="store_true")
        if name == "publish-changes":
            p.add_argument("--staging", required=True, help="the staging theme id the changes were made on")
            p.add_argument("--change", action="append", required=True, help="a picked change's folder, one each")
            p.add_argument("--approved", required=True, help="who picked and approved them, when and where")
            p.add_argument("--check", action="store_true", help="print the plan, change nothing")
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
                "add-layout-live": cmd_add_layout_live, "list-changes": cmd_list_changes,
                "publish-changes": cmd_publish_changes, "unpublish-changes": cmd_unpublish_changes}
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
