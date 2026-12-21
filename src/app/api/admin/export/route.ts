// Datenbank-Export (Backup) für Admins: alle Tabellen des public-Schemas als gzip-komprimiertes JSON.
//
// Gedacht als Sicherung vor riskanten Eingriffen (z.B. Rang-Punkte rückwirkend neu berechnen) — es gibt
// sonst keine regelmäßigen DB-Backups. Gestreamt, damit auch große Tabellen nicht komplett im Speicher
// landen und die Antwort-Größengrenze der Plattform nicht greift.
//
// Format: { format, version, exportedAt, tables: { "<Tabelle>": [ { …Spalten… }, … ], … } }
//   - BigInt als String, Binärdaten als { "$bytes": "<base64>" }, Datumswerte als ISO-String.
//   - Ausgelassen: Session und VerificationToken (kurzlebig, für eine Wiederherstellung wertlos).
//   - Account: OAuth-Tokens geleert (access_token, refresh_token, id_token) — Logins funktionieren nach
//     einer Wiederherstellung trotzdem, die Tokens werden beim nächsten Login neu ausgestellt.

import { prisma } from "@/lib/prisma";
import { getSessionUser, hasMinRole } from "@/lib/roles";

export const runtime = "nodejs";
export const maxDuration = 300;

const SKIP_TABLES = new Set(["Session", "VerificationToken"]);
const REDACT: Record<string, string[]> = { Account: ["access_token", "refresh_token", "id_token"] };
const BATCH = 2000;

function replacer(_key: string, value: unknown) {
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Uint8Array) return { $bytes: Buffer.from(value).toString("base64") };
  return value;
}

const quoteIdent = (name: string) => `"${name.replace(/"/g, '""')}"`;

export async function GET() {
  const user = await getSessionUser();
  if (!user || !hasMinRole(user.role, "admin")) {
    return Response.json({ error: "Nur für Admins" }, { status: 403 });
  }

  const tables = await prisma.$queryRawUnsafe<{ table_name: string }[]>(
    `SELECT table_name FROM information_schema.tables
     WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name`,
  );
  const names = tables.map(t => t.table_name).filter(n => !SKIP_TABLES.has(n));
  const exportedAt = new Date();

  const encoder = new TextEncoder();
  const json = new ReadableStream<Uint8Array>({
    async start(controller) {
      const write = (s: string) => controller.enqueue(encoder.encode(s));
      try {
        write(`{"format":"oma-db-export","version":1,"exportedAt":${JSON.stringify(exportedAt.toISOString())},"tables":{`);
        for (let ti = 0; ti < names.length; ti++) {
          const name = names[ti];
          write(`${ti ? "," : ""}${JSON.stringify(name)}:[`);
          const redact = REDACT[name] ?? [];
          let first = true;
          // Keyset über ctid: stabil und ohne Annahmen über Primärschlüssel
          let lastCtid: string | null = null;
          for (;;) {
            const rows: Record<string, unknown>[] = await prisma.$queryRawUnsafe(
              lastCtid
                ? `SELECT ctid::text AS "__ctid", * FROM ${quoteIdent(name)} WHERE ctid > $1::tid ORDER BY ctid LIMIT ${BATCH}`
                : `SELECT ctid::text AS "__ctid", * FROM ${quoteIdent(name)} ORDER BY ctid LIMIT ${BATCH}`,
              ...(lastCtid ? [lastCtid] : []),
            );
            for (const row of rows) {
              lastCtid = row.__ctid as string;
              delete row.__ctid;
              for (const col of redact) if (col in row) row[col] = null;
              write(`${first ? "" : ","}${JSON.stringify(row, replacer)}`);
              first = false;
            }
            if (rows.length < BATCH) break;
          }
          write("]");
        }
        write("}}");
        controller.close();
      } catch (err) {
        console.error("[Export] fehlgeschlagen:", err);
        controller.error(err);
      }
    },
  });

  const stamp = exportedAt.toISOString().slice(0, 16).replace(/[:T]/g, "-");
  return new Response(json.pipeThrough(new CompressionStream("gzip") as unknown as TransformStream<Uint8Array, Uint8Array>), {
    headers: {
      "Content-Type": "application/gzip",
      "Content-Disposition": `attachment; filename="oma-backup-${stamp}.json.gz"`,
      "Cache-Control": "no-store",
    },
  });
}
