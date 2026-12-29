"use client";
import type { CSSProperties } from "react";
import { NumberInput } from "@/components/ui/NumberInput";

/** Reihen-Einstellung "Eventpunkte je gespieltem Match", bei festem Spiel "Tabellenpunkte je gespieltem Match" (seriesStatConfig.matchParticipationPoints):
 *  Standard für jedes Event der Reihe, im Event (Reiter "Spielplan") überschreibbar, auch mit 0.
 *  Genutzt im Reihen-Assistenten und auf der Reihen-Detailseite. */
export default function MatchParticipationField({ value, onChange, tableScoring = false, className, style }: {
  value: number;
  onChange: (v: number) => void;
  /** Festes Spiel: Die Punkte zählen in die Reihentabelle */
  tableScoring?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const label = tableScoring ? "Tabellenpunkte" : "Eventpunkte";
  return (
    <div className="mt-3 pt-3 border-t border-line space-y-1">
      <div className="flex items-center gap-2">
        <span className="text-sm text-fg/90 flex-1">{label} je gespieltem Match</span>
        <div className="w-24 shrink-0">
          <NumberInput step="0.1" value={value}
            onChange={e => onChange(Number(e.target.value) || 0)}
            className={`${className ?? ""} text-center`} style={style} />
        </div>
      </div>
      <p className="text-xs text-subtle">
        Jeder in einer gespeicherten Runde eingetragene Spieler bekommt diese {label}, auch wenn er verliert oder überall 0 steht. Das gilt
        für jedes Event der Reihe; im einzelnen Event kannst du den Wert im Reiter „Spielplan“ ändern oder auf 0
        setzen. {tableScoring ? "Zählt in der Reihentabelle." : "Zählt nur für die Eventpunkte, nicht für die Reihentabelle."} 0 = aus.
      </p>
    </div>
  );
}
