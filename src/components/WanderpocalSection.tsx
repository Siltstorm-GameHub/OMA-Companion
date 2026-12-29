import Image from "next/image";
import Link from "next/link";
import {
  getScopeTitle,
  getWanderpokal,
  type WanderpocalHolder,
  type WanderpocalStat,
} from "@/lib/wanderpocal";
import { formatBerlinDate } from "@/lib/time";
import RankedAvatar from "@/components/RankedAvatar";

export interface WanderpocalHolderInfo {
  userId:    string;
  name:      string;
  avatarUrl: string | null;
}

interface Props {
  trophies: WanderpocalHolder[];  // currently held (may be empty)
  userStats: WanderpocalStat[];   // all scopes where user has ≥1 win
  rankMap: Record<string, number>; // key: "scopeType:scopeValue" → 1-based rank
  /** Aktuelle Halter je Scope ("scopeType:scopeValue" → alle Halter, leer = nie vergeben), für die Klick-zum-Profil-Chips. */
  holders?: Record<string, WanderpocalHolderInfo[]>;
}

function HolderChip({ holder }: { holder: WanderpocalHolderInfo }) {
  return (
    <Link href={`/profile/${holder.userId}`}
      className="inline-flex items-center gap-1.5 group/holder">
      <RankedAvatar userId={holder.userId} src={holder.avatarUrl} alt={holder.name} size={16} />
      <span className="text-xs text-gray-500 group-hover/holder:text-primary-fg transition-colors truncate max-w-[90px]">
        {holder.name}
      </span>
    </Link>
  );
}

function ScopeIcon({ scopeValue, size = 20 }: { scopeValue: string; size?: number }) {
  const def = getWanderpokal(scopeValue);
  if (!def) return <span className="text-xl leading-none">🏆</span>;
  return <Image src={def.icon} alt={def.title} width={size} height={size} className="object-contain" />;
}

export default function WanderpocalSection({ trophies, userStats, rankMap, holders }: Props) {
  if (!trophies.length && !userStats.length) return null;

  const rows = [...userStats].sort((a, b) => b.winCount - a.winCount);

  return (
    <div className="space-y-4">
      <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-widest">
        Wanderpokal
      </h2>

      {/* Currently held trophies */}
      {trophies.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {trophies.map((t) => {
            const title = getScopeTitle(t.scopeType, t.scopeValue);
            const since = formatBerlinDate(new Date(t.heldSince), { day: "2-digit", month: "2-digit", year: "numeric" });
            // Nach Teamsieg oder Gleichstand halten mehrere den Pokal
            const coHolders = (holders?.[`${t.scopeType}:${t.scopeValue}`] ?? []).filter(h => h.userId !== t.userId);
            return (
              <div
                key={`${t.scopeType}:${t.scopeValue}`}
                className="flex flex-col gap-1.5 rounded-2xl border border-amber-500/25 bg-amber-500/5 p-3"
              >
                <ScopeIcon scopeValue={t.scopeValue} size={22} />
                <p className="text-xs font-semibold text-amber-300 leading-tight">{title}</p>
                <p className="text-xs text-gray-500">
                  seit {since}{t.defenses > 0 ? ` · ${t.defenses}× verteidigt` : ""}
                </p>
                {coHolders.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="text-xs text-gray-500">zusammen mit</span>
                    {coHolders.map(h => <HolderChip key={h.userId} holder={h} />)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Win statistics table */}
      {userStats.length > 0 && (
        <div className="rounded-2xl border border-line bg-surface-2 overflow-hidden">
          <div className="px-3 py-1.5 text-xs font-semibold text-gray-600 uppercase tracking-wider border-b border-line">
            Siege je Pokal
          </div>
          {rows.map((stat, i) => {
            const title = getScopeTitle(stat.scopeType, stat.scopeValue);
            const rank = rankMap[`${stat.scopeType}:${stat.scopeValue}`];
            const isHolder = trophies.some(
              (t) => t.scopeType === stat.scopeType && t.scopeValue === stat.scopeValue
            );
            const scopeHolders = holders?.[`${stat.scopeType}:${stat.scopeValue}`];
            return (
              <div
                key={stat.id}
                className={`flex items-center gap-3 px-3 py-2.5 text-sm ${
                  i < rows.length - 1 ? "border-b border-line" : ""
                }`}
              >
                <div className="w-5 h-5 flex items-center justify-center shrink-0">
                  <ScopeIcon scopeValue={stat.scopeValue} size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-gray-300 text-xs">
                    {title}
                    {isHolder && (
                      <span className="ml-1.5 text-xs text-amber-400 font-medium">🏆 Pokalhalter</span>
                    )}
                  </span>
                  {scopeHolders && !isHolder && (
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                      {scopeHolders.length === 0
                        ? <span className="text-xs text-gray-600 italic">noch nie vergeben</span>
                        : scopeHolders.map(h => <HolderChip key={h.userId} holder={h} />)}
                    </div>
                  )}
                </div>
                <span className="text-xs text-gray-400 tabular-nums">
                  {stat.winCount} {stat.winCount === 1 ? "Sieg" : "Siege"}
                </span>
                <span
                  className={`text-xs font-semibold tabular-nums min-w-[28px] text-right ${
                    rank === 1 ? "text-amber-400" : "text-gray-500"
                  }`}
                >
                  {rank ? `#${rank}` : "–"}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
