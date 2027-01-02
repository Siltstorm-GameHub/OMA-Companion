import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/roles";
import { loadWeekData, WEEK_STORY_SEEN_COOKIE } from "@/lib/news/weekly-data";
import { buildWeeklySlides } from "@/lib/news/weekly-slides";
import { withLooks } from "@/lib/news/looks";
import NewsStoryPlayer from "@/components/news/NewsStoryPlayer";

export const metadata = { title: "Dein Replay" };

/** „Dein Replay“: persönliche Mini-Story über die Vorwoche (ersetzt den Wochenrückblick der Übersicht). */
export default async function ReplayPage() {
  const me = await getSessionUser();
  if (!me) redirect("/login?callbackUrl=%2Freplay");
  const data = await loadWeekData(me.id, new Date(), { full: true });
  const built = data ? buildWeeklySlides(data) : null;
  const slides = built ? await withLooks(built) : null;
  if (!data || !slides) redirect("/dashboard");

  return (
    <NewsStoryPlayer
      slides={slides}
      music
      title={`Dein Replay · KW ${data.week}`}
      backHref="/dashboard"
      seenCookie={{ name: WEEK_STORY_SEEN_COOKIE, value: data.weekKey }}
      share={{ kind: "replay", id: data.weekKey, text: `Mein Replay bei OMA – KW ${data.week}`, summaryLabel: "Meine Woche", videoName: `oma-replay-kw${data.week}` }}
    />
  );
}
