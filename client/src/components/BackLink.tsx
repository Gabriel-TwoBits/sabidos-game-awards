import type { ReactNode } from "react"
import { Link } from "../router.tsx"
import { Chevron } from "./Chevron.tsx"

/**
 * Goes up to a fixed page rather than back in history: a card opened from a
 * shared link has no history, and going back would leave the site.
 */
export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link className="back-link" to={to}>
      <Chevron direction="left" />
      {children}
    </Link>
  )
}
