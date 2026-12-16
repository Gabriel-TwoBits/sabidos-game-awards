import assert from "node:assert/strict"
import { describe, it } from "node:test"
import type { GamePick } from "../shared/awardList.ts"
import { rankByName } from "./igdb.ts"

function game(igdbId: number, name: string): GamePick {
  return { igdbId, name, coverImageId: null, releaseYear: null, developer: null, platforms: [] }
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
