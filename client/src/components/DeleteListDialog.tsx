import { useI18n } from "../i18n.tsx"
import { Modal } from "./Modal.tsx"

/** Confirms deleting an award list, which cannot be undone. */
export function DeleteListDialog({ onConfirm, onClose }: { onConfirm: () => void; onClose: () => void }) {
  const { t } = useI18n()
  return (
    <Modal
      title={t.manage.deleteTitle}
      onClose={onClose}
      className="w-[min(30rem,calc(100vw-2rem))]"
      showCloseButton={false}
    >
      <p className="text-fog">{t.manage.deleteExplanation}</p>
      <div className="flex w-full flex-wrap justify-end gap-3">
        <button type="button" className="button-quiet" onClick={onClose}>
          {t.manage.cancel}
        </button>
        <button type="button" className="button-primary" onClick={onConfirm}>
          {t.manage.confirmDelete}
        </button>
      </div>
    </Modal>
  )
}
