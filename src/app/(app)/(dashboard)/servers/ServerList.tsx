"use client";
import ServerCard from "./ServerCard";
import { ServerTeamBar, type ManagedServer } from "./ServerTeamTools";

type Server = Parameters<typeof ServerCard>[0]["server"];

// Reihenfolge kommt vom Server: online-Server zuerst, offline-Server danach (siehe getVisibleServers).
/** `managed` nur für Serverwarte und Admins: Verwaltungsdaten je Server, blendet die Team-Werkzeuge in der Karte ein. */
export default function ServerList({ servers, managed }: { servers: Server[]; managed?: ManagedServer[] }) {
  return (
    <div className="grid items-start gap-3 md:grid-cols-2 lg:gap-4">
      {servers.map((server) => {
        const m = managed?.find((x) => x.id === server.id);
        return <ServerCard key={server.id} server={server}>{m && <ServerTeamBar server={m} />}</ServerCard>;
      })}
    </div>
  );
}
