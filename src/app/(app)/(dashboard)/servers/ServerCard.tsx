"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { buttonClasses } from "@/components/ui/button-styles";
import GameCover from "@/components/GameCover";
import ApplyButton from "./ApplyButton";
import ServerCredentials from "./ServerCredentials";

type Light = "green" | "yellow" | "red";
const LIGHT: Record<Light, string> = { green: "bg-[#60a5fa]", yellow: "bg-warning", red: "bg-danger" };

type Server = {
  id: string;
  name: string;
  game: string;
  description: string | null;
  joinInstructions: string | null;
  maxSlots: number;
  occupied: number;
  available: number;
  light: Light;
  myStatus: string;
  waitlistPosition?: number;
  openAccess: boolean;
  online: boolean;
  host?: string;
  port?: string | null;
  password?: string | null;
};

export default function ServerCard({ server, children }: { server: Server; /** Werkzeuge fürs Team */ children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { online, occupied, maxSlots, available } = server;
  const approved = server.myStatus === "approved" && !!server.host;
  const used = maxSlots > 0 ? Math.min(100, (occupied / maxSlots) * 100) : 0;

  return (
    <article className="overflow-hidden rounded-card border border-line bg-surface shadow-card">
      <div className="relative">
        <GameCover game={server.game} className={`h-32 w-full ${online ? "" : "opacity-50 grayscale"}`} rounded="rounded-none" fallbackVariant="plain" />
        <div className="absolute inset-0 bg-[linear-gradient(#0000_20%,#0a0a10e6)]" />
        <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/65 px-2.5 py-1 text-xs font-bold text-white">
          <span aria-hidden className={`size-2 rounded-full ${online ? "bg-success" : "bg-zinc-400"}`} />{online ? "Online" : "Offline"}
        </span>
        <div className="absolute inset-x-4 bottom-3">
          <h2 className="truncate font-display text-lg font-extrabold leading-tight text-white">{server.name}</h2>
          <Link href={`/spiele/finde?name=${encodeURIComponent(server.game)}`} className="block w-fit max-w-full truncate text-sm text-white/85 hover:underline" title="In der Spieleliste ansehen">{server.game}</Link>
        </div>
      </div>

      <div className="space-y-3 p-4">
        {server.description && <p className="text-sm text-muted">{server.description}</p>}
        {!server.openAccess && (
          <div className="flex items-center gap-3">
            <div aria-hidden className="h-2 flex-1 overflow-hidden rounded-full bg-surface-3"><div className={`h-full rounded-full ${online ? LIGHT[server.light] : "bg-zinc-500"}`} style={{ width: `${used}%` }} /></div>
            <span className="shrink-0 text-xs font-bold tabular-nums text-fg">{available > 0 ? `${available} von ${maxSlots} Plätzen frei` : `Alle ${maxSlots} Plätze belegt`}</span>
          </div>
        )}

        {approved ? (
          <>
            <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className={buttonClasses("primary", "md", "min-h-11! w-full")}>
              {open ? "Zugangsdaten ausblenden" : online ? "Beitreten" : "Zugangsdaten anzeigen"}
            </button>
            {open && <ServerCredentials serverId={server.id} joinInstructions={server.joinInstructions} host={server.host} port={server.port} password={server.password} />}
          </>
        ) : (
          <ApplyButton serverId={server.id} status={server.myStatus} isFull={available <= 0} waitlistPosition={server.waitlistPosition} />
        )}
        {children}
      </div>
    </article>
  );
}
