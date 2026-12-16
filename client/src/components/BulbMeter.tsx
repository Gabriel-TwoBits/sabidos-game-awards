/** One bulb per category, lit when that category has a winner. */
export function BulbMeter({ lit, total }: { lit: number; total: number }) {
  return (
    <span className="bulb-meter" role="img" aria-label={`${lit} de ${total} categorias preenchidas`}>
      {Array.from({ length: total }, (_, index) => (
        <span key={index} className={index < lit ? "bulb bulb-lit" : "bulb"} />
      ))}
    </span>
  )
}
