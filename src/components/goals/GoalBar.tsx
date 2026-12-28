/** Fortschrittsbalken der Community-Ziele, wahlweise mit Marken an den Stufen */
export function GoalBar({ percent, label, marks = [], className = "h-3" }: { percent: number; label: string; marks?: number[]; className?: string }) {
  return (
    <div className={`relative overflow-hidden rounded-full bg-line ${className}`} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
      <div className={`h-full rounded-full ${percent >= 100 ? "bg-success" : "bg-primary"}`} style={{ width: `${percent}%` }} />
      {marks.filter((m) => m < 100).map((m) => <span key={m} aria-hidden className="absolute inset-y-0 w-0.5 bg-surface" style={{ left: `${m}%` }} />)}
    </div>
  );
}
