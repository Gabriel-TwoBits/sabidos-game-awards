/**
 * IGDB client. IGDB authenticates with a Twitch app access token (client
 * credentials flow), and its API refuses browser calls, so every query goes
 * through here.
 */

import type { CharacterOption, GamePick } from "../shared/awardList.ts"
import {
  FORBIDDEN_TEXT_CHARS,
  IMAGE_ID_PATTERN,
  ISO_DATE_LENGTH,
  MAX_CHARACTER_NAME_LENGTH,
  MAX_DEVELOPER_LENGTH,
  MAX_GAME_NAME_LENGTH,
  MAX_GENRES,
  MAX_GENRE_LENGTH,
  MAX_PLATFORMS,
  MAX_PLATFORM_LENGTH,
} from "../shared/awardList.ts"
import { HTTP_STATUS } from "../shared/http.ts"
import { isPositiveInteger } from "./validation.ts"

const TOKEN_URL = "https://id.twitch.tv/oauth2/token"
const API_URL = "https://api.igdb.com/v4"

/** Renew the token this long before Twitch says it expires. */
const TOKEN_RENEWAL_MARGIN_MS = 60_000
const MS_PER_SECOND = 1000
/** Past this, a Twitch or IGDB call is treated as failed rather than left hanging. */
const IGDB_FETCH_TIMEOUT_MS = 10_000

const GAME_RESULTS_LIMIT = 12

/**
 * IGDB `game_type` ids that are never something to award: bundle (3), mod (5),
 * fork (12), pack (13) and update (14). DLCs and expansions stay pickable.
 */
const EXCLUDED_GAME_TYPES = [3, 5, 12, 13, 14]
/** IGDB's maximum page size; a single game rarely lists more characters. */
const CHARACTER_RESULTS_LIMIT = 500
const MAX_QUERY_LENGTH = 100


export class IgdbError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = "IgdbError"
    this.status = status
  }
}

interface Credentials {
  clientId: string
  clientSecret: string
}

interface CachedToken {
  value: string
  expiresAt: number
}

const ALL_FORBIDDEN_TEXT_CHARS = new RegExp(FORBIDDEN_TEXT_CHARS.source, "gu")

/**
 * IGDB text cut down to what validation accepts, so a pick saves as found.
 * Forbidden characters go after the cut, which also drops a surrogate it split.
 */
function fittedText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") {
    return null
  }
  const text = value.normalize("NFC").trim().slice(0, maxLength).replace(ALL_FORBIDDEN_TEXT_CHARS, "").trim()
  if (text.length === 0) {
    return null
  }
  return text
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function asArray(value: unknown): unknown[] {
  if (Array.isArray(value)) {
    return value
  }
  return []
}

function imageIdOf(value: unknown): string | null {
  if (!isRecord(value)) {
    return null
  }
  const id = value.image_id
  if (typeof id === "string" && IMAGE_ID_PATTERN.test(id)) {
    return id
  }
  return null
}

/** Apicalypse strings are double-quoted; quotes and backslashes cannot be escaped reliably. */
function sanitizeSearch(query: string): string {
  return query.replace(/["\\]/g, " ").trim().slice(0, MAX_QUERY_LENGTH)
}

/** IGDB release dates are midnight UTC, so the UTC date is the release day. */
function releaseDateOf(unixSeconds: unknown): string | null {
  if (typeof unixSeconds !== "number") {
    return null
  }
  return new Date(unixSeconds * MS_PER_SECOND).toISOString().slice(0, ISO_DATE_LENGTH)
}

function genresOf(genres: unknown): string[] {
  return asArray(genres)
    .map((genre) => (isRecord(genre) ? fittedText(genre.name, MAX_GENRE_LENGTH) : null))
    .filter(isPresent)
    .slice(0, MAX_GENRES)
}

function ratingOf(rating: unknown): number | null {
  if (typeof rating !== "number") {
    return null
  }
  return Math.round(rating)
}

function developerOf(involvedCompanies: unknown): string | null {
  for (const involvement of asArray(involvedCompanies)) {
    if (!isRecord(involvement) || involvement.developer !== true) {
      continue
    }
    const company = involvement.company
    const name = isRecord(company) ? fittedText(company.name, MAX_DEVELOPER_LENGTH) : null
    if (name !== null) {
      return name
    }
  }
  return null
}

/** Abbreviations ("PS5", "Switch") fit the card; a few platforms only have a name. */
function platformLabel(platform: unknown): string | null {
  if (!isRecord(platform)) {
    return null
  }
  return fittedText(platform.abbreviation, MAX_PLATFORM_LENGTH) ?? fittedText(platform.name, MAX_PLATFORM_LENGTH)
}

function platformsOf(platforms: unknown): string[] {
  return asArray(platforms).map(platformLabel).filter(isPresent).slice(0, MAX_PLATFORMS)
}

export function toGamePick(raw: unknown): GamePick | null {
  if (!isRecord(raw) || !isPositiveInteger(raw.id)) {
    return null
  }
  const name = fittedText(raw.name, MAX_GAME_NAME_LENGTH)
  if (name === null) {
    return null
  }
  return {
    igdbId: raw.id,
    name,
    coverImageId: imageIdOf(raw.cover),
    releaseDate: releaseDateOf(raw.first_release_date),
    developer: developerOf(raw.involved_companies),
    platforms: platformsOf(raw.platforms),
    genres: genresOf(raw.genres),
    rating: ratingOf(raw.total_rating),
  }
}

function toCharacterOption(raw: unknown): CharacterOption | null {
  if (!isRecord(raw) || !isPositiveInteger(raw.id)) {
    return null
  }
  const name = fittedText(raw.name, MAX_CHARACTER_NAME_LENGTH)
  if (name === null) {
    return null
  }
  return { igdbId: raw.id, name, mugShotImageId: imageIdOf(raw.mug_shot) }
}

/** Case- and accent-insensitive form, so "ragnarok" matches "Ragnarök". */
function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim()
}

/**
 * IGDB's relevance ignores neither accents nor a title typed in full: "god of
 * war ragnarok" ranks "Ragnarok: War of Gods" above "God of War Ragnarök".
 * Exact names go first, then names starting with the query, then IGDB's order.
 */
export function rankByName(games: GamePick[], search: string): GamePick[] {
  const wanted = fold(search)
  const exact: GamePick[] = []
  const prefix: GamePick[] = []
  const rest: GamePick[] = []
  for (const game of games) {
    const name = fold(game.name)
    if (name === wanted) {
      exact.push(game)
    } else if (name.startsWith(wanted)) {
      prefix.push(game)
    } else {
      rest.push(game)
    }
  }
  return [...exact, ...prefix, ...rest]
}

function isPresent<T>(value: T | null): value is T {
  return value !== null
}

export function createIgdbClient(credentials: Credentials) {
  let token: CachedToken | null = null
  /** The token request in flight, shared so concurrent searches ask Twitch once. */
  let pendingToken: Promise<CachedToken> | null = null

  async function fetchToken(): Promise<CachedToken> {
    // In the body, not the URL, so the secret stays out of any request log.
    const params = new URLSearchParams({
      client_id: credentials.clientId,
      client_secret: credentials.clientSecret,
      grant_type: "client_credentials",
    })
    const response = await fetch(TOKEN_URL, {
      method: "POST",
      body: params,
      signal: AbortSignal.timeout(IGDB_FETCH_TIMEOUT_MS),
    })
    if (!response.ok) {
      throw new IgdbError(`Twitch token request failed with HTTP ${response.status}`, response.status)
    }

    const body: unknown = await response.json()
    if (!isRecord(body) || typeof body.access_token !== "string" || typeof body.expires_in !== "number") {
      throw new IgdbError("Twitch token response has an unexpected shape", response.status)
    }
    return {
      value: body.access_token,
      expiresAt: Date.now() + body.expires_in * MS_PER_SECOND - TOKEN_RENEWAL_MARGIN_MS,
    }
  }

  async function currentToken(): Promise<string> {
    if (token !== null && Date.now() < token.expiresAt) {
      return token.value
    }
    pendingToken ??= fetchToken().finally(() => {
      pendingToken = null
    })
    token = await pendingToken
    return token.value
  }

  async function post(endpoint: string, body: string, accessToken: string): Promise<Response> {
    return fetch(`${API_URL}/${endpoint}`, {
      method: "POST",
      headers: {
        "Client-ID": credentials.clientId,
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      body,
      signal: AbortSignal.timeout(IGDB_FETCH_TIMEOUT_MS),
    })
  }

  async function query(endpoint: string, body: string): Promise<unknown[]> {
    const usedToken = await currentToken()
    let response = await post(endpoint, body, usedToken)

    // Twitch can revoke a token before its stated expiry; fetch a new one once.
    // A concurrent query may already have replaced it, and that one stays.
    if (response.status === HTTP_STATUS.unauthorized) {
      if (token?.value === usedToken) {
        token = null
      }
      response = await post(endpoint, body, await currentToken())
    }

    if (!response.ok) {
      const detail = await response.text().catch(() => "<unreadable body>")
      throw new IgdbError(`IGDB /${endpoint} failed with HTTP ${response.status}: ${detail}`, response.status)
    }

    const parsed: unknown = await response.json()
    if (!Array.isArray(parsed)) {
      throw new IgdbError(`IGDB /${endpoint} returned a non-array body`, response.status)
    }
    return parsed
  }

  return {
    async searchGames(rawQuery: string): Promise<GamePick[]> {
      const search = sanitizeSearch(rawQuery)
      if (search.length === 0) {
        return []
      }
      // `version_parent = null` drops editions (Deluxe, GOTY...) that duplicate the base game.
      // A game IGDB has not typed yet has no `game_type` and is kept.
      const rows = await query(
        "games",
        `search "${search}";
         fields name, first_release_date, cover.image_id, platforms.abbreviation, platforms.name,
                involved_companies.developer, involved_companies.company.name,
                genres.name, total_rating;
         where version_parent = null & game_type != (${EXCLUDED_GAME_TYPES.join(",")});
         limit ${GAME_RESULTS_LIMIT};`,
      )
      return rankByName(rows.map(toGamePick).filter(isPresent), search)
    },

    async charactersOfGame(gameId: number): Promise<CharacterOption[]> {
      const rows = await query(
        "characters",
        `fields name, mug_shot.image_id;
         where games = (${gameId});
         sort name asc;
         limit ${CHARACTER_RESULTS_LIMIT};`,
      )
      return rows.map(toCharacterOption).filter(isPresent)
    },
  }
}

export type IgdbClient = ReturnType<typeof createIgdbClient>
