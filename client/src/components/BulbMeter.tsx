import { useI18n } from "../i18n.tsx"

/** One bulb per category, lit when that category has a winner. */
export function BulbMeter({ lit, total }: { lit: number; total: number }) {
  const { t } = useI18n()
  return (
    <span className="bulb-meter" role="img" aria-label={t.form.meter(lit, total)}>
      {Array.from({ length: total }, (_, index) => (
        <span key={index} className={index < lit ? "bulb bulb-lit" : "bulb"} />
      ))}
    </span>
  )
}
