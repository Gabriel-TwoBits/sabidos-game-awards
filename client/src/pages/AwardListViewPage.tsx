import { useEffect, useRef, useState } from "react"
import type { AwardList } from "../../../shared/awardList.ts"
import { api, errorMessage } from "../api.ts"
import { AwardCard } from "../components/AwardCard.tsx"
import { BackLink } from "../components/BackLink.tsx"
import { ShareDialog } from "../components/ShareDialog.tsx"
import { ShareIcon } from "../components/ShareIcon.tsx"
import { Link } from "../router.tsx"
import { storedEditKey } from "../storage.ts"

type Load = { state: "loading" } | { state: "ready"; awardList: AwardList } | { state: "failed"; message: string }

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
          setLoad({ state: "failed", message: errorMessage(error) })
        }
      })
    return () => {
      cancelled = true
    }
  }, [awardListId])

  if (load.state === "loading") {
    return <main className="page page-narrow">Carregando…</main>
  }
  if (load.state === "failed") {
    return (
      <main className="page page-narrow">
        <p className="form-error" role="alert">
          {load.message}
        </p>
        <Link to="/">Ver as listas deste ano</Link>
      </main>
    )
  }

  const { awardList } = load
  const canEdit = storedEditKey(awardList.id) !== null

  return (
    <main className="page page-card">
      <BackLink to={`/${awardList.year}`}>Voltar para {awardList.year}</BackLink>
      <AwardCard awardList={awardList} ref={cardRef} />
      <div className="actions">
        <button type="button" className="button-primary" onClick={() => setSharing(true)}>
          <ShareIcon />
          Compartilhar
        </button>
        {canEdit && (
          <Link className="button-quiet" to={`/lista/${awardList.id}/editar`}>
            Editar lista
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
