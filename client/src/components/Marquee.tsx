import type { CSSProperties, ReactNode } from "react"

/** Bulbs along each long edge; flex spacing stretches them to any width. */
const BULBS_PER_ROW = 18
/** Bulbs along each short edge, corners excluded. */
const BULBS_PER_SIDE = 3

type BulbStyle = CSSProperties & { "--bulb": number }

/**
 * A theater marquee: a sign framed by light bulbs. The bulbs switch on in a
 * single sweep when the page loads, then stay lit.
 */
export function Marquee({ children }: { children: ReactNode }) {
  // One running index around the frame, so the switch-on sweep travels clockwise.
  const edge = (name: string, count: number, offset: number, reversed: boolean) => {
    const bulbs = Array.from({ length: count }, (_, index) => {
      const order = reversed ? offset + count - 1 - index : offset + index
      const style: BulbStyle = { "--bulb": order }
      return <span key={index} className="bulb" style={style} />
    })
    return (
      <div className={`marquee-bulbs marquee-bulbs-${name}`} aria-hidden="true">
        {bulbs}
      </div>
    )
  }

  return (
    <div className="marquee">
      {edge("top", BULBS_PER_ROW, 0, false)}
      {edge("right", BULBS_PER_SIDE, BULBS_PER_ROW, false)}
      {edge("bottom", BULBS_PER_ROW, BULBS_PER_ROW + BULBS_PER_SIDE, true)}
      {edge("left", BULBS_PER_SIDE, BULBS_PER_ROW + BULBS_PER_SIDE + BULBS_PER_ROW, true)}
      <div className="relative grid justify-items-center gap-2 text-center">{children}</div>
    </div>
  )
}
