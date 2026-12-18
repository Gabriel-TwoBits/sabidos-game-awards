/**
 * Validation of award lists arriving from the browser. Everything in a request body
 * is untrusted: each field is checked for type and bounds before it is stored.
 */

import {
  type AwardListInput,
  CATEGORIES,
  type CategoryId,
  type CharacterPick,
  FIRST_AWARD_YEAR,
  FORBIDDEN_TEXT_CHARS,
  type GamePick,
  IMAGE_ID_PATTERN,
  ISO_DATE_LENGTH,
  MAX_CANDIDATES,
  MAX_CHARACTER_NAME_LENGTH,
  MAX_DEVELOPER_LENGTH,
  MAX_GAME_NAME_LENGTH,
  MAX_GENRES,
  MAX_GENRE_LENGTH,
  MAX_OWNER_NAME_LENGTH,
  MAX_PLATFORMS,
  MAX_PLATFORM_LENGTH,
  type Pick,
  type Picks,
  RATING_MAX,
  currentYear,
} from "../shared/awardList.ts"

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string }

function fail<T>(error: string): ParseResult<T> {
  return { ok: false, error }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/** Safe as well, so an id such as 1e300 cannot pass for one. */
export function isPositiveInteger(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) > 0
}

/**
 * Trimmed, NFC-normalized string within bounds and free of forbidden
 * characters, or null when it is not one.
 */
function boundedString(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") {
    return null
  }
  const text = value.normalize("NFC").trim()
  if (text.length === 0 || text.length > maxLength || FORBIDDEN_TEXT_CHARS.test(text)) {
    return null
  }
  return text
}

/** Each entry a bounded string, at most maxItems of them; null when any of that fails. */
function boundedStrings(value: unknown, maxItems: number, maxLength: number): string[] | null {
  if (!Array.isArray(value) || value.length > maxItems) {
    return null
  }
  const strings: string[] = []
  for (const raw of value) {
    const entry = boundedString(raw, maxLength)
    if (entry === null) {
      return null
    }
    strings.push(entry)
  }
  return strings
}

/** A real calendar day as YYYY-MM-DD; Date would roll "2022-02-31" over to March. */
function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DATE_PATTERN.test(value)) {
    return false
  }
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, ISO_DATE_LENGTH) === value
}

function isRating(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= RATING_MAX
}

function nullableImageId(value: unknown): ParseResult<string | null> {
  if (value === null) {
    return { ok: true, value: null }
  }
  if (typeof value === "string" && IMAGE_ID_PATTERN.test(value)) {
    return { ok: true, value }
  }
  return fail("invalid image id")
}

export function parseYear(value: unknown): ParseResult<number> {
  const year = typeof value === "string" ? Number(value) : value
  if (typeof year !== "number" || !Number.isInteger(year)) {
    return fail("year must be an integer")
  }
  if (year < FIRST_AWARD_YEAR || year > currentYear()) {
    return fail(`year must be between ${FIRST_AWARD_YEAR} and ${currentYear()}`)
  }
  return { ok: true, value: year }
}

// TRADEOFF: game details are stored as the browser sent them, checked for shape
// only; re-fetching each pick from IGDB on save would make them authoritative.
function parseGame(value: unknown): ParseResult<GamePick> {
  if (!isRecord(value)) {
    return fail("game must be an object")
  }
  if (!isPositiveInteger(value.igdbId)) {
    return fail("game.igdbId must be a positive integer")
  }

  const name = boundedString(value.name, MAX_GAME_NAME_LENGTH)
  if (name === null) {
    return fail("game.name is missing or too long")
  }

  const cover = nullableImageId(value.coverImageId)
  if (!cover.ok) {
    return fail("game.coverImageId is invalid")
  }

  const releaseDate = value.releaseDate
  if (releaseDate !== null && !isIsoDate(releaseDate)) {
    return fail("game.releaseDate must be a YYYY-MM-DD date or null")
  }

  let developer: string | null = null
  if (value.developer !== null) {
    developer = boundedString(value.developer, MAX_DEVELOPER_LENGTH)
    if (developer === null) {
      return fail("game.developer must be a short string or null")
    }
  }

  const platforms = boundedStrings(value.platforms, MAX_PLATFORMS, MAX_PLATFORM_LENGTH)
  if (platforms === null) {
    return fail("game.platforms must be a short array of short strings")
  }

  const genres = boundedStrings(value.genres, MAX_GENRES, MAX_GENRE_LENGTH)
  if (genres === null) {
    return fail("game.genres must be a short array of short strings")
  }

  const rating = value.rating
  if (rating !== null && !isRating(rating)) {
    return fail(`game.rating must be an integer from 0 to ${RATING_MAX} or null`)
  }

  return {
    ok: true,
    value: {
      igdbId: value.igdbId,
      name,
      coverImageId: cover.value,
      releaseDate,
      developer,
      platforms,
      genres,
      rating,
    },
  }
}

function parseCharacter(value: unknown): ParseResult<CharacterPick> {
  if (!isRecord(value)) {
    return fail("character must be an object")
  }

  const igdbId = value.igdbId
  if (igdbId !== null && !isPositiveInteger(igdbId)) {
    return fail("character.igdbId must be a positive integer or null")
  }

  const name = boundedString(value.name, MAX_CHARACTER_NAME_LENGTH)
  if (name === null) {
    return fail("character.name is missing or too long")
  }

  const mugShot = nullableImageId(value.mugShotImageId)
  if (!mugShot.ok) {
    return fail("character.mugShotImageId is invalid")
  }

  return { ok: true, value: { igdbId, name, mugShotImageId: mugShot.value } }
}

function parsePick(categoryId: CategoryId, value: unknown): ParseResult<Pick> {
  if (!isRecord(value)) {
    return fail(`${categoryId}: pick must be an object`)
  }

  const game = parseGame(value.game)
  if (!game.ok) {
    return fail(`${categoryId}: ${game.error}`)
  }

  const category = CATEGORIES.find((candidate) => candidate.id === categoryId)
  if (category === undefined) {
    return fail(`${categoryId}: unknown category`)
  }

  switch (category.kind) {
    case "game": {
      if (value.character !== null) {
        return fail(`${categoryId}: this category takes no character`)
      }
      return { ok: true, value: { game: game.value, character: null } }
    }
    case "character": {
      const character = parseCharacter(value.character)
      if (!character.ok) {
        return fail(`${categoryId}: ${character.error}`)
      }
      return { ok: true, value: { game: game.value, character: character.value } }
    }
    default: {
      const unhandled: never = category
      throw new Error(`Unhandled category kind: ${JSON.stringify(unhandled)}`)
    }
  }
}

function isCategoryId(value: string): value is CategoryId {
  return CATEGORIES.some((category) => category.id === value)
}

function parsePicks(value: unknown): ParseResult<Picks> {
  if (!isRecord(value)) {
    return fail("picks must be an object")
  }

  const picks: Picks = {}
  for (const [key, rawPick] of Object.entries(value)) {
    if (!isCategoryId(key)) {
      return fail(`unknown category "${key}"`)
    }
    const pick = parsePick(key, rawPick)
    if (!pick.ok) {
      return pick
    }
    picks[key] = pick.value
  }

  if (Object.keys(picks).length === 0) {
    return fail("pick at least one category")
  }
  return { ok: true, value: picks }
}

function parseCandidates(value: unknown): ParseResult<GamePick[]> {
  if (!Array.isArray(value)) {
    return fail("candidates must be an array")
  }
  if (value.length > MAX_CANDIDATES) {
    return fail(`at most ${MAX_CANDIDATES} candidates`)
  }

  const candidates: GamePick[] = []
  const seen = new Set<number>()
  for (const [index, rawGame] of value.entries()) {
    const game = parseGame(rawGame)
    if (!game.ok) {
      return fail(`candidates[${index}]: ${game.error}`)
    }
    if (seen.has(game.value.igdbId)) {
      return fail(`candidates[${index}]: game ${game.value.igdbId} is already a candidate`)
    }
    seen.add(game.value.igdbId)
    candidates.push(game.value)
  }
  return { ok: true, value: candidates }
}

export function parseAwardListInput(value: unknown): ParseResult<AwardListInput> {
  if (!isRecord(value)) {
    return fail("body must be an object")
  }

  const year = parseYear(value.year)
  if (!year.ok) {
    return year
  }

  const ownerName = boundedString(value.ownerName, MAX_OWNER_NAME_LENGTH)
  if (ownerName === null) {
    return fail(`ownerName must have 1 to ${MAX_OWNER_NAME_LENGTH} characters, none of them invisible`)
  }

  const picks = parsePicks(value.picks)
  if (!picks.ok) {
    return picks
  }

  const candidates = parseCandidates(value.candidates)
  if (!candidates.ok) {
    return candidates
  }

  return { ok: true, value: { year: year.value, ownerName, picks: picks.value, candidates: candidates.value } }
}
