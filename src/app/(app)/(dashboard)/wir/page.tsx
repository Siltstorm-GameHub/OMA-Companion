/* eslint-disable @next/next/no-img-element -- Spiel-Cover und Profilbilder von außen */
import type { Metadata } from "next";
import Link from "next/link";
import { getSessionUser } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { visibleEvent } from "@/lib/news/monthly-data";
import { formatBerlinDateTime } from "@/lib/time";
import { getStory, publishedStorySlugs } from "@/lib/stories/service";
import { loadWirData } from "@/lib/stories/story-data";
import { parseStorySlug, storyTitle } from "@/lib/stories/types";
import { DiscordJoinButton } from "@/components/GuestGate";
import DiscordLoginButton from "@/components/DiscordLoginButton";
import { buttonClasses } from "@/components/ui/button-styles";
import { Play } from "@/components/icons";

const DESCRIPTION = "Die Old Masters Allies sind eine Gaming-Community für alle, die mitten im Leben stehen: zusammen zocken, ohne Druck.";

export async function generateMetadata(): Promise<Metadata> {
  const title = "Wer wir sind · Old Masters Allies";
  const story = await getStory("wir").catch(() => null);
  const images = story ? [{ url: "/api/stories/wir/slide?i=0&format=landscape", width: 1920, height: 1080, alt: title }] : undefined;
  return {
    title, description: DESCRIPTION,
    openGraph: { title, description: DESCRIPTION, type: "website", ...(images ? { images } : {}) },
    twitter: { card: "summary_large_image", title, description: DESCRIPTION, ...(images ? { images: images.map(i => i.url) } : {}) },
  };
}

const VALUES = [
  { title: "Privatleben geht vor", text: "Familie, Job oder einfach müde? Dann bist du eben beim nächsten Mal dabei." },
  { title: "Kein eSport, kein Muss", text: "Wir spielen auch Turniere, aber niemand muss gut sein oder ständig da sein." },
  { title: "Gemeinsame Zeit", text: "Lustige Gespräche und ein guter Abend zählen bei uns mehr als der Sieg." },
];

/** Öffentliche Vorstellung der Community — Ziel aller Links aus den OMA Stories (Social Media, YouTube, Twitch). */
export default async function WirPage() {
  const [me, data, slugs, story, events] = await Promise.all([
    getSessionUser(),
    loadWirData().catch(() => null),
    publishedStorySlugs().catch(() => []),
    getStory("wir").catch(() => null),
    prisma.event.findMany({
      where: { ...visibleEvent, completedAt: null, startAt: { gte: new Date() }, status: { not: "cancelled" } },
      orderBy: { startAt: "asc" }, take: 3, select: { id: true, title: true, game: true, startAt: true },
    }).catch(() => []),
  ]);
  const inviteUrl = process.env.DISCORD_INVITE_URL ?? null;
  const founders = story?.slides.find(s => s.key === "anfang")?.people ?? [];
  const games = data?.games ?? [];

  return (
    <div className="mx-auto max-w-4xl space-y-12 p-4 pb-12 animate-fade-in sm:p-6 sm:pb-16">
      <header className="flex flex-col-reverse items-start gap-6 pt-2 sm:flex-row sm:items-center sm:justify-between sm:pt-6">
        <div className="min-w-0 max-w-xl">
          <h1 className="text-balance text-4xl font-extrabold leading-tight tracking-tight text-fg sm:text-5xl">Zocken ohne Druck.</h1>
          <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">
            Wir sind die Old Masters Allies, eine Gaming-Community für alle, die mitten im Leben stehen. Abends treffen wir uns im Discord und spielen zusammen.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {!me && inviteUrl && <DiscordJoinButton href={inviteUrl} className={buttonClasses("primary", "lg")} />}
            {slugs.map(slug => (
              <Link key={slug} href={`/wir/${slug}`} className={buttonClasses("secondary", "lg")}>
                <Play className="size-4" /> {slug === "wir" ? "Als Story ansehen" : storyTitle(parseStorySlug(slug)!)}
              </Link>
            ))}
          </div>
        </div>
        <img src="/brand/logo-512.webp" alt="Logo der Old Masters Allies: ein Fernseher und ein Wappen mit Hirsch" width={208} height={208} className="size-32 shrink-0 rounded-full bg-black sm:size-52" />
      </header>

      <section aria-labelledby="wir-werte">
        <h2 id="wir-werte" className="text-2xl font-extrabold tracking-tight text-fg">Was uns wichtig ist</h2>
        <dl className="mt-4 divide-y divide-line border-y border-line">
          {VALUES.map(v => (
            <div key={v.title} className="grid gap-1 py-4 sm:grid-cols-[15rem_1fr] sm:gap-6">
              <dt className="font-bold text-fg">{v.title}</dt>
              <dd className="text-muted">{v.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="wir-anfang" className="max-w-2xl">
        <h2 id="wir-anfang" className="text-2xl font-extrabold tracking-tight text-fg">Wie es anfing</h2>
        <div className="mt-3 space-y-3 leading-relaxed text-muted">
          <p>
            Am Anfang standen drei Freunde und zwei Ideen: ein Streaming-Kanal auf Twitch und eine Truppe namens Old Masters, die sich zum Zocken traf.
            In ihrer Community davor ging es irgendwann nur noch ums Gewinnen. Das wollten sie besser machen.
          </p>
          <p>
            Also legten sie zusammen. Daher kommt auch unser Logo: Der Hirsch im Wappen steht für die Old Masters, er muss niemandem etwas beweisen. Der Fernseher kommt vom Streaming-Kanal.
          </p>
        </div>
        {founders.length > 0 && (
          <ul className="mt-5 flex flex-wrap gap-5">
            {founders.map(p => (
              <li key={p.id} className="flex items-center gap-2.5">
                {p.image
                  ? <img src={p.image} alt="" width={44} height={44} className="size-11 rounded-full object-cover" />
                  : <span aria-hidden className="grid size-11 place-items-center rounded-full bg-surface-2 font-bold text-fg">{p.name.slice(0, 1).toUpperCase()}</span>}
                <span className="font-semibold text-fg">{p.name}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {games.length > 0 && data && (
        <section aria-labelledby="wir-spiele">
          <h2 id="wir-spiele" className="text-2xl font-extrabold tracking-tight text-fg">Was wir spielen</h2>
          <p className="mt-2 text-muted">
            In den letzten 90 Tagen: {data.events} {data.events === 1 ? "Event" : "Events"} mit {data.players} {data.players === 1 ? "Mitspieler" : "Mitspielern"}. Am häufigsten lief:
          </p>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {games.map(g => (
              <li key={g.name} className="min-w-0">
                <div className="aspect-video overflow-hidden rounded-card bg-surface-2">
                  {g.image && <img src={g.image} alt="" loading="lazy" className="size-full object-cover" />}
                </div>
                <p className="mt-2 truncate text-sm font-semibold text-fg">{g.name}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {events.length > 0 && (
        <section aria-labelledby="wir-events">
          <h2 id="wir-events" className="text-2xl font-extrabold tracking-tight text-fg">Als Nächstes</h2>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {events.map(e => (
              <li key={e.id} className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
                <span className="min-w-0 font-semibold text-fg">{e.title}{e.game && <span className="font-normal text-muted"> · {e.game}</span>}</span>
                <span className="shrink-0 text-sm text-muted">{formatBerlinDateTime(e.startAt, { weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} Uhr</span>
              </li>
            ))}
          </ul>
          <Link href="/events" className="mt-3 inline-block text-sm font-semibold text-primary-fg hover:underline">Alle Events ansehen</Link>
        </section>
      )}

      {!me && (
        <section aria-labelledby="wir-mitmachen" className="rounded-card border border-line bg-surface p-6 sm:p-8">
          <h2 id="wir-mitmachen" className="text-2xl font-extrabold tracking-tight text-fg">So machst du mit</h2>
          <p className="mt-2 max-w-xl text-muted">
            {inviteUrl
              ? "Komm in unseren Discord, sag kurz Hallo und hör einfach mal rein. Wenn es dir gefällt, meldest du dich hier mit Discord an und siehst alle Events."
              : "Melde dich mit Discord an, dann siehst du alle Events und kannst mitspielen."}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {inviteUrl && <DiscordJoinButton href={inviteUrl} className={buttonClasses("primary", "lg")} />}
            <DiscordLoginButton callbackUrl="/dashboard" className={buttonClasses("secondary", "lg")}>Mit Discord anmelden</DiscordLoginButton>
          </div>
        </section>
      )}
    </div>
  );
}
