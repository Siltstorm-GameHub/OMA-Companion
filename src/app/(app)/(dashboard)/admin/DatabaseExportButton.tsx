import { Download } from "@/components/icons";

/** Admin: komplette Datenbank als Backup herunterladen (siehe /api/admin/export). */
export default function DatabaseExportButton() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-xs text-subtle">
      <a href="/api/admin/export" download className="inline-flex min-h-10 items-center gap-1.5 font-semibold text-muted hover:text-fg">
        <Download className="size-3.5" /> Datenbank-Backup herunterladen
      </a>
      <span>Enthält persönliche Daten aller Mitglieder, bitte sicher aufbewahren. Kann eine Weile dauern.</span>
    </div>
  );
}
