import { type FormEvent, useCallback, useEffect, useState } from "react"
import {
  type AwardList,
  type AwardListInput,
  CATEGORIES,
  type CategoryId,
  type CharacterPick,
  FIRST_AWARD_YEAR,
  type GamePick,
  MAX_OWNER_NAME_LENGTH,
  type Picks,
  currentYear,
} from "../../../shared/awardList.ts"
import { api, errorMessage } from "../api.ts"
import { AwardCard } from "../components/AwardCard.tsx"
import { BulbMeter } from "../components/BulbMeter.tsx"
import { CharacterPicker } from "../components/CharacterPicker.tsx"
import { GamePicker } from "../components/GamePicker.tsx"
import { PasswordGate } from "../components/PasswordGate.tsx"
import { BackLink } from "../components/BackLink.tsx"
import { FIELD, FIELD_LABEL, FORM_ERROR, PAGE_NARROW, PAGE_TITLE } from "../layout.ts"
import { Link, navigate } from "../router.tsx"
import { storeEditKey, storePassword, storedEditKey, storedPassword } from "../storage.ts"

export type AwardListPageMode = { kind: "new"; year: number } | { kind: "edit"; awardListId: string }

/** A pick while the form is open: a character category may have its game but no character yet. */
interface DraftPick {
  game: GamePick
  character: CharacterPick | null
}

type Drafts = Partial<Record<CategoryId, DraftPick>>

interface FormState {
  year: number
  ownerName: string
  drafts: Drafts
}

type Load =
  | { state: "loading" }
  | { state: "ready"; form: FormState; editKey: string | null }
  | { state: "missing-key"; awardListId: string }
  | { state: "failed"; message: string }

function yearsOffered(): number[] {
  const years: number[] = []
  for (let year = currentYear(); year >= FIRST_AWARD_YEAR; year--) {
    years.push(year)
  }
  return years
}

/** Categories whose game is chosen but whose character is still missing. */
function incompleteCharacters(drafts: Drafts): string[] {
  return CATEGORIES.filter((category) => {
    const draft = drafts[category.id]
    return category.kind === "character" && draft !== undefined && draft.character === null
  }).map((category) => category.label)
}

function toInput(form: FormState): AwardListInput {
  const picks: Picks = {}
  for (const category of CATEGORIES) {
    const draft = form.drafts[category.id]
    if (draft === undefined) {
      continue
    }
    picks[category.id] = { game: draft.game, character: draft.character }
  }
  return { year: form.year, ownerName: form.ownerName.trim(), picks }
}

/** Why the form cannot be saved yet, or null when it can. */
function formProblem(form: FormState): string | null {
  if (form.ownerName.trim().length === 0) {
    return "Escreva seu nome para a lista ter dono."
  }
  if (Object.keys(form.drafts).length === 0) {
    return "Escolha um jogo em pelo menos uma categoria."
  }
  const incomplete = incompleteCharacters(form.drafts)
  if (incomplete.length > 0) {
    return `Falta escolher o personagem em ${incomplete.join(" e ")}.`
  }
  return null
}

export function AwardListPage({ mode }: { mode: AwardListPageMode }) {
  const [password, setPassword] = useState<string | null>(storedPassword)
  const [load, setLoad] = useState<Load>({ state: "loading" })
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [created, setCreated] = useState<{ awardList: AwardList; editKey: string } | null>(null)

  const forgetPassword = useCallback(() => {
    storePassword(null)
    setPassword(null)
  }, [])

  useEffect(() => {
    if (mode.kind === "new") {
      setLoad({ state: "ready", form: { year: mode.year, ownerName: "", drafts: {} }, editKey: null })
      return
    }

    const editKey = storedEditKey(mode.awardListId)
    if (editKey === null) {
      setLoad({ state: "missing-key", awardListId: mode.awardListId })
      return
    }

    let cancelled = false
    api
      .awardList(mode.awardListId)
      .then((awardList) => {
        if (!cancelled) {
          setLoad({
            state: "ready",
            form: { year: awardList.year, ownerName: awardList.ownerName, drafts: { ...awardList.picks } },
            editKey,
          })
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoad({ state: "failed", message: errorMessage(error) })
        }
      })
    return () => {
      cancelled = true
    }
  }, [mode])

  if (password === null) {
    return (
      <main className={PAGE_NARROW}>
        <PasswordGate onAccepted={setPassword} />
      </main>
    )
  }

  if (created !== null) {
    return <KeyReveal awardList={created.awardList} editKey={created.editKey} />
  }

  switch (load.state) {
    case "loading":
      return <main className={PAGE_NARROW}>Carregando a lista…</main>
    case "failed":
      return (
        <main className={PAGE_NARROW}>
          <p className={FORM_ERROR} role="alert">
            {load.message}
          </p>
        </main>
      )
    case "missing-key":
      return (
        <main className={PAGE_NARROW}>
          <h1 className={PAGE_TITLE}>Precisa da chave</h1>
          <p>Este navegador não tem a chave de edição dessa lista.</p>
          <Link className="button-primary" to="/editar">
            Digitar minha chave
          </Link>
        </main>
      )
    case "ready":
      break
    default: {
      const unhandled: never = load
      throw new Error(`Unhandled load state: ${JSON.stringify(unhandled)}`)
    }
  }

  const { form, editKey } = load
  const activePassword = password
  const pickedCount = Object.keys(form.drafts).length

  function updateForm(change: Partial<FormState>) {
    setLoad({ state: "ready", form: { ...form, ...change }, editKey })
    setProblem(null)
  }

  function setDraft(categoryId: CategoryId, draft: DraftPick | null) {
    const drafts = { ...form.drafts }
    if (draft === null) {
      delete drafts[categoryId]
    } else {
      drafts[categoryId] = draft
    }
    updateForm({ drafts })
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const blocking = formProblem(form)
    if (blocking !== null) {
      setProblem(blocking)
      return
    }

    setSaving(true)
    setProblem(null)
    try {
      if (mode.kind === "edit" && editKey !== null) {
        const awardList = await api.updateAwardList(mode.awardListId, toInput(form), activePassword, editKey)
        navigate(`/lista/${awardList.id}`)
        return
      }
      const result = await api.createAwardList(toInput(form), activePassword)
      storeEditKey(result.awardList.id, result.editKey)
      setCreated(result)
    } catch (error) {
      setProblem(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="mx-auto max-w-[76rem] px-5 pt-8 pb-16">
      <BackLink to={`/${form.year}`}>Voltar para {form.year}</BackLink>
      <h1 className={`${PAGE_TITLE} mb-8`}>{mode.kind === "new" ? "Monte sua lista" : "Editar sua lista"}</h1>

      <div className="grid items-start gap-16 lg:grid-cols-[1fr_22rem]">
        <form className="grid gap-8" onSubmit={handleSubmit} noValidate>
          <div className="grid max-w-lg grid-cols-[1fr_6.5rem] gap-4 sm:grid-cols-[1fr_8rem]">
            <label className={FIELD}>
              <span className={FIELD_LABEL}>Seu nome</span>
              <input
                className="input"
                type="text"
                autoComplete="nickname"
                maxLength={MAX_OWNER_NAME_LENGTH}
                value={form.ownerName}
                onChange={(event) => updateForm({ ownerName: event.target.value })}
              />
            </label>
            <label className={FIELD}>
              <span className={FIELD_LABEL}>Ano</span>
              <select className="input" value={form.year} onChange={(event) => updateForm({ year: Number(event.target.value) })}>
                {yearsOffered().map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <ol>
            {CATEGORIES.map((category) => {
              const draft = form.drafts[category.id] ?? null
              return (
                <li
                  key={category.id}
                  className="group grid gap-3 border-t border-velvet py-6 md:grid-cols-[15rem_1fr] md:gap-x-8"
                >
                  <h2 className="font-serif text-[1.75rem] leading-tight italic group-first:text-brass md:pt-0.5">
                    {category.label}
                  </h2>
                  <div className="grid gap-3">
                    <GamePicker
                      label={`${category.label}: jogo`}
                      value={draft?.game ?? null}
                      password={activePassword}
                      onPasswordRejected={forgetPassword}
                      onChange={(game) => setDraft(category.id, game === null ? null : { game, character: null })}
                    />
                    {category.kind === "character" && draft !== null && (
                      <CharacterPicker
                        label={`${category.label}: personagem`}
                        gameId={draft.game.igdbId}
                        value={draft.character}
                        password={activePassword}
                        onPasswordRejected={forgetPassword}
                        onChange={(character) => setDraft(category.id, { game: draft.game, character })}
                      />
                    )}
                  </div>
                </li>
              )
            })}
          </ol>

          {/* Bleeds past the column so italic overhangs scrolling underneath stay hidden. */}
          <div className="sticky bottom-0 z-20 -mx-4 flex flex-wrap items-center gap-4 border-t border-velvet-raised bg-stage px-4 py-4">
            <span className="mr-auto inline-flex items-center gap-3 text-fog tabular-nums">
              <BulbMeter lit={pickedCount} total={CATEGORIES.length} />
              <span>
                {pickedCount} de {CATEGORIES.length}
              </span>
            </span>
            {problem !== null && (
              <p className={FORM_ERROR} role="alert">
                {problem}
              </p>
            )}
            <button type="submit" className="button-primary" disabled={saving}>
              {saving ? "Salvando…" : "Salvar lista"}
            </button>
          </div>
        </form>

        <aside className="sticky top-6 hidden justify-items-center gap-3 lg:grid" aria-label="Prévia do card">
          <p className="font-serif text-xl text-fog italic">O card vai ficando assim</p>
          <AwardCard awardList={toInput(form)} />
        </aside>
      </div>
    </main>
  )
}

const COPIED_FEEDBACK_MS = 2000

/** Shown once after creating: the only moment the edit key is on screen. */
function KeyReveal({ awardList, editKey }: { awardList: AwardList; editKey: string }) {
  const [copied, setCopied] = useState(false)

  async function copyKey() {
    try {
      await navigator.clipboard.writeText(editKey)
      setCopied(true)
      window.setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS)
    } catch (error) {
      console.warn("clipboard unavailable", error)
    }
  }

  return (
    <main className={PAGE_NARROW}>
      <h1 className={PAGE_TITLE}>Lista salva</h1>
      <p>
        Esta é a chave de edição da sua lista. Este navegador já guardou, mas anote: é ela que deixa você editar de
        outro aparelho.
      </p>
      <output
        className="block rounded-[0.625rem] border border-dashed border-brass p-5 text-center text-[1.953rem] font-bold tracking-[0.08em] text-brass tabular-nums select-all"
        aria-label="Chave de edição"
      >
        {editKey}
      </output>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="button-quiet" onClick={copyKey}>
          {copied ? "Chave copiada" : "Copiar chave"}
        </button>
        <Link className="button-primary" to={`/lista/${awardList.id}`}>
          Ver meu card
        </Link>
      </div>
    </main>
  )
}
