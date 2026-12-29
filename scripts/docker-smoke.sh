#!/usr/bin/env bash
# Docker smoke test: builds the image (unless IMAGE is set and SKIP_BUILD=1), starts it with
# compose.yaml and checks the health check, the setup page, the user, the hardening, saving data, a backup and
# that the data survives a new container. Uses its own compose project and volumes, never a .env file.
set -euo pipefail
cd "$(dirname "$0")/.."

IMAGE="${IMAGE:-batzen:smoke}"
PORT="${PORT:-4390}"
PROJECT="batzen-smoke"
TAG="smoke-test"
URL="http://127.0.0.1:$PORT"
TMP="$(mktemp -d)"
JAR="$TMP/cookies"

unset BACKUP_PATH HOST_PORT BACKUP_HOUR BACKUP_KEEP COMPOSE_FILE COMPOSE_PROFILES
export BATZEN_TAG="$TAG"

printf 'services:\n  batzen:\n    ports: !override\n      - "127.0.0.1:%s:3000"\n' "$PORT" >"$TMP/port.yaml"

compose() {
	docker compose --env-file /dev/null -p "$PROJECT" -f compose.yaml -f "$TMP/port.yaml" "$@"
}

cleanup() {
	compose down -v --timeout 5 >/dev/null 2>&1 || true
	docker image rm "ghcr.io/sg303/batzen:$TAG" >/dev/null 2>&1 || true
	rm -rf "$TMP"
}
trap cleanup EXIT

fail() {
	echo "FAIL: $*" >&2
	compose logs >&2 || true
	exit 1
}

start() {
	local status="starting"
	compose up -d --pull never --force-recreate || fail "the container did not start"
	for _ in $(seq 1 60); do
		status="$(docker inspect -f '{{.State.Health.Status}}' "$(compose ps -aq batzen)")"
		[ "$status" = healthy ] && return
		sleep 1
	done
	fail "the container is $status"
}

# post <path> <form data>: sends a form like the browser does and expects a JSON answer without failure
post() {
	local answer
	answer="$(curl -fsS -b "$JAR" -c "$JAR" -H "Origin: $URL" -H 'Accept: application/json' -H 'x-sveltekit-action: true' --data "$2" "$URL$1")" ||
		fail "POST $1"
	case "$answer" in
	*'"type":"failure"'* | *'"type":"error"'*) fail "POST $1 was refused" ;;
	esac
}

# The number of items in the export, which needs the login
items() {
	curl -fsS -b "$JAR" "$URL/export" | grep -o '"categoryId"' | wc -l
}

if [ "${SKIP_BUILD:-0}" != 1 ]; then docker build -t "$IMAGE" .; fi
compose down -v --timeout 5 >/dev/null 2>&1 || true
docker tag "$IMAGE" "ghcr.io/sg303/batzen:$TAG"

start
echo "ok: starts with compose.yaml and turns healthy"

version="$(sed -n 's/^[[:space:]]*"version": "\(.*\)",$/\1/p' package.json)"
health="$(curl -fsS "$URL/api/health")" || fail "/api/health does not answer"
[ "$health" = "{\"status\":\"ok\",\"version\":\"$version\"}" ] || fail "/api/health answers $health"
echo "ok: /api/health answers without a login"

# A fresh database shows the setup page
curl -fsS -o /dev/null "$URL/einrichten" || fail "/einrichten does not answer"
echo "ok: the setup page answers"

uid="$(compose exec -T batzen id -u)"
[ "$uid" = 1000 ] || fail "runs as UID $uid instead of 1000"
echo "ok: runs as UID 1000"

# The home folder belongs to the user of the app, so only a read-only file system stops this
compose exec -T batzen sh -c 'touch /home/node/x 2>/dev/null' && fail "the file system is not read-only"
[ "$(compose exec -T batzen sed -n 's/^CapBnd:[[:space:]]*0*//p; s/^NoNewPrivs:[[:space:]]*/n/p' /proc/self/status | tr -d '\n')" = n1 ] ||
	fail "the container has capabilities or may gain privileges"
echo "ok: runs hardened (read-only, no capabilities, no new privileges)"

code="$(compose exec -T batzen cat /data/setup-code)" || fail "no code for the first account"
[ "$(compose exec -T batzen stat -c %a /data/setup-code)" = 600 ] || fail "others can read the setup code"
compose logs batzen 2>&1 | grep -q 'the one-time code for the first one is in /data/setup-code' || fail "the log does not name the file with the code"
if compose logs batzen 2>&1 | grep -qF "$code"; then fail "the log contains the setup code"; fi
post /einrichten "code=$code&username=smoke&password=smoke-test-1234&repeat=smoke-test-1234"
compose exec -T batzen test ! -e /data/setup-code || fail "the setup code was not deleted"
echo "ok: the first account needs the code from the server"
post '/einstellungen?/sample' ''
before="$(items)"
[ "$before" -gt 0 ] || fail "no items after loading the sample data"
post '/einstellungen?/backup' ''
compose exec -T batzen sh -c 'ls /backups' | grep -Eq '^batzen-[0-9-]{10}\.db$' || fail "no backup in /backups"
echo "ok: saves data and writes a backup"

key="$(curl -fsS -b "$JAR" -H "Origin: $URL" -H 'Accept: application/json' -H 'x-sveltekit-action: true' --data 'name=smoke' "$URL/einstellungen?/createKey" | grep -oE 'batzen_[A-Za-z0-9_-]{43}')" ||
	fail "no API key"
curl -fsS -H "Authorization: Bearer $key" "$URL/api/v1/overview" | grep -Eq '"freePerMonth":-?[0-9]+' || fail "the API does not answer with a key"
[ "$(curl -s -o /dev/null -w '%{http_code}' -b "$JAR" -H "Authorization: Bearer ${key}x" "$URL/api/v1/overview")" = 401 ] || fail "the API accepts a wrong key"
if compose logs batzen 2>&1 | grep -qF "$key"; then fail "the log contains the API key"; fi
echo "ok: the API answers with a key and only with the right one"

start
[ "$(items)" = "$before" ] || fail "the data did not survive a new container"
echo "ok: login and data survive a new container"
# An invalid setting stops the start instead of running with a default
compose stop --timeout 5 >/dev/null 2>&1
invalid="$(BACKUP_KEEP=not-a-number compose run -d --no-deps batzen 2>/dev/null)" || fail "cannot run the container"
status="$(timeout 30 docker wait "$invalid")" || status="none, it keeps running"
output="$(docker logs "$invalid" 2>&1)"
docker rm -f "$invalid" >/dev/null
[ "$status" = 1 ] || fail "an invalid setting ends with exit code $status instead of 1"
grep -q 'ERROR Invalid setting: BACKUP_KEEP must be a whole number' <<<"$output" || fail "no message about the invalid setting"
if grep -q 'not-a-number' <<<"$output"; then fail "the message contains the invalid value"; fi
echo "ok: an invalid setting stops the start, the message names it without its value"
echo "Docker smoke test passed"
