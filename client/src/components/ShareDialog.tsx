import { toPng } from "html-to-image"
import { type MouseEvent, type RefObject, useEffect, useRef, useState } from "react"
import { DownloadIcon, LinkIcon } from "./icons.tsx"

/** The exported PNG is 1080 px wide, the width phones post stories at. */
const EXPORT_WIDTH_PX = 1080
const COPIED_FEEDBACK_MS = 2000

type Preview = { state: "generating" } | { state: "ready"; dataUrl: string } | { state: "failed" }

interface ShareDialogProps {
  /** The card frame to render; see AwardCard. */
  cardRef: RefObject<HTMLDivElement | null>
  fileName: string
  onClose: () => void
}

async function renderCard(card: HTMLDivElement): Promise<string> {
  // Square corners in the image: a story is full-bleed.
  card.classList.add("card-exporting")
  try {
    return await toPng(card, { pixelRatio: EXPORT_WIDTH_PX / card.offsetWidth })
  } finally {
    card.classList.remove("card-exporting")
  }
}

/**
 * Renders the card to the image that will be shared, shows it, and offers the
 * download and the page link. Mounted only while open.
 */
export function ShareDialog({ cardRef, fileName, onClose }: ShareDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [preview, setPreview] = useState<Preview>({ state: "generating" })
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    const card = cardRef.current
    if (dialog === null || card === null) {
      return
    }
    // StrictMode runs this twice in development; the dialog is already open the second time.
    if (!dialog.open) {
      dialog.showModal()
    }

    let cancelled = false
    renderCard(card)
      .then((dataUrl) => {
        if (!cancelled) {
          setPreview({ state: "ready", dataUrl })
        }
      })
      .catch((error: unknown) => {
        console.error(error)
        if (!cancelled) {
          setPreview({ state: "failed" })
        }
      })
    return () => {
      cancelled = true
    }
  }, [cardRef])

  function close() {
    dialogRef.current?.close()
  }

  /** A click on the backdrop lands on the dialog itself; the content sits in an inner box. */
  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) {
      close()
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
    <dialog ref={dialogRef} className="share-dialog" aria-labelledby="share-title" onClose={onClose} onClick={closeOnBackdrop}>
      <div className="share-body">
        <div className="share-head">
          <h2 id="share-title" className="share-title">
            Compartilhar
          </h2>
          <button type="button" className="button-quiet" onClick={close}>
            Fechar
          </button>
        </div>

        <SharePreview preview={preview} />

        <div className="share-actions">
          {preview.state === "ready" ? (
            <a className="button-primary" href={preview.dataUrl} download={fileName}>
              <DownloadIcon />
              Baixar imagem
            </a>
          ) : (
            <button type="button" className="button-primary" disabled>
              <DownloadIcon />
              Baixar imagem
            </button>
          )}
          <button type="button" className="button-quiet" onClick={copyLink}>
            <LinkIcon />
            {copied ? "Link copiado" : "Copiar link"}
          </button>
        </div>
      </div>
    </dialog>
  )
}

function SharePreview({ preview }: { preview: Preview }) {
  switch (preview.state) {
    case "generating":
      return <div className="share-preview share-preview-status">Gerando a imagem…</div>
    case "ready":
      return <img className="share-preview" src={preview.dataUrl} alt="Prévia da imagem do card" />
    case "failed":
      return (
        <div className="share-preview share-preview-status form-error" role="alert">
          Não deu para gerar a imagem. Feche, espere as capas carregarem e tente de novo.
        </div>
      )
    default: {
      const unhandled: never = preview
      throw new Error(`Unhandled preview state: ${JSON.stringify(unhandled)}`)
    }
  }
}
