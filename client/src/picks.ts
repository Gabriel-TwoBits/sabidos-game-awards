import type { GamePick, Pick, Picks } from "../../shared/awardList.ts"

export interface PickDisplay {
  imageId: string | null
  title: string
  /** The game a character comes from; null for game categories. */
  source: string | null
}

/** Character categories show the character, falling back to the game's cover. */
export function pickDisplay(pick: Pick): PickDisplay {
  if (pick.character === null) {
    return { imageId: pick.game.coverImageId, title: pick.game.name, source: null }
  }
  return {
    imageId: pick.character.mugShotImageId ?? pick.game.coverImageId,
    title: pick.character.name,
    source: pick.game.name,
  }
}

/** IGDB ids of the games that won a category, a character's game included. */
export function winningGameIds(picks: Picks): Set<number> {
  return new Set(Object.values(picks).map((pick) => pick.game.igdbId))
}

/** Parsed as UTC: the stored date is a calendar day, not an instant in the reader's zone. */
export function releaseDay(game: GamePick): Date | null {
  if (game.releaseDate === null) {
    return null
  }
  return new Date(`${game.releaseDate}T00:00:00Z`)
}

/** The known facts, comma-separated; unknown ones are left out. */
export function joinFacts(facts: Array<string | null>): string {
  return facts.filter((fact): fact is string => fact !== null).join(", ")
}

/** Release year and developer, the two facts that tell same-named games apart. */
export function gameFacts(game: GamePick): string {
  const released = releaseDay(game)
  return joinFacts([released === null ? null : String(released.getUTCFullYear()), game.developer])
}
