import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL } from "@/lib/legal";
import { LegalPage, LegalValue } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Nutzungsbedingungen · OMA Companion" };

// Bewusst kurz gehalten: privates, kostenloses Community-Projekt. Der Abschnitt zu YouTube ist von den
// YouTube API Services Terms gefordert (Nutzer müssen den YouTube-Nutzungsbedingungen zustimmen).
export default function NutzungsbedingungenPage() {
  return (
    <LegalPage title="Nutzungsbedingungen">
      <p className="text-xs text-gray-500">Stand: {LEGAL.privacyUpdated}</p>

      <h2>1. Geltungsbereich</h2>
      <p>
        Diese Bedingungen gelten für die OMA Companion App (oma-app.de) und die Desktop-App „OMA Hub Studio“ der
        Community „Old Masters Ally“. Anbieter ist <LegalValue value={LEGAL.operatorName} /> (siehe{" "}
        <Link href="/impressum">Impressum</Link>).
      </p>

      <h2>2. Wer mitmachen kann</h2>
      <p>
        Beide Apps sind ein privates, kostenloses und nicht-kommerzielles Angebot für Mitglieder des
        Community-Discord-Servers. Ein Anspruch auf Nutzung oder auf bestimmte Funktionen besteht nicht.
      </p>

      <h2>3. Verhalten</h2>
      <ul>
        <li>Geh respektvoll mit anderen um; es gelten zusätzlich die Regeln des Discord-Servers.</li>
        <li>
          Lade nur Inhalte hoch, an denen du die Rechte hast, und nichts Rechtswidriges, Beleidigendes oder
          Jugendgefährdendes.
        </li>
        <li>Manipuliere keine Ergebnisse, Punkte oder Ranglisten und greife die Technik nicht an.</li>
      </ul>
      <p>Bei Verstößen können Inhalte entfernt und Konten gesperrt werden.</p>

      <h2>4. Deine Inhalte</h2>
      <p>
        Inhalte, die du einstellst (z. B. Beiträge, Fotos, Clips, Ergebnis-Screenshots), bleiben deine. Du erlaubst
        uns, sie innerhalb der App für die Community anzuzeigen, solange sie dort veröffentlicht sind.
        Auf unseren öffentlichen Kanälen verwenden wir deinen Namen, dein Profilbild und deine Clips nur, wenn du dem in
        deinem Profil zugestimmt hast (siehe{" "}
        <Link href="/datenschutz#offizielle-kanaele">Datenschutzerklärung</Link>).
      </p>

      <h2 id="youtube">5. OMA Hub Studio und YouTube</h2>
      <p>
        OMA Hub Studio kann fertige Videos über die YouTube API Services auf deinen eigenen YouTube-Kanal hochladen.
        Mit der Nutzung dieser Funktion stimmst du den{" "}
        <a href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">Nutzungsbedingungen von YouTube</a>{" "}
        zu; es gilt außerdem die{" "}
        <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">Datenschutzerklärung von Google</a>.
        Für hochgeladene Videos bist du selbst verantwortlich, insbesondere für Musik- und Spielrechte. Wie die App
        mit deinen YouTube-Daten umgeht, steht in unserer{" "}
        <Link href="/datenschutz#youtube">Datenschutzerklärung</Link>.
      </p>
      <p>
        Aufnahmen speichert OMA Hub Studio nur auf deinem PC. Für ausreichend Speicherplatz und Sicherungen deiner
        Aufnahmen bist du selbst verantwortlich.
      </p>

      <h2>6. Verfügbarkeit und Haftung</h2>
      <p>
        Wir bemühen uns um einen zuverlässigen Betrieb, können ihn aber nicht garantieren. Funktionen können sich
        ändern oder eingestellt werden. Wir haften unbeschränkt bei Vorsatz und grober Fahrlässigkeit sowie bei
        Verletzung von Leben, Körper oder Gesundheit; im Übrigen ist die Haftung – soweit gesetzlich zulässig –
        ausgeschlossen, da das Angebot unentgeltlich ist.
      </p>

      <h2>7. Kündigung und Änderungen</h2>
      <p>
        Du kannst dein Konto jederzeit im Profil löschen und OMA Hub Studio jederzeit deinstallieren. Ändern sich
        diese Bedingungen wesentlich, weisen wir in der App darauf hin. Fragen an{" "}
        <LegalValue value={LEGAL.email} />.
      </p>
    </LegalPage>
  );
}
