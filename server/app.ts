/**
 * HTTP routes. Built by a factory so tests can run them against an in-memory
 * store and a fake IGDB client.
 *
 * Reading published award lists is public. Searching IGDB, writing award lists
 * and finding one by its edit key sit behind the group password, sent by the
 * client in `X-Group-Password`.
 * Editing, archiving or deleting an award list also needs its edit key, in
 * `X-Edit-Key`. An archived list can be read only with that key; to anyone else
 * it does not exist.
 */

import type { Context, Next } from "hono"
import { Hono } from "hono"
import { bodyLimit } from "hono/body-limit"
import { secureHeaders } from "hono/secure-headers"
import { HTTP_STATUS } from "../shared/http.ts"
import { IMAGE_ID_PATTERN, IMAGE_SIZES, type ImageSize } from "../shared/awardList.ts"
import type { AwardListStore } from "./db.ts"
import { IgdbError, type IgdbClient } from "./igdb.ts"
import { hashEditKey, newAwardListId, newEditKey, passwordMatches } from "./secrets.ts"
import { isPositiveInteger, parseAwardListInput, parseYear } from "./validation.ts"

const GROUP_PASSWORD_HEADER = "X-Group-Password"
const GAME_ID_PATTERN = /^[1-9]\d*$/
const EDIT_KEY_HEADER = "X-Edit-Key"
/** The year listing takes every key a browser holds, in one header. */
const EDIT_KEY_SEPARATOR = ","

const IGDB_IMAGE_BASE = "https://images.igdb.com/igdb/image/upload"
const SECONDS_PER_YEAR = 60 * 60 * 24 * 365
/** An IGDB image id always names the same picture, so a copy never goes stale. */
const IMMUTABLE_CACHE = `public, max-age=${SECONDS_PER_YEAR}, immutable`
/** Every relayed URL ends in .jpg, which IGDB always serves as JPEG. */
const IMAGE_CONTENT_TYPE = "image/jpeg"
const IMAGE_FETCH_TIMEOUT_MS = 10_000

const MS_PER_MINUTE = 60_000
/** Wrong group passwords tolerated per window before every password check is refused. */
const MAX_PASSWORD_FAILURES_PER_WINDOW = 20
const PASSWORD_FAILURE_WINDOW_MS = 15 * MS_PER_MINUTE

/**
 * Far above any group of friends, and it keeps the public year listing, which
 * returns every list of the year at once, a few MB at most.
 */
export const MAX_AWARD_LISTS_PER_YEAR = 100

const BYTES_PER_KIB = 1024
/**
 * A game at the bounds validation allows is about 4 KiB of JSON, so ten picks
 * and MAX_CANDIDATES candidates stay under 700 KiB.
 */
const MAX_REQUEST_BODY_BYTES = 1024 * BYTES_PER_KIB

export interface AppDeps {
  store: AwardListStore
  igdb: IgdbClient
  groupPassword: string
}

function isImageSize(value: string): value is ImageSize {
  return (IMAGE_SIZES as readonly string[]).includes(value)
}

/** Maps an IGDB failure to what the browser can act on. */
function igdbFailure(c: Context, error: unknown): Response {
  console.error(error)
  if (error instanceof IgdbError && error.status === HTTP_STATUS.tooManyRequests) {
    return c.json({ error: "igdb_rate_limited" }, HTTP_STATUS.serviceUnavailable)
  }
  return c.json({ error: "igdb_unavailable" }, HTTP_STATUS.badGateway)
}

async function readJson(c: Context): Promise<unknown> {
  return c.req.json().catch(() => null)
}

export function createApp({ store, igdb, groupPassword }: AppDeps): Hono {
  const app = new Hono()

  // First, so the client build main.ts serves from this app gets the headers too.
  // The share card export draws images from data: and blob: URLs, and resolves
  // font URLs through a <base> pointing at this origin's stylesheet.
  app.use(
    "*",
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "blob:"],
        fontSrc: ["'self'"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
      xFrameOptions: "DENY",
    }),
  )

  // Counts streamed bytes too, so a body without Content-Length is cut off as well.
  app.use(
    "/api/*",
    bodyLimit({
      maxSize: MAX_REQUEST_BODY_BYTES,
      onError: (c) => c.json({ error: "body_too_large" }, HTTP_STATUS.payloadTooLarge),
    }),
  )

  // TRADEOFF: one counter for everyone, since behind Tailscale Funnel every
  // request arrives from the same local address; whoever floods it locks the
  // group out of writing until the window ends. Per-client buckets need a
  // client IP the proxy vouches for.
  let passwordFailures = 0
  let failureWindowStart = Date.now()

  async function requireGroupPassword(c: Context, next: Next): Promise<Response | void> {
    const now = Date.now()
    if (now - failureWindowStart >= PASSWORD_FAILURE_WINDOW_MS) {
      passwordFailures = 0
      failureWindowStart = now
    }
    if (passwordFailures >= MAX_PASSWORD_FAILURES_PER_WINDOW) {
      return c.json({ error: "too_many_attempts" }, HTTP_STATUS.tooManyRequests)
    }

    const candidate = c.req.header(GROUP_PASSWORD_HEADER)
    if (candidate === undefined || !passwordMatches(candidate, groupPassword)) {
      passwordFailures++
      return c.json({ error: "wrong_password" }, HTTP_STATUS.unauthorized)
    }
    await next()
  }

  function opensAwardList(c: Context, id: string): boolean {
    const editKey = c.req.header(EDIT_KEY_HEADER)
    return editKey !== undefined && hashEditKey(editKey) === store.editKeyHashOf(id)
  }

  async function requireEditKey(c: Context, next: Next): Promise<Response | void> {
    const id = c.req.param("id") ?? ""
    if (store.editKeyHashOf(id) === null) {
      return c.json({ error: "not_found" }, HTTP_STATUS.notFound)
    }
    if (!opensAwardList(c, id)) {
      return c.json({ error: "wrong_edit_key" }, HTTP_STATUS.forbidden)
    }
    await next()
  }

  /** Lets the client check the password before showing the award list form. */
  app.post("/api/session", requireGroupPassword, (c) => c.body(null, HTTP_STATUS.noContent))

  app.get("/api/games", requireGroupPassword, async (c) => {
    const query = c.req.query("q") ?? ""
    try {
      return c.json({ games: await igdb.searchGames(query) })
    } catch (error) {
      return igdbFailure(c, error)
    }
  })

  app.get("/api/games/:id/characters", requireGroupPassword, async (c) => {
    const rawId = c.req.param("id") ?? ""
    const gameId = Number(rawId)
    // Digits only: Number() would also read "0x10" or "1e3" as an id.
    if (!GAME_ID_PATTERN.test(rawId) || !isPositiveInteger(gameId)) {
      return c.json({ error: "invalid_game_id" }, HTTP_STATUS.badRequest)
    }
    try {
      return c.json({ characters: await igdb.charactersOfGame(gameId) })
    } catch (error) {
      return igdbFailure(c, error)
    }
  })

  /**
   * Relays IGDB images from this origin. A cover drawn from another origin
   * taints the canvas the card is exported through, and the export fails.
   */
  app.get("/api/img/:size/:file", async (c) => {
    const size = c.req.param("size")
    const imageId = c.req.param("file").replace(/\.jpg$/, "")
    if (!isImageSize(size) || !IMAGE_ID_PATTERN.test(imageId)) {
      return c.json({ error: "invalid_image" }, HTTP_STATUS.badRequest)
    }

    // No redirects, so the relay never fetches from anywhere but IGDB; the fetch
    // also stops when the browser goes away.
    const upstream = await fetch(`${IGDB_IMAGE_BASE}/t_${size}/${imageId}.jpg`, {
      redirect: "error",
      signal: AbortSignal.any([c.req.raw.signal, AbortSignal.timeout(IMAGE_FETCH_TIMEOUT_MS)]),
    }).catch((error: unknown) => {
      console.error(error)
      return null
    })
    if (upstream === null || !upstream.ok) {
      return c.json({ error: "image_unavailable" }, HTTP_STATUS.badGateway)
    }

    return new Response(upstream.body, {
      headers: {
        "Content-Type": IMAGE_CONTENT_TYPE,
        "Cache-Control": IMMUTABLE_CACHE,
      },
    })
  })

  app.get("/api/years", (c) => c.json({ years: store.yearsWithAwardLists() }))

  app.get("/api/lists", (c) => {
    const year = parseYear(c.req.query("year"))
    if (!year.ok) {
      return c.json({ error: "invalid_year", detail: year.error }, HTTP_STATUS.badRequest)
    }
    const editKeys = (c.req.header(EDIT_KEY_HEADER) ?? "").split(EDIT_KEY_SEPARATOR)
    return c.json({
      awardLists: store.listByYear(year.value),
      archived: store.listArchivedByYear(year.value, new Set(editKeys.map(hashEditKey))),
    })
  })

  app.get("/api/lists/:id", (c) => {
    const awardList = store.get(c.req.param("id"))
    if (awardList === null || (awardList.archivedAt !== null && !opensAwardList(c, awardList.id))) {
      return c.json({ error: "not_found" }, HTTP_STATUS.notFound)
    }
    return c.json({ awardList })
  })

  app.post("/api/lists", requireGroupPassword, async (c) => {
    const input = parseAwardListInput(await readJson(c))
    if (!input.ok) {
      return c.json({ error: "invalid_award_list", detail: input.error }, HTTP_STATUS.badRequest)
    }

    if (store.countByYear(input.value.year) >= MAX_AWARD_LISTS_PER_YEAR) {
      return c.json({ error: "year_full" }, HTTP_STATUS.conflict)
    }

    const editKey = newEditKey()
    const awardList = store.create(newAwardListId(), input.value, hashEditKey(editKey))
    // The only time the key leaves the server: it is stored hashed, and no cache keeps it.
    c.header("Cache-Control", "no-store")
    return c.json({ awardList, editKey }, HTTP_STATUS.created)
  })

  /**
   * Finds the award list an edit key opens, for someone returning on another
   * device. Behind the password like every other route that reads a body.
   */
  app.post("/api/lists/lookup", requireGroupPassword, async (c) => {
    const body = await readJson(c)
    const editKey = typeof body === "object" && body !== null ? (body as Record<string, unknown>).editKey : null
    if (typeof editKey !== "string" || editKey.trim().length === 0) {
      return c.json({ error: "invalid_body" }, HTTP_STATUS.badRequest)
    }

    const awardList = store.findByEditKeyHash(hashEditKey(editKey))
    if (awardList === null) {
      return c.json({ error: "wrong_edit_key" }, HTTP_STATUS.notFound)
    }
    return c.json({ awardList })
  })

  app.put("/api/lists/:id", requireGroupPassword, requireEditKey, async (c) => {
    const id = c.req.param("id") ?? ""
    const input = parseAwardListInput(await readJson(c))
    if (!input.ok) {
      return c.json({ error: "invalid_award_list", detail: input.error }, HTTP_STATUS.badRequest)
    }

    const current = store.get(id)
    if (current === null) {
      return c.json({ error: "not_found" }, HTTP_STATUS.notFound)
    }
    // Moving lists between years would otherwise fill a year past the cap.
    if (input.value.year !== current.year && store.countByYear(input.value.year) >= MAX_AWARD_LISTS_PER_YEAR) {
      return c.json({ error: "year_full" }, HTTP_STATUS.conflict)
    }

    const awardList = store.update(id, input.value)
    if (awardList === null) {
      return c.json({ error: "not_found" }, HTTP_STATUS.notFound)
    }
    return c.json({ awardList })
  })

  app.delete("/api/lists/:id", requireGroupPassword, requireEditKey, (c) => {
    if (!store.delete(c.req.param("id") ?? "")) {
      return c.json({ error: "not_found" }, HTTP_STATUS.notFound)
    }
    return c.body(null, HTTP_STATUS.noContent)
  })

  app.put("/api/lists/:id/archive", requireGroupPassword, requireEditKey, (c) => {
    const awardList = store.archive(c.req.param("id") ?? "")
    if (awardList === null) {
      return c.json({ error: "not_found" }, HTTP_STATUS.notFound)
    }
    return c.json({ awardList })
  })

  app.delete("/api/lists/:id/archive", requireGroupPassword, requireEditKey, (c) => {
    const awardList = store.unarchive(c.req.param("id") ?? "")
    if (awardList === null) {
      return c.json({ error: "not_found" }, HTTP_STATUS.notFound)
    }
    return c.json({ awardList })
  })

  app.all("/api/*", (c) => c.json({ error: "not_found" }, HTTP_STATUS.notFound))

  return app
}
