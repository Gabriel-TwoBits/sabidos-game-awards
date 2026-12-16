import { useEffect, useState } from "react"
import { type AwardList, CATEGORIES, FIRST_AWARD_YEAR, currentYear } from "../../../shared/awardList.ts"
import { api, errorMessage } from "../api.ts"
import { Cover } from "../components/Cover.tsx"
import { Marquee } from "../components/Marquee.tsx"
import { Chevron } from "../components/icons.tsx"
import { pickDisplay } from "../picks.ts"
import { Link } from "../router.tsx"
import { storedEditKey } from "../storage.ts"

type Load = { state: "loading" } | { state: "ready"; awardLists: AwardList[] } | { state: "failed"; message: string }

/** "people" lists each friend's poster; "categories" lines up everyone's winner per category. */
type View = "people" | "categories"

const [HEADLINE_CATEGORY, ...OTHER_CATEGORIES] = CATEGORIES

/** A cover inside a link: a brass frame shows which list the pointer is on. */
const LINKED_COVER =
  "aspect-[3/4] w-full rounded-lg group-hover:outline-3 group-hover:outline-offset-4 group-hover:outline-brass group-hover:outline-solid"

const VIEW_BUTTON =
  "cursor-pointer rounded-full px-5 py-2 font-semibold text-fog aria-pressed:bg-velvet-raised aria-pressed:text-paper"

function listCountCaption(load: Load): string {
  switch (load.state) {
    case "loading":
      return "Acendendo as luzes…"
    case "failed":
      return "As listas não carregaram"
    case "ready": {
      const count = load.awardLists.length
      if (count === 0) {
        return "Nenhuma lista ainda"
      }
      return count === 1 ? "1 lista" : `${count} listas`
    }
    default: {
      const unhandled: never = load
      throw new Error(`Unhandled load state: ${JSON.stringify(unhandled)}`)
    }
  }
}

function Poster({ awardList }: { awardList: AwardList }) {
  const headline = awardList.picks[HEADLINE_CATEGORY.id]
  const others = OTHER_CATEGORIES.flatMap((category) => {
    const pick = awardList.picks[category.id]
    return pick === undefined ? [] : [{ category, display: pickDisplay(pick) }]
  })

  return (
    <li className="border-t border-velvet pt-6 first:border-0 first:pt-0 sm:border-0 sm:pt-0">
      <Link className="group flex gap-5 sm:grid sm:gap-0" to={`/lista/${awardList.id}`}>
        <span className="block w-24 flex-none sm:w-full">
          {headline === undefined ? (
            <span className="card-empty aspect-[3/4] w-full rounded-lg text-sm">Sem Jogo do Ano</span>
          ) : (
            <Cover imageId={headline.game.coverImageId} size="cover_big" title={headline.game.name} className={LINKED_COVER} />
          )}
        </span>
        <span className="grid content-start gap-1 sm:mt-4">
          <span className="text-xl leading-tight font-bold">{awardList.ownerName}</span>
          <span className="text-sm text-fog">{headline?.game.name ?? "Sem Jogo do Ano"}</span>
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
      </Link>
    </li>
  )
}

/** Every friend's winner for each category, side by side. */
function CategoryMural({ awardLists }: { awardLists: AwardList[] }) {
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
              {category.label}
            </h2>
            {entries.length === 0 ? (
              <p className="text-fog">Ninguém escolheu um vencedor aqui ainda.</p>
            ) : (
              <ul className="flex snap-x gap-5 overflow-x-auto pb-3">
                {entries.map(({ awardList, display }) => (
                  <li key={awardList.id} className="w-36 flex-none snap-start">
                    <Link className="group grid gap-1" to={`/lista/${awardList.id}`}>
                      <Cover imageId={display.imageId} size="cover_big" title={display.title} className={LINKED_COVER} />
                      <span className="mt-2 line-clamp-2 leading-tight font-bold">{display.title}</span>
                      <span className="text-sm text-fog">{awardList.ownerName}</span>
                    </Link>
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

  useEffect(() => {
    let cancelled = false
    setLoad({ state: "loading" })
    api
      .awardListsOfYear(year)
      .then((awardLists) => {
        if (!cancelled) {
          setLoad({ state: "ready", awardLists })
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
  }, [year])

  useEffect(() => {
    api.yearsWithAwardLists().then(setYears, (error: unknown) => console.warn("years unavailable", error))
  }, [])

  const awardLists = load.state === "ready" ? load.awardLists : []
  const mine = awardLists.find((awardList) => storedEditKey(awardList.id) !== null)
  const otherYears = years.filter((listed) => listed !== year)

  return (
    <main className="mx-auto max-w-6xl px-5 pt-10 pb-20">
      <Marquee>
        <span className="font-serif text-[clamp(1.5rem,4vw,2.5rem)] leading-none text-bulb italic">Game Awards</span>
        <div className="grid w-full grid-cols-[3rem_1fr_3rem] items-center gap-2">
          {year > FIRST_AWARD_YEAR ? (
            <Link className="grid size-12 place-items-center rounded-full border border-velvet-raised text-fog hover:border-fog hover:text-paper" to={`/${year - 1}`} aria-label={`Ano anterior, ${year - 1}`}>
              <Chevron direction="left" />
            </Link>
          ) : (
            <span className="invisible size-12" aria-hidden="true" />
          )}
          <h1 className="marquee-year text-[clamp(5rem,22vw,13rem)] leading-[0.8] font-extrabold tracking-[-0.02em] tabular-nums [font-stretch:75%]">{year}</h1>
          {year < currentYear() ? (
            <Link className="grid size-12 place-items-center rounded-full border border-velvet-raised text-fog hover:border-fog hover:text-paper" to={`/${year + 1}`} aria-label={`Próximo ano, ${year + 1}`}>
              <Chevron direction="right" />
            </Link>
          ) : (
            <span className="invisible size-12" aria-hidden="true" />
          )}
        </div>
        <span className="text-fog">{listCountCaption(load)}</span>
      </Marquee>

      <div className="mt-12 mb-16 flex flex-wrap justify-center gap-3">
        {mine === undefined ? (
          <Link className="button-primary button-large" to={`/${year}/nova`}>
            Montar minha lista de {year}
          </Link>
        ) : (
          <Link className="button-primary button-large" to={`/lista/${mine.id}/editar`}>
            Editar minha lista de {year}
          </Link>
        )}
        <Link className="button-quiet" to="/editar">
          Tenho uma chave de edição
        </Link>
      </div>

      {load.state === "failed" && (
        <p className="text-alert" role="alert">
          {load.message}
        </p>
      )}
      {load.state === "ready" && awardLists.length === 0 && (
        <p className="mx-auto max-w-lg text-center text-xl text-fog">O palco de {year} está vazio. Monte a primeira lista e abra a noite.</p>
      )}

      {awardLists.length > 0 && (
        <section aria-label={`Listas de ${year}`}>
          <div className="mx-auto mb-12 flex w-fit gap-1 rounded-full border border-velvet-raised p-1" role="group" aria-label="Como mostrar as listas">
            <button type="button" className={VIEW_BUTTON} aria-pressed={view === "people"} onClick={() => setView("people")}>
              Por pessoa
            </button>
            <button type="button" className={VIEW_BUTTON} aria-pressed={view === "categories"} onClick={() => setView("categories")}>
              Por categoria
            </button>
          </div>
          {view === "people" ? (
            <ul className="grid gap-y-6 sm:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] sm:gap-x-9 sm:gap-y-14">
              {awardLists.map((awardList) => (
                <Poster key={awardList.id} awardList={awardList} />
              ))}
            </ul>
          ) : (
            <CategoryMural awardLists={awardLists} />
          )}
        </section>
      )}

      {otherYears.length > 0 && (
        <nav className="mt-20 flex flex-wrap justify-center gap-4 tabular-nums" aria-label="Outros anos com listas">
          <span className="text-fog">Outros anos</span>
          {otherYears.map((listed) => (
            <Link key={listed} to={`/${listed}`}>
              {listed}
            </Link>
          ))}
        </nav>
      )}
    </main>
  )
}
