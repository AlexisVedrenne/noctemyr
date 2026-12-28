#!/usr/bin/env bash
# GitHub release of a version: tag vX.Y.Z on what is on master, notes taken from CHANGELOG.md.
# docker-publish.sh runs it: with --check before the build, then for real once the images are online.
#
# Usage: scripts/github-release.sh <version>             e.g. scripts/github-release.sh 0.4.3
#        scripts/github-release.sh <version> --check     says what is missing, changes nothing
# Needs the GitHub client, signed in (gh auth login). A release that exists is left as it is.
set -euo pipefail

VERSION="${1:-}"
MODE="${2:-}"
REPO="${REPO:-AlexisVedrenne/noctemyr}"
cd "$(dirname "$0")/.."
stop() { echo "Release $VERSION: $*" >&2; exit 1; }

[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || stop "the version looks like 0.4.3"
command -v gh >/dev/null || stop "the GitHub client is missing (https://cli.github.com)"
gh auth status >/dev/null 2>&1 || stop "sign in first: gh auth login"
if gh release view "v$VERSION" -R "$REPO" >/dev/null 2>&1; then
  echo "Release v$VERSION already exists: left as it is."
  exit 0
fi

# The section of the version, each item on one line: GitHub would keep the line breaks.
notes="$(tr -d '\r' < CHANGELOG.md | awk -v v="$VERSION" '
  /^## / { on = index($0, "## [" v "]") == 1; next }
  /^\[[0-9.]+\]: / { next }
  !on { next }
  /^  / { sub(/^ +/, ""); line = line " " $0; next }
  { if (started) print line; line = $0; started = 1 }
  END { if (started) print line }' | sed '/./,$!d')"
[ -n "$notes" ] || stop "no \"## [$VERSION]\" section in CHANGELOG.md"

commit="$(git rev-parse HEAD)"
[ "$(gh api "repos/$REPO/commits/master" --jq .sha)" = "$commit" ] ||
  stop "master on GitHub is not at this commit: git push origin dev && git push origin dev:master"
if [ "$MODE" = "--check" ]; then
  [ -z "$(git status --porcelain)" ] || stop "changes are not committed (git status)"
  echo "Release v$VERSION: ready."
  exit 0
fi

gh release create "v$VERSION" -R "$REPO" --target "$commit" --title "Noctemyr $VERSION" --notes-file - <<EOF
$notes

---

**Update:** [back up](https://noctemyr.com/host/update-and-backup), then \`docker compose pull && docker compose up -d\`.
**New here?** [Try it in your browser](https://demo.noctemyr.com), without an account, or [install it](https://noctemyr.com/host/).
EOF
