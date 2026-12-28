// /games/omageddon/spielen — frühere Adresse des Spiels, für alte Links und Lesezeichen
import { redirect } from "next/navigation";

export default function OmageddonPlayPage() {
  redirect("/games/omageddon");
}
