import type { GamePick } from "../../../shared/awardList.ts"
import { useI18n } from "../i18n.tsx"
import { releaseDay } from "../picks.ts"

/** The snapshot's details as labelled rows; a detail IGDB did not have is left out. */
export function GameFacts({ game }: { game: GamePick }) {
  const { t, formatDate } = useI18n()
  const released = releaseDay(game)
  const genres = game.genres.map(t.genre).join(", ")
  const rows = [
    released === null ? null : { label: t.list.released, value: formatDate(released) },
    game.developer === null ? null : { label: t.list.developer, value: game.developer },
    genres.length === 0 ? null : { label: t.list.genres, value: genres },
    game.platforms.length === 0 ? null : { label: t.list.platforms, value: game.platforms.join(", ") },
    game.rating === null ? null : { label: t.list.rating, value: t.list.ratingValue(game.rating) },
  ].filter((row) => row !== null)
  if (rows.length === 0) {
    return null
  }

  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
      {rows.map(({ label, value }) => (
        <div key={label} className="contents">
          <dt className="text-fog">{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}
