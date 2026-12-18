import type { GamePick } from "../../../shared/awardList.ts"
import { useI18n } from "../i18n.tsx"
import { gameFacts } from "../picks.ts"
import { Cover } from "./Cover.tsx"

interface CandidateGridProps {
  candidates: readonly GamePick[]
  /** IGDB ids of the games that won at least one category. */
  winnerIds: ReadonlySet<number>
  /**
   * For the ceremony's single screen: centered rows of smaller covers sized to
   * the viewport, names only, so some thirty games fit without scrolling.
   */
  compact?: boolean
}

const GRID_LAYOUT = "grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-x-4 gap-y-6"
const COMPACT_LAYOUT = "flex flex-wrap justify-center gap-x-3 gap-y-4"
const GRID_ITEM = "grid content-start gap-2 text-left"
const COMPACT_ITEM = "grid w-[clamp(3.5rem,min(6vw,9vh),5.5rem)] content-start gap-1.5 text-left"

/** Every candidate's cover, the ones that won something outlined in brass. */
export function CandidateGrid({ candidates, winnerIds, compact = false }: CandidateGridProps) {
  const { t } = useI18n()
  return (
    <ul className={compact ? COMPACT_LAYOUT : GRID_LAYOUT}>
      {candidates.map((game) => {
        const won = winnerIds.has(game.igdbId)
        return (
          <li key={game.igdbId} className={compact ? COMPACT_ITEM : GRID_ITEM}>
            <Cover
              imageId={game.coverImageId}
              size="cover_big"
              title={game.name}
              className={`aspect-[3/4] w-full rounded-lg ${won ? "outline-3 outline-offset-2 outline-brass outline-solid" : ""}`}
            />
            <span className="grid leading-snug">
              <span className={compact ? "line-clamp-2 text-[0.75rem] font-semibold break-words" : "font-semibold"}>{game.name}</span>
              {!compact && <span className="text-[0.8125rem] text-fog">{gameFacts(game)}</span>}
              {won && <span className="text-[0.6875rem] tracking-wide text-brass uppercase">{t.candidates.winner}</span>}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
