"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Eye, EyeOff } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { teamRequest } from "./team-api";

/** Team aus- oder einblenden (nur Mods/Admins, die API prüft das ebenso). */
export default function TeamVisibility({ teamId, hidden }: { teamId: string; hidden: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function toggle() {
    setBusy(true);
    const res = await teamRequest(`/api/teams/${teamId}`, "PATCH", { hidden: !hidden });
    setBusy(false);
    if (res) { toast.success(hidden ? "Team ist wieder sichtbar" : "Team ausgeblendet"); router.refresh(); }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="min-w-0 flex-1 basis-60 text-sm text-muted">
        {hidden
          ? "Dieses Team ist ausgeblendet. Nur Mods können diese Seite öffnen, auch die Mitglieder nicht."
          : "Dieses Team ist für alle sichtbar. Ausgeblendet können nur noch Mods diese Seite öffnen, auch die Mitglieder nicht."}
      </p>
      <Button size="sm" variant="secondary" loading={busy} onClick={toggle} icon={hidden ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}>
        {hidden ? "Einblenden" : "Ausblenden"}
      </Button>
    </div>
  );
}
