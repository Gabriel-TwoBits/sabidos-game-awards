/**
 * Turning a paste from the spreadsheet of finished games into candidates:
 * each line names a game, and IGDB's search finds the one it means.
 */

import type { GamePick } from "../../shared/awardList.ts"
import { fold } from "../../shared/text.ts"

/** A game as the spreadsheet names it. */
export interface SheetGame {
  name: string
  /** The release year written beside it, which tells remakes from originals. */
  releaseYear: number | null
}

const CELL_SEPARATOR = "\t"
const YEAR_CELL = /^\d{4}$/
/** "2022" out of "2022-02-25". */
const YEAR_LENGTH = "YYYY".length

/**
 * One game per line. Rows copied from a spreadsheet arrive tab-separated: the
 * first cell is the name, and a later cell holding only a year is the release
 * year. Blank lines and repeated names are dropped.
 */
export function parseSheetPaste(text: string): SheetGame[] {
  // TRADEOFF: the name must be the first column copied; a sheet whose first
  // column is something else needs a way to point at the name column.
  const games: SheetGame[] = []
  const seen = new Set<string>()
  for (const line of text.split(/\r?\n/)) {
    const [first = "", ...rest] = line.split(CELL_SEPARATOR).map((cell) => cell.trim())
    const key = fold(first)
    if (key.length === 0 || seen.has(key)) {
      continue
    }
    seen.add(key)
    const yearCell = rest.find((cell) => YEAR_CELL.test(cell))
    games.push({ name: first, releaseYear: yearCell === undefined ? null : Number(yearCell) })
  }
  return games
}

/** Whether IGDB's name and the spreadsheet's are the same, ignoring case and accents. */
export function sameName(game: GamePick, name: string): boolean {
  return fold(game.name) === fold(name)
}

function releaseYearOf(game: GamePick): number | null {
  if (game.releaseDate === null) {
    return null
  }
  return Number(game.releaseDate.slice(0, YEAR_LENGTH))
}

/**
 * The search result the spreadsheet means. Results arrive with exact names
 * first; among several exact names ("Prey", "Doom"), the release year picks.
 */
export function bestMatch(results: readonly GamePick[], sheetGame: SheetGame): GamePick | null {
  if (sheetGame.releaseYear !== null) {
    const sameYear = results.find(
      (game) => sameName(game, sheetGame.name) && releaseYearOf(game) === sheetGame.releaseYear,
    )
    if (sameYear !== undefined) {
      return sameYear
    }
  }
  return results[0] ?? null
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
