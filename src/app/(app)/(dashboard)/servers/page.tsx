import { getSessionUser } from "@/lib/roles";
import { hasRight } from "@/lib/extra-rights";
import { AreaHeader, Stat } from "@/components/games/look";
import { Check, Server, Users } from "@/components/icons";
import { getServersWithAdminCounts, getVisibleServers } from "@/lib/gameservers";
import { getServerCandidates } from "@/lib/games/server-candidates-server";
import ServerList from "./ServerList";
import { NewServer } from "./ServerTeamTools";
import ServerCandidates from "./ServerCandidates";
import { EmptyState } from "@/components/EmptyState";
import GamesSectionTabs from "@/components/games/GamesSectionTabs";

export default async function ServersPage() {
  const me = await getSessionUser();
  const userId = me?.id;
  const canManage = !!me && hasRight(me, "servers");
  const [servers, candidates, managed] = await Promise.all([
    getVisibleServers(userId), getServerCandidates(userId),
    // Serverwarte und Admins verwalten Server und Bewerbungen direkt hier. Enthält Zugangsdaten — nie an Mitglieder geben.
    canManage ? getServersWithAdminCounts() : undefined,
  ]);

  const online = servers.filter((s) => s.online).length;
  // Offene Server haben keine begrenzten Plätze und zählen hier nicht mit
  const limited = servers.filter((s) => s.online && !s.openAccess), free = limited.reduce((n, s) => n + Math.max(0, s.available), 0);

  return (
    <div className="mx-auto w-full min-w-0 max-w-5xl space-y-4 px-5 pb-5 pt-0 animate-fade-in sm:p-6">
      <GamesSectionTabs active="gameserver" />
      <AreaHeader area="server" art={<Server className="size-12 text-white/40 sm:size-16" />}
        stats={servers.length > 0 && <><Stat icon={Check}>{online === 0 ? "Alle offline" : `${online} online`}</Stat>{limited.length > 0 && <Stat icon={Users}>{free} {free === 1 ? "Platz" : "Plätze"} frei</Stat>}</>}>
        <p className="mt-3 max-w-xl text-sm text-white/85">Frag einen Zugang an. Sobald das Team zustimmt, findest du hier dauerhaft Adresse und Passwort.</p>
      </AreaHeader>

      {canManage && <NewServer />}

      {servers.length === 0 ? (
        <EmptyState
          type="gameserver"
          title="Noch keine Gameserver verfügbar"
          description="Sobald das Team einen Community-Server einrichtet, taucht er hier auf."
        />
      ) : (
        <ServerList servers={servers} managed={managed} />
      )}

      <ServerCandidates candidates={candidates} canInterest={!!userId} />
    </div>
  );
}
