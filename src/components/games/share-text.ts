import { toast } from "sonner";

/** Text mit Link teilen: am Handy über das Teilen-Menü (WhatsApp & Co.), sonst in die Zwischenablage */
export async function shareText(text: string, url: string, copied: string) {
  if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
    try { await navigator.share({ text, url }); } catch { /* abgebrochen */ }
    return;
  }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); toast.success(copied); }
  catch { toast.error("Konnte nicht kopiert werden"); }
}
