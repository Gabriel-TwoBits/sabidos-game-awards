/** Line icons drawn on a 24-unit grid in the text color; decorative, so hidden from screen readers. */

import type { ReactNode } from "react"

function Icon({ size, children }: { size: number; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  )
}

/** Icons next to button labels. */
const BUTTON_ICON_SIZE = 20
/** Icons that stand alone as the control's only mark. */
const STANDALONE_ICON_SIZE = 24

export function Chevron({ direction }: { direction: "left" | "right" }) {
  const points = direction === "left" ? "15 5 8 12 15 19" : "9 5 16 12 9 19"
  return (
    <Icon size={STANDALONE_ICON_SIZE}>
      <polyline points={points} strokeWidth="2.5" />
    </Icon>
  )
}

/** Three linked nodes, the share glyph most phones use. */
export function ShareIcon() {
  return (
    <Icon size={BUTTON_ICON_SIZE}>
      <circle cx="18" cy="5" r="2.75" />
      <circle cx="6" cy="12" r="2.75" />
      <circle cx="18" cy="19" r="2.75" />
      <line x1="8.4" y1="10.6" x2="15.6" y2="6.4" />
      <line x1="8.4" y1="13.4" x2="15.6" y2="17.6" />
    </Icon>
  )
}

/** An arrow dropping onto a tray. */
export function DownloadIcon() {
  return (
    <Icon size={BUTTON_ICON_SIZE}>
      <line x1="12" y1="4" x2="12" y2="15" />
      <polyline points="7 10 12 15 17 10" />
      <path d="M5 19h14" />
    </Icon>
  )
}

/** Two chain links. */
export function LinkIcon() {
  return (
    <Icon size={BUTTON_ICON_SIZE}>
      <path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1" />
      <path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" />
    </Icon>
  )
}

/** A play triangle, for starting the ceremony. */
export function PlayIcon() {
  return (
    <Icon size={BUTTON_ICON_SIZE}>
      <polygon points="7 4.5 19 12 7 19.5" />
    </Icon>
  )
}

/** Three ruled lines, for reading a list. */
export function ListIcon() {
  return (
    <Icon size={BUTTON_ICON_SIZE}>
      <line x1="8" y1="6" x2="20" y2="6" />
      <line x1="8" y1="12" x2="20" y2="12" />
      <line x1="8" y1="18" x2="20" y2="18" />
      <line x1="4" y1="6" x2="4.01" y2="6" />
      <line x1="4" y1="12" x2="4.01" y2="12" />
      <line x1="4" y1="18" x2="4.01" y2="18" />
    </Icon>
  )
}

/** A lidded box, for archived lists. */
export function ArchiveIcon() {
  return (
    <Icon size={BUTTON_ICON_SIZE}>
      <rect x="3" y="4" width="18" height="5" rx="1" />
      <path d="M5 9v10h14V9" />
      <line x1="10" y1="13" x2="14" y2="13" />
    </Icon>
  )
}

/** A cross, for removing an item from a list. */
export function CloseIcon() {
  return (
    <Icon size={BUTTON_ICON_SIZE}>
      <line x1="6" y1="6" x2="18" y2="18" />
      <line x1="18" y1="6" x2="6" y2="18" />
    </Icon>
  )
}
