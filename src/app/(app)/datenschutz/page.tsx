import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL } from "@/lib/legal";
import { LegalPage, LegalValue } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Datenschutz · OMA Companion" };

// Inhaltlich am tatsächlichen Datenfluss der App ausgerichtet (Stand siehe LEGAL.privacyUpdated).
// Kommt ein neuer Drittdienst oder eine neue Datenart dazu, bitte hier ergänzen.
export default function DatenschutzPage() {
  return (
    <LegalPage title="Datenschutzerklärung">
      <p className="text-xs text-gray-500">Stand: {LEGAL.privacyUpdated}</p>

      <h2>1. Verantwortlicher</h2>
      <p>
        <LegalValue value={LEGAL.operatorName} />, <LegalValue value={LEGAL.street} />,{" "}
        <LegalValue value={LEGAL.city} /><br />
        E-Mail: <LegalValue value={LEGAL.email} />
      </p>

      <h2>2. Worum es geht</h2>
      <p>
        Die OMA Companion App begleitet die Discord-Community „Old Masters Ally“: Events und Turniere,
        Punkte und Ranglisten, Profile, Mini-Games und Community-Aufgaben. Die Nutzung setzt einen
        Discord-Account und die Mitgliedschaft im Community-Server voraus. Wir nutzen keine Werbung und
        kein Tracking bzw. keine Analyse-Dienste.
      </p>

      <h2>3. Welche Daten wir verarbeiten</h2>

      <h3>Anmeldung über Discord</h3>
      <p>
        Beim Login erhalten wir von Discord deine Discord-ID, deinen Benutzernamen, dein Profilbild und deine
        E-Mail-Adresse. Die Liste deiner Server wird nur abgefragt, um die Mitgliedschaft im Community-Server
        zu prüfen, und nicht gespeichert. Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO (Bereitstellung der App).
      </p>

      <h3>Aktivität auf dem Discord-Server</h3>
      <p>
        Ein Bot erfasst für das Punktesystem, Quests und die Community-Karten, <em>dass</em> du aktiv bist:
        Anzahl deiner Nachrichten (nicht deren Inhalt), Minuten in Sprachkanälen, Reaktionen, Einladungen,
        Interesse an Discord-Events sowie Server-Nickname und Rollen. Rechtsgrundlage: Art. 6 Abs. 1 lit. b
        bzw. lit. f DSGVO (berechtigtes Interesse am Betrieb des Community-Punktesystems).
      </p>

      <h3>Nutzung der App</h3>
      <ul>
        <li>Event- und Turnieranmeldungen, Ergebnisse, Platzierungen, Tipps und Abstimmungen</li>
        <li>Punkte- und Münz-Buchungen, Quest-Fortschritt, Spielstände (Battle Cards, OMA Quest, OMAgeddon)</li>
        <li>
          Screenshots als Ergebnis-Nachweis — werden 7 Tage nach Abschluss der Turnierphase, spätestens nach
          14 Tagen, automatisch gelöscht
        </li>
        <li>Beiträge, Kommentare, Ideen, Berichte, Fotos und Clips, die du selbst einstellst</li>
        <li>
          Freiwillige Rückmeldungen zu OMAgeddon, zusammen mit Figur, Waffe und Ergebnis des Laufs
          (nur für Admins sichtbar)
        </li>
        <li>Zeitpunkt deiner letzten Aktivität (für den Online-Status)</li>
        <li>Spenden in den Community-Pool (Betrag und Monat; nur für Admins und den Kassenwart sichtbar)</li>
      </ul>

      <h3>Freiwillige Profilangaben</h3>
      <p>
        Geburtstag (nur Tag und Monat werden genutzt), Kurzbeschreibung, Profil-Banner, Lieblingsspiele und
        Twitch-Name. Diese Angaben sind freiwillig und jederzeit im Profil änderbar. Rechtsgrundlage:
        Art. 6 Abs. 1 lit. a DSGVO (Einwilligung).
      </p>

      <h3>Push-Benachrichtigungen</h3>
      <p>
        Wenn du Push aktivierst, speichern wir die von deinem Browser erzeugte Push-Adresse. Zugestellt werden
        die Nachrichten über den Push-Dienst deines Browsers (z. B. Google, Mozilla, Apple). Du kannst Push
        jederzeit im Profil oder im Browser abschalten.
      </p>

      <h3>Stream-Overlay</h3>
      <p>
        Für Streamer gibt es OBS-Overlays, die über einen geheimen Link ohne Login abrufbar sind. Sie zeigen
        Event-Stände und Profil-Infos (Name, Bild, Punkte) so, wie sie auch in der App sichtbar sind.
      </p>

      <h3>Teilbare Bildkarten</h3>
      <p>
        Über „Teilen“ kannst du Bilder zu Events, Ergebnissen, Eventreihen, Wanderpokalen, deinem Profil oder
        deinem Jahresrückblick erstellen und selbst in sozialen Netzwerken veröffentlichen. Auf Karten, die
        andere teilen, können dein Anzeigename und dein Profilbild erscheinen (z. B. auf dem Podium). Das kannst
        du in deinem Profil unter Einstellungen → Teilen abschalten; dann erscheinst du dort als „Mitglied“.
        Dein Jahresrückblick lässt sich nur von dir selbst als Karte erstellen. Wir zählen, wie oft geteilt wird
        und wie viele Besuche über geteilte Links kommen (Art der Karte, Zeitpunkt, bei Login die Konto-ID).
        Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (Community-Angebot, Reichweite).
      </p>

      <h3 id="offizielle-kanaele">Offizielle Community-Kanäle</h3>
      <p>
        Wir stellen die Community auf der öffentlichen Seite „Wer wir sind“ und auf unseren Kanälen bei Instagram, TikTok,
        YouTube und Twitch vor. Dein Anzeigename, dein Profilbild und deine Clips erscheinen dort nur, wenn du das in
        deinem Profil unter Einstellungen → Teilen erlaubt hast. Wir speichern den Zeitpunkt deiner Zustimmung.
        Zusammengefasste Zahlen ohne Personenbezug (z. B. Anzahl der Events) zeigen wir auch ohne Zustimmung.
        Rechtsgrundlage: Art. 6 Abs. 1 lit. a DSGVO (Einwilligung). Du kannst sie jederzeit am selben Ort für die Zukunft
        widerrufen. In der App kommst du dann nicht mehr vor. Bereits hochgeladene Beiträge entfernen wir, wenn du uns
        darauf hinweist. Für die Plattformen selbst gelten deren Datenschutzhinweise.
      </p>

      <h3 id="studio">Desktop-App „OMA Hub Studio“</h3>
      <p>
        OMA Hub Studio ist eine Windows-App für Mitglieder zum Aufnehmen von Clips und ganzen Folgen.
        Aufnahmen, Kamera- und Mikrofonbilder bzw. -ton werden <strong>nur lokal auf deinem PC</strong> verarbeitet
        und gespeichert; wir erhalten sie nicht. Verbindest du die App mit deinem OMA-Konto, ruft sie über diese
        Webseite deine Events, Matches, Hintergrundbilder und Community-Infos ab und kann von dir gemeldete
        Ergebnisse samt Screenshot übermitteln (wie unter „Nutzung der App“ beschrieben).
      </p>
      <p>
        <strong>Twitch-Stream-Schlüssel:</strong> Klickst du in der App auf „Von Twitch holen“, bestätigst du bei Twitch,
        dass wir deinen Stream-Schlüssel lesen dürfen. Unser Server ruft ihn dann nur auf Anforderung deiner App ab und
        reicht ihn direkt an sie weiter; den Schlüssel selbst speichern wir nicht. Das Zugangs-Token für deinen
        Twitch-Kanal speichern wir verschlüsselt, bis du die Twitch-Anmeldung im Profil trennst. Rechtsgrundlage:
        Art. 6 Abs. 1 lit. a DSGVO (Einwilligung); du kannst sie jederzeit durch Trennen im Profil oder bei Twitch
        widerrufen.
      </p>
      <p>
        <strong>Ergebniserkennung:</strong> Auf Wunsch liest die App Spielstand oder Werte (z. B. Kills, Platzierung)
        aus deinem Screenshot — mit der in Windows eingebauten Texterkennung, <strong>lokal auf deinem PC</strong>, ohne
        KI und ohne dass das Bild dafür an uns oder Dritte geht. Zur Meldung speichern wir nur, ob die Werte erkannt
        und danach von dir geändert wurden (als Hinweis für die Ergebnis-Prüfung). Trägst du deinen <strong>Namen im
        Spiel</strong> ein, speichern wir ihn je Spiel in deinem Konto; Teilnehmer und Verwalter von Events, an denen du
        teilnimmst, sehen ihn in der App, damit beim Einlesen eines Scoreboards deine Zeile dir zugeordnet wird. Zeilen
        anderer Spieler, die nicht Teilnehmer des Matches sind, verwirft die App. Du kannst den Namen jederzeit in der App
        ändern oder löschen. Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO (Durchführung der Turniere).
      </p>

      <h3 id="youtube">YouTube-Upload in OMA Hub Studio</h3>
      <p>
        Freiwillig kannst du dich in OMA Hub Studio mit deinem YouTube-Konto anmelden, um fertige Videos direkt
        hochzuladen. Die App nutzt dafür die <strong>YouTube API Services</strong> von Google. Die Anmeldung läuft im
        Browser direkt bei Google; die App erhält dein Passwort nie.
      </p>
      <ul>
        <li>
          <strong>Welche Daten:</strong> Mit deiner Zustimmung erhält die App einen Zugangsschlüssel (Token) für dein
          YouTube-Konto sowie Name, ID und Profilbild deines Kanals. Damit lädt sie die von dir gewählten Videos samt
          Titel, Beschreibung, Tags, Sichtbarkeit, Thumbnail und Untertiteln hoch.
        </li>
        <li>
          <strong>Wo sie bleiben:</strong> Token und Kanalangaben werden nur auf deinem PC gespeichert, verschlüsselt mit
          deinem Windows-Benutzerkonto. Videos gehen direkt von deinem PC zu YouTube. Nichts davon wird an unsere
          Server übertragen, mit Dritten geteilt oder für Werbung, Analysen oder KI-Training verwendet. Reichst du
          einen Clip als YouTube-Link ein, erhalten wir nur diesen Link, den Titel und das Spiel.
        </li>
        <li>
          <strong>Widerruf:</strong> In der App unter Einstellungen → Community → YouTube → „Abmelden“ wird der Token
          gelöscht und bei Google widerrufen. Du kannst den Zugriff auch jederzeit in deinen{" "}
          <a href="https://myaccount.google.com/connections" target="_blank" rel="noreferrer">Google-Kontoeinstellungen
          (Drittanbieter-Verbindungen)</a> entziehen. Deinstallierst du die App, werden die lokalen Daten mit entfernt.
        </li>
      </ul>
      <p>
        Für die Nutzung von YouTube gelten die{" "}
        <a href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">Nutzungsbedingungen von YouTube</a> und
        die <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">Datenschutzerklärung von Google</a>.
        Die Verwendung der von Google-APIs erhaltenen Daten entspricht der{" "}
        <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">Google
        API Services User Data Policy</a>, einschließlich der Anforderungen zur eingeschränkten Nutzung („Limited
        Use“). Rechtsgrundlage: Art. 6 Abs. 1 lit. a DSGVO (Einwilligung).
      </p>

      <h3>Technisch notwendige Daten</h3>
      <p>
        Beim Aufruf verarbeitet unser Hoster technisch notwendige Daten wie IP-Adresse, Zeitpunkt und
        aufgerufene Adresse (Server-Logs). Die IP-Adresse wird zusätzlich kurzzeitig im Arbeitsspeicher
        genutzt, um Anfrage-Spam zu begrenzen. Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (sicherer Betrieb).
      </p>

      <h2>4. Cookies und lokaler Speicher</h2>
      <p>
        Wir setzen nur ein technisch notwendiges Sitzungs-Cookie für den Login. Im lokalen Speicher deines
        Browsers merken wir uns Einstellungen wie das Farbschema. Dafür ist keine Einwilligung nötig
        (§ 25 Abs. 2 Nr. 2 TDDDG).
      </p>

      <h2>5. Dienstleister und Empfänger</h2>
      <ul>
        <li><strong>Vercel Inc.</strong> (USA) — Hosting der App und Speicherung hochgeladener Bilder</li>
        <li><strong>Supabase</strong> — Datenbank</li>
        <li>
          <strong>Render Services, Inc.</strong> (USA) — Betrieb des Discord-Bots und des Echtzeit-Servers für den
          Versus-Modus von OMA Blocks (dabei werden Benutzer-ID, Benutzername, Profilbild und der Spielverlauf der
          laufenden Runde verarbeitet, aber nicht dauerhaft gespeichert)
        </li>
        <li><strong>Discord Inc.</strong> (USA) — Login, Server-Anbindung, Benachrichtigungen per Discord</li>
        <li>
          <strong>Google LLC / YouTube</strong> (USA) — nur wenn du in OMA Hub Studio den YouTube-Upload nutzt: Anmeldung
          und Upload laufen direkt zwischen deinem PC und Google (siehe „YouTube-Upload in OMA Hub Studio“). Clips,
          die als YouTube-Link eingereicht wurden, spielen wir erst nach deinem Klick über den YouTube-Player
          (youtube-nocookie.com) ab; dabei erhält YouTube deine IP-Adresse. Das Vorschaubild kommt von YouTube.
        </li>
        <li>
          <strong>Google (Gemini)</strong> — Admins können Event-Berichte automatisch formulieren lassen; dabei
          werden Event-Daten inkl. Benutzernamen und Platzierungen übermittelt
        </li>
        <li>
          <strong>Twitch</strong> (USA) — eingebettete Streams und Clips werden direkt von Twitch geladen; dabei
          erhält Twitch deine IP-Adresse. Bist du als Streamer mit Twitch angemeldet, rufen wir für deine Clips ab 18 die
          Video-Adresse bei Twitch ab, damit Overlays sie abspielen können; gespeichert wird das Video nicht. Live-Status wird über die Twitch-Schnittstelle abgefragt. Bei „Zusammen
          ansehen“ wird der Chat der gezeigten Kanäle direkt von deinem Browser bei Twitch abgerufen. Meldest du
          dich dort freiwillig mit Twitch an, um mitzuschreiben, erhalten wir von Twitch deinen Twitch-Namen und
          ein Zugangs-Token, das ausschließlich das Senden von Chat-Nachrichten in deinem Namen erlaubt. Es wird
          nicht in unserer Datenbank, sondern verschlüsselt in einem Cookie auf deinem Gerät gespeichert und beim
          Abmelden gelöscht und bei Twitch widerrufen.
        </li>
        <li>
          Spiele-Plattformen (z. B. Steam, Epic, Xbox) — Cover-Bilder und Spielinfos werden von deren Servern
          geladen
        </li>
      </ul>
      <p>
        Mit den Dienstleistern bestehen, soweit erforderlich, Verträge zur Auftragsverarbeitung. Übermittlungen
        in die USA stützen sich auf das EU-US Data Privacy Framework bzw. Standardvertragsklauseln.
      </p>

      <h2>6. Speicherdauer</h2>
      <p>
        Wir speichern deine Daten, solange dein Konto besteht. Kürzere Fristen gelten für Screenshots
        und technische Logs (siehe oben). Verlässt du den Discord-Server, bleibt dein Konto
        mit Historie erhalten, bis du es löschst.
      </p>

      <h2>7. Deine Rechte</h2>
      <p>
        Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung,
        Datenübertragbarkeit und Widerspruch (Art. 15–21 DSGVO) sowie das Recht, eine erteilte Einwilligung
        jederzeit zu widerrufen. Außerdem kannst du dich bei einer Datenschutz-Aufsichtsbehörde beschweren.
      </p>
      <p>
        Selbst erledigen kannst du das im{" "}
        <Link href="/profile?tab=settings#account">Profil unter „Konto &amp; Daten“</Link>: Dort lädst du alle gespeicherten
        Daten herunter oder löschst dein Konto. Beim Löschen werden alle persönlichen Angaben entfernt;
        Turnierergebnisse und Beiträge bleiben für die Community anonym als „Gelöschtes Mitglied“ erhalten.
        Damit dich der Abgleich mit dem Discord-Server nicht wieder anlegt, speichern wir einen Fingerabdruck deiner
        Discord-ID (einen Hashwert, nicht die ID selbst). Er wird gelöscht, sobald du dich wieder anmeldest.
        Für alles andere schreib uns an <LegalValue value={LEGAL.email} />.
      </p>
    </LegalPage>
  );
}
