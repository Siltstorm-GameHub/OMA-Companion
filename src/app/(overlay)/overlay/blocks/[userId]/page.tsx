import { notFound } from "next/navigation";
import BlocksStreamClient from "@/components/blocks/BlocksStreamClient";
import { getStreamerConfig } from "@/lib/overlay-state";

export const dynamic = "force-dynamic";

/** OBS-Quelle für OMA Blocks Versus: zeigt immer den Raum, in dem der Streamer gerade spielt oder zuschaut. */
export default async function BlocksStreamPage({ params, searchParams }: { params: Promise<{ userId: string }>; searchParams: Promise<{ token?: string }> }) {
  const { userId } = await params;
  const { token } = await searchParams;
  const stored = await getStreamerConfig(userId);
  if (!stored?.token || !token || stored.token !== token) notFound();
  return <BlocksStreamClient userId={userId} token={token} />;
}
