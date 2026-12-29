/**
 * The award list each person fills in with their own winner per category,
 * shared by the server (validation, storage) and the client (form, card).
 */

/** "game" picks a game; "character" picks a game, then someone from it. */
export type CategoryKind = "game" | "character"

export interface Category {
  id: string
  kind: CategoryKind
}

/**
 * In display order. The first one is the headline award on the card. Names
 * are per language, in the client's messages.
 */
export const CATEGORIES = [
  { id: "goty", kind: "game" },
  { id: "soundtrack", kind: "game" },
  { id: "art", kind: "game" },
  { id: "gameplay", kind: "game" },
  { id: "narrative", kind: "game" },
  { id: "retro", kind: "game" },
  { id: "surprise", kind: "game" },
  { id: "value", kind: "game" },
  { id: "hero", kind: "character" },
  { id: "villain", kind: "character" },
] as const satisfies readonly Category[]

export type CategoryId = (typeof CATEGORIES)[number]["id"]

/** The Magnavox Odyssey shipped in 1972; no award list can be older than that. */
export const FIRST_AWARD_YEAR = 1972

export const MAX_OWNER_NAME_LENGTH = 40

/** Bounds on a pick's text, enforced by the server and fitted by the IGDB client. */
export const MAX_GAME_NAME_LENGTH = 200
export const MAX_CHARACTER_NAME_LENGTH = 80
export const MAX_DEVELOPER_LENGTH = 200
export const MAX_PLATFORM_LENGTH = 40
export const MAX_PLATFORMS = 30
export const MAX_GENRE_LENGTH = 60
/** IGDB has fewer genres than this in total. */
export const MAX_GENRES = 30

/**
 * Characters no name needs and that can disguise one: control characters, lone
 * surrogates, private use, bidirectional overrides and isolates, and invisible
 * spaces. The zero-width joiner stays allowed: emoji sequences are built on it.
 */
export const FORBIDDEN_TEXT_CHARS =
  /[\p{Cc}\p{Cs}\p{Co}\u061C\u200B\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/u

/**
 * A snapshot of the IGDB game at the time it was picked, so a published card
 * never changes or breaks when IGDB edits or removes the entry.
 */
export interface GamePick {
  igdbId: number
  name: string
  coverImageId: string | null
  /** First release, as an ISO date (YYYY-MM-DD). */
  releaseDate: string | null
  developer: string | null
  platforms: string[]
  /** IGDB genre names, as IGDB writes them; the page translates them. */
  genres: string[]
  /** IGDB's combined critic and player score, rounded, from 0 to RATING_MAX. */
  rating: number | null
}

export const RATING_MAX = 100

/** "2022-02-25": the length of the date part of an ISO timestamp. */
export const ISO_DATE_LENGTH = "YYYY-MM-DD".length

/** `igdbId` is null when the person typed a character IGDB does not list. */
export interface CharacterPick {
  igdbId: number | null
  name: string
  mugShotImageId: string | null
}

export interface Pick {
  game: GamePick
  /** Always null for "game" categories; required for "character" ones. */
  character: CharacterPick | null
}

export type Picks = Partial<Record<CategoryId, Pick>>

/** Far more games than anyone finishes in a year. */
export const MAX_CANDIDATES = 150

export interface AwardListInput {
  year: number
  ownerName: string
  picks: Picks
  /** The games the owner finished that year, each one up for every category. */
  candidates: GamePick[]
}

export interface AwardList extends AwardListInput {
  id: string
  createdAt: string
  updatedAt: string
  /** When the owner hid the list from everyone else; null while it is public. */
  archivedAt: string | null
}

/** An award list without its candidates, as the year listing returns it. */
export type AwardListSummary = Omit<AwardList, "candidates">

/** IGDB character as the character search returns it. */
export interface CharacterOption {
  igdbId: number
  name: string
  mugShotImageId: string | null
}

/**
 * IGDB image sizes the server's image proxy relays. Anything else is refused,
 * so the proxy cannot be used to fetch arbitrary IGDB renditions.
 */
export const IMAGE_SIZES = ["cover_small", "cover_big", "cover_big_2x", "thumb"] as const

export type ImageSize = (typeof IMAGE_SIZES)[number]

/** IGDB image ids are short lowercase alphanumeric strings. */
export const IMAGE_ID_PATTERN = /^[a-z0-9]{1,40}$/

export function imageUrl(size: ImageSize, imageId: string): string {
  return `/api/img/${size}/${imageId}.jpg`
}

export function currentYear(): number {
  return new Date().getFullYear()
}
