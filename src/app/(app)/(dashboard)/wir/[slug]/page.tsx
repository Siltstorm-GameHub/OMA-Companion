import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getStory } from "@/lib/stories/service";
import NewsStoryPlayer from "@/components/news/NewsStoryPlayer";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const story = await getStory(slug).catch(() => null);
  if (!story) return { title: "Old Masters Allies" };
  const title = `${story.title} · Old Masters Allies`;
  const description = story.slides[0]?.text;
  const image = { url: `/api/stories/${slug}/slide?i=0&format=landscape`, width: 1920, height: 1080, alt: title };
  return {
    title, description,
    openGraph: { title, description, type: "article", images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

/** Veröffentlichte OMA Story im Story-Player (auch für Gäste). */
export default async function StoryPage({ params }: Props) {
  const story = await getStory((await params).slug);
  if (!story) notFound();
  return <NewsStoryPlayer slides={story.slides} title={story.title} backHref="/wir" />;
}
