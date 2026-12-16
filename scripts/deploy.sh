#!/bin/bash
# Builds and restarts the site on the homelab server.
#
# The working tree is copied over, the image is built there with Podman, and
# the Quadlet unit is (re)installed so systemd runs the new image, along with
# the timer that snapshots the database daily. The server's
# .env is never touched: it holds the production secrets.
#
# The SSH destination comes from ~/.ssh/config. Override with
# SABIDOS_GAME_AWARDS_REMOTE to deploy somewhere else.
set -euo pipefail

REMOTE=${SABIDOS_GAME_AWARDS_REMOTE:-server}
REMOTE_DIR=personal-projects/sabidos-game-awards
SERVICE=sabidos-game-awards
HEALTH_URL=http://127.0.0.1:8788/api/years
# Seconds the new container gets to start before the health check.
STARTUP_WAIT_SECONDS=5
REPO_ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)

cd "$REPO_ROOT"

# Excluded paths are also protected from --delete, which keeps the server's .env.
# Any .env variant stays local; only the example travels.
rsync -a --delete \
      --exclude='.git/' \
      --exclude='node_modules/' \
      --exclude='dist/' \
      --exclude='data/' \
      --include='.env.example' \
      --exclude='.env*' \
      ./ "$REMOTE:$REMOTE_DIR/"

ssh "$REMOTE" "test -f $REMOTE_DIR/.env" || {
    echo "Missing $REMOTE_DIR/.env on $REMOTE: create it from .env.example first." >&2
    exit 1
}
# The secrets file is readable by its owner only.
ssh "$REMOTE" "chmod 600 $REMOTE_DIR/.env"

ssh "$REMOTE" "set -e
    cd $REMOTE_DIR
    podman build --pull=newer -t localhost/$SERVICE:latest .
    mkdir -p ~/.config/containers/systemd
    cp deploy/$SERVICE.container ~/.config/containers/systemd/
    mkdir -p ~/.config/systemd/user
    cp deploy/$SERVICE-backup.service deploy/$SERVICE-backup.timer ~/.config/systemd/user/
    systemctl --user daemon-reload
    systemctl --user restart $SERVICE
    systemctl --user enable --now $SERVICE-backup.timer"

sleep "$STARTUP_WAIT_SECONDS"
state=$(ssh "$REMOTE" "systemctl --user is-active $SERVICE" || true)
code=$(ssh "$REMOTE" "curl -s -o /dev/null -w '%{http_code}' $HEALTH_URL" || true)

printf '%s: %s\napi : HTTP %s\n' "$SERVICE" "$state" "$code"

if [ "$state" != "active" ] || [ "$code" != "200" ]; then
    echo "Deploy failed. Logs: ssh $REMOTE 'journalctl --user -u $SERVICE -n 50'" >&2
    exit 1
fi

echo "OK"
