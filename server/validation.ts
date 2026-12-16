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
  type GamePick,
  IMAGE_ID_PATTERN,
  MAX_OWNER_NAME_LENGTH,
  type Pick,
  type Picks,
  currentYear,
} from "../shared/awardList.ts"

const MAX_GAME_NAME_LENGTH = 200
const MAX_CHARACTER_NAME_LENGTH = 80
const MAX_DEVELOPER_LENGTH = 200
const MAX_PLATFORM_LENGTH = 40
const MAX_PLATFORMS = 30

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string }

function fail<T>(error: string): ParseResult<T> {
  return { ok: false, error }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0
}

/** Trimmed string within bounds, or null when it is not one. */
function boundedString(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") {
    return null
  }
  const trimmed = value.trim()
  if (trimmed.length === 0 || trimmed.length > maxLength) {
    return null
  }
  return trimmed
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

  const releaseYear = value.releaseYear
  if (releaseYear !== null && !isPositiveInteger(releaseYear)) {
    return fail("game.releaseYear must be a positive integer or null")
  }

  let developer: string | null = null
  if (value.developer !== null) {
    developer = boundedString(value.developer, MAX_DEVELOPER_LENGTH)
    if (developer === null) {
      return fail("game.developer must be a short string or null")
    }
  }

  if (!Array.isArray(value.platforms) || value.platforms.length > MAX_PLATFORMS) {
    return fail("game.platforms must be a short array")
  }
  const platforms: string[] = []
  for (const raw of value.platforms) {
    const platform = boundedString(raw, MAX_PLATFORM_LENGTH)
    if (platform === null) {
      return fail("game.platforms holds an invalid entry")
    }
    platforms.push(platform)
  }

  return {
    ok: true,
    value: { igdbId: value.igdbId, name, coverImageId: cover.value, releaseYear, developer, platforms },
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
    return fail(`ownerName must have 1 to ${MAX_OWNER_NAME_LENGTH} characters`)
  }

  const picks = parsePicks(value.picks)
  if (!picks.ok) {
    return picks
  }

  return { ok: true, value: { year: year.value, ownerName, picks: picks.value } }
}
