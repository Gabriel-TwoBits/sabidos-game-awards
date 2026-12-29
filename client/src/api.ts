import { HTTP_STATUS } from "../../shared/http.ts"
import type { AwardList, AwardListInput, AwardListSummary, CharacterOption, GamePick } from "../../shared/awardList.ts"
import type { Messages } from "./messages.ts"

/** Error codes the server answers with, plus `network` for a request that never got one. */
export type ApiErrorCode =
  | "wrong_password"
  | "too_many_attempts"
  | "wrong_edit_key"
  | "not_found"
  | "invalid_award_list"
  | "year_full"
  | "igdb_unavailable"
  | "igdb_rate_limited"
  | "network"
  | "unknown"

const KNOWN_CODES: readonly ApiErrorCode[] = [
  "wrong_password",
  "too_many_attempts",
  "wrong_edit_key",
  "not_found",
  "invalid_award_list",
  "year_full",
  "igdb_unavailable",
  "igdb_rate_limited",
]

export class ApiError extends Error {
  readonly code: ApiErrorCode
  readonly detail: string | null

  constructor(code: ApiErrorCode, detail: string | null) {
    super(detail === null ? code : `${code}: ${detail}`)
    this.name = "ApiError"
    this.code = code
    this.detail = detail
  }
}

/** What the person reads when a request fails, in the page's language. */
export function errorMessage(error: unknown, errors: Messages["errors"]): string {
  if (!(error instanceof ApiError)) {
    return errors.generic
  }
  switch (error.code) {
    case "wrong_password":
      return errors.wrongPassword
    case "too_many_attempts":
      return errors.tooManyAttempts
    case "wrong_edit_key":
      return errors.wrongEditKey
    case "not_found":
      return errors.notFound
    case "invalid_award_list":
      return errors.invalidAwardList(error.detail)
    case "year_full":
      return errors.yearFull
    case "igdb_unavailable":
      return errors.igdbUnavailable
    case "igdb_rate_limited":
      return errors.igdbRateLimited
    case "network":
      return errors.network
    case "unknown":
      return errors.unknown
    default: {
      const unhandled: never = error.code
      throw new Error(`Unhandled API error code: ${String(unhandled)}`)
    }
  }
}

function toCode(value: unknown): ApiErrorCode {
  const match = KNOWN_CODES.find((code) => code === value)
  return match ?? "unknown"
}

interface RequestOptions {
  method?: string
  body?: unknown
  password?: string
  editKey?: string
  signal?: AbortSignal
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {}
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json"
  }
  if (options.password !== undefined) {
    headers["X-Group-Password"] = options.password
  }
  if (options.editKey !== undefined) {
    headers["X-Edit-Key"] = options.editKey
  }

  const init: RequestInit = { method: options.method ?? "GET", headers }
  if (options.body !== undefined) {
    init.body = JSON.stringify(options.body)
  }
  if (options.signal !== undefined) {
    init.signal = options.signal
  }

  let response: Response
  try {
    response = await fetch(path, init)
  } catch (error) {
    // An aborted search is not a failure worth reporting; let the caller see it as such.
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error
    }
    throw new ApiError("network", null)
  }

  if (response.status === HTTP_STATUS.noContent) {
    return undefined as T
  }

  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const record = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {}
    const detail = typeof record.detail === "string" ? record.detail : null
    throw new ApiError(toCode(record.error), detail)
  }
  return body as T
}

export interface YearListing {
  awardLists: AwardListSummary[]
  /** The archived lists opened by the edit keys sent along. */
  archived: AwardListSummary[]
}

export const api = {
  checkPassword(password: string): Promise<void> {
    return request("/api/session", { method: "POST", password })
  },

  async searchGames(query: string, password: string, signal: AbortSignal): Promise<GamePick[]> {
    const params = new URLSearchParams({ q: query })
    const body = await request<{ games: GamePick[] }>(`/api/games?${params}`, { password, signal })
    return body.games
  },

  async charactersOfGame(gameId: number, password: string): Promise<CharacterOption[]> {
    const body = await request<{ characters: CharacterOption[] }>(`/api/games/${gameId}/characters`, {
      password,
    })
    return body.characters
  },

  async yearsWithAwardLists(): Promise<number[]> {
    const body = await request<{ years: number[] }>("/api/years")
    return body.years
  },

  awardListsOfYear(year: number, editKeys: string[]): Promise<YearListing> {
    return request(`/api/lists?year=${year}`, { editKey: editKeys.join(",") })
  },

  /** An archived list is found only with its edit key; a public one needs none. */
  async awardList(id: string, editKey: string | null): Promise<AwardList> {
    const options = editKey === null ? {} : { editKey }
    const body = await request<{ awardList: AwardList }>(`/api/lists/${encodeURIComponent(id)}`, options)
    return body.awardList
  },

  createAwardList(input: AwardListInput, password: string): Promise<{ awardList: AwardList; editKey: string }> {
    return request("/api/lists", { method: "POST", body: input, password })
  },

  async updateAwardList(id: string, input: AwardListInput, password: string, editKey: string): Promise<AwardList> {
    const body = await request<{ awardList: AwardList }>(`/api/lists/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: input,
      password,
      editKey,
    })
    return body.awardList
  },

  async setArchived(id: string, archived: boolean, password: string, editKey: string): Promise<AwardList> {
    const body = await request<{ awardList: AwardList }>(`/api/lists/${encodeURIComponent(id)}/archive`, {
      method: archived ? "PUT" : "DELETE",
      password,
      editKey,
    })
    return body.awardList
  },

  deleteAwardList(id: string, password: string, editKey: string): Promise<void> {
    return request(`/api/lists/${encodeURIComponent(id)}`, { method: "DELETE", password, editKey })
  },

  async lookupAwardList(editKey: string, password: string): Promise<AwardList> {
    const body = await request<{ awardList: AwardList }>("/api/lists/lookup", {
      method: "POST",
      body: { editKey },
      password,
    })
    return body.awardList
  },
}
