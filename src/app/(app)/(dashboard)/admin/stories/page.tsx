import Link from "next/link";
import { requireRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { getBerlinDateParts } from "@/lib/time";
import { parseStorySlug, storySlugs, storyTitle } from "@/lib/stories/types";
import { ChevronRight } from "@/components/icons";

/** OMA Stories: Übersicht aller Community-Geschichten für Social Media und /wir. */
export default async function AdminStoriesPage() {
  await requireRole("admin");
  const slugs = storySlugs(getBerlinDateParts().year);
  const [rows, consents] = await Promise.all([
    prisma.communityStory.findMany({ where: { slug: { in: slugs } }, select: { slug: true, publishedAt: true } }),
    prisma.user.findMany({ where: { officialMediaConsentAt: { not: null }, deletedAt: null }, select: { id: true, name: true, username: true }, orderBy: { name: "asc" } }),
  ]);
  const published = new Set(rows.filter(r => r.publishedAt).map(r => r.slug));

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-fg">OMA Stories</h1>
        <p className="mt-1 text-sm text-muted">
          Geschichten über die ganze Community für Instagram, TikTok, YouTube und die Seite{" "}
          <Link href="/wir" className="underline underline-offset-2 hover:text-fg">Wer wir sind</Link>. Die Folien füllen sich aus der App, du passt sie an und lädst sie herunter.
        </p>
      </div>

      <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
        {slugs.map(slug => (
          <li key={slug}>
            <Link href={`/admin/stories/${slug}`} className="flex min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2">
              <span className="min-w-0 flex-1 text-sm font-bold text-fg">{storyTitle(parseStorySlug(slug)!)}</span>
              <span className={`text-xs font-semibold ${published.has(slug) ? "text-success" : "text-muted"}`}>
                {published.has(slug) ? "Öffentlich" : "Entwurf"}
              </span>
              <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>

      <section aria-labelledby="zustimmung" className="space-y-1.5">
        <h2 id="zustimmung" className="text-sm font-bold text-fg">Wer vorkommen darf</h2>
        <p className="text-sm text-muted">
          {consents.length === 0
            ? "Noch hat niemand zugestimmt. Die Stories funktionieren trotzdem, nur ohne Namen, Bilder und Clips von Mitgliedern."
            : `${consents.length} zugestimmt: ${consents.map(u => u.name ?? u.username ?? "Mitglied").join(", ")}`}
        </p>
        <p className="text-sm text-muted">Mitglieder stimmen selbst zu, im Profil unter Einstellungen → Teilen.</p>
      </section>
    </div>
  );
}
