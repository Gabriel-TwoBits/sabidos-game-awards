# Game Awards

A site where each friend records their own winners of the year in ten categories
(Jogo do Ano, Melhor Trilha Sonora, ... Melhor Herói, Melhor Vilão) and gets a
9:16 card, sized for an Instagram story, to share. There is no voting: every
list is one person's own picks. A page per year shows everyone's list.

- Typing a game name suggests matches from [IGDB](https://www.igdb.com), with
  cover, release year, developer and platforms. Hero and villain pick a game,
  then a character from it (IGDB's roster, or any typed name).
- Viewing lists is public. Creating or editing one needs the group password.
- Saving a new list shows an **edit key** (`XXXX-XXXX-XXXX`). The browser keeps
  it, and typing it at `/editar` reopens the list from any other device. Only a
  hash of the key is stored.
- Any year from 1972 to the current one can be filled in; the current year is
  the default.

## Stack

React + Vite on the client; Hono on Node 24 on the server, run straight from
TypeScript through Node's type stripping; SQLite through `node:sqlite`. The
card is exported to PNG with `html-to-image`. IGDB covers are relayed through
the server (`/api/img/...`) so the exported canvas is not tainted.

## IGDB credentials

IGDB authenticates with a Twitch application:

1. Sign in at <https://dev.twitch.tv/console/apps> (two-factor authentication
   must be on for the Twitch account).
2. Register an application: any name, OAuth redirect URL `http://localhost`,
   category *Application Integration*, client type *Confidential*.
3. Copy the **Client ID** and generate a **Client Secret**.

## Development

```sh
pnpm install
cp .env.example .env   # fill in the IGDB credentials and a GROUP_PASSWORD
pnpm dev               # API on :8788, UI on Vite's port with /api proxied
pnpm test
pnpm typecheck
```

## Deployment

The site runs on the homelab server as a rootless Podman container managed by a
Quadlet unit (`deploy/game-awards.container`), with the database in the
`game-awards-data` volume, listening on `127.0.0.1:8788`.

One-time setup on the server:

1. Create `~/personal-projects/game-awards/.env` holding only
   `IGDB_CLIENT_ID`, `IGDB_CLIENT_SECRET` and `GROUP_PASSWORD`, readable by
   its owner only (`chmod 600`; each deploy enforces it too).
2. Expose it through Tailscale Funnel on its own HTTPS port, leaving `:443` to
   what already uses it:

   ```sh
   tailscale funnel --bg --https=8443 http://127.0.0.1:8788
   ```

Every deploy after that:

```sh
pnpm ship
```

It copies the tree over, builds the image on the server, reinstalls the Quadlet
unit, restarts `game-awards.service` and checks that the API answers.

### Backups

`game-awards-backup.timer` snapshots the database once a day into
`~/backups/game-awards/` on the server, keeping the last seven. To restore one,
stop the service, copy the snapshot into the volume as `game-awards.sqlite`
(`podman volume inspect game-awards-data` gives its path), delete the
`-wal` and `-shm` files beside it, and start the service again.
