/** Anneau rempli selon une proportion, entre 0 et 1. */
export function ScoreRing({ value, label }: { value: number; label: string }) {
  return (
    <span className="ring">
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle cx={24} cy={24} r={21} />
        <circle cx={24} cy={24} r={21} pathLength={100} strokeDasharray={`${value * 100} 200`} className="value" />
      </svg>
      <span>{label}</span>
    </span>
  )
}
