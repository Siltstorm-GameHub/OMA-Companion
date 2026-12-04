import { redirect } from "next/navigation";
import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/roles";
import { buildYearReview, getAvailableReviewYears } from "@/lib/year-review";
import { buildStorySlides } from "@/lib/year-story";
import YearStory from "./YearStory";

export const metadata = { title: "Mein Jahr bei OMA" };

/**
 * Jahresrückblick als Story (Folien zum Durchtippen). Zählt wie das Öffnen des Rückblicks:
 * beendet den Januar-Hinweis und das Teilen-Overlay (User.yearReviewSeenYear, lib/year-review-prompt.ts).
 */
export default async function YearStoryPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const me = await getSessionUser();
  if (!me) redirect("/login?callbackUrl=%2Fprofile%2Frueckblick%2Fstory");
  const user = await prisma.user.findUnique({
    where: { id: me.id },
    select: { createdAt: true, username: true, name: true, yearReviewSeenYear: true },
  });
  if (!user) redirect("/login");

  const years = getAvailableReviewYears(user.createdAt);
  if (years.length === 0) redirect("/profile/rueckblick");
  const requested = parseInt((await searchParams).year ?? "", 10);
  const year = years.includes(requested) ? requested : years[0];

  const review = await buildYearReview(me.id, year);
  if ((user.yearReviewSeenYear ?? 0) < year) {
    after(() => prisma.user.update({ where: { id: me.id }, data: { yearReviewSeenYear: year } }).catch(() => null));
  }

  return (
    <YearStory
      slides={buildStorySlides(review, user.name ?? user.username ?? "du")}
      year={year}
      userId={me.id}
      backHref={`/profile/rueckblick?year=${year}`}
      summary={{ events: review.eventsAttended, wins: review.eventWins, wanderpokale: review.wanderpokale.length }}
    />
  );
}
