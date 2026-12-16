import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { serve } from "@hono/node-server"
import { serveStatic } from "@hono/node-server/serve-static"
import { createApp } from "./app.ts"
import { openAwardListStore } from "./db.ts"
import { env } from "./env.ts"
import { createIgdbClient } from "./igdb.ts"

const CLIENT_BUILD_DIR = "./dist/client"
const ASSETS_SEGMENT = "/assets/"
const SECONDS_PER_YEAR = 60 * 60 * 24 * 365

/** Node waits 5 minutes for a slow request by default; nothing here needs that long. */
const REQUEST_TIMEOUT_MS = 30_000
const HEADERS_TIMEOUT_MS = 10_000

/**
 * In the container the published port reaches the server only on all
 * interfaces; in development, with the real secrets, only this machine may.
 */
const ALL_INTERFACES = "0.0.0.0"
const LOOPBACK = "127.0.0.1"

/**
 * Vite stamps a content hash into each asset name, so assets are cached for
 * good; index.html names the current ones and must always be revalidated.
 */
const IMMUTABLE_CACHE = `public, max-age=${SECONDS_PER_YEAR}, immutable`
const REVALIDATE_CACHE = "no-cache"

const app = createApp({
  store: openAwardListStore(env.dataDir),
  igdb: createIgdbClient({ clientId: env.igdbClientId, clientSecret: env.igdbClientSecret }),
  groupPassword: env.groupPassword,
})

// In development Vite serves the UI and proxies /api here instead.
if (env.isProduction) {
  app.use(
    "/*",
    serveStatic({
      root: CLIENT_BUILD_DIR,
      onFound: (path, c) => {
        c.header("Cache-Control", path.includes(ASSETS_SEGMENT) ? IMMUTABLE_CACHE : REVALIDATE_CACHE)
      },
    }),
  )

  // Client-side routes (/2026, /lista/abc...) all boot from the same page.
  const indexHtml = await readFile(join(CLIENT_BUILD_DIR, "index.html"), "utf8")
  app.get("*", (c) => {
    c.header("Cache-Control", REVALIDATE_CACHE)
    return c.html(indexHtml)
  })
}

const hostname = env.isProduction ? ALL_INTERFACES : LOOPBACK

const server = serve(
  {
    fetch: app.fetch,
    port: env.port,
    hostname,
    serverOptions: { requestTimeout: REQUEST_TIMEOUT_MS, headersTimeout: HEADERS_TIMEOUT_MS },
  },
  (info) => {
    console.log(`Sabidos Game Awards server listening on http://${hostname}:${info.port}`)
  },
)

/**
 * In the container Node runs as PID 1, which the kernel exempts from default
 * signal handling: without these, `podman stop` waits out its timeout and
 * kills the process.
 */
function shutdown(signal: NodeJS.Signals): void {
  console.log(`${signal} received, shutting down`)
  server.close(() => process.exit(0))
}

process.on("SIGTERM", shutdown)
process.on("SIGINT", shutdown)
