import { toPng } from "html-to-image"
import { useEffect, useRef, useState } from "react"
import type { AwardList } from "../../../shared/awardList.ts"
import { api, errorMessage } from "../api.ts"
import { AwardCard } from "../components/AwardCard.tsx"
import { BackLink } from "../components/BackLink.tsx"
import { Link } from "../router.tsx"
import { storedEditKey } from "../storage.ts"

/** The exported PNG is 1080 px wide, the width phones post statuses at. */
const EXPORT_WIDTH_PX = 1080
const COPIED_FEEDBACK_MS = 2000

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
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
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

  async function downloadImage() {
    const card = cardRef.current
    if (card === null) {
      return
    }
    setExporting(true)
    setExportError(null)
    // Square corners and no entrance animation in the image: a story is full-bleed.
    card.classList.add("card-exporting")
    try {
      const dataUrl = await toPng(card, { pixelRatio: EXPORT_WIDTH_PX / card.offsetWidth })
      const link = document.createElement("a")
      link.href = dataUrl
      link.download = `game-awards-${awardList.year}-${slugify(awardList.ownerName)}.png`
      link.click()
    } catch (error) {
      console.error(error)
      setExportError("Não deu para gerar a imagem. Espere as capas carregarem e tente de novo.")
    } finally {
      card.classList.remove("card-exporting")
      setExporting(false)
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      window.setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS)
    } catch (error) {
      console.warn("clipboard unavailable", error)
    }
  }

  return (
    <main className="page page-card">
      <BackLink to={`/${awardList.year}`}>Voltar para {awardList.year}</BackLink>
      <AwardCard awardList={awardList} ref={cardRef} />
      <div className="actions">
        <button type="button" className="button-primary" onClick={downloadImage} disabled={exporting}>
          {exporting ? "Gerando imagem…" : "Baixar imagem"}
        </button>
        <button type="button" className="button-quiet" onClick={copyLink}>
          {copied ? "Link copiado" : "Copiar link"}
        </button>
        {canEdit && (
          <Link className="button-quiet" to={`/lista/${awardList.id}/editar`}>
            Editar lista
          </Link>
        )}
      </div>
      {exportError !== null && (
        <p className="form-error" role="alert">
          {exportError}
        </p>
      )}
    </main>
  )
}
