export function Chevron({ direction }: { direction: "left" | "right" }) {
  const points = direction === "left" ? "15 5 8 12 15 19" : "9 5 16 12 9 19"
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
