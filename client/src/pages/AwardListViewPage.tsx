import { useEffect, useRef, useState } from "react"
import { type AwardList, CATEGORIES, type Pick } from "../../../shared/awardList.ts"
import { api, errorMessage } from "../api.ts"
import { AwardCard } from "../components/AwardCard.tsx"
import { BackLink } from "../components/BackLink.tsx"
import { CandidateGrid } from "../components/CandidateGrid.tsx"
import { Cover } from "../components/Cover.tsx"
import { GameFacts } from "../components/GameFacts.tsx"
import { ShareDialog } from "../components/ShareDialog.tsx"
import { ArchiveIcon, PlayIcon, ShareIcon } from "../components/icons.tsx"
import { useI18n } from "../i18n.tsx"
import { FORM_ERROR, PAGE_NARROW } from "../layout.ts"
import { pickDisplay, winningGameIds } from "../picks.ts"
import { Link } from "../router.tsx"
import { storedEditKey } from "../storage.ts"

type Load = { state: "loading" } | { state: "ready"; awardList: AwardList } | { state: "failed"; error: unknown }

const [HEADLINE_CATEGORY, ...OTHER_CATEGORIES] = CATEGORIES

/** "Gabriel Souza" -> "gabriel-souza", for the downloaded file's name. */
function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
}

/** The headline award, given the room of a poster. */
function Headline({ pick }: { pick: Pick | undefined }) {
  const { t } = useI18n()
  const label = t.categories[HEADLINE_CATEGORY.id].label
  return (
    <section
      className="grid gap-8 rounded-2xl border border-brass/40 bg-velvet/50 p-6 sm:grid-cols-[14rem_1fr] md:p-8"
      aria-label={label}
    >
      {pick === undefined ? (
        <div className="card-empty aspect-[3/4] w-full max-w-56 rounded-xl">{t.common.noWinner}</div>
      ) : (
        <Cover
          imageId={pick.game.coverImageId}
          size="cover_big_2x"
          title={pick.game.name}
          className="aspect-[3/4] w-full max-w-56 rounded-xl outline-4 outline-offset-4 outline-brass outline-solid"
        />
      )}
      <div className="grid content-start gap-4">
        <h2 className="font-serif text-[2rem] leading-none text-brass italic">{label}</h2>
        <p className="text-[clamp(2rem,5vw,3rem)] leading-none font-extrabold [font-stretch:85%]">
          {pick?.game.name ?? t.common.noWinner}
        </p>
        {pick !== undefined && <GameFacts game={pick.game} />}
      </div>
    </section>
  )
}

function CategoryRow({ category, pick }: { category: (typeof CATEGORIES)[number]; pick: Pick | undefined }) {
  const { t } = useI18n()
  const label = t.categories[category.id].label
  const heading = <h2 className="font-serif text-[1.75rem] leading-tight italic md:pt-1">{label}</h2>

  if (pick === undefined) {
    return (
      <li className="grid gap-2 border-t border-velvet py-8 md:grid-cols-[13rem_1fr] md:gap-x-8">
        {heading}
        <p className="text-fog md:pt-2">{t.common.noWinner}</p>
      </li>
    )
  }

  const display = pickDisplay(pick)
  return (
    <li className="grid gap-4 border-t border-velvet py-8 md:grid-cols-[13rem_1fr] md:gap-x-8">
      {heading}
      <div className="grid grid-cols-[5.5rem_1fr] items-start gap-5 sm:grid-cols-[7rem_1fr]">
        <Cover imageId={display.imageId} size="cover_big" title={display.title} className="aspect-[3/4] w-full rounded-lg" />
        <div className="grid content-start gap-3">
          <div>
            <p className="text-xl leading-tight font-bold">{display.title}</p>
            {display.source !== null && <p className="text-fog">{t.list.from(display.source)}</p>}
          </div>
          <GameFacts game={pick.game} />
        </div>
      </div>
    </li>
  )
}

/** An award list to read: every winner with the details IGDB had when it was picked. */
export function AwardListViewPage({ awardListId }: { awardListId: string }) {
  const [load, setLoad] = useState<Load>({ state: "loading" })
  const [sharing, setSharing] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)
  const { t } = useI18n()

  useEffect(() => {
    let cancelled = false
    setLoad({ state: "loading" })
    api
      .awardList(awardListId, storedEditKey(awardListId))
      .then((awardList) => {
        if (!cancelled) {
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

  if (load.state === "loading") {
    return <main className={PAGE_NARROW}>{t.common.loading}</main>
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
  const canEdit = storedEditKey(awardList.id) !== null

  return (
    <main className="mx-auto max-w-5xl px-5 pt-8 pb-20">
      <BackLink to={`/${awardList.year}`}>{t.common.backToYear(awardList.year)}</BackLink>

      <header className="mt-4 mb-12 grid gap-3">
        <p className="font-serif text-[clamp(1.5rem,4vw,2.25rem)] leading-none text-bulb italic">
          {t.common.showTitle(awardList.year)}
        </p>
        <h1 className="text-[clamp(3rem,10vw,6rem)] leading-[0.9] font-extrabold [font-stretch:85%]">
          {awardList.ownerName}
        </h1>
        {awardList.archivedAt !== null && (
          <p className="flex items-center gap-2 text-fog">
            <ArchiveIcon />
            {t.manage.archivedNote}
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" className="button-primary" onClick={() => setSharing(true)}>
            <ShareIcon />
            {t.list.share}
          </button>
          <Link className="button-quiet" to={`/lista/${awardList.id}/cerimonia`}>
            <PlayIcon />
            {t.list.watch}
          </Link>
          {canEdit && (
            <Link className="button-quiet" to={`/lista/${awardList.id}/editar`}>
              {t.list.edit}
            </Link>
          )}
        </div>
      </header>

      <Headline pick={awardList.picks[HEADLINE_CATEGORY.id]} />

      <ol className="mt-12">
        {OTHER_CATEGORIES.map((category) => (
          <CategoryRow key={category.id} category={category} pick={awardList.picks[category.id]} />
        ))}
      </ol>

      {awardList.candidates.length > 0 && (
        <section className="mt-8 grid gap-6 border-t border-velvet pt-10" aria-labelledby="candidates-title">
          <div className="grid gap-2">
            <h2 id="candidates-title" className="font-serif text-[2rem] leading-none text-brass italic">
              {t.candidates.listTitle}
            </h2>
            <p className="text-fog">{t.candidates.listIntro(awardList.ownerName, awardList.year)}</p>
          </div>
          <CandidateGrid candidates={awardList.candidates} winnerIds={winningGameIds(awardList.picks)} />
        </section>
      )}

      {sharing && (
        <>
          {/* The story card exists only to be exported: laid out off screen at its full size. */}
          <div className="pointer-events-none fixed top-0 left-[-200vw] w-[27rem]" aria-hidden="true">
            <AwardCard awardList={awardList} ref={cardRef} />
          </div>
          <ShareDialog
            cardRef={cardRef}
            fileName={`sabidos-game-awards-${awardList.year}-${slugify(awardList.ownerName)}.png`}
            onClose={() => setSharing(false)}
          />
        </>
      )}
    </main>
  )
}
