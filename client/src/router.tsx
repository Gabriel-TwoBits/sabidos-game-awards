/**
 * Path-based routing on the History API. The site has a handful of routes,
 * matched in App.tsx.
 */

import { type AnchorHTMLAttributes, type MouseEvent, useSyncExternalStore } from "react"

const NAVIGATE_EVENT = "popstate"
/** Only the primary button follows a link in place; others open tabs or menus. */
const PRIMARY_MOUSE_BUTTON = 0

function subscribe(onChange: () => void): () => void {
  window.addEventListener(NAVIGATE_EVENT, onChange)
  return () => window.removeEventListener(NAVIGATE_EVENT, onChange)
}

export function usePath(): string {
  return useSyncExternalStore(subscribe, () => window.location.pathname)
}

export function navigate(to: string, options: { replace?: boolean } = {}): void {
  if (options.replace === true) {
    window.history.replaceState(null, "", to)
  } else {
    window.history.pushState(null, "", to)
  }
  window.dispatchEvent(new PopStateEvent(NAVIGATE_EVENT))
  window.scrollTo(0, 0)
}

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }

export function Link({ to, onClick, ...rest }: LinkProps) {
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event)
    const opensElsewhere =
      event.button !== PRIMARY_MOUSE_BUTTON || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
    if (event.defaultPrevented || opensElsewhere) {
      return
    }
    event.preventDefault()
    navigate(to)
  }

  return <a href={to} onClick={handleClick} {...rest} />
}
