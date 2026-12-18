import { useEffect, useRef, useState } from "react"
import { type GamePick, MAX_CANDIDATES } from "../../../shared/awardList.ts"
import { ApiError, api } from "../api.ts"
import { parsePastedNames, sameName } from "../candidates.ts"
import { useI18n } from "../i18n.tsx"
import { FIELD, FIELD_LABEL, FORM_ERROR } from "../layout.ts"
import { gameFacts } from "../picks.ts"
import { Cover } from "./Cover.tsx"
import { GamePicker } from "./GamePicker.tsx"
import { CloseIcon } from "./icons.tsx"

type PasteProblem = { kind: "nothing-pasted" } | { kind: "too-many"; room: number }

/** The add field's search: a new key remounts the picker, empty or seeded with a name. */
interface AddSearch {
  key: number
  query: string
}

interface CandidatesEditorProps {
  candidates: readonly GamePick[]
  onAdd: (games: GamePick[]) => void
  onRemove: (igdbId: number) => void
  password: string
  onPasswordRejected: () => void
}

/**
 * The year's candidates on the list form: pasted from the spreadsheet of
 * finished games, each line matched to an IGDB game, or added one by one.
 */
export function CandidatesEditor({ candidates, onAdd, onRemove, password, onPasswordRejected }: CandidatesEditorProps) {
  const { t } = useI18n()
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasteText, setPasteText] = useState("")
  const [problem, setProblem] = useState<PasteProblem | null>(null)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [notFound, setNotFound] = useState<string[]>([])
  /** Candidates IGDB found under another name, by IGDB id, with the spreadsheet's name. */
  const [sheetNames, setSheetNames] = useState<ReadonlyMap<number, string>>(new Map())
  const [addSearch, setAddSearch] = useState<AddSearch>({ key: 0, query: "" })
  const importRef = useRef<AbortController | null>(null)

  useEffect(() => () => importRef.current?.abort(), [])

  const room = MAX_CANDIDATES - candidates.length

  function searchFor(query: string) {
    setAddSearch((current) => ({ key: current.key + 1, query }))
  }

  /** One search at a time: IGDB answers four requests a second at most. */
  async function importPaste() {
    const names = parsePastedNames(pasteText)
    if (names.length === 0) {
      setProblem({ kind: "nothing-pasted" })
      return
    }
    if (names.length > room) {
      setProblem({ kind: "too-many", room })
      return
    }

    const controller = new AbortController()
    importRef.current = controller
    setProblem(null)
    setProgress({ done: 0, total: names.length })

    const found: GamePick[] = []
    const missing: string[] = []
    const renamed = new Map(sheetNames)
    for (const [index, name] of names.entries()) {
      try {
        // Exact names come first in the results, so the first one is the best guess.
        const [match] = await api.searchGames(name, password, controller.signal)
        if (match === undefined) {
          missing.push(name)
        } else {
          found.push(match)
          if (!sameName(match, name)) {
            renamed.set(match.igdbId, name)
          }
        }
      } catch (error) {
        if (controller.signal.aborted) {
          return
        }
        if (error instanceof ApiError && error.code === "wrong_password") {
          onPasswordRejected()
          return
        }
        // TRADEOFF: a failed search reads as "no result" and is searched by hand;
        // a list of its own would tell IGDB outages from games IGDB lacks.
        console.warn(`IGDB search for "${name}" failed`, error)
        missing.push(name)
      }
      setProgress({ done: index + 1, total: names.length })
    }

    importRef.current = null
    onAdd(found)
    setSheetNames(renamed)
    setNotFound(missing)
    setProgress(null)
    setPasteText("")
    setPasteOpen(false)
  }

  function cancelImport() {
    importRef.current?.abort()
    importRef.current = null
    setProgress(null)
  }

  function problemText(current: PasteProblem): string {
    switch (current.kind) {
      case "nothing-pasted":
        return t.candidates.nothingPasted
      case "too-many":
        return t.candidates.tooMany(current.room)
      default: {
        const unhandled: never = current
        throw new Error(`Unhandled paste problem: ${JSON.stringify(unhandled)}`)
      }
    }
  }

  return (
    <section className="grid gap-4 border-t border-velvet pt-6" aria-labelledby="candidates-title">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 id="candidates-title" className="font-serif text-[1.75rem] leading-tight italic">
          {t.candidates.title}
        </h2>
        <span className="text-fog tabular-nums">{t.candidates.count(candidates.length)}</span>
      </div>
      <p className="max-w-2xl text-fog">{t.candidates.intro}</p>

      {candidates.length > 0 && (
        <ul className="grid gap-2 sm:grid-cols-2">
          {candidates.map((game) => {
            const sheetName = sheetNames.get(game.igdbId)
            return (
              <li key={game.igdbId} className="flex items-center gap-3 rounded-md bg-velvet/60 p-2">
                <Cover imageId={game.coverImageId} size="cover_small" title={game.name} className="h-14 w-10 flex-none rounded-sm" />
                <span className="grid min-w-0 flex-1 leading-snug">
                  <span className="font-semibold">{game.name}</span>
                  <span className="text-[0.8125rem] text-fog">{gameFacts(game)}</span>
                  {sheetName !== undefined && (
                    <span className="text-[0.8125rem] text-brass">{t.candidates.sheetName(sheetName)}</span>
                  )}
                </span>
                {sheetName !== undefined && (
                  <button
                    type="button"
                    className="text-sm text-fog underline hover:text-paper"
                    onClick={() => {
                      onRemove(game.igdbId)
                      searchFor(sheetName)
                    }}
                  >
                    {t.common.change}
                  </button>
                )}
                <button
                  type="button"
                  className="grid size-9 flex-none place-items-center rounded-md text-fog hover:bg-velvet-raised hover:text-paper"
                  aria-label={t.candidates.remove(game.name)}
                  onClick={() => onRemove(game.igdbId)}
                >
                  <CloseIcon />
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {notFound.length > 0 && (
        <div className="grid gap-2 rounded-md border border-velvet-raised p-3">
          <p className="text-sm text-fog">{t.candidates.notFound}</p>
          <ul className="flex flex-wrap gap-2">
            {notFound.map((name) => (
              <li key={name}>
                <button
                  type="button"
                  className="button-quiet min-h-9 px-3 text-sm"
                  onClick={() => {
                    setNotFound((names) => names.filter((other) => other !== name))
                    searchFor(name)
                  }}
                >
                  {name}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="justify-self-start text-sm text-fog underline" onClick={() => setNotFound([])}>
            {t.candidates.dismiss}
          </button>
        </div>
      )}

      {room <= 0 ? (
        <p className="text-fog">{t.candidates.full}</p>
      ) : (
        <div className="grid max-w-xl gap-3">
          <GamePicker
            key={addSearch.key}
            label={t.candidates.add}
            value={null}
            initialQuery={addSearch.query}
            password={password}
            onPasswordRejected={onPasswordRejected}
            onChange={(game) => {
              if (game === null) {
                return
              }
              onAdd([game])
              searchFor("")
            }}
          />

          {pasteOpen && (
            <div className="grid gap-3">
              <label className={FIELD}>
                <span className={FIELD_LABEL}>{t.candidates.pasteLabel}</span>
                <textarea
                  className="input min-h-40 resize-y py-2"
                  value={pasteText}
                  disabled={progress !== null}
                  spellCheck={false}
                  onChange={(event) => {
                    setPasteText(event.target.value)
                    setProblem(null)
                  }}
                />
                <span className="text-sm text-fog">{t.candidates.pasteHint}</span>
              </label>
              <div className="flex flex-wrap items-center gap-3">
                {progress === null && (
                  <button type="button" className="button-primary" onClick={importPaste}>
                    {t.candidates.search}
                  </button>
                )}
                {progress !== null && (
                  <span className="text-fog tabular-nums" role="status">
                    {t.candidates.progress(progress.done, progress.total)}
                  </span>
                )}
                <button
                  type="button"
                  className="button-quiet"
                  onClick={() => {
                    cancelImport()
                    setPasteOpen(false)
                    setProblem(null)
                  }}
                >
                  {t.candidates.cancel}
                </button>
                {problem !== null && (
                  <p className={FORM_ERROR} role="alert">
                    {problemText(problem)}
                  </p>
                )}
              </div>
            </div>
          )}
          {!pasteOpen && (
            <button type="button" className="button-quiet justify-self-start" onClick={() => setPasteOpen(true)}>
              {t.candidates.fromSheet}
            </button>
          )}
        </div>
      )}
    </section>
  )
}
