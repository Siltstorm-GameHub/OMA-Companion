"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { buttonClasses } from "@/components/ui/button-styles";
import { Modal } from "@/components/ui/Modal";
import type { ContentSettings } from "@/lib/content/types";
import { contentApi, messageOf } from "./api";
import { input } from "./fields";

const RESULT: Record<string, { ok: boolean; text: string }> = {
  verbunden: { ok: true, text: "Instagram ist verbunden." }, abgebrochen: { ok: false, text: "Die Anmeldung wurde abgebrochen." },
  fehler: { ok: false, text: "Die Anmeldung hat nicht geklappt. Prüfe die Schritte der Einrichtung und versuche es noch einmal." },
};
const Code = ({ children }: { children: string }) => <code className="select-all break-all rounded bg-surface-2 px-1.5 py-0.5 text-fg">{children}</code>;

/** Zugangsdaten der Meta-App. Das Secret geht nur zum Server und wird nie wieder angezeigt. */
function AppForm({ appId }: { appId: string | null }) {
  const router = useRouter();
  const [id, setId] = useState(appId ?? "");
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try { await contentApi("/instagram", "PATCH", { appId: id, appSecret: secret }); setSecret(""); toast.success("Zugangsdaten gespeichert"); router.refresh(); }
    catch (err) { toast.error(messageOf(err)); }
    finally { setBusy(false); }
  }
  return (
    <form onSubmit={save} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
      <label className="block space-y-1.5"><span className="text-sm font-semibold text-fg">Instagram App ID</span>
        <input className={input} inputMode="numeric" autoComplete="off" value={id} maxLength={40} onChange={e => setId(e.target.value)} /></label>
      <label className="block space-y-1.5"><span className="text-sm font-semibold text-fg">Instagram App Secret</span>
        <input type="password" className={input} autoComplete="new-password" placeholder={appId ? "Gespeichert, zum Ändern neu eingeben" : ""} value={secret} maxLength={80} onChange={e => setSecret(e.target.value)} /></label>
      <Button type="submit" size="lg" loading={busy} disabled={!id.trim() || !secret.trim()}>Speichern</Button>
    </form>
  );
}

/** Verbindung zum Instagram-Konto der Community: Zugangsdaten der Meta-App, Anmeldung und Kontowechsel */
export default function InstagramCard({ account, appId, redirectUri, settings, result }: {
  account: { username: string; until: string; valid: boolean } | null;
  /** Kennung der hinterlegten Meta-App, null = noch keine */
  appId: string | null; redirectUri: string; settings: ContentSettings; result?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState<"trennen" | "wechsel" | null>(null);
  const [busy, setBusy] = useState(false);
  async function run(call: () => Promise<unknown>, done: string) {
    setBusy(true);
    try { await call(); toast.success(done); setOpen(null); router.refresh(); }
    catch (err) { toast.error(messageOf(err)); }
    finally { setBusy(false); }
  }
  const note = result ? RESULT[result] : undefined;
  const message = note && <p role="status" className={`text-sm font-semibold ${note.ok ? "text-success" : "text-danger"}`}>{note.text}</p>;
  const setup = (
    <details className="text-sm text-fg" open={!appId}>
      <summary className="min-h-9 cursor-pointer font-semibold">{appId ? "Zugangsdaten der Meta-App ändern" : "Einmalig einrichten"}</summary>
      <div className="mt-2 space-y-4">
        <ol className="list-decimal space-y-2 pl-5 text-muted">
          <li>Stell euer Instagram-Konto auf Business oder Creator um: Instagram-App → Einstellungen → Kontotyp.</li>
          <li>Leg auf developers.facebook.com eine App vom Typ Business an und füge das Produkt Instagram hinzu, Variante „API setup with Instagram login“.</li>
          <li>Füge dort euer Instagram-Konto hinzu.</li>
          <li>Trag unter „Business login settings“ diese Weiterleitungsadresse ein, genau so: <Code>{redirectUri}</Code></li>
          <li>Kopiere „Instagram App ID“ und „Instagram App Secret“ von derselben Seite hierher und speichere sie.</li>
          <li>Melde dich danach hier mit dem Konto an. Lass dabei alle Häkchen gesetzt.</li>
        </ol>
        <AppForm key={appId ?? "neu"} appId={appId} />
      </div>
    </details>
  );
  const dialogs = (
    <>
      <Modal open={open === "trennen"} onClose={() => setOpen(null)} title="Instagram trennen?" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-muted">Geplante Beiträge bleiben im Plan, die App postet sie aber nicht mehr selbst. Du bekommst stattdessen eine Erinnerung.</p>
          <div className="flex justify-end gap-2"><Button size="lg" variant="ghost" onClick={() => setOpen(null)}>Abbrechen</Button><Button size="lg" variant="danger" loading={busy} onClick={() => run(() => contentApi("/instagram", "DELETE"), "Instagram ist getrennt")}>Trennen</Button></div>
        </div>
      </Modal>
      <Modal open={open === "wechsel"} onClose={() => setOpen(null)} title="Anderes Konto verbinden" size="md">
        <div className="space-y-4">
          <ol className="list-decimal space-y-2 pl-5 text-sm text-muted">
            <li>Stell das neue Konto in der Instagram-App auf Business oder Creator um.</li>
            <li>Füge es auf developers.facebook.com in eurer Meta-App unter Instagram hinzu.</li>
            <li>Melde dich hier mit dem neuen Konto an. Lass dabei alle Häkchen gesetzt.</li>
          </ol>
          {account && <p className="text-sm text-fg">@{account.username} bleibt verbunden, bis die Anmeldung geklappt hat. Geplante Beiträge erscheinen danach auf dem neuen Konto.</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button size="lg" variant="ghost" onClick={() => setOpen(null)}>Abbrechen</Button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- leitet zu Instagram weiter, keine App-Seite */}
            <a href="/api/admin/content/instagram?wechsel=1" className={buttonClasses("primary", "lg")}>Neues Konto anmelden</a>
          </div>
        </div>
      </Modal>
    </>
  );

  // Verbunden: nur noch eine Zeile, der Rest klappt auf
  if (account?.valid) return (
    <section aria-label="Instagram" className="space-y-3 rounded-card border border-line bg-surface p-4">
      {message}
      {account.username.toLowerCase() !== settings.handle.toLowerCase() && (
        <div className="flex flex-wrap items-center gap-3 rounded-control bg-surface-2 p-3">
          <p className="min-w-0 flex-1 text-sm text-fg">Auf den Bildern steht @{settings.handle}, verbunden ist @{account.username}.</p>
          <Button size="lg" variant="secondary" loading={busy} onClick={() => run(() => contentApi("/settings", "PATCH", { ...settings, handle: account.username }), `Auf den Bildern steht jetzt @${account.username}`)}>Namen übernehmen</Button>
        </div>
      )}
      <details>
        <summary className="cursor-pointer text-sm font-semibold text-fg">Instagram: verbunden mit @{account.username}</summary>
        <div className="mt-3 space-y-4">
          <p className="text-sm text-muted">Freigegebene Beiträge gehen zum Termin von selbst raus. Der Zugang gilt bis {account.until} und verlängert sich automatisch.</p>
          <div className="flex flex-wrap gap-2">
            {appId && <Button size="lg" variant="secondary" onClick={() => setOpen("wechsel")}>Anderes Konto verbinden</Button>}
            <Button size="lg" variant="ghost" onClick={() => setOpen("trennen")}>Trennen</Button>
          </div>
          {setup}
        </div>
      </details>
      {dialogs}
    </section>
  );
  return (
    <section aria-labelledby="instagram" className="space-y-3 rounded-card border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1 basis-60">
          <h2 id="instagram" className="text-lg font-bold text-fg">Instagram</h2>
          <p className="text-sm text-muted">{account ? `Der Zugang zu @${account.username} ist abgelaufen. Melde das Konto neu an.` : `Noch nicht verbunden. ${appId ? "Die Zugangsdaten sind gespeichert, es fehlt nur noch die Anmeldung." : "Bis dahin bekommst du zum Termin eine Erinnerung und postest selbst."}`}</p>
        </div>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- leitet zu Instagram weiter, keine App-Seite */}
        {appId && <a href="/api/admin/content/instagram" className={buttonClasses("primary", "lg")}>Mit Instagram anmelden</a>}
        {account && appId && <Button size="lg" variant="secondary" onClick={() => setOpen("wechsel")}>Anderes Konto verbinden</Button>}
        {account && <Button size="lg" variant="ghost" onClick={() => setOpen("trennen")}>Trennen</Button>}
      </div>
      {message}
      {setup}
      {dialogs}
    </section>
  );
}
