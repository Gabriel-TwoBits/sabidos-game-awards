import { useEffect, useState } from "react"
import { type AwardListSummary, CATEGORIES, FIRST_AWARD_YEAR, currentYear } from "../../../shared/awardList.ts"
import { type YearListing, api, errorMessage } from "../api.ts"
import sabidosUrl from "../assets/sabidos.webp"
import { Cover } from "../components/Cover.tsx"
import { ForgetDeviceDialog } from "../components/ForgetDeviceDialog.tsx"
import { ListChoiceDialog } from "../components/ListChoiceDialog.tsx"
import { Marquee } from "../components/Marquee.tsx"
import { Chevron } from "../components/icons.tsx"
import { useI18n } from "../i18n.tsx"
import { type Messages, SHOW_NAME } from "../messages.ts"
import { findOwnList } from "../ownLists.ts"
import { pickDisplay } from "../picks.ts"
import { Link } from "../router.tsx"
import { hasStoredSecrets, storedEditKeys } from "../storage.ts"

type Load = { state: "loading" } | ({ state: "ready" } & YearListing) | { state: "failed"; error: unknown }

/** "people" lists each friend's poster; "categories" lines up everyone's winner per category. */
type View = "people" | "categories"

const [HEADLINE_CATEGORY, ...OTHER_CATEGORIES] = CATEGORIES

/** A cover inside a clickable list: a brass frame shows which list the pointer is on. */
const LINKED_COVER =
  "aspect-[3/4] w-full rounded-lg group-hover:outline-3 group-hover:outline-offset-4 group-hover:outline-brass group-hover:outline-solid"

const POSTER_GRID = "grid gap-y-6 sm:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] sm:gap-x-9 sm:gap-y-14"

/** Posters and mural entries open the watch-or-read choice. */
const CHOOSE_BUTTON = "w-full cursor-pointer text-left"

const VIEW_BUTTON =
  "cursor-pointer rounded-full px-5 py-2 font-semibold text-fog aria-pressed:bg-velvet-raised aria-pressed:text-paper"

function listCountCaption(load: Load, t: Messages): string {
  switch (load.state) {
    case "loading":
      return t.year.lighting
    case "failed":
      return t.year.failed
    case "ready":
      return t.year.count(load.awardLists.length)
    default: {
      const unhandled: never = load
      throw new Error(`Unhandled load state: ${JSON.stringify(unhandled)}`)
    }
  }
}

interface ChooseProps {
  onChoose: (awardList: AwardListSummary) => void
}

function Poster({ awardList, onChoose }: ChooseProps & { awardList: AwardListSummary }) {
  const { t } = useI18n()
  const headline = awardList.picks[HEADLINE_CATEGORY.id]
  const others = OTHER_CATEGORIES.flatMap((category) => {
    const pick = awardList.picks[category.id]
    return pick === undefined ? [] : [{ category, display: pickDisplay(pick) }]
  })

  return (
    <li className="border-t border-velvet pt-6 first:border-0 first:pt-0 sm:border-0 sm:pt-0">
      <button type="button" className={`group flex gap-5 sm:grid sm:gap-0 ${CHOOSE_BUTTON}`} onClick={() => onChoose(awardList)}>
        <span className="block w-24 flex-none sm:w-full">
          {headline === undefined ? (
            <span className="card-empty aspect-[3/4] w-full rounded-lg text-sm">{t.year.noGoty}</span>
          ) : (
            <Cover imageId={headline.game.coverImageId} size="cover_big" title={headline.game.name} className={LINKED_COVER} />
          )}
        </span>
        <span className="grid content-start gap-1 sm:mt-4">
          <span className="text-xl leading-tight font-bold">{awardList.ownerName}</span>
          <span className="text-sm text-fog">{headline?.game.name ?? t.year.noGoty}</span>
          <span className="mt-2 flex" aria-hidden="true">
            {others.map(({ category, display }) => (
              <Cover
                key={category.id}
                imageId={display.imageId}
                size="cover_small"
                title={display.title}
                className="-mr-1.5 h-8 w-6 rounded-[3px] border-2 border-stage"
              />
            ))}
          </span>
        </span>
      </button>
    </li>
  )
}

/** Every friend's winner for each category, side by side. */
function CategoryMural({ awardLists, onChoose }: ChooseProps & { awardLists: AwardListSummary[] }) {
  const { t } = useI18n()
  return (
    <div className="grid gap-12">
      {CATEGORIES.map((category) => {
        const entries = awardLists.flatMap((awardList) => {
          const pick = awardList.picks[category.id]
          return pick === undefined ? [] : [{ awardList, display: pickDisplay(pick) }]
        })
        return (
          <section key={category.id} className="grid gap-4" aria-labelledby={`mural-${category.id}`}>
            <h2
              id={`mural-${category.id}`}
              className={`font-serif text-[2rem] leading-none italic ${category.id === HEADLINE_CATEGORY.id ? "text-brass" : ""}`}
            >
              {t.categories[category.id].label}
            </h2>
            {entries.length === 0 ? (
              <p className="text-fog">{t.year.nobodyPicked}</p>
            ) : (
              <ul className="flex snap-x gap-5 overflow-x-auto pb-3">
                {entries.map(({ awardList, display }) => (
                  <li key={awardList.id} className="w-36 flex-none snap-start">
                    <button type="button" className={`group grid gap-1 ${CHOOSE_BUTTON}`} onClick={() => onChoose(awardList)}>
                      <Cover imageId={display.imageId} size="cover_big" title={display.title} className={LINKED_COVER} />
                      <span className="mt-2 line-clamp-2 leading-tight font-bold">{display.title}</span>
                      <span className="text-sm text-fog">{awardList.ownerName}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}

export function YearPage({ year }: { year: number }) {
  const [load, setLoad] = useState<Load>({ state: "loading" })
  const [years, setYears] = useState<number[]>([])
  const [view, setView] = useState<View>("people")
  const [chosen, setChosen] = useState<AwardListSummary | null>(null)
  const [holdsSecrets, setHoldsSecrets] = useState(hasStoredSecrets)
  const [forgetting, setForgetting] = useState(false)
  const { t } = useI18n()

  useEffect(() => {
    let cancelled = false
    setLoad({ state: "loading" })
    api
      .awardListsOfYear(year, storedEditKeys())
      .then((listing) => {
        if (!cancelled) {
          setLoad({ state: "ready", ...listing })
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
  }, [year])

  useEffect(() => {
    api.yearsWithAwardLists().then(setYears, (error: unknown) => console.warn("years unavailable", error))
  }, [])

  const awardLists = load.state === "ready" ? load.awardLists : []
  // Leaves the screen along with the keys once this device is forgotten.
  const archived = load.state === "ready" && holdsSecrets ? load.archived : []
  const mine = findOwnList(awardLists)
  const otherYears = years.filter((listed) => listed !== year)

  return (
    <main className="mx-auto max-w-6xl px-5 pt-16 pb-20">
      <div className="hosts-stage">
        <img className="hosts" src={sabidosUrl} alt={t.year.hosts} />
        <Marquee>
          <span className="font-serif text-[clamp(1.5rem,4vw,2.5rem)] leading-none text-bulb italic">{SHOW_NAME}</span>
          <div className="grid w-full grid-cols-[3rem_1fr_3rem] items-center gap-2">
            {year > FIRST_AWARD_YEAR ? (
              <Link className="grid size-12 place-items-center rounded-full border border-velvet-raised text-fog hover:border-fog hover:text-paper" to={`/${year - 1}`} aria-label={t.year.previous(year - 1)}>
                <Chevron direction="left" />
              </Link>
            ) : (
              <span className="invisible size-12" aria-hidden="true" />
            )}
            <h1 className="marquee-year text-[clamp(5rem,22vw,13rem)] leading-[0.8] font-extrabold tracking-[-0.02em] tabular-nums [font-stretch:75%]">{year}</h1>
            {year < currentYear() ? (
              <Link className="grid size-12 place-items-center rounded-full border border-velvet-raised text-fog hover:border-fog hover:text-paper" to={`/${year + 1}`} aria-label={t.year.next(year + 1)}>
                <Chevron direction="right" />
              </Link>
            ) : (
              <span className="invisible size-12" aria-hidden="true" />
            )}
          </div>
          <span className="text-fog">{listCountCaption(load, t)}</span>
        </Marquee>
      </div>

      <div className="mt-12 mb-16 flex flex-wrap justify-center gap-3">
        {mine === undefined ? (
          <Link className="button-primary button-large" to={`/${year}/nova`}>
            {t.year.makeMine(year)}
          </Link>
        ) : (
          <Link className="button-primary button-large" to={`/lista/${mine.id}/editar`}>
            {t.year.editMine(year)}
          </Link>
        )}
        <Link className="button-quiet" to="/editar">
          {t.year.haveKey}
        </Link>
      </div>

      {load.state === "failed" && (
        <p className="text-alert" role="alert">
          {errorMessage(load.error, t.errors)}
        </p>
      )}
      {load.state === "ready" && awardLists.length === 0 && (
        <p className="mx-auto max-w-lg text-center text-xl text-fog">{t.year.empty(year)}</p>
      )}

      {awardLists.length > 0 && (
        <section aria-label={t.year.listsOf(year)}>
          <div className="mx-auto mb-12 flex w-fit gap-1 rounded-full border border-velvet-raised p-1" role="group" aria-label={t.year.viewSwitch}>
            <button type="button" className={VIEW_BUTTON} aria-pressed={view === "people"} onClick={() => setView("people")}>
              {t.year.byPerson}
            </button>
            <button type="button" className={VIEW_BUTTON} aria-pressed={view === "categories"} onClick={() => setView("categories")}>
              {t.year.byCategory}
            </button>
          </div>
          {view === "people" ? (
            <ul className={POSTER_GRID}>
              {awardLists.map((awardList) => (
                <Poster key={awardList.id} awardList={awardList} onChoose={setChosen} />
              ))}
            </ul>
          ) : (
            <CategoryMural awardLists={awardLists} onChoose={setChosen} />
          )}
        </section>
      )}

      {archived.length > 0 && (
        <section className="mt-20 grid gap-8 border-t border-velvet pt-10" aria-labelledby="archived-title">
          <div className="grid gap-2">
            <h2 id="archived-title" className="font-serif text-[2rem] leading-none italic">
              {t.year.archivedTitle}
            </h2>
            <p className="text-fog">{t.year.archivedIntro}</p>
          </div>
          <ul className={POSTER_GRID}>
            {archived.map((awardList) => (
              <Poster key={awardList.id} awardList={awardList} onChoose={setChosen} />
            ))}
          </ul>
        </section>
      )}

      {otherYears.length > 0 && (
        <nav className="mt-20 flex flex-wrap justify-center gap-4 tabular-nums" aria-label={t.year.otherYearsLabel}>
          <span className="text-fog">{t.year.otherYears}</span>
          {otherYears.map((listed) => (
            <Link key={listed} to={`/${listed}`}>
              {listed}
            </Link>
          ))}
        </nav>
      )}

      {holdsSecrets && (
        <div className="mt-20 flex justify-center">
          <button type="button" className="button-quiet text-sm" onClick={() => setForgetting(true)}>
            {t.forgetDevice.open}
          </button>
        </div>
      )}

      {chosen !== null && <ListChoiceDialog awardList={chosen} onClose={() => setChosen(null)} />}
      {forgetting && (
        <ForgetDeviceDialog
          onForgotten={() => {
            setHoldsSecrets(false)
            setForgetting(false)
          }}
          onClose={() => setForgetting(false)}
        />
      )}
    </main>
  )
}
