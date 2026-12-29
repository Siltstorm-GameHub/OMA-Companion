import { requireRole, hasMinRole } from "@/lib/roles";
import { listFeedbackInbox } from "@/lib/funktionen/feedback";
import AdminFeedbackClient from "./AdminFeedbackClient";

export const dynamic = "force-dynamic";

/** Team-Postfach für Feedback von /funktionen: alles Offene über alle Funktionen, mit denselben Team-Werkzeugen wie dort. */
export default async function AdminFeedbackPage({ searchParams }: { searchParams: Promise<{ alle?: string }> }) {
  const user = await requireRole("moderator");
  const all = (await searchParams).alle === "1";
  const items = await listFeedbackInbox(user, all ? "all" : "open");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-fg">Feedback</h1>
        <p className="text-sm text-muted mt-1">
          Probleme, Wünsche und Fragen von der Seite „Funktionen“. Status setzen, antworten oder ausblenden — Verfasser und alle mit
          „Ich auch“ bekommen Bescheid, wenn das Team antwortet oder einen neuen Status setzt. Schreibt ein Mitglied eine Antwort,
          steht die Meldung mit „Neue Antwort“ oben, bis ihr antwortet, den Status ändert oder „Gesehen“ drückt. Wird ein Problem mit einem Update behoben,
          trägt Claude Code die Nummer im Änderungsprotokoll ein und es steht nach dem Deploy automatisch auf „Behoben“.
        </p>
      </div>
      <AdminFeedbackClient items={items} all={all} isAdmin={hasMinRole(user.role, "admin")} />
    </div>
  );
}
