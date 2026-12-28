#!/usr/bin/env bash
# Build the Noctemyr images for amd64 + arm64 and push them to a registry (GitHub by default), then write
# the GitHub release of the version (github-release.sh: tag, notes from CHANGELOG.md).
# Run by hand while the CI is off. Needs Docker with buildx and a login to the registry:
#   echo <token with write:packages> | docker login ghcr.io -u <github user> --password-stdin
#
# Usage: scripts/docker-publish.sh <version>          e.g. scripts/docker-publish.sh 0.1.0
#        PREFIX=ghcr.io/someone scripts/docker-publish.sh 0.1.0   (a fork)
#        PUSH_LATEST=0 ...                            (keep "latest" where it is; no release)
#        RELEASE=0 ...                                (images only)
#        scripts/docker-publish.sh docs               (only the documentation site)
#        scripts/docker-publish.sh demo               (only what prepares the tables of the public demo)
set -euo pipefail

VERSION="${1:-}"
[ -n "$VERSION" ] || { echo "Usage: $0 <version>   (e.g. 0.1.0)" >&2; exit 1; }
PREFIX="${PREFIX:-ghcr.io/alexisvedrenne}"
PLATFORMS="${PLATFORMS:-linux/amd64,linux/arm64}"
PUSH_LATEST="${PUSH_LATEST:-1}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SOURCE="https://github.com/alexisvedrenne/noctemyr"

docker buildx inspect noctaris-builder >/dev/null 2>&1 || docker buildx create --name noctaris-builder >/dev/null
docker buildx use noctaris-builder

publish() {
  local name="$1" context="$2"
  shift 2
  local tags=(-t "$PREFIX/$name:$VERSION")
  [ "$PUSH_LATEST" = "1" ] && tags+=(-t "$PREFIX/$name:latest")
  echo "==> $PREFIX/$name:$VERSION ($PLATFORMS)"
  docker buildx build --platform "$PLATFORMS" "${tags[@]}" \
    --label "org.opencontainers.image.source=$SOURCE" \
    --label "org.opencontainers.image.version=$VERSION" \
    --label "org.opencontainers.image.licenses=AGPL-3.0-or-later" \
    --push "$@" "$context"
}

# The documentation has no version of its own: always "latest".
if [ "$VERSION" = "docs" ]; then
  VERSION=latest PUSH_LATEST=0
  publish noctemyr-docs "$ROOT" -f "$ROOT/docs/Dockerfile"
  echo "Done. On the server: docker compose pull docs && docker compose up -d docs"
  exit 0
fi

# The public demo of the project (docker-compose.demo.yml): the service that prepares its tables.
if [ "$VERSION" = "demo" ]; then
  VERSION=latest PUSH_LATEST=0
  publish noctemyr-demo "$ROOT/docs/demo"
  exit 0
fi

# A release only for the project's own images. Checked first: better to know before a long build.
[ "$PREFIX" = "ghcr.io/alexisvedrenne" ] && [ "$PUSH_LATEST" = "1" ] || RELEASE=0
RELEASE="${RELEASE:-1}"
[ "$RELEASE" = "0" ] || "$ROOT/scripts/github-release.sh" "$VERSION" --check

publish noctemyr-api "$ROOT/backend/Noctaris"
publish noctemyr-web "$ROOT/frontend"
[ "$RELEASE" = "0" ] || "$ROOT/scripts/github-release.sh" "$VERSION"
echo "Done. Self-hosters get it with: docker compose pull && docker compose up -d"
