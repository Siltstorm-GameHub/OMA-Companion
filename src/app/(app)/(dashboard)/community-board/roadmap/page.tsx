import { redirect } from "next/navigation";

/** Die Roadmap ist in /funktionen aufgegangen (Änderungsprotokoll, "Jetzt in Arbeit", Feedback) — alte Links leiten weiter. */
export default function RoadmapPage() {
  redirect("/funktionen");
}
