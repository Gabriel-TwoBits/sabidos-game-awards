import { useEffect, useMemo, useRef, useState } from "react"
import type { GamePick } from "../../../shared/awardList.ts"
import { fold } from "../../../shared/text.ts"
import { ApiError, api, errorMessage } from "../api.ts"
import { useI18n } from "../i18n.tsx"
import type { Messages } from "../messages.ts"
import { gameFacts, joinFacts, releaseDay } from "../picks.ts"
import { Combobox } from "./Combobox.tsx"
import { Cover } from "./Cover.tsx"

/** Wait this long after the last keystroke before asking IGDB. */
const SEARCH_DEBOUNCE_MS = 250
/** IGDB's fuzzy search returns noise for a single character. */
const MIN_QUERY_LENGTH = 2

type SearchStatus = { state: "searching" } | { state: "empty"; query: string } | { state: "failed"; error: unknown }

function statusText(status: SearchStatus | null, t: Messages): string | null {
  if (status === null) {
    return null
  }
  switch (status.state) {
    case "searching":
      return t.form.searching
    case "empty":
      return t.form.noGames(status.query)
    case "failed":
      return errorMessage(status.error, t.errors)
    default: {
      const unhandled: never = status
      throw new Error(`Unhandled search status: ${JSON.stringify(unhandled)}`)
    }
  }
}

interface GamePickerProps {
  label: string
  value: GamePick | null
  onChange: (game: GamePick | null) => void
  password: string
  onPasswordRejected: () => void
  /** Starts with this search typed and the field focused, ready to choose. */
  initialQuery?: string
  /** Offered before any search, then those whose name holds the query, ahead of IGDB's results. */
  suggestions?: readonly GamePick[]
}

const NO_SUGGESTIONS: readonly GamePick[] = []

export function GamePicker({
  label,
  value,
  onChange,
  password,
  onPasswordRejected,
  initialQuery = "",
  suggestions = NO_SUGGESTIONS,
}: GamePickerProps) {
  const [query, setQuery] = useState(initialQuery)
  const [results, setResults] = useState<GamePick[]>([])
  const [status, setStatus] = useState<SearchStatus | null>(null)
  const { t, formatDate } = useI18n()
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
    setStatus({ state: "searching" })
    const timer = window.setTimeout(() => {
      api
        .searchGames(trimmed, password, controller.signal)
        .then((games) => {
          setResults(games)
          setStatus(games.length === 0 ? { state: "empty", query: trimmed } : null)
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
          setStatus({ state: "failed", error })
        })
    }, SEARCH_DEBOUNCE_MS)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query, password, onPasswordRejected])

  const suggested = useMemo(() => {
    const wanted = fold(query)
    return suggestions.filter((game) => fold(game.name).includes(wanted))
  }, [suggestions, query])
  const suggestedIds = new Set(suggested.map((game) => game.igdbId))
  const options = [...suggested, ...results.filter((game) => !suggestedIds.has(game.igdbId))]
  // A suggestion matching the query is a result too: "no game found" would contradict it.
  const shownStatus = status?.state === "empty" && suggested.length > 0 ? null : status

  useEffect(() => {
    if (value === null && focusSearch) {
      inputRef.current?.focus()
      setFocusSearch(false)
    }
  }, [value, focusSearch])

  if (value !== null) {
    const released = releaseDay(value)
    const genres = value.genres.map(t.genre).join(", ")
    return (
      <div className="flex items-center gap-3.5">
        <Cover imageId={value.coverImageId} size="cover_small" title={value.name} className="h-[4.25rem] w-12 flex-none rounded-md" />
        <div className="grid flex-1 leading-snug">
          <span className="font-semibold">{value.name}</span>
          <span className="text-sm text-fog">
            {joinFacts([released === null ? null : formatDate(released), value.developer])}
          </span>
          <span className="text-sm text-fog">
            {joinFacts([genres.length > 0 ? genres : null, value.rating === null ? null : t.form.ratingShort(value.rating)])}
          </span>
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
          {t.common.change}
        </button>
      </div>
    )
  }

  return (
    <Combobox
      label={label}
      placeholder={t.form.gamePlaceholder}
      query={query}
      onQueryChange={setQuery}
      options={options}
      optionKey={(game) => String(game.igdbId)}
      status={statusText(shownStatus, t)}
      inputRef={inputRef}
      autoFocus={initialQuery.length > 0}
      onSelect={(game) => onChange(game)}
      renderOption={(game) => (
        <>
          <Cover imageId={game.coverImageId} size="cover_small" title={game.name} className="h-14 w-10 flex-none rounded-sm" />
          <span className="grid leading-snug">
            <span className="font-semibold">
              {game.name}
              {suggestedIds.has(game.igdbId) && (
                <span className="ml-2 text-[0.75rem] font-normal tracking-wide text-brass uppercase">{t.candidates.tag}</span>
              )}
            </span>
            <span className="text-[0.8125rem] text-fog">{gameFacts(game)}</span>
            {game.platforms.length > 0 && <span className="text-[0.8125rem] text-fog">{game.platforms.join(", ")}</span>}
          </span>
        </>
      )}
    />
  )
}
