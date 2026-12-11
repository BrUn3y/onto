#!/bin/sh
# First install only. Run from a verified Onto deployment bundle.
set -eu
cd -- "$(dirname -- "$0")"
app=/opt/onto-demo
unit=/etc/systemd/system/onto-demo.service
env=/etc/onto-demo.env

if [ "$(id -u)" -ne 0 ]; then
  echo 'Run with sudo.' >&2
  exit 1
fi
for path in "$app" "$unit" "$env" /var/lib/onto-demo /var/lib/private/onto-demo; do
  if [ -e "$path" ] || [ -L "$path" ]; then
    printf 'Refusing to overwrite %s.\n' "$path" >&2
    exit 1
  fi
done
if systemctl cat onto-demo.service >/dev/null 2>&1; then
  echo 'The Onto service already exists; refusing to change it.' >&2
  exit 1
fi
if ! command -v curl >/dev/null 2>&1; then
  echo 'Install curl for the local health check and retry.' >&2
  exit 1
fi
if ! listeners=$(ss -H -ltn 'sport = :8011') || [ -n "$listeners" ]; then
  echo 'Could not confirm that port 8011 is free.' >&2
  exit 1
fi
if ! python3.12 -c 'import ensurepip' >/dev/null 2>&1; then
  echo 'Missing Python venv support. On Ubuntu 24.04 install python3.12-venv and retry.' >&2
  exit 1
fi

mkdir -m 0755 "$app"
# The app and venv are immutable to the service user. systemd owns its writable state.
install -m 0644 app.py agent_budget.py briefs.py requirements.txt "$app/"
python3.12 -m venv "$app/.venv"
"$app/.venv/bin/python" -m pip --isolated --disable-pip-version-check install \
  --index-url https://pypi.org/simple --no-cache-dir --no-compile --only-binary=:all: \
  --require-hashes --no-deps -r "$app/requirements.txt"
(umask 077; set -C; python3.12 -c 'import secrets; print("ONTO_DEMO_KEY=" + secrets.token_urlsafe(32))' > "$env")
install -m 0644 onto-demo.service "$unit"
systemctl daemon-reload
systemctl enable --now onto-demo.service

for attempt in 1 2 3 4 5 6 7 8 9 10; do
  if curl -fsS --max-time 2 http://127.0.0.1:8011/healthz 2>/dev/null; then
    printf '\n'
    test "$(curl -sS --max-time 2 -o /dev/null -w '%{http_code}' http://127.0.0.1:8011/api/capabilities)" = 401
    printf '%s\n' 'Onto is healthy on loopback; Caddy was not changed.'
    exit 0
  fi
  sleep 1
done
printf '%s\n' 'Health check failed. Inspect: sudo journalctl -u onto-demo.service -n 30 --no-pager' >&2
exit 1
