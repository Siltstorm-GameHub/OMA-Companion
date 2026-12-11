import { requireRole } from "@/lib/roles";
import { getMinigamesConfig } from "@/lib/minigames-config";
import { getBlocksRewards, rewardLabel } from "@/lib/blocks/rewards-config";
import { BLOCKS_MONTH_PARTICIPATION_COINS } from "@/lib/reward-rules";
import { getBlocksGoals, MAX_GOALS } from "@/lib/blocks/goals-config";
import { MinigamesConfigPanel } from "./MinigamesConfigPanel";
import { BlocksGoalsPanel } from "./BlocksGoalsPanel";

// Minigames-Einstellungen inkl. der Monatsbelohnungen von OMA Blocks (Top 3 und Monatsziele).
export default async function AdminMinigamesPage() {
  await requireRole("admin");
  const [config, blocksRewards, blocksGoals] = await Promise.all([getMinigamesConfig(), getBlocksRewards(), getBlocksGoals()]);

  return (
    <div className="space-y-10 max-w-2xl">
      <section>
        <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-4">
          🎮 Minigames
        </h2>
        <MinigamesConfigPanel initial={config} />
      </section>
      <section>
        <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-4">
          🧱 OMA Blocks · Belohnung zum Monatsende (fest)
        </h2>
        {/* Fest seit dem neuen Belohnungssystem (lib/reward-rules.ts) — nicht mehr einstellbar */}
        <div className="glass rounded-card p-4 space-y-2 text-sm">
          <ul className="grid grid-cols-2 sm:grid-cols-5 gap-x-4 gap-y-1 text-xs text-fg/85">
            {blocksRewards.map((r, i) => (
              <li key={i}>Platz {i + 1}: {rewardLabel(r)}</li>
            ))}
          </ul>
          <p className="text-xs text-subtle">
            Dazu bekommt jeder mit mindestens einem gewerteten Spiel im Monat {BLOCKS_MONTH_PARTICIPATION_COINS} Münzen für die Teilnahme.
            Die Werte sind fest und gelten wie bei Events.
          </p>
        </div>
      </section>
      <section>
        <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-4">
          🎯 OMA Blocks · Monatsziele
        </h2>
        <BlocksGoalsPanel initial={blocksGoals} max={MAX_GOALS} />
      </section>
    </div>
  );
}
