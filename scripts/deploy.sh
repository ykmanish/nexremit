#!/usr/bin/env bash
# Runs ON THE SERVER. Installs a source archive as the new release of the app,
# keeping the previous one for rollback.
#
#   bash deploy.sh /tmp/remit-<sha>.tgz
#
# Layout (override with env vars):
#   APP_DIR   live release           default ~/remit
#   PM2_NAME  pm2 process name       default remit-desk
#   PORT      port the app listens on default 3400
#
# Keeps from the live release: .env.production.local (secrets) and any font file
# that isn't in git (licensed fonts stay on the server only).
set -euo pipefail

ARCHIVE="${1:?usage: deploy.sh /path/to/source.tgz}"
APP="${APP_DIR:-$HOME/remit}"
NEXT="${APP}-next"
PREV="${APP}-prev"
PM2_NAME="${PM2_NAME:-remit-desk}"
PORT="${PORT:-3400}"

log() { printf '\n▸ %s\n' "$*"; }

log "Unpacking $(basename "$ARCHIVE") into $NEXT"
rm -rf "$NEXT"
mkdir -p "$NEXT"
tar -xzf "$ARCHIVE" -C "$NEXT"

log "Carrying over secrets and server-only fonts"
test -f "$APP/.env.production.local" || { echo "Missing $APP/.env.production.local — set the server up first (see DEPLOY.md)."; exit 1; }
cp "$APP/.env.production.local" "$NEXT/.env.production.local"
chmod 600 "$NEXT/.env.production.local"
mkdir -p "$NEXT/src/app/fonts"
for font in "$APP"/src/app/fonts/*; do
  [ -e "$font" ] || continue
  [ -e "$NEXT/src/app/fonts/$(basename "$font")" ] || cp "$font" "$NEXT/src/app/fonts/"
done

log "Installing dependencies"
cd "$NEXT"
npm ci --no-audit --no-fund

log "Building"
npm run build

log "Switching releases"
pm2 stop "$PM2_NAME" >/dev/null
rm -rf "$PREV"
mv "$APP" "$PREV"
mv "$NEXT" "$APP"
pm2 restart "$PM2_NAME" --update-env >/dev/null

log "Health check on http://127.0.0.1:$PORT/login"
code=000
for _ in $(seq 1 20); do
  code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/login" || true)
  [ "$code" = 200 ] && break
  sleep 2
done

if [ "$code" != 200 ]; then
  echo "Health check failed (HTTP $code). Rolling back to the previous release."
  pm2 stop "$PM2_NAME" >/dev/null || true
  rm -rf "${APP}-failed"
  mv "$APP" "${APP}-failed"
  mv "$PREV" "$APP"
  pm2 restart "$PM2_NAME" --update-env >/dev/null
  exit 1
fi

pm2 save >/dev/null
rm -f "$ARCHIVE"
log "Deployed. Previous release kept at $PREV"
