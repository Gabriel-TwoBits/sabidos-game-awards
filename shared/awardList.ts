/**
 * The award list each person fills in with their own winner per category,
 * shared by the server (validation, storage) and the client (form, card).
 */

/** "game" picks a game; "character" picks a game, then someone from it. */
export type CategoryKind = "game" | "character"

export interface Category {
  id: string
  label: string
  /** For the card, where every cell is narrow. */
  shortLabel: string
  kind: CategoryKind
}

/** In display order. The first one is the headline award on the card. */
export const CATEGORIES = [
  { id: "goty", label: "Jogo do Ano", shortLabel: "Jogo do Ano", kind: "game" },
  { id: "soundtrack", label: "Melhor Trilha Sonora", shortLabel: "Trilha Sonora", kind: "game" },
  { id: "art", label: "Melhor Direção de Arte", shortLabel: "Direção de Arte", kind: "game" },
  { id: "gameplay", label: "Melhor Jogabilidade", shortLabel: "Jogabilidade", kind: "game" },
  { id: "narrative", label: "Melhor Narrativa", shortLabel: "Narrativa", kind: "game" },
  { id: "retro", label: "Melhor Retro", shortLabel: "Retro", kind: "game" },
  { id: "surprise", label: "Melhor Surpresa", shortLabel: "Surpresa", kind: "game" },
  { id: "value", label: "Melhor Custo-Benefício", shortLabel: "Custo-Benefício", kind: "game" },
  { id: "hero", label: "Melhor Herói", shortLabel: "Herói", kind: "character" },
  { id: "villain", label: "Melhor Vilão", shortLabel: "Vilão", kind: "character" },
] as const satisfies readonly Category[]

export type CategoryId = (typeof CATEGORIES)[number]["id"]

/** The Magnavox Odyssey shipped in 1972; no award list can be older than that. */
export const FIRST_AWARD_YEAR = 1972

export const MAX_OWNER_NAME_LENGTH = 40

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
  /** IGDB's summary, which IGDB only has in English. */
  summary: string | null
  /** IGDB's combined critic and player score, rounded, from 0 to RATING_MAX. */
  rating: number | null
}

export const RATING_MAX = 100
export const MAX_SUMMARY_LENGTH = 2000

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

export interface AwardListInput {
  year: number
  ownerName: string
  picks: Picks
}

export interface AwardList extends AwardListInput {
  id: string
  createdAt: string
  updatedAt: string
}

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
