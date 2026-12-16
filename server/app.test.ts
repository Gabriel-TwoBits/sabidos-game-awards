import assert from "node:assert/strict"
import { describe, it } from "node:test"
import type { AwardList, AwardListInput, GamePick } from "../shared/awardList.ts"
import { currentYear } from "../shared/awardList.ts"
import { HTTP_STATUS } from "../shared/http.ts"
import { MAX_AWARD_LISTS_PER_YEAR, createApp } from "./app.ts"
import { openAwardListStore } from "./db.ts"
import type { IgdbClient } from "./igdb.ts"

const PASSWORD = "gorila"
/** Past the server's body cap, which is in the tens of KiB. */
const OVERSIZED_BODY_CHARS = 1_000_000

const SAMPLE_GAME: GamePick = {
  igdbId: 119133,
  name: "Elden Ring",
  coverImageId: "co4jni",
  releaseDate: "2022-02-25",
  developer: "FromSoftware",
  platforms: ["PC", "PS5"],
  genres: ["Role-playing (RPG)", "Adventure"],
  rating: 95,
}

const fakeIgdb: IgdbClient = {
  searchGames: async () => [SAMPLE_GAME],
  charactersOfGame: async () => [{ igdbId: 1, name: "Malenia", mugShotImageId: null }],
}

function sampleAwardList(overrides: Partial<AwardListInput> = {}): AwardListInput {
  return {
    year: currentYear(),
    ownerName: "Gabriel",
    picks: {
      goty: { game: SAMPLE_GAME, character: null },
      villain: { game: SAMPLE_GAME, character: { igdbId: 1, name: "Malenia", mugShotImageId: null } },
    },
    ...overrides,
  }
}

function setup() {
  return createApp({ store: openAwardListStore(":memory:"), igdb: fakeIgdb, groupPassword: PASSWORD })
}

function jsonRequest(method: string, body: unknown, headers: Record<string, string> = {}): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  }
}

async function createAwardList(app: ReturnType<typeof setup>) {
  const response = await app.request(
    "/api/lists",
    jsonRequest("POST", sampleAwardList(), { "X-Group-Password": PASSWORD }),
  )
  assert.equal(response.status, HTTP_STATUS.created)
  return (await response.json()) as { awardList: AwardList; editKey: string }
}

describe("group password", () => {
  it("refuses game search without it", async () => {
    const response = await setup().request("/api/games?q=elden")
    assert.equal(response.status, HTTP_STATUS.unauthorized)
  })

  it("refuses a wrong one when saving", async () => {
    const response = await setup().request(
      "/api/lists",
      jsonRequest("POST", sampleAwardList(), { "X-Group-Password": "nope" }),
    )
    assert.equal(response.status, HTTP_STATUS.unauthorized)
  })

  it("refuses finding an award list by edit key without it", async () => {
    const app = setup()
    const { editKey } = await createAwardList(app)
    const response = await app.request("/api/lists/lookup", jsonRequest("POST", { editKey }))
    assert.equal(response.status, HTTP_STATUS.unauthorized)
  })

  it("stops being checked after a run of wrong guesses", async () => {
    const app = setup()
    const guess = () => app.request("/api/session", { method: "POST", headers: { "X-Group-Password": "nope" } })
    let response = await guess()
    while (response.status === HTTP_STATUS.unauthorized) {
      response = await guess()
    }
    assert.equal(response.status, HTTP_STATUS.tooManyRequests)

    const right = await app.request("/api/session", { method: "POST", headers: { "X-Group-Password": PASSWORD } })
    assert.equal(right.status, HTTP_STATUS.tooManyRequests)
  })

  it("is not needed to read award lists", async () => {
    const app = setup()
    const { awardList } = await createAwardList(app)
    const response = await app.request(`/api/lists/${awardList.id}`)
    assert.equal(response.status, HTTP_STATUS.ok)
  })
})

describe("award lists", () => {
  it("lists a created award list under its year", async () => {
    const app = setup()
    const { awardList, editKey } = await createAwardList(app)
    assert.match(editKey, /^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/)

    const response = await app.request(`/api/lists?year=${currentYear()}`)
    const body = (await response.json()) as { awardLists: AwardList[] }
    assert.deepEqual(
      body.awardLists.map((listed) => listed.id),
      [awardList.id],
    )
  })

  it("updates only with the right edit key", async () => {
    const app = setup()
    const { awardList, editKey } = await createAwardList(app)
    const changed = sampleAwardList({ ownerName: "Gabe" })

    const wrong = await app.request(
      `/api/lists/${awardList.id}`,
      jsonRequest("PUT", changed, { "X-Group-Password": PASSWORD, "X-Edit-Key": "0000-0000-0000" }),
    )
    assert.equal(wrong.status, HTTP_STATUS.forbidden)

    // Typed in lowercase without dashes: still the same key.
    const typedKey = editKey.toLowerCase().replace(/-/g, "")
    const right = await app.request(
      `/api/lists/${awardList.id}`,
      jsonRequest("PUT", changed, { "X-Group-Password": PASSWORD, "X-Edit-Key": typedKey }),
    )
    assert.equal(right.status, HTTP_STATUS.ok)
    const body = (await right.json()) as { awardList: AwardList }
    assert.equal(body.awardList.ownerName, "Gabe")
  })

  it("finds an award list by its edit key", async () => {
    const app = setup()
    const { awardList, editKey } = await createAwardList(app)
    const response = await app.request(
      "/api/lists/lookup",
      jsonRequest("POST", { editKey }, { "X-Group-Password": PASSWORD }),
    )
    const body = (await response.json()) as { awardList: AwardList }
    assert.equal(body.awardList.id, awardList.id)
  })

  it("rejects a future year", async () => {
    const response = await setup().request(
      "/api/lists",
      jsonRequest("POST", sampleAwardList({ year: currentYear() + 1 }), { "X-Group-Password": PASSWORD }),
    )
    assert.equal(response.status, HTTP_STATUS.badRequest)
  })

  it("rejects a character category without a character", async () => {
    const awardList = sampleAwardList({ picks: { hero: { game: SAMPLE_GAME, character: null } } })
    const response = await setup().request(
      "/api/lists",
      jsonRequest("POST", awardList, { "X-Group-Password": PASSWORD }),
    )
    assert.equal(response.status, HTTP_STATUS.badRequest)
  })

  it("rejects a release date that is not a calendar day", async () => {
    const game = { ...SAMPLE_GAME, releaseDate: "2022-02-31" }
    const response = await setup().request(
      "/api/lists",
      jsonRequest("POST", sampleAwardList({ picks: { goty: { game, character: null } } }), {
        "X-Group-Password": PASSWORD,
      }),
    )
    assert.equal(response.status, HTTP_STATUS.badRequest)
  })

  it("rejects a score above the scale", async () => {
    const game = { ...SAMPLE_GAME, rating: 101 }
    const response = await setup().request(
      "/api/lists",
      jsonRequest("POST", sampleAwardList({ picks: { goty: { game, character: null } } }), {
        "X-Group-Password": PASSWORD,
      }),
    )
    assert.equal(response.status, HTTP_STATUS.badRequest)
  })

  it("rejects a name that hides a direction override", async () => {
    const response = await setup().request(
      "/api/lists",
      jsonRequest("POST", sampleAwardList({ ownerName: "Gabe\u202Eleira" }), { "X-Group-Password": PASSWORD }),
    )
    assert.equal(response.status, HTTP_STATUS.badRequest)
  })

  it("keeps emoji built with zero-width joiners", async () => {
    const ownerName = "Gabe \u{1F468}\u200D\u{1F4BB}"
    const response = await setup().request(
      "/api/lists",
      jsonRequest("POST", sampleAwardList({ ownerName }), { "X-Group-Password": PASSWORD }),
    )
    const body = (await response.json()) as { awardList: AwardList }
    assert.equal(body.awardList.ownerName, ownerName)
  })

  it("refuses a new list once the year is full", async () => {
    const app = setup()
    for (let created = 0; created < MAX_AWARD_LISTS_PER_YEAR; created++) {
      await createAwardList(app)
    }
    const response = await app.request(
      "/api/lists",
      jsonRequest("POST", sampleAwardList(), { "X-Group-Password": PASSWORD }),
    )
    assert.equal(response.status, HTTP_STATUS.conflict)
  })

  it("refuses a body far larger than any award list", async () => {
    const oversized = sampleAwardList({ ownerName: "x".repeat(OVERSIZED_BODY_CHARS) })
    const response = await setup().request(
      "/api/lists",
      jsonRequest("POST", oversized, { "X-Group-Password": PASSWORD }),
    )
    assert.equal(response.status, HTTP_STATUS.payloadTooLarge)
  })

  it("rejects an empty award list", async () => {
    const response = await setup().request(
      "/api/lists",
      jsonRequest("POST", sampleAwardList({ picks: {} }), { "X-Group-Password": PASSWORD }),
    )
    assert.equal(response.status, HTTP_STATUS.badRequest)
  })
})

describe("response headers", () => {
  it("forbid framing and sniffing", async () => {
    const response = await setup().request("/api/years")
    assert.match(response.headers.get("Content-Security-Policy") ?? "", /frame-ancestors 'none'/)
    assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff")
  })
})

describe("characters", () => {
  it("refuses a game id written in another notation", async () => {
    const response = await setup().request("/api/games/0x10/characters", { headers: { "X-Group-Password": PASSWORD } })
    assert.equal(response.status, HTTP_STATUS.badRequest)
  })
})

describe("image proxy", () => {
  it("labels a relayed image as JPEG whatever IGDB says", async (t) => {
    t.mock.method(globalThis, "fetch", async () => new Response("<script>", { headers: { "Content-Type": "text/html" } }))
    const response = await setup().request("/api/img/cover_big/co4jni.jpg")
    assert.equal(response.status, HTTP_STATUS.ok)
    assert.equal(response.headers.get("Content-Type"), "image/jpeg")
    assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff")
  })

  it("refuses sizes outside the allowlist", async () => {
    const response = await setup().request("/api/img/original/co4jni.jpg")
    assert.equal(response.status, HTTP_STATUS.badRequest)
  })
})
