#!/usr/bin/env bash
# For a cloud container whose preinstalled Playwright browsers are a different build from the one this repo's
# Playwright asks for, and where nothing can be downloaded. It makes a folder that offers the installed builds under
# the names this Playwright looks for, and prints the folder:
#
#   PLAYWRIGHT_BROWSERS_PATH="$(bash tools/cloud-browsers.sh)" npm run e2e:gate
#
# Where the right builds are already there (a laptop, CI), it prints the folder in use and changes nothing.
# The browser is then a little older or newer than the pinned one, so CI stays the check that counts. Say in the
# pull request's Floor that the run used the container's browser.
set -euo pipefail
cd "$(dirname "$0")/.."

have="${PLAYWRIGHT_BROWSERS_PATH:-}"
if [ -z "$have" ] || [ ! -d "$have" ]; then
  echo "${have}"
  exit 0
fi

out="${TMPDIR:-/tmp}/pw-cloud-browsers"
mkdir -p "$out"
missing=0
while read -r name revision; do
  dir="${name//-/_}-${revision}"
  if [ -d "$have/$dir" ]; then
    ln -sfn "$have/$dir" "$out/$dir"
    continue
  fi
  # Any installed build of the same browser stands in.
  found="$(find "$have" -maxdepth 1 -type d -name "${name//-/_}-[0-9]*" | sort -V | tail -n 1)"
  if [ -z "$found" ]; then
    echo "cloud-browsers: no installed build of $name in $have" >&2
    exit 1
  fi
  ln -sfn "$found" "$out/$dir"
  missing=1
done < <(node -e '
  const { browsers } = JSON.parse(require("fs").readFileSync("node_modules/playwright-core/browsers.json", "utf8"));
  for (const b of browsers) if (["chromium", "chromium-headless-shell", "ffmpeg"].includes(b.name)) console.log(b.name, b.revision);
')

if [ "$missing" = 0 ]; then echo "$have"; else echo "$out"; fi
