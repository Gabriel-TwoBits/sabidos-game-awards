import { useMemo } from "react"
import { FIRST_AWARD_YEAR, currentYear } from "../../shared/awardList.ts"
import { AwardListPage, type AwardListPageMode } from "./pages/AwardListPage.tsx"
import { AwardListViewPage } from "./pages/AwardListViewPage.tsx"
import { LanguageSwitch, useI18n } from "./i18n.tsx"
import { PAGE_NARROW, PAGE_TITLE } from "./layout.ts"
import { CeremonyPage } from "./pages/CeremonyPage.tsx"
import { EditKeyPage } from "./pages/EditKeyPage.tsx"
import { YearPage } from "./pages/YearPage.tsx"
import { Link, usePath } from "./router.tsx"

const YEAR_ROUTE = /^\/(\d{4})\/?$/
const NEW_AWARD_LIST_ROUTE = /^\/(\d{4})\/nova\/?$/
const AWARD_LIST_ROUTE = /^\/lista\/([\w-]+)\/?$/
const EDIT_AWARD_LIST_ROUTE = /^\/lista\/([\w-]+)\/editar\/?$/
const CEREMONY_ROUTE = /^\/lista\/([\w-]+)\/cerimonia\/?$/

type Route =
  | { page: "year"; year: number }
  | { page: "list-form"; mode: AwardListPageMode }
  | { page: "list"; awardListId: string }
  | { page: "ceremony"; awardListId: string }
  | { page: "edit-key" }
  | { page: "not-found" }

function validYear(raw: string | undefined): number | null {
  const year = Number(raw)
  if (!Number.isInteger(year) || year < FIRST_AWARD_YEAR || year > currentYear()) {
    return null
  }
  return year
}

function matchRoute(path: string): Route {
  if (path === "/") {
    return { page: "year", year: currentYear() }
  }
  if (path === "/editar") {
    return { page: "edit-key" }
  }

  const yearMatch = YEAR_ROUTE.exec(path)
  if (yearMatch !== null) {
    const year = validYear(yearMatch[1])
    return year === null ? { page: "not-found" } : { page: "year", year }
  }

  const newMatch = NEW_AWARD_LIST_ROUTE.exec(path)
  if (newMatch !== null) {
    const year = validYear(newMatch[1])
    return year === null ? { page: "not-found" } : { page: "list-form", mode: { kind: "new", year } }
  }

  const editMatch = EDIT_AWARD_LIST_ROUTE.exec(path)
  if (editMatch?.[1] !== undefined) {
    return { page: "list-form", mode: { kind: "edit", awardListId: editMatch[1] } }
  }

  const ceremonyMatch = CEREMONY_ROUTE.exec(path)
  if (ceremonyMatch?.[1] !== undefined) {
    return { page: "ceremony", awardListId: ceremonyMatch[1] }
  }

  const awardListMatch = AWARD_LIST_ROUTE.exec(path)
  if (awardListMatch?.[1] !== undefined) {
    return { page: "list", awardListId: awardListMatch[1] }
  }

  return { page: "not-found" }
}

function Page({ route, path }: { route: Route; path: string }) {
  const { t } = useI18n()
  switch (route.page) {
    case "year":
      return <YearPage year={route.year} />
    case "list-form":
      return <AwardListPage key={path} mode={route.mode} />
    case "list":
      return <AwardListViewPage awardListId={route.awardListId} />
    case "ceremony":
      return <CeremonyPage awardListId={route.awardListId} />
    case "edit-key":
      return <EditKeyPage />
    case "not-found":
      return (
        <main className={PAGE_NARROW}>
          <h1 className={PAGE_TITLE}>{t.common.pageNotFound}</h1>
          <Link className="button-primary" to="/">
            {t.common.seeThisYear}
          </Link>
        </main>
      )
    default: {
      const unhandled: never = route
      throw new Error(`Unhandled route: ${JSON.stringify(unhandled)}`)
    }
  }
}

export function App() {
  const path = usePath()
  // Memoized on the path so pages keyed on the route object do not reload on every render.
  const route = useMemo(() => matchRoute(path), [path])

  return (
    <>
      <div className="absolute top-3 right-4 z-30">
        <LanguageSwitch />
      </div>
      <Page route={route} path={path} />
    </>
  )
}
