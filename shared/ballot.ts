/**
 * The ballot every voter fills in, shared by the server (validation, storage)
 * and the client (form, card).
 */

/** "game" picks a game; "character" picks a game, then someone from it. */
export type CategoryKind = "game" | "character"

export interface Category {
  id: string
  label: string
  kind: CategoryKind
}

/** In display order. The first one is the headline award on the card. */
export const CATEGORIES = [
  { id: "goty", label: "Jogo do Ano", kind: "game" },
  { id: "soundtrack", label: "Melhor Trilha Sonora", kind: "game" },
  { id: "art", label: "Melhor Direção de Arte", kind: "game" },
  { id: "gameplay", label: "Melhor Jogabilidade", kind: "game" },
  { id: "narrative", label: "Melhor Narrativa", kind: "game" },
  { id: "retro", label: "Melhor Retro", kind: "game" },
  { id: "surprise", label: "Melhor Surpresa", kind: "game" },
  { id: "value", label: "Melhor Custo-Benefício", kind: "game" },
  { id: "hero", label: "Melhor Herói", kind: "character" },
  { id: "villain", label: "Melhor Vilão", kind: "character" },
] as const satisfies readonly Category[]

export type CategoryId = (typeof CATEGORIES)[number]["id"]

/** The Magnavox Odyssey shipped in 1972; no ballot can be older than that. */
export const FIRST_AWARD_YEAR = 1972

export const MAX_VOTER_NAME_LENGTH = 40

/**
 * A snapshot of the IGDB game at the time it was picked, so a published card
 * never changes or breaks when IGDB edits or removes the entry.
 */
export interface GamePick {
  igdbId: number
  name: string
  coverImageId: string | null
  releaseYear: number | null
  developer: string | null
  platforms: string[]
}

/** `igdbId` is null when the voter typed a character IGDB does not list. */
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

export interface BallotInput {
  year: number
  voterName: string
  picks: Picks
}

export interface Ballot extends BallotInput {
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
