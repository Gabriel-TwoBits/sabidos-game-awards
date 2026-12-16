import { type MouseEvent, type ReactNode, useEffect, useId, useRef } from "react"
import { useI18n } from "../i18n.tsx"

interface ModalProps {
  title: ReactNode
  onClose: () => void
  /** Width classes; the dialog is otherwise sized by its content. */
  className: string
  /** Off when the dialog's own buttons already offer a way out. */
  showCloseButton?: boolean
  children: ReactNode
}

/**
 * A native modal dialog with a title and a close button. Mounted only while
 * open: it opens itself, and Esc, the button or a backdrop click call onClose.
 */
export function Modal({ title, onClose, className, showCloseButton = true, children }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const { t } = useI18n()

  useEffect(() => {
    // StrictMode runs this twice in development; the dialog is already open the second time.
    if (dialogRef.current?.open === false) {
      dialogRef.current.showModal()
    }
  }, [])

  /** A click on the backdrop lands on the dialog itself; the content sits in an inner box. */
  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) {
      dialogRef.current?.close()
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className={`modal m-auto rounded-[0.625rem] border border-velvet-raised bg-stage p-0 text-paper ${className}`}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={closeOnBackdrop}
    >
      <div className="grid justify-items-center gap-4 px-5 pt-4 pb-5">
        <div className="flex w-full items-center justify-between gap-4">
          <h2 id={titleId} className="text-[1.563rem] leading-tight font-bold">
            {title}
          </h2>
          {showCloseButton && (
            <button type="button" className="button-quiet" onClick={() => dialogRef.current?.close()}>
              {t.common.close}
            </button>
          )}
        </div>
        {children}
      </div>
    </dialog>
  )
}
