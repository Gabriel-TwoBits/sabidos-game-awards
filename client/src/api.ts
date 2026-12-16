import { HTTP_STATUS } from "../../shared/http.ts"
import type { AwardList, AwardListInput, CharacterOption, GamePick } from "../../shared/awardList.ts"

/** Error codes the server answers with, plus `network` for a request that never got one. */
export type ApiErrorCode =
  | "wrong_password"
  | "wrong_edit_key"
  | "not_found"
  | "invalid_award_list"
  | "igdb_unavailable"
  | "igdb_rate_limited"
  | "network"
  | "unknown"

const KNOWN_CODES: readonly ApiErrorCode[] = [
  "wrong_password",
  "wrong_edit_key",
  "not_found",
  "invalid_award_list",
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

/** What the person reads when a request fails. */
export function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return "Algo deu errado. Recarregue a página e tente de novo."
  }
  switch (error.code) {
    case "wrong_password":
      return "Senha do grupo incorreta."
    case "wrong_edit_key":
      return "Essa chave de edição não abre nenhuma lista. Confira se digitou igual."
    case "not_found":
      return "Essa lista não existe ou foi apagada."
    case "invalid_award_list":
      return `O servidor recusou a lista: ${error.detail ?? "algum campo está inválido"}.`
    case "igdb_unavailable":
      return "A busca de jogos não respondeu. Tente de novo em alguns segundos."
    case "igdb_rate_limited":
      return "Muitas buscas ao mesmo tempo. Espere um instante e digite de novo."
    case "network":
      return "Sem conexão com o servidor. Verifique sua internet."
    case "unknown":
      return "O servidor respondeu com um erro inesperado. Tente de novo."
    default: {
      const unhandled: never = error.code
      return `Erro desconhecido: ${String(unhandled)}`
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

  async awardListsOfYear(year: number): Promise<AwardList[]> {
    const body = await request<{ awardLists: AwardList[] }>(`/api/lists?year=${year}`)
    return body.awardLists
  },

  async awardList(id: string): Promise<AwardList> {
    const body = await request<{ awardList: AwardList }>(`/api/lists/${encodeURIComponent(id)}`)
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

  async lookupAwardList(editKey: string): Promise<AwardList> {
    const body = await request<{ awardList: AwardList }>("/api/lists/lookup", { method: "POST", body: { editKey } })
    return body.awardList
  },
}
