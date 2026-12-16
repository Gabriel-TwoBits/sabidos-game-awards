/**
 * The shareable card: a 9:16 poster, sized for phone statuses and stories.
 *
 * Every measure inside is in container-width units (cqw) of the outer frame,
 * so the card scales to any screen and exports at the same proportions
 * whatever size it was displayed at. The frame, not the card, is the
 * container: container units on the container itself resolve against its
 * ancestor, and the export clones the frame without any ancestor.
 */

import type { Ref } from "react"
import { type AwardListInput, CATEGORIES, type Pick } from "../../../shared/awardList.ts"
import { Cover } from "./Cover.tsx"
import { gameFacts } from "./GamePicker.tsx"

interface AwardCardProps {
  awardList: AwardListInput
  ref?: Ref<HTMLDivElement>
}

const [HEADLINE_CATEGORY, ...GRID_CATEGORIES] = CATEGORIES

interface CellContent {
  imageId: string | null
  title: string
  /** The game a character comes from; null for game categories. */
  source: string | null
}

/** Character categories show the character; the game is the caption. */
function cellContent(pick: Pick): CellContent {
  if (pick.character === null) {
    return { imageId: pick.game.coverImageId, title: pick.game.name, source: null }
  }
  return {
    imageId: pick.character.mugShotImageId ?? pick.game.coverImageId,
    title: pick.character.name,
    source: pick.game.name,
  }
}

export function AwardCard({ awardList, ref }: AwardCardProps) {
  const headline = awardList.picks[HEADLINE_CATEGORY.id]

  return (
    <div className="card-frame" ref={ref}>
      <div className="award-card">
        <header className="card-head">
          <span className="card-title">Game Awards de {awardList.ownerName}</span>
          <span className="card-year" aria-label={`Ano ${awardList.year}`}>
            {awardList.year}
          </span>
        </header>

        <section className="card-headline" aria-label={HEADLINE_CATEGORY.label}>
          {headline === undefined ? (
            <div className="card-headline-cover card-empty">Sem vencedor</div>
          ) : (
            <Cover
              imageId={headline.game.coverImageId}
              size="cover_big_2x"
              title={headline.game.name}
              className="card-headline-cover"
            />
          )}
          <div className="card-headline-text">
            <span className="card-headline-label">{HEADLINE_CATEGORY.label}</span>
            <span className="card-headline-name">{headline?.game.name ?? "Sem vencedor"}</span>
            {headline !== undefined && <span className="card-headline-facts">{gameFacts(headline.game)}</span>}
          </div>
        </section>

        <ol className="card-grid">
          {GRID_CATEGORIES.map((category) => {
            const pick = awardList.picks[category.id]
            if (pick === undefined) {
              return (
                <li key={category.id} className="card-cell">
                  <div className="card-cell-image card-empty">Sem vencedor</div>
                  <span className="card-cell-label">{category.shortLabel}</span>
                </li>
              )
            }
            const content = cellContent(pick)
            return (
              <li key={category.id} className="card-cell">
                <Cover imageId={content.imageId} size="cover_big" title={content.title} className="card-cell-image" />
                <span className="card-cell-label">{category.shortLabel}</span>
                <span className="card-cell-name">{content.title}</span>
                {content.source !== null && <span className="card-cell-source">{content.source}</span>}
              </li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}
