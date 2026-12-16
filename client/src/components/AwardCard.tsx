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
import { type AwardListInput, CATEGORIES } from "../../../shared/awardList.ts"
import { useI18n } from "../i18n.tsx"
import { SHOW_NAME } from "../messages.ts"
import { gameFacts, pickDisplay } from "../picks.ts"
import { Cover } from "./Cover.tsx"

interface AwardCardProps {
  awardList: AwardListInput
  ref?: Ref<HTMLDivElement>
}

const [HEADLINE_CATEGORY, ...GRID_CATEGORIES] = CATEGORIES

export function AwardCard({ awardList, ref }: AwardCardProps) {
  const headline = awardList.picks[HEADLINE_CATEGORY.id]
  const owner = awardList.ownerName.trim()
  const { t } = useI18n()
  const headlineLabel = t.categories[HEADLINE_CATEGORY.id].label

  return (
    <div className="card-frame" ref={ref}>
      <div className="award-card">
        <header className="card-head">
          <span className="card-year" aria-label={t.card.yearLabel(awardList.year)}>
            {awardList.year}
          </span>
          <span className="card-title">
            <span className="card-title-show">{SHOW_NAME}</span>
            <span className="card-title-owner">{owner.length > 0 ? t.common.ownedBy(owner) : t.common.ownedBySomeone}</span>
          </span>
        </header>

        <section className="card-headline" aria-label={headlineLabel}>
          {headline === undefined ? (
            <div className="card-headline-cover card-empty">{t.common.noWinner}</div>
          ) : (
            <Cover
              imageId={headline.game.coverImageId}
              size="cover_big_2x"
              title={headline.game.name}
              className="card-headline-cover"
            />
          )}
          <div className="card-headline-text">
            <span className="card-headline-label">{headlineLabel}</span>
            <span className="card-headline-name">{headline?.game.name ?? t.common.noWinner}</span>
            {headline !== undefined && <span className="card-headline-facts">{gameFacts(headline.game)}</span>}
          </div>
        </section>

        <ol className="card-grid">
          {GRID_CATEGORIES.map((category) => {
            const pick = awardList.picks[category.id]
            if (pick === undefined) {
              return (
                <li key={category.id} className="card-cell">
                  <div className="card-cell-image card-empty">{t.common.noWinner}</div>
                  <span className="card-cell-label">{t.categories[category.id].shortLabel}</span>
                </li>
              )
            }
            const display = pickDisplay(pick)
            return (
              <li key={category.id} className="card-cell">
                <Cover imageId={display.imageId} size="cover_big" title={display.title} className="card-cell-image" />
                <span className="card-cell-label">{t.categories[category.id].shortLabel}</span>
                <span className="card-cell-name">{display.title}</span>
                {display.source !== null && <span className="card-cell-source">{display.source}</span>}
              </li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}
