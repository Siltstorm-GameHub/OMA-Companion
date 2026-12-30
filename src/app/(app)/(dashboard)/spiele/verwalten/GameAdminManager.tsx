"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Download, RefreshCw, Search, Tag } from "@/components/icons";
import type { AdminGame } from "./admin-game";
import GameTeamCard, { call } from "./GameTeamCard";

type View = "PENDING" | "APPROVED" | "HIDDEN" | "ALL";
const VIEW_LABELS: Record<View, string> = { PENDING: "Wartet", APPROVED: "Freigeschaltet", HIDDEN: "Ausgeblendet", ALL: "Alle" };

export default function GameAdminManager({ games, initialEditId }: { games: AdminGame[]; initialEditId: string | null }) {
  const router = useRouter();
  const pendingCount = games.filter(g => g.status === "PENDING").length;
  const [view, setView] = useState<View>(initialEditId ? "ALL" : pendingCount > 0 ? "PENDING" : "ALL");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [enrichProgress, setEnrichProgress] = useState<string | null>(null);

  const notEnriched = games.filter(g => !g.enriched && g.status !== "HIDDEN").length;
  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return games.filter(g => (view === "ALL" || g.status === view) && (!needle || g.name.toLowerCase().includes(needle)));
  }, [games, view, q]);

  async function importCommunity() {
    setBusy("import");
    try {
      const { created } = await call("/api/admin/games/import", { method: "POST" });
      toast.success(created > 0 ? `${created} Spiele übernommen — jetzt Steam-Daten nachladen` : "Keine neuen Spiele gefunden");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Import fehlgeschlagen");
    } finally {
      setBusy(null);
    }
  }

  async function syncStores() {
    setBusy("stores");
    try {
      const r = await call("/api/admin/games/sync-stores", { method: "POST" }) as {
        prices: { checked?: number; newSales?: number; error?: string };
        gamePass: { matched?: number; changed?: number; error?: string };
      };
      const parts = [
        r.prices.error ? "Steam-Preise: nicht erreichbar" : `${r.prices.checked} Preise geprüft, ${r.prices.newSales} neue Angebote`,
        r.gamePass.error ? "Game Pass: nicht erreichbar" : `${r.gamePass.matched} Spiele im Game Pass`,
      ];
      if (r.prices.error && r.gamePass.error) toast.error(parts.join(" · "));
      else toast.success(parts.join(" · "));
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Abgleich fehlgeschlagen");
    } finally {
      setBusy(null);
    }
  }

  async function enrichAll() {
    setBusy("enrich");
    let done = 0;
    try {
      // In Durchgängen à 8 Spielen, bis nichts mehr offen ist (oder nur noch Steam-Fehler übrig sind)
      for (;;) {
        const r = await call("/api/admin/games/enrich", { method: "POST" }) as { processed: number; enriched: number; error: number; remaining: number };
        done += r.enriched;
        setEnrichProgress(`${done} ergänzt · ${r.remaining} offen`);
        if (r.remaining === 0 || r.processed === 0 || r.error === r.processed) {
          if (r.error > 0 && r.error === r.processed) toast.error("Steam/IGDB antworten gerade nicht — später nochmal versuchen.");
          break;
        }
      }
      toast.success(`Abgleich fertig: ${done} Spiele ergänzt`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Abgleich fehlgeschlagen");
    } finally {
      setBusy(null);
      setEnrichProgress(null);
      router.refresh();
    }
  }

  return (
    <div className="space-y-4">
      {/* Werkzeuge */}
      <div className="surface rounded-2xl p-4 flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={importCommunity} loading={busy === "import"} icon={<Download className="w-4 h-4" />}>
          Aus Events & Profilen übernehmen
        </Button>
        <Button variant="outline" onClick={enrichAll} loading={busy === "enrich"} disabled={notEnriched === 0} icon={<RefreshCw className="w-4 h-4" />}>
          Steam/IGDB-Daten nachladen{notEnriched > 0 ? ` (${notEnriched} offen)` : ""}
        </Button>
        <Button variant="outline" onClick={syncStores} loading={busy === "stores"} icon={<Tag className="w-4 h-4" />}>
          Preise & Game Pass abgleichen
        </Button>
        {enrichProgress && <span className="text-xs text-muted">{enrichProgress}</span>}
        <p className="basis-full text-xs text-subtle">
          Übernehmen sammelt alle Spiele, die schon in Events, Liga-Spieltagen, Gameservern, Lieblingsspielen und Spiele-Ideen stehen.
          Danach ergänzt der Abgleich mit Steam und IGDB Cover, Beschreibung, Konsolen und Spieleranzahl (nur bei eindeutigem Namens-Treffer).
        </p>
      </div>

      {/* Filter */}
      <div className="flex flex-wrap items-center gap-2">
        {(Object.keys(VIEW_LABELS) as View[]).map(v => (
          <button key={v} type="button" onClick={() => setView(v)} aria-pressed={view === v}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${view === v ? "bg-primary-soft border-primary/40 text-primary-fg" : "border-line text-muted hover:text-fg"}`}>
            {VIEW_LABELS[v]}{v === "PENDING" && pendingCount > 0 ? ` (${pendingCount})` : ""}
          </button>
        ))}
        <div className="relative ml-auto">
          <Search className="w-3.5 h-3.5 text-subtle absolute left-2 top-1/2 -translate-y-1/2" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Suchen …" aria-label="Spiel suchen"
            className="w-48 bg-surface-2 border border-line rounded-control pl-7 pr-2 py-1.5 text-xs text-fg placeholder:text-subtle focus:outline-none focus:border-primary" />
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="text-sm text-subtle py-8 text-center">{view === "PENDING" ? "Keine offenen Vorschläge." : "Keine Spiele."}</p>
      ) : (
        <div className="space-y-2">
          {visible.map(g => (
            <GameTeamCard key={g.id} game={g} targets={games} initialEditing={g.id === initialEditId} />
          ))}
        </div>
      )}
    </div>
  );
}
