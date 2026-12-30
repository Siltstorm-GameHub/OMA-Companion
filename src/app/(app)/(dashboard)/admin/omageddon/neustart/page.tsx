import OmageddonReset from "@/components/omageddon/OmageddonReset";
import { getResetCounts, getResetMark } from "@/lib/omageddon/reset";
import { requireRole } from "@/lib/roles";
import { formatBerlinDateTime } from "@/lib/time";

export const dynamic = "force-dynamic";

/** Setzt OMAgeddon für alle Mitglieder auf Anfang */
export default async function AdminOmageddonResetPage() {
  await requireRole("admin");
  const [counts, last] = await Promise.all([getResetCounts(), getResetMark()]);
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted">Danach beginnen alle Mitglieder von vorn: mit der Altmeisterin, in „Old Masters Origins“ auf Stufe 1.{last && ` Zuletzt neu gestartet: ${formatBerlinDateTime(new Date(last))}.`}</p>
      <OmageddonReset counts={counts} />
    </div>
  );
}
