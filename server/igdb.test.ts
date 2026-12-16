import assert from "node:assert/strict"
import { describe, it } from "node:test"
import type { GamePick } from "../shared/awardList.ts"
import { rankByName, toGamePick } from "./igdb.ts"

function game(igdbId: number, name: string): GamePick {
  return {
    igdbId,
    name,
    coverImageId: null,
    releaseDate: null,
    developer: null,
    platforms: [],
    genres: [],
    summary: null,
    rating: null,
  }
}

describe("rankByName", () => {
  it("puts the exact title first, ignoring accents and case", () => {
    const ranked = rankByName([game(1, "Ragnarok: War of Gods"), game(2, "God of War Ragnarök")], "god of war ragnarok")
    assert.deepEqual(
      ranked.map((entry) => entry.igdbId),
      [2, 1],
    )
  })

  it("puts titles starting with the query before other matches", () => {
    const ranked = rankByName([game(1, "Ragnarok: War of Gods"), game(2, "God of War Ragnarök")], "god of war")
    assert.deepEqual(
      ranked.map((entry) => entry.igdbId),
      [2, 1],
    )
  })

  it("keeps IGDB's order among equal matches", () => {
    const ranked = rankByName([game(1, "Hades II"), game(2, "Hades"), game(3, "Hades 2")], "hades")
    assert.deepEqual(
      ranked.map((entry) => entry.igdbId),
      [2, 1, 3],
    )
  })
})

describe("toGamePick", () => {
  it("keeps the release day, genres, summary and a rounded score", () => {
    const pick = toGamePick({
      id: 119133,
      name: "Elden Ring",
      first_release_date: 1645747200,
      genres: [{ id: 12, name: "Role-playing (RPG)" }, { id: 31 }],
      summary: "  An action RPG.  ",
      total_rating: 95.169,
    })
    assert.equal(pick?.releaseDate, "2022-02-25")
    assert.deepEqual(pick?.genres, ["Role-playing (RPG)"])
    assert.equal(pick?.summary, "An action RPG.")
    assert.equal(pick?.rating, 95)
  })

  it("leaves missing details empty", () => {
    const pick = toGamePick({ id: 1, name: "Unreleased" })
    assert.equal(pick?.releaseDate, null)
    assert.deepEqual(pick?.genres, [])
    assert.equal(pick?.summary, null)
    assert.equal(pick?.rating, null)
  })
})
