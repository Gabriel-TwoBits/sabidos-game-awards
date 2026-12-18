import assert from "node:assert/strict"
import { describe, it } from "node:test"
import type { GamePick } from "../../shared/awardList.ts"
import { parsePastedNames, withCandidates } from "./candidates.ts"

function game(igdbId: number, name: string): GamePick {
  return {
    igdbId,
    name,
    coverImageId: null,
    releaseDate: null,
    developer: null,
    platforms: [],
    genres: [],
    rating: null,
  }
}

describe("parsePastedNames", () => {
  it("reads one name per line, skipping blank ones", () => {
    assert.deepEqual(parsePastedNames("Limbo\n\n  Spelunky  \r\nApotris\n"), ["Limbo", "Spelunky", "Apotris"])
  })

  it("drops a name repeated with other case or accents", () => {
    assert.deepEqual(parsePastedNames("Pokémon Red\npokemon red"), ["Pokémon Red"])
  })
})

describe("withCandidates", () => {
  it("appends only games not there yet, in order", () => {
    const current = [game(1, "Limbo")]
    const merged = withCandidates(current, [game(2, "Apotris"), game(1, "Limbo"), game(2, "Apotris")])
    assert.deepEqual(
      merged.map((candidate) => candidate.igdbId),
      [1, 2],
    )
  })
})
