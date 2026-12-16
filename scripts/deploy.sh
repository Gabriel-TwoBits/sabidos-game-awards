#!/bin/bash
# Builds and restarts the site on the homelab server.
#
# The working tree is copied over, the image is built there with Podman, and
# the Quadlet units are (re)installed so systemd runs the new image and the
# site's own Tailscale node, along with the timer that snapshots the database
# daily. The server's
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

for secrets in .env .env.tailscale; do
    ssh "$REMOTE" "test -f $REMOTE_DIR/$secrets" || {
        echo "Missing $REMOTE_DIR/$secrets on $REMOTE: see the README's deployment setup." >&2
        exit 1
    }
done
# The secrets files are readable by their owner only.
ssh "$REMOTE" "chmod 600 $REMOTE_DIR/.env $REMOTE_DIR/.env.tailscale"

ssh "$REMOTE" "set -e
    cd $REMOTE_DIR
    podman build --pull=newer -t localhost/$SERVICE:latest .
    mkdir -p ~/.config/containers/systemd
    cp deploy/$SERVICE.pod deploy/$SERVICE.container deploy/$SERVICE-tailscale.container ~/.config/containers/systemd/
    mkdir -p ~/.config/systemd/user
    cp deploy/$SERVICE-backup.service deploy/$SERVICE-backup.timer ~/.config/systemd/user/
    systemctl --user daemon-reload
    # Through the pod: it stops once all its containers have, so restarting the
    # containers themselves leaves them nothing to start in.
    systemctl --user restart $SERVICE-pod
    systemctl --user enable --now $SERVICE-backup.timer"

sleep "$STARTUP_WAIT_SECONDS"
state=$(ssh "$REMOTE" "systemctl --user is-active $SERVICE" || true)
tailscale_state=$(ssh "$REMOTE" "systemctl --user is-active $SERVICE-tailscale" || true)
code=$(ssh "$REMOTE" "curl -s -o /dev/null -w '%{http_code}' $HEALTH_URL" || true)

printf '%s: %s\n%s-tailscale: %s\napi : HTTP %s\n' "$SERVICE" "$state" "$SERVICE" "$tailscale_state" "$code"

if [ "$state" != "active" ] || [ "$tailscale_state" != "active" ] || [ "$code" != "200" ]; then
    echo "Deploy failed. Logs: ssh $REMOTE 'journalctl --user -u $SERVICE -n 50'" >&2
    exit 1
fi

echo "OK"
