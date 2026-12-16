import { toPng } from "html-to-image"
import { type MouseEvent, type RefObject, useEffect, useRef, useState } from "react"
import { useI18n } from "../i18n.tsx"
import { DownloadIcon, LinkIcon } from "./icons.tsx"

/** The exported PNG is a full story frame: 1080 × 1920, whatever size the card is on screen. */
const EXPORT_WIDTH_PX = 1080
const EXPORT_HEIGHT_PX = 1920
const COPIED_FEEDBACK_MS = 2000

const PREVIEW_BOX = "aspect-[9/16] h-[min(60dvh,34rem)] rounded-md"
const PREVIEW_STATUS = "grid place-items-center bg-velvet p-6 text-center"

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
    // A ratio derived from offsetWidth lands a pixel short when the on-screen height is fractional.
    return await toPng(card, { pixelRatio: 1, canvasWidth: EXPORT_WIDTH_PX, canvasHeight: EXPORT_HEIGHT_PX })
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
  const { t } = useI18n()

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
    <dialog
      ref={dialogRef}
      className="share-dialog m-auto w-[min(26rem,calc(100vw-2rem))] rounded-[0.625rem] border border-velvet-raised bg-stage p-0 text-paper"
      aria-labelledby="share-title"
      onClose={onClose}
      onClick={closeOnBackdrop}
    >
      <div className="grid justify-items-center gap-4 px-5 pt-4 pb-5">
        <div className="flex w-full items-center justify-between">
          <h2 id="share-title" className="text-[1.563rem] font-bold">
            {t.share.title}
          </h2>
          <button type="button" className="button-quiet" onClick={close}>
            {t.common.close}
          </button>
        </div>

        <SharePreview preview={preview} />

        {/* Side by side when both fit, stacked full-width on narrow phones. */}
        <div className="grid w-full grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-3">
          {preview.state === "ready" ? (
            <a className="button-primary" href={preview.dataUrl} download={fileName}>
              <DownloadIcon />
              {t.share.download}
            </a>
          ) : (
            <button type="button" className="button-primary" disabled>
              <DownloadIcon />
              {t.share.download}
            </button>
          )}
          <button type="button" className="button-quiet" onClick={copyLink}>
            <LinkIcon />
            {copied ? t.share.linkCopied : t.share.copyLink}
          </button>
        </div>
      </div>
    </dialog>
  )
}

function SharePreview({ preview }: { preview: Preview }) {
  const { t } = useI18n()
  switch (preview.state) {
    case "generating":
      return <div className={`${PREVIEW_BOX} ${PREVIEW_STATUS} text-fog`}>{t.share.generating}</div>
    case "ready":
      return <img className={PREVIEW_BOX} src={preview.dataUrl} alt={t.share.previewAlt} />
    case "failed":
      return (
        <div className={`${PREVIEW_BOX} ${PREVIEW_STATUS} text-alert`} role="alert">
          {t.share.failed}
        </div>
      )
    default: {
      const unhandled: never = preview
      throw new Error(`Unhandled preview state: ${JSON.stringify(unhandled)}`)
    }
  }
}
