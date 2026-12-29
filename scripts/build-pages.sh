#!/usr/bin/env bash
# Usage: bash scripts/build-pages.sh [../knocker/site]
set -euo pipefail

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
site=${1:-}
if [[ -z "$site" ]]; then
    repo=https://github.com/FarisZR/knocker.git
    branch=main
    # A companion PR can preview both changes before the homepage is merged.
    if [[ ${GITHUB_EVENT_NAME:-} == pull_request && -n ${GITHUB_HEAD_REF:-} ]] &&
        git ls-remote --exit-code --heads "$repo" "refs/heads/$GITHUB_HEAD_REF" >/dev/null; then
        branch=$GITHUB_HEAD_REF
    fi
    git clone --quiet --depth 1 --branch "$branch" "$repo" "$work/knocker"
    site=$work/knocker/site
    git -C "$work/knocker" rev-parse HEAD:site > "$work/site-revision.txt"

    # Site-only changes arrive from another repository. Skip unchanged scheduled builds.
    if [[ ${GITHUB_EVENT_NAME:-} == schedule ]]; then
        git fetch --quiet --depth 1 origin cloudflare-pages
        if git show FETCH_HEAD:site-revision.txt | cmp -s - "$work/site-revision.txt"; then
            echo "Homepage is current."
            echo "unchanged=true" >> "$GITHUB_OUTPUT"
            exit 0
        fi
    fi
fi

test -f "$site/index.html"
test ! -e "$site/web"
pnpm build --mode pages
mv dist "$work/web"
cp -R "$site" dist
mv "$work/web" dist/web
if [[ -f "$work/site-revision.txt" ]]; then
    cp "$work/site-revision.txt" dist/
fi

if [[ ${GITHUB_REF:-} =~ ^refs/pull/([0-9]+)/merge$ ]]; then
    preview="/pr-preview/pr-${BASH_REMATCH[1]}"
    # A preview must not replace the production PWA on the same origin.
    jq --arg id "$preview/" '.id = $id' dist/web/manifest.webmanifest > "$work/preview.webmanifest"
    mv "$work/preview.webmanifest" dist/web/manifest.webmanifest
    sed -i "s|knocker.fariszr.com/knocker-v2.png|knocker.fariszr.com$preview/knocker-v2.png|g" dist/index.html
fi

# Keep the original manifest URL and app ID for existing home-screen installs.
jq '.start_url = "./web/" | .scope = "./web/" |
    (.icons[], .screenshots[]).src |= sub("^\\./"; "./web/")' \
    dist/web/manifest.webmanifest > dist/manifest.webmanifest
