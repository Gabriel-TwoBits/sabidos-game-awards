import { useEffect, useMemo, useRef, useState } from "react"
import type { CharacterOption, CharacterPick } from "../../../shared/awardList.ts"
import { ApiError, api, errorMessage } from "../api.ts"
import { useI18n } from "../i18n.tsx"
import type { Messages } from "../messages.ts"
import { Combobox } from "./Combobox.tsx"
import { Cover } from "./Cover.tsx"

interface CharacterPickerProps {
  label: string
  gameId: number
  value: CharacterPick | null
  onChange: (character: CharacterPick | null) => void
  password: string
  onPasswordRejected: () => void
}

/** A suggestion is either an IGDB character or the typed name, used as is. */
type Suggestion = { kind: "listed"; character: CharacterOption } | { kind: "typed"; name: string }

type Roster = { state: "loading" } | { state: "ready"; characters: CharacterOption[] } | { state: "failed"; error: unknown }

/** Case- and accent-insensitive, so "joao" finds "João". */
function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
}

function suggestionKey(suggestion: Suggestion): string {
  switch (suggestion.kind) {
    case "listed":
      return `listed-${suggestion.character.igdbId}`
    case "typed":
      return "typed"
    default: {
      const unhandled: never = suggestion
      throw new Error(`Unhandled suggestion: ${JSON.stringify(unhandled)}`)
    }
  }
}

function rosterStatus(roster: Roster, hasQuery: boolean, t: Messages): string | null {
  switch (roster.state) {
    case "loading":
      return t.form.loadingCharacters
    case "failed":
      return t.form.charactersFailed(errorMessage(roster.error, t.errors))
    case "ready": {
      if (roster.characters.length === 0 && !hasQuery) {
        return t.form.noCharacters
      }
      return null
    }
    default: {
      const unhandled: never = roster
      throw new Error(`Unhandled roster state: ${JSON.stringify(unhandled)}`)
    }
  }
}

export function CharacterPicker({ label, gameId, value, onChange, password, onPasswordRejected }: CharacterPickerProps) {
  const [roster, setRoster] = useState<Roster>({ state: "loading" })
  const [query, setQuery] = useState("")
  const [focusSearch, setFocusSearch] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const { t } = useI18n()

  useEffect(() => {
    let cancelled = false
    setRoster({ state: "loading" })
    api
      .charactersOfGame(gameId, password)
      .then((characters) => {
        if (!cancelled) {
          setRoster({ state: "ready", characters })
        }
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return
        }
        if (error instanceof ApiError && error.code === "wrong_password") {
          onPasswordRejected()
          return
        }
        setRoster({ state: "failed", error })
      })
    return () => {
      cancelled = true
    }
  }, [gameId, password, onPasswordRejected])

  useEffect(() => {
    if (value === null && focusSearch) {
      inputRef.current?.focus()
      setFocusSearch(false)
    }
  }, [value, focusSearch])

  const suggestions = useMemo<Suggestion[]>(() => {
    const characters = roster.state === "ready" ? roster.characters : []
    const typed = query.trim()
    const needle = fold(typed)
    const listed: Suggestion[] = characters
      .filter((character) => fold(character.name).includes(needle))
      .map((character) => ({ kind: "listed", character }))

    const exactMatch = characters.some((character) => fold(character.name) === needle)
    if (typed.length === 0 || exactMatch) {
      return listed
    }
    return [...listed, { kind: "typed", name: typed }]
  }, [roster, query])

  if (value !== null) {
    return (
      <div className="flex items-center gap-3.5">
        <Cover imageId={value.mugShotImageId} size="thumb" title={value.name} className="size-12 flex-none rounded-md" />
        <div className="grid flex-1 leading-snug">
          <span className="font-semibold">{value.name}</span>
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
      placeholder={t.form.characterPlaceholder}
      query={query}
      onQueryChange={setQuery}
      options={suggestions}
      optionKey={suggestionKey}
      status={rosterStatus(roster, query.trim().length > 0, t)}
      inputRef={inputRef}
      onSelect={(suggestion) => {
        switch (suggestion.kind) {
          case "listed":
            onChange({ ...suggestion.character })
            return
          case "typed":
            onChange({ igdbId: null, name: suggestion.name, mugShotImageId: null })
            return
          default: {
            const unhandled: never = suggestion
            throw new Error(`Unhandled suggestion: ${JSON.stringify(unhandled)}`)
          }
        }
      }}
      renderOption={(suggestion) => {
        switch (suggestion.kind) {
          case "listed":
            return (
              <>
                <Cover
                  imageId={suggestion.character.mugShotImageId}
                  size="thumb"
                  title={suggestion.character.name}
                  className="size-10 flex-none rounded-sm"
                />
                <span className="font-semibold">{suggestion.character.name}</span>
              </>
            )
          case "typed":
            return <span className="font-semibold text-brass">{t.form.useTyped(suggestion.name)}</span>
          default: {
            const unhandled: never = suggestion
            throw new Error(`Unhandled suggestion: ${JSON.stringify(unhandled)}`)
          }
        }
      }}
    />
  )
}
