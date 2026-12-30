"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { buttonClasses } from "@/components/ui/button-styles";
import { Modal } from "@/components/ui/Modal";
import { contentApi, messageOf } from "./api";

const RESULT: Record<string, { ok: boolean; text: string }> = {
  verbunden: { ok: true, text: "Instagram ist verbunden." }, abgebrochen: { ok: false, text: "Die Anmeldung wurde abgebrochen." },
  fehler: { ok: false, text: "Die Anmeldung hat nicht geklappt. Prüfe die Schritte unten und versuche es noch einmal." },
};

/** Verbindung zum Instagram-Konto der Community, mit Anleitung für die Einrichtung */
export default function InstagramCard({ account, ready, redirectUri, result }: {
  account: { username: string; until: string; valid: boolean } | null;
  /** Zugangsdaten der Meta-App sind hinterlegt */
  ready: boolean; redirectUri: string; result?: string;
}) {
  const router = useRouter();
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  async function disconnect() {
    setBusy(true);
    try { await contentApi("/instagram", "DELETE"); toast.success("Instagram ist getrennt"); setAsk(false); router.refresh(); }
    catch (err) { toast.error(messageOf(err)); }
    finally { setBusy(false); }
  }
  const note = result ? RESULT[result] : undefined;
  const dialog = (
    <Modal open={ask} onClose={() => setAsk(false)} title="Instagram trennen?" size="sm">
      <div className="space-y-4">
        <p className="text-sm text-muted">Geplante Beiträge bleiben im Plan, die App postet sie aber nicht mehr selbst. Du bekommst stattdessen eine Erinnerung.</p>
        <div className="flex justify-end gap-2"><Button size="lg" variant="ghost" onClick={() => setAsk(false)}>Abbrechen</Button><Button size="lg" variant="danger" loading={busy} onClick={disconnect}>Trennen</Button></div>
      </div>
    </Modal>
  );
  const message = note && <p role="status" className={`text-sm font-semibold ${note.ok ? "text-success" : "text-danger"}`}>{note.text}</p>;
  // Verbunden: nur noch eine Zeile, der Rest klappt auf
  if (account?.valid) return (
    <section aria-label="Instagram" className="space-y-2 rounded-card border border-line bg-surface p-4">
      {message}
      <details>
        <summary className="cursor-pointer text-sm font-semibold text-fg">Instagram: verbunden mit @{account.username}</summary>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <p className="min-w-0 flex-1 text-sm text-muted">Freigegebene Beiträge gehen zum Termin von selbst raus. Der Zugang gilt bis {account.until} und verlängert sich automatisch.</p>
          <Button size="lg" variant="ghost" onClick={() => setAsk(true)}>Trennen</Button>
        </div>
      </details>
      {dialog}
    </section>
  );
  return (
    <section aria-labelledby="instagram" className="space-y-3 rounded-card border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 id="instagram" className="text-lg font-bold text-fg">Instagram</h2>
          <p className="text-sm text-muted">{account ? `Der Zugang zu @${account.username} ist abgelaufen. Melde das Konto neu an.` : "Noch nicht verbunden. Bis dahin bekommst du zum Termin eine Erinnerung und postest selbst."}</p>
        </div>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- leitet zu Instagram weiter, keine App-Seite */}
        {ready && <a href="/api/admin/content/instagram" className={buttonClasses("primary", "lg")}>Mit Instagram anmelden</a>}
        {account && <Button size="lg" variant="ghost" onClick={() => setAsk(true)}>Trennen</Button>}
      </div>
      {message}
      <details className="text-sm text-fg">
          <summary className="min-h-9 cursor-pointer font-semibold">So richtest du es ein</summary>
          <ol className="mt-2 list-decimal space-y-2 pl-5 text-muted">
            <li>Stell euer Instagram-Konto auf Business oder Creator um: Instagram-App → Einstellungen → Kontotyp.</li>
            <li>Leg auf developers.facebook.com eine App vom Typ Business an und füge das Produkt Instagram hinzu, Variante „API setup with Instagram login“.</li>
            <li>Füge dort euer Instagram-Konto hinzu.</li>
            <li>Trag unter „Business login settings“ diese Weiterleitungsadresse ein, genau so: <code className="select-all break-all rounded bg-surface-2 px-1.5 py-0.5 text-fg">{redirectUri}</code></li>
            <li>Kopiere „Instagram App ID“ und „Instagram App Secret“ von derselben Seite nach Vercel, als <code>INSTAGRAM_APP_ID</code> und <code>INSTAGRAM_APP_SECRET</code>. Danach einmal neu deployen.</li>
            <li>Komm hierher zurück und melde dich mit dem Konto an. Lass dabei alle Häkchen gesetzt.</li>
          </ol>
      </details>
      {dialog}
    </section>
  );
}
