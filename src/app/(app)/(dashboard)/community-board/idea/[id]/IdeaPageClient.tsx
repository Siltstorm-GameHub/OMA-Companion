"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ChevronLeft } from "@/components/icons";
import { FeedCard, type FeedEntry } from "../../CommunityBoardClient";

export default function IdeaPageClient({ entry }: { entry: FeedEntry }) {
  const router = useRouter();
  const { data: session } = useSession();
  const currentUserId = (session?.user as { id?: string } | undefined)?.id;

  return (
    <div className="max-w-2xl mx-auto space-y-4 px-4 py-6">
      <Link href="/community-board" className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-primary-fg transition-colors">
        <ChevronLeft className="w-3.5 h-3.5" /> Zurück zum Community-Board
      </Link>
      {/* Seit 2026-12: Ideen laufen als Wünsche auf /funktionen — alte Ideen bleiben als Archiv lesbar */}
      <p className="rounded-control border border-line bg-surface-2 px-3 py-2 text-sm text-muted">
        Archiv: Ideen für die App sammeln wir jetzt unter{" "}
        <Link href="/funktionen" className="font-semibold text-primary-fg hover:underline">Funktionen</Link>{" "}
        — dort kannst du dir Neues wünschen und bei anderen „Will ich auch“ sagen.
      </p>
      {/* Nach Bewerten/Status ändern die Serverdaten neu laden. */}
      <FeedCard entry={entry} currentUserId={currentUserId} isJournalist={false} onChanged={() => router.refresh()} expandReport />
    </div>
  );
}
