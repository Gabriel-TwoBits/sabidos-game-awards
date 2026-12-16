import { useEffect, useRef, useState } from "react"
import type { AwardList } from "../../../shared/awardList.ts"
import { api, errorMessage } from "../api.ts"
import { AwardCard } from "../components/AwardCard.tsx"
import { BackLink } from "../components/BackLink.tsx"
import { ShareDialog } from "../components/ShareDialog.tsx"
import { PlayIcon, ShareIcon } from "../components/icons.tsx"
import { useI18n } from "../i18n.tsx"
import { FORM_ERROR, PAGE_NARROW } from "../layout.ts"
import { Link } from "../router.tsx"
import { storedEditKey } from "../storage.ts"

type Load = { state: "loading" } | { state: "ready"; awardList: AwardList } | { state: "failed"; error: unknown }

/** "Gabriel Souza" -> "gabriel-souza", for the downloaded file's name. */
function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
}

export function AwardListViewPage({ awardListId }: { awardListId: string }) {
  const [load, setLoad] = useState<Load>({ state: "loading" })
  const [sharing, setSharing] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)
  const { t } = useI18n()

  useEffect(() => {
    let cancelled = false
    setLoad({ state: "loading" })
    api
      .awardList(awardListId)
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
    <main className="mx-auto grid max-w-5xl justify-items-center gap-8 px-5 pt-8 pb-16">
      <div className="justify-self-start">
        <BackLink to={`/${awardList.year}`}>{t.common.backToYear(awardList.year)}</BackLink>
      </div>
      <AwardCard awardList={awardList} ref={cardRef} />
      <div className="flex flex-wrap justify-center gap-3">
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
      {sharing && (
        <ShareDialog
          cardRef={cardRef}
          fileName={`game-awards-${awardList.year}-${slugify(awardList.ownerName)}.png`}
          onClose={() => setSharing(false)}
        />
      )}
    </main>
  )
}
