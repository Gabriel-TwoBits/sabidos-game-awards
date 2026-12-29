/**
 * Award list storage on Node's built-in SQLite.
 *
 * Picks and candidates are stored as JSON columns: they are always read and
 * written whole, and the shape is validated on the way in (see validation.ts).
 */

import { mkdirSync } from "node:fs"
import { join } from "node:path"
import { DatabaseSync } from "node:sqlite"
import type { AwardList, AwardListInput, AwardListSummary, GamePick, Picks } from "../shared/awardList.ts"

const DATABASE_FILE = "sabidos-game-awards.sqlite"

export interface AwardListStore {
  create(id: string, input: AwardListInput, editKeyHash: string): AwardList
  update(id: string, input: AwardListInput): AwardList | null
  get(id: string): AwardList | null
  findByEditKeyHash(editKeyHash: string): AwardList | null
  editKeyHashOf(id: string): string | null
  /** Hides the list from the public listings; archiving twice keeps the first date. */
  archive(id: string): AwardList | null
  unarchive(id: string): AwardList | null
  /** Removes the list for good; false when there was none. */
  delete(id: string): boolean
  /**
   * Public lists only. Without candidates: the year page never shows them, and
   * they are most of a list's size.
   */
  listByYear(year: number): AwardListSummary[]
  /** The year's archived lists that the given edit keys open. */
  listArchivedByYear(year: number, editKeyHashes: ReadonlySet<string>): AwardListSummary[]
  /** Archived lists count too, so unarchiving never finds its year full. */
  countByYear(year: number): number
  /** Years with at least one public list. */
  yearsWithAwardLists(): number[]
}

interface SummaryRow {
  id: string
  year: number
  owner_name: string
  picks_json: string
  created_at: string
  updated_at: string
  archived_at: string | null
}

interface AwardListRow extends SummaryRow {
  candidates_json: string
}

function isSummaryRow(row: unknown): row is SummaryRow {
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
    typeof record.updated_at === "string" &&
    (record.archived_at === null || typeof record.archived_at === "string")
  )
}

function isAwardListRow(row: unknown): row is AwardListRow {
  return isSummaryRow(row) && typeof (row as unknown as Record<string, unknown>).candidates_json === "string"
}

function toSummary(row: unknown): AwardListSummary {
  if (!isSummaryRow(row)) {
    throw new Error(`Unexpected awardList row shape: ${JSON.stringify(row)}`)
  }
  return {
    id: row.id,
    year: row.year,
    ownerName: row.owner_name,
    picks: JSON.parse(row.picks_json) as Picks,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    archivedAt: row.archived_at,
  }
}

function toAwardList(row: unknown): AwardList {
  if (!isAwardListRow(row)) {
    throw new Error(`Unexpected awardList row shape: ${JSON.stringify(row)}`)
  }
  return { ...toSummary(row), candidates: JSON.parse(row.candidates_json) as GamePick[] }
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
      candidates_json TEXT NOT NULL DEFAULT '[]',
      edit_key_hash TEXT NOT NULL UNIQUE,
      created_at    TEXT NOT NULL,
      updated_at    TEXT NOT NULL,
      archived_at   TEXT
    );
    CREATE INDEX IF NOT EXISTS award_lists_by_year ON award_lists (year, created_at);
  `)

  /** Databases created before a column existed lack it. */
  function addColumnIfMissing(name: string, definition: string): void {
    const existing = db.prepare(`SELECT 1 FROM pragma_table_info('award_lists') WHERE name = ?`).get(name)
    if (existing === undefined) {
      db.exec(`ALTER TABLE award_lists ADD COLUMN ${name} ${definition}`)
    }
  }
  addColumnIfMissing("candidates_json", "TEXT NOT NULL DEFAULT '[]'")
  addColumnIfMissing("archived_at", "TEXT")

  const summaryColumns = "id, year, owner_name, picks_json, created_at, updated_at, archived_at"
  const columns = `${summaryColumns}, candidates_json`
  const insert = db.prepare(
    `INSERT INTO award_lists (id, year, owner_name, picks_json, candidates_json, edit_key_hash, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const updateStatement = db.prepare(
    `UPDATE award_lists SET year = ?, owner_name = ?, picks_json = ?, candidates_json = ?, updated_at = ? WHERE id = ?`,
  )
  const selectById = db.prepare(`SELECT ${columns} FROM award_lists WHERE id = ?`)
  const selectByKey = db.prepare(`SELECT ${columns} FROM award_lists WHERE edit_key_hash = ?`)
  const selectKeyHash = db.prepare(`SELECT edit_key_hash FROM award_lists WHERE id = ?`)
  const archiveStatement = db.prepare(`UPDATE award_lists SET archived_at = COALESCE(archived_at, ?) WHERE id = ?`)
  const unarchiveStatement = db.prepare(`UPDATE award_lists SET archived_at = NULL WHERE id = ?`)
  const deleteStatement = db.prepare(`DELETE FROM award_lists WHERE id = ?`)
  const selectByYear = db.prepare(
    `SELECT ${summaryColumns} FROM award_lists WHERE year = ? AND archived_at IS NULL ORDER BY created_at`,
  )
  const selectArchivedByYear = db.prepare(
    `SELECT ${summaryColumns}, edit_key_hash FROM award_lists
     WHERE year = ? AND archived_at IS NOT NULL ORDER BY created_at`,
  )
  const countYear = db.prepare(`SELECT COUNT(*) AS total FROM award_lists WHERE year = ?`)
  const selectYears = db.prepare(`SELECT DISTINCT year FROM award_lists WHERE archived_at IS NULL ORDER BY year DESC`)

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
      insert.run(
        id,
        input.year,
        input.ownerName,
        JSON.stringify(input.picks),
        JSON.stringify(input.candidates),
        editKeyHash,
        now,
        now,
      )
      return { id, ...input, createdAt: now, updatedAt: now, archivedAt: null }
    },

    update(id, input) {
      const now = new Date().toISOString()
      const result = updateStatement.run(
        input.year,
        input.ownerName,
        JSON.stringify(input.picks),
        JSON.stringify(input.candidates),
        now,
        id,
      )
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

    archive(id) {
      archiveStatement.run(new Date().toISOString(), id)
      return get(id)
    },

    unarchive(id) {
      unarchiveStatement.run(id)
      return get(id)
    },

    delete(id) {
      return deleteStatement.run(id).changes > 0
    },

    listByYear(year) {
      return selectByYear.all(year).map(toSummary)
    },

    listArchivedByYear(year, editKeyHashes) {
      return selectArchivedByYear
        .all(year)
        .filter((row) => typeof row.edit_key_hash === "string" && editKeyHashes.has(row.edit_key_hash))
        .map(toSummary)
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
