/**
 * A friend's list presented as an award show: the curtains open, and each
 * category's envelope is opened by hand, saving Game of the Year for last.
 * Every candidate is shown together at the end, since each one ran in every
 * category. Meant to be put on screen in a call or a stream.
 */

import { type CSSProperties, useCallback, useEffect, useMemo, useState } from "react"
import { type AwardList, CATEGORIES, type Pick, imageUrl } from "../../../shared/awardList.ts"
import { api, errorMessage } from "../api.ts"
import { BackLink } from "../components/BackLink.tsx"
import { CandidateGrid } from "../components/CandidateGrid.tsx"
import { Cover } from "../components/Cover.tsx"
import { useI18n } from "../i18n.tsx"
import type { Messages } from "../messages.ts"
import { gameFacts, pickDisplay, winningGameIds } from "../picks.ts"
import { FORM_ERROR, PAGE_NARROW } from "../layout.ts"
import { Link } from "../router.tsx"
import { storedEditKey } from "../storage.ts"

const [HEADLINE_CATEGORY, ...OTHER_CATEGORIES] = CATEGORIES

const CONFETTI_PIECES = 48
const CONFETTI_COLORS = ["#e9b949", "#fff4d6", "#b3123f", "#f3f1ff"]
/** Spread of the confetti burst, in percent of the screen width. */
const CONFETTI_SPREAD_PERCENT = 100
const CONFETTI_MAX_DELAY_MS = 600
const FULL_TURN_DEGREES = 360

interface Step {
  category: (typeof CATEGORIES)[number]
  pick: Pick
}

type Phase =
  | { name: "curtain" }
  | { name: "envelope"; step: number; revealed: boolean }
  | { name: "candidates" }
  | { name: "finale" }

type Load = { state: "loading" } | { state: "ready"; awardList: AwardList } | { state: "failed"; error: unknown }

/** Every category with a winner, Game of the Year last, as the show's grand finale. */
function ceremonySteps(awardList: AwardList): Step[] {
  const steps: Step[] = []
  for (const category of [...OTHER_CATEGORIES, HEADLINE_CATEGORY]) {
    const pick = awardList.picks[category.id]
    if (pick === undefined) {
      continue
    }
    steps.push({ category, pick })
  }
  return steps
}

/** Asks for every picture up front, so an opened envelope never shows an empty frame. */
function preloadImages(steps: Step[]): void {
  for (const { pick } of steps) {
    const { imageId } = pickDisplay(pick)
    if (imageId === null) {
      continue
    }
    new Image().src = imageUrl("cover_big_2x", imageId)
  }
}

type ConfettiStyle = CSSProperties & { "--x": string; "--delay": string; "--spin": string; "--color": string }

function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: CONFETTI_PIECES }, (_, index) => {
        const style: ConfettiStyle = {
          "--x": `${Math.random() * CONFETTI_SPREAD_PERCENT}%`,
          "--delay": `${Math.random() * CONFETTI_MAX_DELAY_MS}ms`,
          "--spin": `${Math.random() * FULL_TURN_DEGREES}deg`,
          "--color": CONFETTI_COLORS[index % CONFETTI_COLORS.length] ?? "#e9b949",
        }
        return <span key={index} className="confetti-piece" style={style} />
      }),
    [],
  )
  return (
    <div className="confetti" aria-hidden="true">
      {pieces}
    </div>
  )
}

const CEREMONY_MAIN =
  "ceremony relative grid min-h-dvh place-items-center overflow-hidden px-6 pt-20 pb-12 text-center"

function Reveal({ step, isFinale }: { step: Step; isFinale: boolean }) {
  const display = pickDisplay(step.pick)
  const caption = display.source ?? gameFacts(step.pick.game)
  return (
    <div className={`ceremony-reveal grid justify-items-center gap-4 ${isFinale ? "ceremony-reveal-finale" : ""}`}>
      <Cover imageId={display.imageId} size="cover_big_2x" title={display.title} className="ceremony-cover" />
      <p className="mt-4 text-[clamp(2rem,6vw,3.5rem)] leading-none font-extrabold [font-stretch:85%]">{display.title}</p>
      {caption.length > 0 && <p className="text-fog">{caption}</p>}
    </div>
  )
}

export function CeremonyPage({ awardListId }: { awardListId: string }) {
  const [load, setLoad] = useState<Load>({ state: "loading" })
  const [phase, setPhase] = useState<Phase>({ name: "curtain" })
  const { t } = useI18n()

  useEffect(() => {
    let cancelled = false
    api
      .awardList(awardListId, storedEditKey(awardListId))
      .then((awardList) => {
        if (!cancelled) {
          preloadImages(ceremonySteps(awardList))
          setLoad({ state: "ready", awardList })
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
  }, [awardListId])

  const steps = useMemo(() => (load.state === "ready" ? ceremonySteps(load.awardList) : []), [load])
  const hasCandidates = load.state === "ready" && load.awardList.candidates.length > 0

  /**
   * One press moves the show forward: open the curtains, open the envelope,
   * next category, and after the last one the candidates, when there are any.
   */
  const advance = useCallback(() => {
    const afterEnvelopes: Phase = hasCandidates ? { name: "candidates" } : { name: "finale" }
    setPhase((current) => {
      switch (current.name) {
        case "curtain":
          return steps.length === 0 ? afterEnvelopes : { name: "envelope", step: 0, revealed: false }
        case "envelope": {
          if (!current.revealed) {
            return { ...current, revealed: true }
          }
          const next = current.step + 1
          return next < steps.length ? { name: "envelope", step: next, revealed: false } : afterEnvelopes
        }
        case "candidates":
          return { name: "finale" }
        case "finale":
          return current
        default: {
          const unhandled: never = current
          throw new Error(`Unhandled phase: ${JSON.stringify(unhandled)}`)
        }
      }
    })
  }, [steps.length, hasCandidates])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "ArrowRight") {
        return
      }
      event.preventDefault()
      advance()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [advance])

  if (load.state === "loading") {
    return <main className={CEREMONY_MAIN}>{t.ceremony.loading}</main>
  }
  if (load.state === "failed") {
    return (
      <main className={PAGE_NARROW}>
        <p className={FORM_ERROR} role="alert">
          {errorMessage(load.error, t.errors)}
        </p>
        <Link to="/">{t.common.seeThisYear}</Link>
      </main>
    )
  }

  const { awardList } = load
  const curtainsOpen = phase.name !== "curtain"
  const headlineRevealed =
    phase.name === "envelope" && phase.revealed && steps[phase.step]?.category.id === HEADLINE_CATEGORY.id

  return (
    <main className={CEREMONY_MAIN}>
      <div className={curtainsOpen ? "curtain curtain-left curtain-open" : "curtain curtain-left"} aria-hidden="true" />
      <div className={curtainsOpen ? "curtain curtain-right curtain-open" : "curtain curtain-right"} aria-hidden="true" />

      {/* Outside the animated stage: a transformed ancestor would trap its fixed position. */}
      {headlineRevealed && <Confetti />}

      <div className="absolute top-5 left-5 z-[7] [&_a]:mb-0 [&_a]:bg-stage/70">
        <BackLink to={`/lista/${awardList.id}`}>{t.ceremony.exit}</BackLink>
      </div>

      {/* The candidates screen needs the room of every cover side by side. */}
      <div
        className={`relative z-[6] grid justify-items-center gap-5 ${phase.name === "candidates" ? "max-w-[80rem]" : "max-w-3xl"}`}
        aria-live="polite"
      >
        {phase.name === "curtain" && (
          <div className="grid justify-items-center gap-5">
            <p className="font-serif text-[clamp(1.75rem,4vw,2.75rem)] leading-none text-bulb italic">{t.common.showTitle(awardList.year)}</p>
            <h1 className="text-[clamp(2.5rem,8vw,5rem)] leading-none font-extrabold [font-stretch:85%]">{t.common.ownedBy(awardList.ownerName)}</h1>
            <button type="button" className="button-primary button-large" onClick={advance} autoFocus>
              {t.ceremony.openCurtains}
            </button>
            <p className="text-sm text-paper/70">{t.ceremony.keyHint}</p>
          </div>
        )}

        {phase.name === "envelope" && (
          <CeremonyStep
            step={steps[phase.step]}
            position={phase.step + 1}
            total={steps.length}
            revealed={phase.revealed}
            isLast={phase.step === steps.length - 1}
            hasCandidates={hasCandidates}
            onAdvance={advance}
          />
        )}

        {phase.name === "candidates" && (
          <div className="ceremony-step grid w-[min(80rem,calc(100vw-3rem))] justify-items-center gap-6">
            <h2 className="font-serif text-[clamp(2.5rem,7vw,5rem)] leading-none text-brass italic">
              {t.ceremony.candidatesTitle(awardList.year)}
            </h2>
            <div className="w-full">
              <CandidateGrid candidates={awardList.candidates} winnerIds={winningGameIds(awardList.picks)} compact />
            </div>
            <button type="button" className="button-primary button-large" onClick={advance} autoFocus>
              {t.ceremony.finish}
            </button>
          </div>
        )}

        {phase.name === "finale" && (
          <div className="grid justify-items-center gap-5">
            <p className="font-serif text-[clamp(1.75rem,4vw,2.75rem)] leading-none text-bulb italic">{t.ceremony.endTitle}</p>
            <h1 className="text-[clamp(2.5rem,8vw,5rem)] leading-none font-extrabold [font-stretch:85%]">{t.ceremony.thanks(awardList.ownerName)}</h1>
            <div className="flex flex-wrap justify-center gap-3">
              <Link className="button-primary button-large" to={`/lista/${awardList.id}`}>
                {t.ceremony.seeList}
              </Link>
              <button type="button" className="button-quiet" onClick={() => setPhase({ name: "curtain" })}>
                {t.ceremony.again}
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}

interface CeremonyStepProps {
  step: Step | undefined
  position: number
  total: number
  revealed: boolean
  isLast: boolean
  hasCandidates: boolean
  onAdvance: () => void
}

function nextLabel(isLast: boolean, nextIsHeadline: boolean, hasCandidates: boolean, t: Messages): string {
  if (isLast && hasCandidates) {
    return t.ceremony.toCandidates
  }
  if (isLast) {
    return t.ceremony.finish
  }
  if (nextIsHeadline) {
    return t.ceremony.toHeadline
  }
  return t.ceremony.next
}

function CeremonyStep({ step, position, total, revealed, isLast, hasCandidates, onAdvance }: CeremonyStepProps) {
  const { t } = useI18n()
  if (step === undefined) {
    throw new Error(`Ceremony step ${position} of ${total} does not exist`)
  }
  const isHeadline = step.category.id === HEADLINE_CATEGORY.id
  // Game of the Year is always last, so the step before the last one leads into it.
  const nextIsHeadline = !isLast && position === total - 1

  return (
    <div className="ceremony-step grid justify-items-center gap-5" key={`${step.category.id}-${revealed}`}>
      <p className="text-fog tabular-nums">
        {t.ceremony.step(position, total)}
      </p>
      <h2 className={`font-serif text-[clamp(2.5rem,7vw,5rem)] leading-none italic ${isHeadline ? "ceremony-headline text-brass" : ""}`}>
        {t.categories[step.category.id].label}
      </h2>
      {revealed ? (
        <>
          <Reveal step={step} isFinale={isHeadline} />
          <button type="button" className="button-primary button-large" onClick={onAdvance} autoFocus>
            {nextLabel(isLast, nextIsHeadline, hasCandidates, t)}
          </button>
        </>
      ) : (
        <>
          <p className="font-serif text-2xl text-fog italic">{t.ceremony.announce}</p>
          <button type="button" className="envelope" onClick={onAdvance} autoFocus>
            <span className="envelope-flap" aria-hidden="true" />
            <span className="envelope-seal" aria-hidden="true" />
            <span className="relative">{t.ceremony.openEnvelope}</span>
          </button>
        </>
      )}
    </div>
  )
}
