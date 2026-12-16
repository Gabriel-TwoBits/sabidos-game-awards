/**
 * Award list storage on Node's built-in SQLite.
 *
 * Picks are stored as one JSON column: they are always read and written whole,
 * and the shape is validated on the way in (see validation.ts).
 */

import { mkdirSync } from "node:fs"
import { join } from "node:path"
import { DatabaseSync } from "node:sqlite"
import type { AwardList, AwardListInput, Picks } from "../shared/awardList.ts"

const DATABASE_FILE = "sabidos-game-awards.sqlite"

export interface AwardListStore {
  create(id: string, input: AwardListInput, editKeyHash: string): AwardList
  update(id: string, input: AwardListInput): AwardList | null
  get(id: string): AwardList | null
  findByEditKeyHash(editKeyHash: string): AwardList | null
  editKeyHashOf(id: string): string | null
  listByYear(year: number): AwardList[]
  countByYear(year: number): number
  yearsWithAwardLists(): number[]
}

interface AwardListRow {
  id: string
  year: number
  owner_name: string
  picks_json: string
  created_at: string
  updated_at: string
}

function isAwardListRow(row: unknown): row is AwardListRow {
  if (typeof row !== "object" || row === null) {
    return false
  }
  const record = row as Record<string, unknown>
  return (
    typeof record.id === "string" &&
    typeof record.year === "number" &&
    typeof record.owner_name === "string" &&
    typeof record.picks_json === "string" &&
    typeof record.created_at === "string" &&
    typeof record.updated_at === "string"
  )
}

function toAwardList(row: unknown): AwardList {
  if (!isAwardListRow(row)) {
    throw new Error(`Unexpected awardList row shape: ${JSON.stringify(row)}`)
  }
  return {
    id: row.id,
    year: row.year,
    ownerName: row.owner_name,
    picks: JSON.parse(row.picks_json) as Picks,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/** `:memory:` opens a throwaway database, which is what the tests use. */
export function openAwardListStore(dataDir: string): AwardListStore {
  let location = ":memory:"
  if (dataDir !== ":memory:") {
    mkdirSync(dataDir, { recursive: true })
    location = join(dataDir, DATABASE_FILE)
  }

  const db = new DatabaseSync(location)
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS award_lists (
      id            TEXT PRIMARY KEY,
      year          INTEGER NOT NULL,
      owner_name    TEXT NOT NULL,
      picks_json    TEXT NOT NULL,
      edit_key_hash TEXT NOT NULL UNIQUE,
      created_at    TEXT NOT NULL,
      updated_at    TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS award_lists_by_year ON award_lists (year, created_at);
  `)

  const columns = "id, year, owner_name, picks_json, created_at, updated_at"
  const insert = db.prepare(
    `INSERT INTO award_lists (id, year, owner_name, picks_json, edit_key_hash, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
  const updateStatement = db.prepare(
    `UPDATE award_lists SET year = ?, owner_name = ?, picks_json = ?, updated_at = ? WHERE id = ?`,
  )
  const selectById = db.prepare(`SELECT ${columns} FROM award_lists WHERE id = ?`)
  const selectByKey = db.prepare(`SELECT ${columns} FROM award_lists WHERE edit_key_hash = ?`)
  const selectKeyHash = db.prepare(`SELECT edit_key_hash FROM award_lists WHERE id = ?`)
  const selectByYear = db.prepare(`SELECT ${columns} FROM award_lists WHERE year = ? ORDER BY created_at`)
  const countYear = db.prepare(`SELECT COUNT(*) AS total FROM award_lists WHERE year = ?`)
  const selectYears = db.prepare(`SELECT DISTINCT year FROM award_lists ORDER BY year DESC`)

  function get(id: string): AwardList | null {
    const row = selectById.get(id)
    if (row === undefined) {
      return null
    }
    return toAwardList(row)
  }

  return {
    create(id, input, editKeyHash) {
      const now = new Date().toISOString()
      insert.run(id, input.year, input.ownerName, JSON.stringify(input.picks), editKeyHash, now, now)
      return { id, ...input, createdAt: now, updatedAt: now }
    },

    update(id, input) {
      const now = new Date().toISOString()
      const result = updateStatement.run(input.year, input.ownerName, JSON.stringify(input.picks), now, id)
      if (result.changes === 0) {
        return null
      }
      return get(id)
    },

    get,

    findByEditKeyHash(editKeyHash) {
      const row = selectByKey.get(editKeyHash)
      if (row === undefined) {
        return null
      }
      return toAwardList(row)
    },

    editKeyHashOf(id) {
      const row = selectKeyHash.get(id) as { edit_key_hash?: unknown } | undefined
      if (row === undefined || typeof row.edit_key_hash !== "string") {
        return null
      }
      return row.edit_key_hash
    },

    listByYear(year) {
      return selectByYear.all(year).map(toAwardList)
    },

    countByYear(year) {
      const total = (countYear.get(year) as { total?: unknown } | undefined)?.total
      if (typeof total !== "number") {
        throw new Error(`Unexpected count row shape: ${JSON.stringify(total)}`)
      }
      return total
    },

    yearsWithAwardLists() {
      return selectYears.all().map((row) => {
        const year = (row as { year?: unknown }).year
        if (typeof year !== "number") {
          throw new Error(`Unexpected year row shape: ${JSON.stringify(row)}`)
        }
        return year
      })
    },
  }
}
