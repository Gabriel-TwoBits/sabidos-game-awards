import assert from "node:assert/strict"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { DatabaseSync } from "node:sqlite"
import { after, describe, it } from "node:test"
import { openAwardListStore } from "./db.ts"

describe("openAwardListStore", () => {
  const dataDir = mkdtempSync(join(tmpdir(), "sabidos-db-test-"))
  after(() => rmSync(dataDir, { recursive: true, force: true }))

  it("opens a database from before candidates and archiving existed", () => {
    const legacy = new DatabaseSync(join(dataDir, "sabidos-game-awards.sqlite"))
    legacy.exec(`
      CREATE TABLE award_lists (
        id            TEXT PRIMARY KEY,
        year          INTEGER NOT NULL,
        owner_name    TEXT NOT NULL,
        picks_json    TEXT NOT NULL,
        edit_key_hash TEXT NOT NULL UNIQUE,
        created_at    TEXT NOT NULL,
        updated_at    TEXT NOT NULL
      );
      INSERT INTO award_lists VALUES ('old', 2025, 'Gabriel', '{}', 'hash', '2025-12-01', '2025-12-01');
    `)
    legacy.close()

    const store = openAwardListStore(dataDir)
    assert.deepEqual(store.get("old")?.candidates, [])
    assert.equal(store.get("old")?.archivedAt, null)
    assert.equal(store.listByYear(2025).length, 1)
  })
})
