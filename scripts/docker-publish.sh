#!/usr/bin/env bash
# Build the Noctemyr images for amd64 + arm64 and push them to a registry (GitHub by default).
# Run by hand while the CI is off. Needs Docker with buildx and a login to the registry:
#   echo <token with write:packages> | docker login ghcr.io -u <github user> --password-stdin
#
# Usage: scripts/docker-publish.sh <version>          e.g. scripts/docker-publish.sh 0.1.0
#        PREFIX=ghcr.io/someone scripts/docker-publish.sh 0.1.0   (a fork)
#        PUSH_LATEST=0 ...                            (keep "latest" where it is)
set -euo pipefail

VERSION="${1:-}"
[ -n "$VERSION" ] || { echo "Usage: $0 <version>   (e.g. 0.1.0)" >&2; exit 1; }
PREFIX="${PREFIX:-ghcr.io/alexisvedrenne}"
PLATFORMS="${PLATFORMS:-linux/amd64,linux/arm64}"
PUSH_LATEST="${PUSH_LATEST:-1}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SOURCE="https://github.com/alexisvedrenne/noctaris"

docker buildx inspect noctaris-builder >/dev/null 2>&1 || docker buildx create --name noctaris-builder >/dev/null
docker buildx use noctaris-builder

publish() {
  local name="$1" context="$2"
  local tags=(-t "$PREFIX/$name:$VERSION")
  [ "$PUSH_LATEST" = "1" ] && tags+=(-t "$PREFIX/$name:latest")
  echo "==> $PREFIX/$name:$VERSION ($PLATFORMS)"
  docker buildx build --platform "$PLATFORMS" "${tags[@]}" \
    --label "org.opencontainers.image.source=$SOURCE" \
    --label "org.opencontainers.image.version=$VERSION" \
    --label "org.opencontainers.image.licenses=AGPL-3.0-or-later" \
    --push "$context"
}

publish noctaris-api "$ROOT/backend/Noctaris"
publish noctaris-web "$ROOT/frontend"
echo "Done. Self-hosters get it with: docker compose pull && docker compose up -d"
