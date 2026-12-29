import { type FormEvent, useCallback, useEffect, useState } from "react"
import {
  type AwardList,
  type AwardListInput,
  CATEGORIES,
  type CategoryId,
  type CharacterPick,
  FIRST_AWARD_YEAR,
  type GamePick,
  MAX_CANDIDATES,
  MAX_OWNER_NAME_LENGTH,
  type Picks,
  currentYear,
} from "../../../shared/awardList.ts"
import { api, errorMessage } from "../api.ts"
import { withCandidates } from "../candidates.ts"
import { AwardCard } from "../components/AwardCard.tsx"
import { BulbMeter } from "../components/BulbMeter.tsx"
import { CandidatesEditor } from "../components/CandidatesEditor.tsx"
import { CharacterPicker } from "../components/CharacterPicker.tsx"
import { DeleteListDialog } from "../components/DeleteListDialog.tsx"
import { GamePicker } from "../components/GamePicker.tsx"
import { PasswordGate } from "../components/PasswordGate.tsx"
import { BackLink } from "../components/BackLink.tsx"
import { ArchiveIcon } from "../components/icons.tsx"
import { useI18n } from "../i18n.tsx"
import type { Messages } from "../messages.ts"
import { FIELD, FIELD_LABEL, FORM_ERROR, PAGE_NARROW, PAGE_TITLE } from "../layout.ts"
import { hasOtherPublicList } from "../ownLists.ts"
import { Link, navigate } from "../router.tsx"
import { forgetEditKey, storeEditKey, storePassword, storedEditKey, storedPassword } from "../storage.ts"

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
  candidates: GamePick[]
}

/** What the server holds of the list being edited, apart from the form's unsaved changes. */
interface SavedList {
  id: string
  editKey: string
  year: number
  archivedAt: string | null
}

type Load =
  | { state: "loading" }
  | { state: "ready"; form: FormState; saved: SavedList | null }
  | { state: "missing-key"; awardListId: string }
  | { state: "failed"; error: unknown }

/** Why the form cannot be saved, kept as data so it reads in whatever language is on. */
type Problem =
  | { kind: "need-name" }
  | { kind: "need-pick" }
  | { kind: "missing-character"; categories: CategoryId[] }
  | { kind: "already-public"; year: number }
  | { kind: "request-failed"; error: unknown }

function yearsOffered(): number[] {
  const years: number[] = []
  for (let year = currentYear(); year >= FIRST_AWARD_YEAR; year--) {
    years.push(year)
  }
  return years
}

/** Categories whose game is chosen but whose character is still missing. */
function incompleteCharacters(drafts: Drafts): CategoryId[] {
  return CATEGORIES.filter((category) => {
    const draft = drafts[category.id]
    return category.kind === "character" && draft !== undefined && draft.character === null
  }).map((category) => category.id)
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
  return { year: form.year, ownerName: form.ownerName.trim(), picks, candidates: form.candidates }
}

/** Why the form cannot be saved yet, or null when it can. */
function formProblem(form: FormState): Problem | null {
  if (form.ownerName.trim().length === 0) {
    return { kind: "need-name" }
  }
  if (Object.keys(form.drafts).length === 0) {
    return { kind: "need-pick" }
  }
  const incomplete = incompleteCharacters(form.drafts)
  if (incomplete.length > 0) {
    return { kind: "missing-character", categories: incomplete }
  }
  return null
}

function problemText(problem: Problem, t: Messages, formatList: (items: string[]) => string): string {
  switch (problem.kind) {
    case "need-name":
      return t.form.needName
    case "need-pick":
      return t.form.needPick
    case "missing-character":
      return t.form.missingCharacter(formatList(problem.categories.map((id) => t.categories[id].label)))
    case "already-public":
      return t.manage.alreadyPublic(problem.year)
    case "request-failed":
      return errorMessage(problem.error, t.errors)
    default: {
      const unhandled: never = problem
      throw new Error(`Unhandled form problem: ${JSON.stringify(unhandled)}`)
    }
  }
}

export function AwardListPage({ mode }: { mode: AwardListPageMode }) {
  const [password, setPassword] = useState<string | null>(storedPassword)
  const [load, setLoad] = useState<Load>({ state: "loading" })
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [problem, setProblem] = useState<Problem | null>(null)
  const { t, formatList } = useI18n()
  const [created, setCreated] = useState<{ awardList: AwardList; editKey: string } | null>(null)

  const forgetPassword = useCallback(() => {
    storePassword(null)
    setPassword(null)
  }, [])

  useEffect(() => {
    if (mode.kind === "new") {
      setLoad({ state: "ready", form: { year: mode.year, ownerName: "", drafts: {}, candidates: [] }, saved: null })
      return
    }

    const editKey = storedEditKey(mode.awardListId)
    if (editKey === null) {
      setLoad({ state: "missing-key", awardListId: mode.awardListId })
      return
    }

    let cancelled = false
    api
      .awardList(mode.awardListId, editKey)
      .then((awardList) => {
        if (!cancelled) {
          setLoad({
            state: "ready",
            form: {
              year: awardList.year,
              ownerName: awardList.ownerName,
              drafts: { ...awardList.picks },
              candidates: awardList.candidates,
            },
            saved: { id: awardList.id, editKey, year: awardList.year, archivedAt: awardList.archivedAt },
          })
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoad({ state: "failed", error })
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
      return <main className={PAGE_NARROW}>{t.form.loadingList}</main>
    case "failed":
      return (
        <main className={PAGE_NARROW}>
          <p className={FORM_ERROR} role="alert">
            {errorMessage(load.error, t.errors)}
          </p>
        </main>
      )
    case "missing-key":
      return (
        <main className={PAGE_NARROW}>
          <h1 className={PAGE_TITLE}>{t.form.needKeyTitle}</h1>
          <p>{t.form.needKeyBody}</p>
          <Link className="button-primary" to="/editar">
            {t.form.typeKey}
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

  const { form, saved } = load
  const activePassword = password
  const pickedCount = Object.keys(form.drafts).length

  function updateForm(change: Partial<FormState>) {
    setLoad({ state: "ready", form: { ...form, ...change }, saved })
    setProblem(null)
  }

  /** Functional: an import finishes long after the render that started it. */
  function changeCandidates(change: (candidates: GamePick[]) => GamePick[]) {
    setLoad((current) => {
      if (current.state !== "ready") {
        return current
      }
      return { ...current, form: { ...current.form, candidates: change(current.form.candidates) } }
    })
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
      const entersYear = saved === null || (saved.archivedAt === null && saved.year !== form.year)
      if (entersYear && (await hasOtherPublicList(form.year, saved?.id ?? null))) {
        setProblem({ kind: "already-public", year: form.year })
        return
      }
      if (saved !== null) {
        const awardList = await api.updateAwardList(saved.id, toInput(form), activePassword, saved.editKey)
        navigate(`/lista/${awardList.id}`)
        return
      }
      const result = await api.createAwardList(toInput(form), activePassword)
      storeEditKey(result.awardList.id, result.editKey)
      setCreated(result)
    } catch (error) {
      setProblem({ kind: "request-failed", error })
    } finally {
      setSaving(false)
    }
  }

  /** Leaves the form alone, so unsaved changes survive. */
  async function toggleArchived(list: SavedList) {
    const archiving = list.archivedAt === null
    setSaving(true)
    setProblem(null)
    try {
      if (!archiving && (await hasOtherPublicList(list.year, list.id))) {
        setProblem({ kind: "already-public", year: list.year })
        return
      }
      const { archivedAt } = await api.setArchived(list.id, archiving, activePassword, list.editKey)
      setLoad((current) => {
        if (current.state !== "ready") {
          return current
        }
        return { ...current, saved: { ...list, archivedAt } }
      })
    } catch (error) {
      setProblem({ kind: "request-failed", error })
    } finally {
      setSaving(false)
    }
  }

  async function deleteList(list: SavedList) {
    setDeleting(false)
    setSaving(true)
    setProblem(null)
    try {
      await api.deleteAwardList(list.id, activePassword, list.editKey)
      forgetEditKey(list.id)
      navigate(`/${list.year}`, { replace: true })
    } catch (error) {
      setProblem({ kind: "request-failed", error })
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="mx-auto max-w-[76rem] px-5 pt-8 pb-16">
      <BackLink to={`/${form.year}`}>{t.common.backToYear(form.year)}</BackLink>
      <div className="mb-8 grid gap-3">
        <h1 className={PAGE_TITLE}>{mode.kind === "new" ? t.form.titleNew : t.form.titleEdit}</h1>
        {saved !== null && (
          <>
            {saved.archivedAt !== null && <p className="text-fog">{t.manage.archivedNote}</p>}
            <div className="flex flex-wrap gap-3">
              <button type="button" className="button-quiet" disabled={saving} onClick={() => toggleArchived(saved)}>
                <ArchiveIcon />
                {saved.archivedAt === null ? t.manage.archive : t.manage.unarchive}
              </button>
              <button type="button" className="button-quiet" disabled={saving} onClick={() => setDeleting(true)}>
                {t.manage.delete}
              </button>
            </div>
          </>
        )}
      </div>

      <div className="grid items-start gap-16 lg:grid-cols-[1fr_22rem]">
        <form className="grid gap-8" onSubmit={handleSubmit} noValidate>
          <div className="grid max-w-lg grid-cols-[1fr_6.5rem] gap-4 sm:grid-cols-[1fr_8rem]">
            <label className={FIELD}>
              <span className={FIELD_LABEL}>{t.form.yourName}</span>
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
              <span className={FIELD_LABEL}>{t.form.year}</span>
              <select className="input" value={form.year} onChange={(event) => updateForm({ year: Number(event.target.value) })}>
                {yearsOffered().map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <CandidatesEditor
            candidates={form.candidates}
            onAdd={(games) => changeCandidates((candidates) => withCandidates(candidates, games).slice(0, MAX_CANDIDATES))}
            onRemove={(igdbId) => changeCandidates((candidates) => candidates.filter((game) => game.igdbId !== igdbId))}
            password={activePassword}
            onPasswordRejected={forgetPassword}
          />

          <ol>
            {CATEGORIES.map((category) => {
              const draft = form.drafts[category.id] ?? null
              const { label } = t.categories[category.id]
              return (
                <li
                  key={category.id}
                  className="group grid gap-3 border-t border-velvet py-6 md:grid-cols-[15rem_1fr] md:gap-x-8"
                >
                  <h2 className="font-serif text-[1.75rem] leading-tight italic group-first:text-brass md:pt-0.5">
                    {label}
                  </h2>
                  <div className="grid gap-3">
                    <GamePicker
                      label={t.form.gameField(label)}
                      value={draft?.game ?? null}
                      password={activePassword}
                      onPasswordRejected={forgetPassword}
                      suggestions={form.candidates}
                      onChange={(game) => setDraft(category.id, game === null ? null : { game, character: null })}
                    />
                    {category.kind === "character" && draft !== null && (
                      <CharacterPicker
                        label={t.form.characterField(label)}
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
              <span>{t.form.progress(pickedCount, CATEGORIES.length)}</span>
            </span>
            {problem !== null && (
              <p className={FORM_ERROR} role="alert">
                {problemText(problem, t, formatList)}
              </p>
            )}
            <button type="submit" className="button-primary" disabled={saving}>
              {saving ? t.form.saving : t.form.save}
            </button>
          </div>
        </form>

        <aside className="sticky top-6 hidden justify-items-center gap-3 lg:grid" aria-label={t.form.previewLabel}>
          <p className="font-serif text-xl text-fog italic">{t.form.previewCaption}</p>
          <AwardCard awardList={toInput(form)} />
        </aside>
      </div>

      {deleting && saved !== null && (
        <DeleteListDialog onConfirm={() => deleteList(saved)} onClose={() => setDeleting(false)} />
      )}
    </main>
  )
}

const COPIED_FEEDBACK_MS = 2000

/** Shown once after creating: the only moment the edit key is on screen. */
function KeyReveal({ awardList, editKey }: { awardList: AwardList; editKey: string }) {
  const [copied, setCopied] = useState(false)
  const { t } = useI18n()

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
      <h1 className={PAGE_TITLE}>{t.form.savedTitle}</h1>
      <p>{t.form.savedBody}</p>
      <output
        className="block rounded-[0.625rem] border border-dashed border-brass p-5 text-center text-[1.953rem] font-bold tracking-[0.08em] text-brass tabular-nums select-all"
        aria-label={t.form.editKey}
      >
        {editKey}
      </output>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="button-quiet" onClick={copyKey}>
          {copied ? t.form.keyCopied : t.form.copyKey}
        </button>
        <Link className="button-primary" to={`/lista/${awardList.id}`}>
          {t.form.seeList}
        </Link>
      </div>
    </main>
  )
}
