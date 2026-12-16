/**
 * Ballot storage on Node's built-in SQLite.
 *
 * Picks are stored as one JSON column: they are always read and written whole,
 * and the shape is validated on the way in (see validation.ts).
 */

import { mkdirSync } from "node:fs"
import { join } from "node:path"
import { DatabaseSync } from "node:sqlite"
import type { Ballot, BallotInput, Picks } from "../shared/ballot.ts"

const DATABASE_FILE = "game-awards.sqlite"

export interface BallotStore {
  create(id: string, input: BallotInput, editKeyHash: string): Ballot
  update(id: string, input: BallotInput): Ballot | null
  get(id: string): Ballot | null
  findByEditKeyHash(editKeyHash: string): Ballot | null
  editKeyHashOf(id: string): string | null
  listByYear(year: number): Ballot[]
  yearsWithBallots(): number[]
}

interface BallotRow {
  id: string
  year: number
  voter_name: string
  picks_json: string
  created_at: string
  updated_at: string
}

function isBallotRow(row: unknown): row is BallotRow {
  if (typeof row !== "object" || row === null) {
    return false
  }
  const record = row as Record<string, unknown>
  return (
    typeof record.id === "string" &&
    typeof record.year === "number" &&
    typeof record.voter_name === "string" &&
    typeof record.picks_json === "string" &&
    typeof record.created_at === "string" &&
    typeof record.updated_at === "string"
  )
}

function toBallot(row: unknown): Ballot {
  if (!isBallotRow(row)) {
    throw new Error(`Unexpected ballot row shape: ${JSON.stringify(row)}`)
  }
  return {
    id: row.id,
    year: row.year,
    voterName: row.voter_name,
    picks: JSON.parse(row.picks_json) as Picks,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/** `:memory:` opens a throwaway database, which is what the tests use. */
export function openBallotStore(dataDir: string): BallotStore {
  let location = ":memory:"
  if (dataDir !== ":memory:") {
    mkdirSync(dataDir, { recursive: true })
    location = join(dataDir, DATABASE_FILE)
  }

  const db = new DatabaseSync(location)
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS ballots (
      id            TEXT PRIMARY KEY,
      year          INTEGER NOT NULL,
      voter_name    TEXT NOT NULL,
      picks_json    TEXT NOT NULL,
      edit_key_hash TEXT NOT NULL UNIQUE,
      created_at    TEXT NOT NULL,
      updated_at    TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS ballots_by_year ON ballots (year, created_at);
  `)

  const columns = "id, year, voter_name, picks_json, created_at, updated_at"
  const insert = db.prepare(
    `INSERT INTO ballots (id, year, voter_name, picks_json, edit_key_hash, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
  const updateStatement = db.prepare(
    `UPDATE ballots SET year = ?, voter_name = ?, picks_json = ?, updated_at = ? WHERE id = ?`,
  )
  const selectById = db.prepare(`SELECT ${columns} FROM ballots WHERE id = ?`)
  const selectByKey = db.prepare(`SELECT ${columns} FROM ballots WHERE edit_key_hash = ?`)
  const selectKeyHash = db.prepare(`SELECT edit_key_hash FROM ballots WHERE id = ?`)
  const selectByYear = db.prepare(`SELECT ${columns} FROM ballots WHERE year = ? ORDER BY created_at`)
  const selectYears = db.prepare(`SELECT DISTINCT year FROM ballots ORDER BY year DESC`)

  function get(id: string): Ballot | null {
    const row = selectById.get(id)
    if (row === undefined) {
      return null
    }
    return toBallot(row)
  }

  return {
    create(id, input, editKeyHash) {
      const now = new Date().toISOString()
      insert.run(id, input.year, input.voterName, JSON.stringify(input.picks), editKeyHash, now, now)
      return { id, ...input, createdAt: now, updatedAt: now }
    },

    update(id, input) {
      const now = new Date().toISOString()
      const result = updateStatement.run(input.year, input.voterName, JSON.stringify(input.picks), now, id)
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
      return toBallot(row)
    },

    editKeyHashOf(id) {
      const row = selectKeyHash.get(id) as { edit_key_hash?: unknown } | undefined
      if (row === undefined || typeof row.edit_key_hash !== "string") {
        return null
      }
      return row.edit_key_hash
    },

    listByYear(year) {
      return selectByYear.all(year).map(toBallot)
    },

    yearsWithBallots() {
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
