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

const server = serve({ fetch: app.fetch, port: env.port }, (info) => {
  console.log(`Game Awards server listening on http://localhost:${info.port}`)
})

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
