#!/usr/bin/env bash
# Usage: bash docker/smoke-test.sh <image>
set -euo pipefail

# Match the hardening suggested in the README.
id=$(docker run -d --read-only --tmpfs /tmp --cap-drop ALL -p 127.0.0.1::8080 "$1")
trap 'docker logs "$id"; docker rm -f "$id" >/dev/null' EXIT
base=http://$(docker port "$id" 8080/tcp)

page=$(curl -fsS --retry 10 --retry-delay 1 --retry-all-errors "$base/")
grep -q '<title>Knocker Web</title>' <<<"$page"

script=$(grep -o 'assets/[^"]*\.js' <<<"$page")
headers=$(curl -fsS -o /dev/null -D - "$base/$script")
grep -qi '^content-type: application/javascript' <<<"$headers"
grep -qi '^cache-control: max-age=31536000' <<<"$headers"

headers=$(curl -fsS -o /dev/null -D - "$base/manifest.webmanifest")
grep -qi '^content-type: application/manifest+json' <<<"$headers"
grep -qi '^cache-control: no-cache' <<<"$headers"

test "$(curl -s -o /dev/null -w '%{http_code}' "$base/missing")" = 404
test "$(docker exec "$id" id -u)" != 0

for _ in {1..40}; do
    [[ $(docker inspect -f '{{.State.Health.Status}}' "$id") == healthy ]] && exit 0
    sleep 1
done
echo 'Container never became healthy' >&2
exit 1
