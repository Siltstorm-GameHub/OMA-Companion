/**
 * Einmalig vor der Freigabe der Kaffeefahrt (läuft im Build): löscht die Testergebnisse der Admins aus ihren Ranglisten.
 * Bis zum Stichtag konnten nur Admins dort spielen. Spätere Ergebnisse bleiben stehen, auch wenn der Schritt noch
 * einmal läuft. Das Haus, der Fortschritt und Freischaltungen bleiben unberührt.
 * Schlägt das Löschen fehl, bricht der Build ab: Sonst wäre das Szenario offen, bevor die Ranglisten leer sind.
 */
import { prisma } from "@/lib/prisma";

const BEFORE = new Date("2026-12-27T19:20:00Z");

async function main() {
  if (process.env.VERCEL_ENV !== "production") return console.log("[omageddon] Testergebnisse: übersprungen, kein Production-Build");
  const old = (key: "bestAt" | "endlessAt") => ({ OR: [{ [key]: null }, { [key]: { lt: BEFORE } }] });
  const { count } = await prisma.omageddonScenario.deleteMany({ where: { scenario: "kaffeefahrt", AND: [old("bestAt"), old("endlessAt")] } });
  console.log(`[omageddon] Testergebnisse Kaffeefahrt gelöscht: ${count}, verbleibend: ${await prisma.omageddonScenario.count({ where: { scenario: "kaffeefahrt" } })}`);
}

main().catch((err) => { console.error(err); process.exitCode = 1; }).finally(() => prisma.$disconnect());
