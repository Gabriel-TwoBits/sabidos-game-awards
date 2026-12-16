import { useEffect, useRef, useState } from "react"
import type { GamePick } from "../../../shared/awardList.ts"
import { ApiError, api, errorMessage } from "../api.ts"
import { Combobox } from "./Combobox.tsx"
import { Cover } from "./Cover.tsx"

/** Wait this long after the last keystroke before asking IGDB. */
const SEARCH_DEBOUNCE_MS = 250
/** IGDB's fuzzy search returns noise for a single character. */
const MIN_QUERY_LENGTH = 2

interface GamePickerProps {
  label: string
  value: GamePick | null
  onChange: (game: GamePick | null) => void
  password: string
  onPasswordRejected: () => void
}

/** Release year and developer, the two facts that tell same-named games apart. */
export function gameFacts(game: GamePick): string {
  const facts: string[] = []
  if (game.releaseYear !== null) {
    facts.push(String(game.releaseYear))
  }
  if (game.developer !== null) {
    facts.push(game.developer)
  }
  return facts.join(", ")
}

export function GamePicker({ label, value, onChange, password, onPasswordRejected }: GamePickerProps) {
  const [query, setQuery] = useState("")
  const [results, setResults] = useState<GamePick[]>([])
  const [status, setStatus] = useState<string | null>(null)
  const [focusSearch, setFocusSearch] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const trimmed = query.trim()
    if (trimmed.length < MIN_QUERY_LENGTH) {
      setResults([])
      setStatus(null)
      return
    }

    const controller = new AbortController()
    setStatus("Buscando…")
    const timer = window.setTimeout(() => {
      api
        .searchGames(trimmed, password, controller.signal)
        .then((games) => {
          setResults(games)
          setStatus(games.length === 0 ? `Nenhum jogo encontrado para “${trimmed}”.` : null)
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) {
            return
          }
          if (error instanceof ApiError && error.code === "wrong_password") {
            onPasswordRejected()
            return
          }
          setResults([])
          setStatus(errorMessage(error))
        })
    }, SEARCH_DEBOUNCE_MS)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query, password, onPasswordRejected])

  useEffect(() => {
    if (value === null && focusSearch) {
      inputRef.current?.focus()
      setFocusSearch(false)
    }
  }, [value, focusSearch])

  if (value !== null) {
    return (
      <div className="picked">
        <Cover imageId={value.coverImageId} size="cover_small" title={value.name} className="picked-cover" />
        <div className="picked-text">
          <span className="picked-name">{value.name}</span>
          <span className="picked-facts">{gameFacts(value)}</span>
        </div>
        <button
          type="button"
          className="button-quiet"
          onClick={() => {
            onChange(null)
            setQuery("")
            setFocusSearch(true)
          }}
        >
          Trocar
        </button>
      </div>
    )
  }

  return (
    <Combobox
      label={label}
      placeholder="Digite o nome do jogo"
      query={query}
      onQueryChange={setQuery}
      options={results}
      optionKey={(game) => String(game.igdbId)}
      status={status}
      inputRef={inputRef}
      onSelect={(game) => onChange(game)}
      renderOption={(game) => (
        <>
          <Cover imageId={game.coverImageId} size="cover_small" title={game.name} className="option-cover" />
          <span className="option-text">
            <span className="option-name">{game.name}</span>
            <span className="option-facts">{gameFacts(game)}</span>
            {game.platforms.length > 0 && <span className="option-platforms">{game.platforms.join(", ")}</span>}
          </span>
        </>
      )}
    />
  )
}
