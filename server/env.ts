/**
 * Environment, read and validated once at boot, so a missing variable stops
 * the server with a clear message instead of surfacing as a 500 later.
 */

const DEFAULT_PORT = 8788
const MIN_PORT = 1
const MAX_PORT = 65535
const DEFAULT_DATA_DIR = "./data"

const REQUIRED_KEYS = ["IGDB_CLIENT_ID", "IGDB_CLIENT_SECRET", "GROUP_PASSWORD"] as const

type RequiredKey = (typeof REQUIRED_KEYS)[number]

function readRequired(): Record<RequiredKey, string> {
  const values: Partial<Record<RequiredKey, string>> = {}
  const missing: string[] = []

  for (const key of REQUIRED_KEYS) {
    const value = process.env[key]?.trim()
    if (value === undefined || value.length === 0) {
      missing.push(key)
      continue
    }
    values[key] = value
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}. ` +
        `Copy .env.example to .env and fill them in.`,
    )
  }

  return values as Record<RequiredKey, string>
}

function readPort(): number {
  const raw = process.env.PORT?.trim()
  if (raw === undefined || raw.length === 0) {
    return DEFAULT_PORT
  }

  const port = Number(raw)
  if (!Number.isInteger(port) || port < MIN_PORT || port > MAX_PORT) {
    throw new Error(`PORT must be an integer between ${MIN_PORT} and ${MAX_PORT}, got "${raw}".`)
  }
  return port
}

function readDataDir(): string {
  const raw = process.env.DATA_DIR?.trim()
  if (raw === undefined || raw.length === 0) {
    return DEFAULT_DATA_DIR
  }
  return raw
}

const required = readRequired()

export const env = Object.freeze({
  port: readPort(),
  dataDir: readDataDir(),
  igdbClientId: required.IGDB_CLIENT_ID,
  igdbClientSecret: required.IGDB_CLIENT_SECRET,
  groupPassword: required.GROUP_PASSWORD,
  isProduction: process.env.NODE_ENV === "production",
})
