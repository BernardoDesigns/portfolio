#!/usr/bin/env bash
# Puts the latest Atelier release in a cloud container, at ~/.claude/atelier, and prints which one it is:
#
#   bash tools/atelier-latest.sh
#
# A cloud thread gets nothing from ~/.claude on Bernardo's Mac, and a repo's session hooks don't run in a project
# thread, so each thread runs this itself: once at its start, and again before each new build.
#
# On a laptop it changes nothing. Atelier updates itself there. With a build open in this repo
# (.atelier/session.json) it keeps the release that build started on, so the rules don't change halfway.
# It links Atelier's commands, agents and skills beside what is there and never replaces a file that isn't its own.
# It leaves out the rest of Atelier's setup.sh: hooks, permissions, MCP servers and the render harness.
set -euo pipefail
repo="$(cd "$(dirname "$0")/.." && pwd)"
url="https://github.com/BernardoDesigns/Atelier.git"
home="$HOME/.claude/atelier"
copy="$HOME/.atelier-release"

if [ "${CLAUDE_CODE_REMOTE:-}" != true ]; then
  echo "atelier-latest: not a cloud container, nothing changed."
  exit 0
fi
if [ -e "$home" ] && [ "$(readlink "$home" || true)" != "$copy" ]; then
  echo "atelier-latest: $home is there already and isn't this script's, so it was left alone."
  exit 0
fi

stop() {
  echo "atelier-latest: $1" >&2
  if [ -d "$copy/.git" ]; then echo "atelier-latest: still on $(git -C "$copy" describe --tags --always)." >&2; fi
  exit 1
}

if [ -d "$copy/.git" ] && [ -f "$repo/.atelier/session.json" ]; then
  echo "Atelier $(git -C "$copy" describe --tags --always), kept while a build is open."
  exit 0
fi
if [ ! -d "$copy/.git" ]; then
  git clone --quiet "$url" "$copy" || stop "couldn't clone $url. Say so in the thread, and don't claim an Atelier version."
else
  git -C "$copy" fetch --quiet --tags origin || stop "couldn't reach $url."
fi
release="$(git -C "$copy" tag --list 'v[0-9]*' --sort=-v:refname | sed -n 1p)"
[ -n "$release" ] || stop "found no release tag."
git -C "$copy" checkout --quiet --detach "$release" || stop "couldn't switch to $release."

mkdir -p "$HOME/.claude/commands" "$HOME/.claude/agents" "$HOME/.claude/skills"
ln -sfn "$copy" "$home"
link() { # <file or folder in Atelier> <folder to link it in>
  local dest
  dest="$2/$(basename "$1")"
  if [ -L "$dest" ] || [ ! -e "$dest" ]; then ln -sfn "$1" "$dest"; fi
}
for f in "$copy"/commands/*.md; do link "$f" "$HOME/.claude/commands"; done
for f in builder critic walker; do link "$copy/agents/$f.md" "$HOME/.claude/agents"; done
for f in spec taste-review figma-seam host-setup; do link "$copy/skills/$f" "$HOME/.claude/skills"; done

# Compares the files themselves, so nobody has to trust a version number written down somewhere.
code=0
differ="$(python3 -I -B "$copy/templates/ci/install.py" "$repo" --stale 2>&1)" || code=$?
if [ "$code" = 0 ]; then
  echo "This repo's copies of Atelier's checks match $release."
elif [ "$code" = 3 ]; then
  echo "This repo's copies of Atelier's checks differ from $release. Offer Bernardo a refresh pull request (AGENTS.md says how):"
  echo "$differ" | sed 1d
else
  echo "This repo's copies of Atelier's checks weren't compared: $differ"
fi
echo "Atelier $release is at ~/.claude/atelier. Read ~/.claude/atelier/global/CLAUDE.md now. A command or agent this session doesn't list yet is read from ~/.claude/atelier/commands/ or agents/ by path."
