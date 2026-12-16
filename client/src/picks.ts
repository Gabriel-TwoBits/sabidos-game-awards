import type { GamePick, Pick } from "../../shared/awardList.ts"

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

/** Release year and developer, the two facts that tell same-named games apart. */
export function gameFacts(game: GamePick): string {
  const facts: string[] = []
  if (game.releaseYear !== null) {
    facts.push(String(game.releaseYear))
  }
  if (game.developer !== null) {
    facts.push(game.developer)
  }
  return facts.join(", ")
}
