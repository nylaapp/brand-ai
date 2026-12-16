#!/usr/bin/env python3
"""Build docs-site/dist/index.html from content.json, each plugin's plugin.json and SKILL.md files.
The marketplace lists only brand-ai; the other plugins are its sources and add-ons, documented from their manifests.
Read-only on the rest of the repo."""
import json, pathlib, re, sys

here = pathlib.Path(__file__).resolve().parent
repo = here.parent
content = json.loads((here / "content.json").read_text())
market = json.loads((repo / ".claude-plugin" / "marketplace.json").read_text())
listed = {p["name"] for p in market["plugins"]}

for p in content["plugins"]:
    manifest = repo / "plugins" / p["name"] / ".claude-plugin" / "plugin.json"
    if not manifest.exists():
        sys.exit(f"{p['name']} has no plugins/{p['name']}/.claude-plugin/plugin.json")
    m = json.loads(manifest.read_text(encoding="utf-8"))
    p["version"] = m.get("version", "")
    p["install"] = f"/plugin install {p['name']}@brand-ai" if p["name"] in listed else None
    p["listing"] = m.get("description", "")
    # sanity: every named sub-skill exists on disk
    for s in p.get("skills", []):
        if not (repo / "plugins" / p["name"] / "skills" / s["name"] / "SKILL.md").exists():
            sys.exit(f"missing SKILL.md for {s['name']}")
missing = listed - {p["name"] for p in content["plugins"]}
if missing:
    print("warning: in marketplace but not documented:", ", ".join(sorted(missing)))

tpl = (here / "template.html").read_text()
html = tpl.replace("/*DATA*/null", json.dumps(content, ensure_ascii=False).replace("</", "<\\/"))
out = here / "dist"
out.mkdir(exist_ok=True)
(out / "index.html").write_text(html)
print("wrote", out / "index.html", len(html), "bytes")
# keep the copy bundled with the brand-docs plugin in sync, so Claude can open it offline
bundled = repo / "plugins" / "brand-docs" / "skills" / "brand-docs" / "assets"
bundled.mkdir(parents=True, exist_ok=True)
(bundled / "index.html").write_text(html)
print("wrote", bundled / "index.html")
