import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/roles";
import { withLooks } from "@/lib/news/looks";
import { getStory, storyTemplate } from "@/lib/stories/service";
import { consentingPeople, loadYearData } from "@/lib/stories/story-data";
import { parseStorySlug } from "@/lib/stories/types";
import { getBerlinDateParts } from "@/lib/time";
import StoryEditor from "@/components/stories/StoryEditor";
import { ArrowLeft } from "@/components/icons";

export default async function AdminStoryPage({ params }: { params: Promise<{ slug: string }> }) {
  await requireRole("admin");
  const { slug } = await params;
  const id = parseStorySlug(slug);
  if (!id) notFound();
  const [story, template, { people }, year] = await Promise.all([
    getStory(slug, { preview: true }), storyTemplate(slug), consentingPeople(), id.type === "year" ? loadYearData(id.year) : null,
  ]);
  if (!story || !template) notFound();

  const notes: string[] = [];
  if (year?.countedSince) {
    notes.push(`Beim Neustart der App im ${year.countedSince} wurden ältere Events gelöscht. Die Zahlen beginnen deshalb erst dort, und „Große Abende“ und „Sieger“ sind unvollständig. Kennst du die Zahlen fürs ganze Jahr, trag sie bei der Zahlen-Folie ein und passe den Text dort an.`);
  }
  if (id.type === "year" && getBerlinDateParts().year === id.year) notes.push("Das Jahr läuft noch: Bis Silvester können sich Zahlen und Bilder ändern.");
  notes.push("Schau vor dem Hochladen einmal über Event- und Clip-Titel: Dort können Namen stehen, die niemand freigegeben hat.");

  return (
    <div className="space-y-5">
      <div>
        <Link href="/admin/stories" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg"><ArrowLeft className="size-4" /> OMA Stories</Link>
        <h1 className="mt-2 text-xl sm:text-2xl font-extrabold tracking-tight text-fg">{story.title}</h1>
      </div>
      <StoryEditor
        slug={slug} template={await withLooks(template)} initialEdits={story.edits} initialPublished={story.published}
        members={[...people.values()]} notes={notes}
      />
    </div>
  );
}
