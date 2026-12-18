/**
 * Turning a paste from the spreadsheet of finished games into candidates:
 * each line names a game, and IGDB's best search result stands for it.
 */

import type { GamePick } from "../../shared/awardList.ts"
import { fold } from "../../shared/text.ts"

/**
 * One game per line, as a spreadsheet column pastes. Blank lines and names
 * repeated with other case or accents are dropped.
 */
export function parsePastedNames(text: string): string[] {
  const names: string[] = []
  const seen = new Set<string>()
  for (const line of text.split(/\r?\n/)) {
    const name = line.trim()
    const key = fold(name)
    if (key.length === 0 || seen.has(key)) {
      continue
    }
    seen.add(key)
    names.push(name)
  }
  return names
}

/** Whether IGDB's name and the spreadsheet's are the same, ignoring case and accents. */
export function sameName(game: GamePick, name: string): boolean {
  return fold(game.name) === fold(name)
}

/** `current` followed by the games it does not have yet. */
export function withCandidates(current: readonly GamePick[], added: readonly GamePick[]): GamePick[] {
  const ids = new Set(current.map((game) => game.igdbId))
  const merged = [...current]
  for (const game of added) {
    if (ids.has(game.igdbId)) {
      continue
    }
    ids.add(game.igdbId)
    merged.push(game)
  }
  return merged
}
