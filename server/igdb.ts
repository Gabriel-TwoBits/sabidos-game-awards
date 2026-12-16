/**
 * IGDB client. IGDB authenticates with a Twitch app access token (client
 * credentials flow), and its API refuses browser calls, so every query goes
 * through here.
 */

import type { CharacterOption, GamePick } from "../shared/awardList.ts"
import { IMAGE_ID_PATTERN } from "../shared/awardList.ts"
import { HTTP_STATUS } from "../shared/http.ts"

const TOKEN_URL = "https://id.twitch.tv/oauth2/token"
const API_URL = "https://api.igdb.com/v4"

/** Renew the token this long before Twitch says it expires. */
const TOKEN_RENEWAL_MARGIN_MS = 60_000
const MS_PER_SECOND = 1000

const GAME_RESULTS_LIMIT = 12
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

function releaseYearOf(unixSeconds: unknown): number | null {
  if (typeof unixSeconds !== "number") {
    return null
  }
  return new Date(unixSeconds * MS_PER_SECOND).getUTCFullYear()
}

function developerOf(involvedCompanies: unknown): string | null {
  for (const involvement of asArray(involvedCompanies)) {
    if (!isRecord(involvement) || involvement.developer !== true) {
      continue
    }
    const company = involvement.company
    if (isRecord(company) && typeof company.name === "string") {
      return company.name
    }
  }
  return null
}

/** Abbreviations ("PS5", "Switch") fit the card; a few platforms only have a name. */
function platformLabel(platform: unknown): string | null {
  if (!isRecord(platform)) {
    return null
  }
  if (typeof platform.abbreviation === "string") {
    return platform.abbreviation
  }
  if (typeof platform.name === "string") {
    return platform.name
  }
  return null
}

function platformsOf(platforms: unknown): string[] {
  return asArray(platforms).map(platformLabel).filter(isPresent)
}

function toGamePick(raw: unknown): GamePick | null {
  if (!isRecord(raw) || typeof raw.id !== "number" || typeof raw.name !== "string") {
    return null
  }
  return {
    igdbId: raw.id,
    name: raw.name,
    coverImageId: imageIdOf(raw.cover),
    releaseYear: releaseYearOf(raw.first_release_date),
    developer: developerOf(raw.involved_companies),
    platforms: platformsOf(raw.platforms),
  }
}

function toCharacterOption(raw: unknown): CharacterOption | null {
  if (!isRecord(raw) || typeof raw.id !== "number" || typeof raw.name !== "string") {
    return null
  }
  return { igdbId: raw.id, name: raw.name, mugShotImageId: imageIdOf(raw.mug_shot) }
}

function isPresent<T>(value: T | null): value is T {
  return value !== null
}

export function createIgdbClient(credentials: Credentials) {
  let token: CachedToken | null = null

  async function fetchToken(): Promise<CachedToken> {
    const params = new URLSearchParams({
      client_id: credentials.clientId,
      client_secret: credentials.clientSecret,
      grant_type: "client_credentials",
    })
    const response = await fetch(`${TOKEN_URL}?${params}`, { method: "POST" })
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
    if (token === null || Date.now() >= token.expiresAt) {
      token = await fetchToken()
    }
    return token.value
  }

  async function post(endpoint: string, body: string): Promise<Response> {
    return fetch(`${API_URL}/${endpoint}`, {
      method: "POST",
      headers: {
        "Client-ID": credentials.clientId,
        Authorization: `Bearer ${await currentToken()}`,
        Accept: "application/json",
      },
      body,
    })
  }

  async function query(endpoint: string, body: string): Promise<unknown[]> {
    let response = await post(endpoint, body)

    // Twitch can revoke a token before its stated expiry; fetch a new one once.
    if (response.status === HTTP_STATUS.unauthorized) {
      token = null
      response = await post(endpoint, body)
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
      const rows = await query(
        "games",
        `search "${search}";
         fields name, first_release_date, cover.image_id, platforms.abbreviation, platforms.name,
                involved_companies.developer, involved_companies.company.name;
         where version_parent = null;
         limit ${GAME_RESULTS_LIMIT};`,
      )
      return rows.map(toGamePick).filter(isPresent)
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
