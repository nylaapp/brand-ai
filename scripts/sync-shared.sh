#!/usr/bin/env bash
# Copy the shared reference files into every skill that uses them, or check the copies match.
#   scripts/sync-shared.sh          copy shared/references/* into each skill below
#   scripts/sync-shared.sh --check  exit 1 if any copy is missing or differs (run before every commit)
#
# ground-rules.md goes to every skill in every plugin.
# shared/blocks/*.md (how every job ends) are written into each source SKILL.md itself by scripts/sync_blocks.py,
# because agents follow SKILL.md and often skip the reference files.
# Then scripts/build-bundle.py copies the engine skills into plugins/brand-ai (see that script).
# theme-target.md goes to every skill that can change a theme, save files in a theme's folder or commit to a theme's
# repository, with shared/scripts/theme_push.py (the safe way to write theme files) in that skill's scripts/ folder. The page-studio sub-skills read ../page-studio/references/theme-target.md, and the brand-ai doors and helpers read
# ../templates/references/theme-target.md, so they need no copy.
set -euo pipefail
cd "$(dirname "$0")/.."

THEME_TARGET_SKILLS=(
  plugins/brand-ai/skills/templates
  plugins/analytics/skills/analytics-setup
  plugins/analytics/skills/analytics-cleanup
  plugins/brand-capture/skills/brand-capture
  plugins/brand-voice/skills/voice-builder
  plugins/competitor-research/skills/competitor-research
  plugins/page-studio/skills/page-studio
  plugins/shopify-storefront/skills/campaign-launcher
  plugins/shopify-storefront/skills/campaign-page
  plugins/shopify-storefront/skills/theme-editor
  plugins/styles-builder/skills/styles-builder
  plugins/theme-audit/skills/theme-audit
)

mode="${1:-sync}"
fail=0

sync_one() { # <source> <skill dir> [<subfolder>, default references]
  local sub="${3:-references}"
  local src="$1" dest="$2/$sub/$(basename "$1")"
  if [[ "$mode" == "--check" ]]; then
    if ! cmp -s "$src" "$dest"; then echo "out of sync: $dest"; fail=1; fi
  else
    mkdir -p "$2/$sub"; cp "$src" "$dest"
  fi
}

for skill in plugins/*/skills/*/; do
  sync_one shared/references/ground-rules.md "${skill%/}"
done
for skill in "${THEME_TARGET_SKILLS[@]}"; do
  sync_one shared/references/theme-target.md "$skill"
  sync_one shared/scripts/theme_push.py "$skill" scripts
done

# find_products.py (which of the store's products the person means) goes to the skills that write or change a
# product's description: the copywriter, and page-studio (page-edit-content reads ../page-studio/scripts/).
for skill in plugins/brand-voice/skills/copywriter plugins/page-studio/skills/page-studio; do
  sync_one shared/scripts/find_products.py "$skill" scripts
done

# SETUP.md (the computer setup) goes to the start door, which runs it for "Check my computer for Brand AI".
if [[ "$mode" == "--check" ]]; then
  cmp -s SETUP.md plugins/brand-ai/skills/start/references/computer-setup.md || { echo "out of sync: plugins/brand-ai/skills/start/references/computer-setup.md"; fail=1; }
else
  cp SETUP.md plugins/brand-ai/skills/start/references/computer-setup.md
fi

# Every SKILL.md must carry the Ground rules block.
for f in plugins/*/skills/*/SKILL.md; do
  grep -q 'references/ground-rules.md' "$f" && grep -q '^## Ground rules' "$f" || { echo "no Ground rules block pointing to references/ground-rules.md: $f"; fail=1; }
done

# The shared SKILL.md blocks (shared/blocks/*.md, such as how every job ends) go into each source SKILL.md itself.
PY=python3; "$PY" -c '' 2>/dev/null || PY=python
if [[ "$mode" == "--check" ]]; then
  "$PY" scripts/sync_blocks.py --check || fail=1
else
  "$PY" scripts/sync_blocks.py || fail=1
fi

# brand-ai carries its own copy of every engine skill (one install, no dependencies): rebuild or check the copies.
# Runs after the shared files and blocks above, so the copies carry them.
if [[ "$mode" == "--check" ]]; then
  "$PY" scripts/build-bundle.py --check || fail=1
else
  "$PY" scripts/build-bundle.py || fail=1
fi

if [[ "$mode" == "--check" ]]; then
  [[ $fail -eq 0 ]] && echo "shared references in sync" || exit 1
else
  echo "synced"; [[ $fail -eq 0 ]] || exit 1
fi
