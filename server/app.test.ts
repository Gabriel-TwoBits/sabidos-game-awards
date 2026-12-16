import assert from "node:assert/strict"
import { describe, it } from "node:test"
import type { Ballot, BallotInput, GamePick } from "../shared/ballot.ts"
import { currentYear } from "../shared/ballot.ts"
import { createApp } from "./app.ts"
import { openBallotStore } from "./db.ts"
import type { IgdbClient } from "./igdb.ts"

const PASSWORD = "gorila"

const SAMPLE_GAME: GamePick = {
  igdbId: 119133,
  name: "Elden Ring",
  coverImageId: "co4jni",
  releaseYear: 2022,
  developer: "FromSoftware",
  platforms: ["PC", "PS5"],
}

const fakeIgdb: IgdbClient = {
  searchGames: async () => [SAMPLE_GAME],
  charactersOfGame: async () => [{ igdbId: 1, name: "Malenia", mugShotImageId: null }],
}

function sampleBallot(overrides: Partial<BallotInput> = {}): BallotInput {
  return {
    year: currentYear(),
    voterName: "Gabriel",
    picks: {
      goty: { game: SAMPLE_GAME, character: null },
      villain: { game: SAMPLE_GAME, character: { igdbId: 1, name: "Malenia", mugShotImageId: null } },
    },
    ...overrides,
  }
}

function setup() {
  return createApp({ store: openBallotStore(":memory:"), igdb: fakeIgdb, groupPassword: PASSWORD })
}

function jsonRequest(method: string, body: unknown, headers: Record<string, string> = {}): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  }
}

async function createBallot(app: ReturnType<typeof setup>) {
  const response = await app.request(
    "/api/ballots",
    jsonRequest("POST", sampleBallot(), { "X-Group-Password": PASSWORD }),
  )
  assert.equal(response.status, 201)
  return (await response.json()) as { ballot: Ballot; editKey: string }
}

describe("group password", () => {
  it("refuses game search without it", async () => {
    const response = await setup().request("/api/games?q=elden")
    assert.equal(response.status, 401)
  })

  it("refuses a wrong one when saving", async () => {
    const response = await setup().request(
      "/api/ballots",
      jsonRequest("POST", sampleBallot(), { "X-Group-Password": "nope" }),
    )
    assert.equal(response.status, 401)
  })

  it("is not needed to read ballots", async () => {
    const app = setup()
    const { ballot } = await createBallot(app)
    const response = await app.request(`/api/ballots/${ballot.id}`)
    assert.equal(response.status, 200)
  })
})

describe("ballots", () => {
  it("lists a created ballot under its year", async () => {
    const app = setup()
    const { ballot, editKey } = await createBallot(app)
    assert.match(editKey, /^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/)

    const response = await app.request(`/api/ballots?year=${currentYear()}`)
    const body = (await response.json()) as { ballots: Ballot[] }
    assert.deepEqual(
      body.ballots.map((listed) => listed.id),
      [ballot.id],
    )
  })

  it("updates only with the right edit key", async () => {
    const app = setup()
    const { ballot, editKey } = await createBallot(app)
    const changed = sampleBallot({ voterName: "Gabe" })

    const wrong = await app.request(
      `/api/ballots/${ballot.id}`,
      jsonRequest("PUT", changed, { "X-Group-Password": PASSWORD, "X-Edit-Key": "0000-0000-0000" }),
    )
    assert.equal(wrong.status, 403)

    // Typed in lowercase without dashes: still the same key.
    const typedKey = editKey.toLowerCase().replace(/-/g, "")
    const right = await app.request(
      `/api/ballots/${ballot.id}`,
      jsonRequest("PUT", changed, { "X-Group-Password": PASSWORD, "X-Edit-Key": typedKey }),
    )
    assert.equal(right.status, 200)
    const body = (await right.json()) as { ballot: Ballot }
    assert.equal(body.ballot.voterName, "Gabe")
  })

  it("finds a ballot by its edit key", async () => {
    const app = setup()
    const { ballot, editKey } = await createBallot(app)
    const response = await app.request("/api/ballots/lookup", jsonRequest("POST", { editKey }))
    const body = (await response.json()) as { ballot: Ballot }
    assert.equal(body.ballot.id, ballot.id)
  })

  it("rejects a future year", async () => {
    const response = await setup().request(
      "/api/ballots",
      jsonRequest("POST", sampleBallot({ year: currentYear() + 1 }), { "X-Group-Password": PASSWORD }),
    )
    assert.equal(response.status, 400)
  })

  it("rejects a character category without a character", async () => {
    const ballot = sampleBallot({ picks: { hero: { game: SAMPLE_GAME, character: null } } })
    const response = await setup().request(
      "/api/ballots",
      jsonRequest("POST", ballot, { "X-Group-Password": PASSWORD }),
    )
    assert.equal(response.status, 400)
  })

  it("rejects an empty ballot", async () => {
    const response = await setup().request(
      "/api/ballots",
      jsonRequest("POST", sampleBallot({ picks: {} }), { "X-Group-Password": PASSWORD }),
    )
    assert.equal(response.status, 400)
  })
})

describe("image proxy", () => {
  it("refuses sizes outside the allowlist", async () => {
    const response = await setup().request("/api/img/original/co4jni.jpg")
    assert.equal(response.status, 400)
  })
})
