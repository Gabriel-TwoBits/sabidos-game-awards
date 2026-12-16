import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { type GamePick, MAX_PLATFORMS } from "../shared/awardList.ts"
import { createIgdbClient, rankByName, toGamePick } from "./igdb.ts"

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
  it("keeps the release day, genres and a rounded score", () => {
    const pick = toGamePick({
      id: 119133,
      name: "Elden Ring",
      first_release_date: 1645747200,
      genres: [{ id: 12, name: "Role-playing (RPG)" }, { id: 31 }],
      total_rating: 95.169,
    })
    assert.equal(pick?.releaseDate, "2022-02-25")
    assert.deepEqual(pick?.genres, ["Role-playing (RPG)"])
    assert.equal(pick?.rating, 95)
  })

  it("leaves missing details empty", () => {
    const pick = toGamePick({ id: 1, name: "Unreleased" })
    assert.equal(pick?.releaseDate, null)
    assert.deepEqual(pick?.genres, [])
    assert.equal(pick?.rating, null)
  })
})

describe("toGamePick", () => {
  it("fits IGDB data to what an award list accepts", () => {
    const manyPlatforms = Array.from({ length: MAX_PLATFORMS + 1 }, (_, index) => ({ abbreviation: `P${index}` }))
    const pick = toGamePick({ id: 1, name: "Hidden\u200BName", platforms: manyPlatforms })
    assert.equal(pick?.name, "HiddenName")
    assert.equal(pick?.platforms.length, MAX_PLATFORMS)
  })

  it("drops a game whose id is not a safe integer", () => {
    assert.equal(toGamePick({ id: 1e300, name: "Huge" }), null)
  })
})

describe("createIgdbClient", () => {
  const TOKEN_LIFETIME_SECONDS = 3600

  it("asks Twitch for one token when searches run together, with the secret out of the URL", async (t) => {
    const tokenUrls: string[] = []
    t.mock.method(globalThis, "fetch", async (input: string | URL) => {
      const url = String(input)
      if (url.startsWith("https://id.twitch.tv/")) {
        tokenUrls.push(url)
        return Response.json({ access_token: "token", expires_in: TOKEN_LIFETIME_SECONDS })
      }
      return Response.json([])
    })
    const client = createIgdbClient({ clientId: "id", clientSecret: "shh" })

    await Promise.all([client.searchGames("elden"), client.searchGames("hades")])

    assert.equal(tokenUrls.length, 1)
    assert.ok(!tokenUrls[0]?.includes("shh"))
  })
})
