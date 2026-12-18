import type { AwardListSummary } from "../../../shared/awardList.ts"
import { useI18n } from "../i18n.tsx"
import { Link } from "../router.tsx"
import { ListIcon, PlayIcon } from "./icons.tsx"
import { Modal } from "./Modal.tsx"

const CHOICE =
  "grid content-start gap-1.5 rounded-[0.625rem] border bg-velvet p-4 text-left hover:bg-velvet-raised [&_svg]:mb-1 [&_svg]:text-brass"

/** Opened from the year page: an award list is either watched as a show or read as a page. */
export function ListChoiceDialog({ awardList, onClose }: { awardList: AwardListSummary; onClose: () => void }) {
  const { t } = useI18n()
  return (
    <Modal title={awardList.ownerName} onClose={onClose} className="w-[min(34rem,calc(100vw-2rem))]">
      <div className="grid w-full gap-3 sm:grid-cols-2">
        <Link className={`${CHOICE} border-brass`} to={`/lista/${awardList.id}/cerimonia`}>
          <PlayIcon />
          <span className="text-lg leading-tight font-bold">{t.choice.watch}</span>
          <span className="text-sm text-fog">{t.choice.watchHint}</span>
        </Link>
        <Link className={`${CHOICE} border-velvet-raised`} to={`/lista/${awardList.id}`}>
          <ListIcon />
          <span className="text-lg leading-tight font-bold">{t.choice.read}</span>
          <span className="text-sm text-fog">{t.choice.readHint}</span>
        </Link>
      </div>
    </Modal>
  )
}
