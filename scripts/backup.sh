#!/bin/bash
# Daily snapshot of the award list database, run on the server by
# sabidos-game-awards-backup.timer. The last BACKUPS_KEPT snapshots are kept.
#
# VACUUM INTO writes a consistent copy while the site keeps running; it is
# made inside the container's volume and then copied out of it.
set -euo pipefail

CONTAINER=sabidos-game-awards
DATABASE=/data/sabidos-game-awards.sqlite
SNAPSHOT=/data/backup.sqlite
BACKUP_DIR="$HOME/backups/sabidos-game-awards"
BACKUPS_KEPT=7

mkdir -p "$BACKUP_DIR"

podman exec "$CONTAINER" node -e "
  const { rmSync } = require('node:fs')
  const { DatabaseSync } = require('node:sqlite')
  rmSync('$SNAPSHOT', { force: true })
  new DatabaseSync('$DATABASE', { readOnly: true }).exec(\"VACUUM INTO '$SNAPSHOT'\")
"
podman cp "$CONTAINER:$SNAPSHOT" "$BACKUP_DIR/sabidos-game-awards-$(date +%F).sqlite"
podman exec "$CONTAINER" rm -f "$SNAPSHOT"

# Newest first; everything past the kept ones goes.
ls -1t "$BACKUP_DIR"/sabidos-game-awards-*.sqlite | tail -n "+$((BACKUPS_KEPT + 1))" | xargs -r rm --
