import type { ReactNode } from "react"
import { Link } from "../router.tsx"
import { Chevron } from "./icons.tsx"

/**
 * Goes up to a fixed page rather than back in history: a card opened from a
 * shared link has no history, and going back would leave the site.
 */
export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      className="mb-6 inline-flex min-h-11 items-center gap-1 rounded-[0.625rem] border border-velvet-raised pr-4 pl-2.5 font-semibold hover:border-fog [&_svg]:size-5"
      to={to}
    >
      <Chevron direction="left" />
      {children}
    </Link>
  )
}
