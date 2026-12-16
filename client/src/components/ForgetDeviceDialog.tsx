import { useI18n } from "../i18n.tsx"
import { forgetStoredSecrets } from "../storage.ts"
import { Modal } from "./Modal.tsx"

/** Confirms wiping the group password and edit keys this browser keeps. */
export function ForgetDeviceDialog({ onForgotten, onClose }: { onForgotten: () => void; onClose: () => void }) {
  const { t } = useI18n()

  function forget() {
    forgetStoredSecrets()
    onForgotten()
  }

  return (
    <Modal
      title={t.forgetDevice.title}
      onClose={onClose}
      className="w-[min(30rem,calc(100vw-2rem))]"
      showCloseButton={false}
    >
      <p className="text-fog">{t.forgetDevice.explanation}</p>
      <div className="flex w-full flex-wrap justify-end gap-3">
        <button type="button" className="button-quiet" onClick={onClose}>
          {t.forgetDevice.cancel}
        </button>
        <button type="button" className="button-primary" onClick={forget}>
          {t.forgetDevice.confirm}
        </button>
      </div>
    </Modal>
  )
}
