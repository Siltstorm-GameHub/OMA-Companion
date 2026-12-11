import { Download } from "@/components/icons";

/** Admin: komplette Datenbank als Backup herunterladen (siehe /api/admin/export). */
export default function DatabaseExportButton() {
  return (
    <div className="glass card-shine rounded-2xl p-4 border border-sky-500/15">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center shrink-0 mt-0.5">
          <Download className="w-4 h-4 text-sky-400" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-white">Datenbank-Backup herunterladen</p>
          <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">
            Lädt alle Tabellen als komprimierte JSON-Datei herunter. Vor größeren Eingriffen (z.B. Rang-Punkte
            neu berechnen) ausführen und die Datei sicher aufbewahren — sie enthält persönliche Daten aller User.
            Anmelde-Sitzungen und OAuth-Tokens sind nicht enthalten. Kann je nach Datenmenge eine Weile dauern.
          </p>
          <a
            href="/api/admin/export"
            download
            className="mt-3 inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-sky-500/10 hover:bg-sky-500/15 text-sky-400 border border-sky-500/20 hover:border-sky-500/30 transition-colors font-medium max-lg:min-h-10"
          >
            <Download className="w-3.5 h-3.5" />
            Backup herunterladen
          </a>
        </div>
      </div>
    </div>
  );
}
