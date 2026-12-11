import { requireRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import SquadsListClient from "./SquadsListClient";

// Nur Moderatoren/Admins (blanket-gated über admin/layout.tsx) — Captains verwalten ihr Roster
// stattdessen direkt auf der öffentlichen Team-Seite (/teams/[id]), nicht hier im Admin-Bereich.
export default async function AdminSquadsPage() {
  const user = await requireRole("moderator");

  const squads = await prisma.squad.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { memberships: true } } },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-fg">Teams</h1>
        <p className="text-sm text-gray-400 mt-1">
          Mitglieder gründen und verwalten Teams selbst unter /teams (höchstens 5 Teams je Mitglied).
          Hier: Moderation, Cover, Sichtbarkeit und Rollen.
        </p>
      </div>
      <SquadsListClient squads={squads} isAdmin={user.role === "admin"} />
    </div>
  );
}
