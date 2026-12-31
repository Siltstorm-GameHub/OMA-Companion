"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, History, Images, LayoutGrid, Megaphone, MessageSquare, Tag, Wand2 } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { InterviewsBlock, PhotoRequestsBlock } from "@/components/community-jobs/JournalistTools";
import { MarketingCampaignsBlock } from "@/components/community-jobs/MarketingTools";
import { AlbumsBlock, MediaLibraryBlock, PhotoRequestList } from "@/components/community-jobs/FotografTools";
import { stashCompose, type ComposeRequest } from "../compose";
import GameTipsPicker from "./GameTipsPicker";

type ToolKey = "promo" | "recap" | "interview" | "games" | "media";

const TOOLS: { label: string; text: string; icon: typeof Tag; open?: ToolKey; compose?: ComposeRequest }[] = [
  { label: "Event bewerben", text: "Einzeln oder als Kampagne", icon: Megaphone, open: "promo" },
  { label: "Rückblick", text: "Woche oder Monat", icon: History, open: "recap" },
  { label: "Interview", text: "Fragen an ein Mitglied", icon: MessageSquare, open: "interview" },
  { label: "Grafik gestalten", text: "Vorlagen im OMA-Look", icon: Wand2, compose: { kind: "post", tool: "studio" } },
  { label: "Collage", text: "Beliebteste Bilder des Monats", icon: LayoutGrid, compose: { kind: "post", tool: "photo", prefill: { collage: true } } },
  { label: "Spieletipp", text: "Angebote und Game Pass", icon: Tag, open: "games" },
  { label: "Mediathek", text: "Bilder, Alben, Bildwünsche", icon: Images, open: "media" },
  { label: "Anleitung", text: "Tipps zu einem Spiel", icon: BookOpen, compose: { kind: "guide" } },
];

const TITLES: Record<ToolKey, string> = {
  promo: "Event bewerben", recap: "Rückblick", interview: "Interviews", games: "Spieletipp", media: "Mediathek",
};

/** Alle Werkzeuge fürs Community-Board als Kacheln: öffnen sich im Fenster oder direkt im Verfassen-Feld. */
export default function OfficeTools() {
  const [tool, setTool] = useState<ToolKey | null>(null);
  const router = useRouter();
  function compose(req: ComposeRequest) {
    stashCompose(req);
    router.push("/community-board?neu=1");
  }

  return (
    <section aria-label="Werkzeuge">
      <SectionHeader title="Werkzeuge" />
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {TOOLS.map(t => (
          <button key={t.label} type="button" onClick={() => (t.open ? setTool(t.open) : t.compose && compose(t.compose))}
            className="flex min-w-0 flex-col items-start rounded-card border border-line bg-surface p-3.5 text-left shadow-card transition-colors hover:border-line-strong hover:bg-surface-2">
            <t.icon className="size-5 text-primary-fg" aria-hidden />
            <span className="mt-2.5 text-sm font-bold text-fg">{t.label}</span>
            <span className="mt-0.5 text-xs text-muted">{t.text}</span>
          </button>
        ))}
      </div>

      <Modal open={!!tool} onClose={() => setTool(null)} title={tool ? TITLES[tool] : undefined} size={tool === "media" || tool === "games" ? "lg" : "md"}>
        {tool === "promo" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="min-w-0 flex-1 text-sm text-muted">Wähl im Beitrag ein Event, die Vorlage füllt Datum, Spiel und Anmeldung ein.</p>
              <Button onClick={() => compose({ kind: "post", tool: "event" })}>Beitrag schreiben</Button>
            </div>
            <MarketingCampaignsBlock onCompose={(eventId, prefill) => compose({ kind: "post", eventId, prefill })} />
          </div>
        )}
        {tool === "recap" && (
          <div className="space-y-4">
            <p className="text-sm text-muted">Die Vorlage füllt sich aus dem, was in der Community los war. Du kannst alles noch ändern.</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button variant="secondary" size="lg" onClick={() => compose({ kind: "post", prefill: { recap: "week" } })}>Wochenrückblick</Button>
              <Button variant="secondary" size="lg" onClick={() => compose({ kind: "post", prefill: { recap: "month" } })}>Monatsrückblick</Button>
            </div>
          </div>
        )}
        {tool === "interview" && <InterviewsBlock />}
        {tool === "games" && <GameTipsPicker onPick={prefill => compose({ kind: "post", prefill })} />}
        {tool === "media" && (
          <div className="space-y-6">
            <MediaLibraryBlock />
            <AlbumsBlock />
            <PhotoRequestList onFulfill={r => compose({ kind: "post", eventId: r.eventId ?? undefined, tool: "photo", prefill: { photoRequestId: r.id, title: r.description } })} />
            <PhotoRequestsBlock />
          </div>
        )}
      </Modal>
    </section>
  );
}
