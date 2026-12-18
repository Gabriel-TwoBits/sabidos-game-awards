import assert from "node:assert/strict"
import { describe, it } from "node:test"
import type { GamePick } from "../../shared/awardList.ts"
import { bestMatch, parseSheetPaste, withCandidates } from "./candidates.ts"

function game(igdbId: number, name: string, releaseDate: string | null): GamePick {
  return {
    igdbId,
    name,
    coverImageId: null,
    releaseDate,
    developer: null,
    platforms: [],
    genres: [],
    rating: null,
  }
}

describe("parseSheetPaste", () => {
  it("reads one name per line", () => {
    assert.deepEqual(parseSheetPaste("Limbo\n\n  Spelunky  \r\nApotris\n"), [
      { name: "Limbo", releaseYear: null },
      { name: "Spelunky", releaseYear: null },
      { name: "Apotris", releaseYear: null },
    ])
  })

  it("takes the first cell as the name and a year cell as the release year", () => {
    const rows = "Rayman Origins\tPS3\tPlataforma 2D\t2011\tdez./2026\nHELLDIVERS 2\tSteam\tTPS PvE\t2024"
    assert.deepEqual(parseSheetPaste(rows), [
      { name: "Rayman Origins", releaseYear: 2011 },
      { name: "HELLDIVERS 2", releaseYear: 2024 },
    ])
  })

  it("drops a name repeated with other case or accents", () => {
    assert.deepEqual(parseSheetPaste("Pokémon Red\npokemon red"), [{ name: "Pokémon Red", releaseYear: null }])
  })
})

describe("bestMatch", () => {
  it("lets the release year choose among games with the same name", () => {
    const results = [game(1, "Prey", "2006-07-11"), game(2, "Prey", "2017-05-05")]
    assert.equal(bestMatch(results, { name: "Prey", releaseYear: 2017 })?.igdbId, 2)
  })

  it("keeps the first result when no exact name has that year", () => {
    const results = [game(1, "Limbo", "2010-07-21"), game(2, "Limbo of the Lost", "2011-01-01")]
    assert.equal(bestMatch(results, { name: "Limbo", releaseYear: 2011 })?.igdbId, 1)
  })

  it("finds nothing in no results", () => {
    assert.equal(bestMatch([], { name: "Super Flávio World", releaseYear: 2026 }), null)
  })
})

describe("withCandidates", () => {
  it("appends only games not there yet, in order", () => {
    const current = [game(1, "Limbo", null)]
    const merged = withCandidates(current, [game(2, "Apotris", null), game(1, "Limbo", null), game(2, "Apotris", null)])
    assert.deepEqual(
      merged.map((candidate) => candidate.igdbId),
      [1, 2],
    )
  })
})
