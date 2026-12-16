import { useEffect, useState } from "react"
import { type AwardList, CATEGORIES, FIRST_AWARD_YEAR, currentYear } from "../../../shared/awardList.ts"
import { api, errorMessage } from "../api.ts"
import { Cover } from "../components/Cover.tsx"
import { Link } from "../router.tsx"
import { storedEditKey } from "../storage.ts"

type Load = { state: "loading" } | { state: "ready"; awardLists: AwardList[] } | { state: "failed"; message: string }

const [HEADLINE_CATEGORY, ...OTHER_CATEGORIES] = CATEGORIES

function Chevron({ direction }: { direction: "left" | "right" }) {
  const points = direction === "left" ? "15 5 8 12 15 19" : "9 5 16 12 9 19"
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function AwardListPreview({ awardList }: { awardList: AwardList }) {
  const headline = awardList.picks[HEADLINE_CATEGORY.id]
  const others = OTHER_CATEGORIES.flatMap((category) => {
    const pick = awardList.picks[category.id]
    return pick === undefined ? [] : [{ category, pick }]
  })

  return (
    <li>
      <Link className="preview" to={`/lista/${awardList.id}`}>
        {headline === undefined ? (
          <div className="preview-cover card-empty">Sem Jogo do Ano</div>
        ) : (
          <Cover imageId={headline.game.coverImageId} size="cover_big" title={headline.game.name} className="preview-cover" />
        )}
        <span className="preview-owner">{awardList.ownerName}</span>
        <span className="preview-goty">{headline?.game.name ?? "Sem Jogo do Ano"}</span>
        <span className="preview-strip" aria-hidden="true">
          {others.map(({ category, pick }) => (
            <Cover
              key={category.id}
              imageId={pick.character?.mugShotImageId ?? pick.game.coverImageId}
              size="cover_small"
              title={pick.game.name}
              className="preview-strip-cover"
            />
          ))}
        </span>
      </Link>
    </li>
  )
}

export function YearPage({ year }: { year: number }) {
  const [load, setLoad] = useState<Load>({ state: "loading" })
  const [years, setYears] = useState<number[]>([])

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
    <main className="page">
      <header className="year-hero">
        <span className="year-hero-title">Game Awards</span>
        <nav className="year-hero-nav" aria-label="Escolher ano">
          {year > FIRST_AWARD_YEAR && (
            <Link className="year-step" to={`/${year - 1}`} aria-label={`Ano anterior, ${year - 1}`}>
              <Chevron direction="left" />
            </Link>
          )}
          <h1 className="year-hero-number">{year}</h1>
          {year < currentYear() && (
            <Link className="year-step" to={`/${year + 1}`} aria-label={`Próximo ano, ${year + 1}`}>
              <Chevron direction="right" />
            </Link>
          )}
        </nav>
        <div className="actions">
          {mine === undefined ? (
            <Link className="button-primary" to={`/${year}/nova`}>
              Montar minha lista de {year}
            </Link>
          ) : (
            <Link className="button-primary" to={`/lista/${mine.id}/editar`}>
              Editar minha lista de {year}
            </Link>
          )}
          <Link className="button-quiet" to="/editar">
            Tenho uma chave de edição
          </Link>
        </div>
      </header>

      {load.state === "loading" && <p className="muted">Carregando listas…</p>}
      {load.state === "failed" && (
        <p className="form-error" role="alert">
          {load.message}
        </p>
      )}
      {load.state === "ready" && awardLists.length === 0 && (
        <p className="empty">Ninguém montou a lista de {year} ainda. A primeira pode ser a sua.</p>
      )}
      {awardLists.length > 0 && (
        <ul className="preview-grid" aria-label={`Listas de ${year}`}>
          {awardLists.map((awardList) => (
            <AwardListPreview key={awardList.id} awardList={awardList} />
          ))}
        </ul>
      )}

      {otherYears.length > 0 && (
        <nav className="other-years" aria-label="Outros anos com listas">
          <span className="muted">Outros anos</span>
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
