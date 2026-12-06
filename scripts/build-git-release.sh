#!/usr/bin/env bash
# Builds packages/happy-dom and tags a commit that contains the built package at the repository root,
# so it can be installed from GitHub without a build step: "happy-dom": "github:i-doll/happy-dom#v<version>".
#
# Usage: scripts/build-git-release.sh <version> [source-ref] [--push]
# Example: scripts/build-git-release.sh 21.0.4-idoll.1 master --push
#
# The tag commit has the source commit as its parent and holds the same files as "npm pack".
# Commits and tags are signed with the local git signing configuration.

set -euo pipefail

VERSION="${1:?Usage: scripts/build-git-release.sh <version> [source-ref] [--push]}"
SOURCE_REF="${2:-HEAD}"
PUSH="${3:-}"
TAG="v${VERSION}"

REPO_ROOT="$(git rev-parse --show-toplevel)"
SOURCE_SHA="$(git -C "$REPO_ROOT" rev-parse --verify "${SOURCE_REF}^{commit}")"

if git -C "$REPO_ROOT" rev-parse -q --verify "refs/tags/${TAG}" >/dev/null; then
	echo "Tag ${TAG} already exists." >&2
	exit 1
fi

WORK_DIR="$(mktemp -d)"
cleanup() {
	git -C "$REPO_ROOT" worktree remove --force "$WORK_DIR/source" >/dev/null 2>&1 || true
	rm -rf "$WORK_DIR"
}
trap cleanup EXIT

echo "Building happy-dom ${VERSION} from ${SOURCE_SHA}"

git -C "$REPO_ROOT" worktree add --detach "$WORK_DIR/source" "$SOURCE_SHA" >/dev/null
cd "$WORK_DIR/source"
npm ci --no-audit --no-fund --ignore-scripts

cd packages/happy-dom
npm pkg set version="$VERSION"
# Compiles the committed sources as they are, without regenerating the CSS property and public suffix lists.
../../node_modules/.bin/tsc
node ./bin/build-version-file.cjs
npm pack --pack-destination "$WORK_DIR" >/dev/null

mkdir "$WORK_DIR/package"
tar -xzf "$WORK_DIR/happy-dom-${VERSION}.tgz" -C "$WORK_DIR/package" --strip-components=1

cd "$REPO_ROOT"
export GIT_INDEX_FILE="$WORK_DIR/index"
git --work-tree="$WORK_DIR/package" add --all --force .
TREE_SHA="$(git write-tree)"
unset GIT_INDEX_FILE

COMMIT_SHA="$(git commit-tree -S "$TREE_SHA" -p "$SOURCE_SHA" -m "chore: Builds happy-dom ${VERSION} from ${SOURCE_SHA}")"
git tag -s "$TAG" "$COMMIT_SHA" -m "happy-dom ${VERSION} (built from ${SOURCE_SHA})"

echo "Tagged ${TAG} at ${COMMIT_SHA}"

if [ "$PUSH" = "--push" ]; then
	git push origin "refs/tags/${TAG}"
fi
