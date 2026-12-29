# Sabidos Game Awards

The Sabidos' own game awards: a site where each friend records their winners of
the year in ten categories (Game of the Year, Soundtrack, ... Hero, Villain)
and gets a 9:16 card, sized for an Instagram story, to share. There is no
voting: every list is one person's own picks. A page per year shows everyone's
list, which opens either as a ceremony, one envelope at a time, or as a page to
read. The site speaks Brazilian Portuguese and English, picked from the
browser's language.

- Typing a game name suggests matches from [IGDB](https://www.igdb.com), with
  cover, release date, developer, platforms, genres and score. Hero and
  villain pick a game, then a character from it (IGDB's roster, or any typed
  name).
- Each list can carry its **candidates**: the games the person finished that
  year, every one of them up for every category. Pasting a column of game
  names (say, from a spreadsheet of finished games) matches each name to its
  best IGDB result, and names IGDB does not find are left to search by hand.
  The candidates come first in each category's search, close the ceremony and
  fill a section of the list page.
- Viewing lists is public. Creating or editing one needs the group password.
- Saving a new list shows an **edit key** (`XXXX-XXXX-XXXX`). The browser keeps
  it, and typing it at `/editar` reopens the list from any other device. Only a
  hash of the key is stored.
- The owner can **archive** a list, which hides it from everyone without its edit
  key, or delete it for good. Each person shows one list per year: with no
  accounts, that is checked against the edit keys the browser holds.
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
Quadlet unit (`deploy/sabidos-game-awards.container`), with the database in the
`sabidos-game-awards-data` volume. It shares a pod
(`deploy/sabidos-game-awards.pod`) with its own Tailscale node, and the pod
listens on `127.0.0.1:8788`.

One-time setup on the server:

1. Create `~/personal-projects/sabidos-game-awards/.env` holding only
   `IGDB_CLIENT_ID`, `IGDB_CLIENT_SECRET` and `GROUP_PASSWORD`, readable by
   its owner only (`chmod 600`; each deploy enforces it too).
2. Create `~/personal-projects/sabidos-game-awards/.env.tailscale` holding
   `TS_AUTHKEY=` and a one-off, non-ephemeral auth key from the Tailscale admin
   console. The site's own node, `sabidos`, joins the tailnet with it and
   serves the site through Funnel at `https://sabidos.<tailnet>.ts.net`
   (`deploy/sabidos-game-awards-tailscale.container`). Once the node shows up
   in the admin console, disable its key expiry, or it drops off the tailnet
   and the site goes offline when the key expires.

Every deploy after that:

```sh
pnpm ship
```

It copies the tree over, builds the image on the server, reinstalls the Quadlet
units, restarts the site and its Tailscale node, and checks that the API
answers.

### Backups

`sabidos-game-awards-backup.timer` snapshots the database once a day into
`~/backups/sabidos-game-awards/` on the server, keeping the last seven. To
restore one, stop the service, copy the snapshot into the volume as
`sabidos-game-awards.sqlite` (`podman volume inspect sabidos-game-awards-data`
gives its path), delete the `-wal` and `-shm` files beside it, and start the
service again.
