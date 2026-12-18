import type { GamePick } from "../../../shared/awardList.ts"
import { useI18n } from "../i18n.tsx"
import { gameFacts } from "../picks.ts"
import { Cover } from "./Cover.tsx"

interface CandidateGridProps {
  candidates: readonly GamePick[]
  /** IGDB ids of the games that won at least one category. */
  winnerIds: ReadonlySet<number>
}

/** Every candidate's cover, the ones that won something outlined in brass. */
export function CandidateGrid({ candidates, winnerIds }: CandidateGridProps) {
  const { t } = useI18n()
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-x-4 gap-y-6">
      {candidates.map((game) => {
        const won = winnerIds.has(game.igdbId)
        return (
          <li key={game.igdbId} className="grid content-start gap-2 text-left">
            <Cover
              imageId={game.coverImageId}
              size="cover_big"
              title={game.name}
              className={`aspect-[3/4] w-full rounded-lg ${won ? "outline-3 outline-offset-2 outline-brass outline-solid" : ""}`}
            />
            <span className="grid leading-snug">
              <span className="font-semibold">{game.name}</span>
              <span className="text-[0.8125rem] text-fog">{gameFacts(game)}</span>
              {won && <span className="text-[0.75rem] tracking-wide text-brass uppercase">{t.candidates.winner}</span>}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
