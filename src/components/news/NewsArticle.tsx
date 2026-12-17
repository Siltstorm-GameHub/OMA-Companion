/* eslint-disable @next/next/no-img-element -- externe Cover (Steam, Twitch, Discord) ohne Bildoptimierung */
import Link from "next/link";
import type { NewsPerson, NewsSlide } from "@/lib/news/types";

/**
 * Monatsausgabe als Artikel: dieselben Folien als normale, scrollbare Seite — für alle, die keine
 * Storys mögen, für Screenreader und als Archiv-Ansicht. Kein Client-Code.
 */
export default function NewsArticle({ slides }: { slides: NewsSlide[] }) {
  return (
    <div className="space-y-4">
      {slides.map(s => <ArticleSection key={s.key} slide={s} />)}
    </div>
  );
}

function ArticleSection({ slide: s }: { slide: NewsSlide }) {
  const external = s.cta && /^https?:\/\//.test(s.cta.href);
  return (
    <section aria-labelledby={`news-${s.key}`} className="relative overflow-hidden rounded-card border border-line bg-surface">
      <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-1" style={{ background: s.accent }} />
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start">
        {s.image && !s.items?.length && (
          <img src={s.image} alt="" loading="lazy" className="aspect-video w-full rounded-control object-cover sm:w-56" />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-[0.12em]" style={{ color: s.accent }}>{s.kicker}</p>
          <h2 id={`news-${s.key}`} className="mt-1 text-xl font-extrabold leading-tight text-fg sm:text-2xl">{s.title}</h2>
          {s.text && <p className="mt-2 text-sm leading-relaxed text-muted">{s.text}</p>}

          {s.stats && s.stats.length > 0 && (
            s.kind === "poll" ? (
              <ul className="mt-3 space-y-2">
                {s.stats.map((x, i) => (
                  <li key={i}>
                    <div className="flex justify-between text-sm"><span className="text-fg">{x.label}</span><span className="tabular-nums text-muted">{x.value} %</span></div>
                    <div className="mt-1 h-2 rounded-full bg-surface-2"><div className="h-2 rounded-full" style={{ width: `${Math.max(2, x.value)}%`, background: s.accent }} /></div>
                  </li>
                ))}
              </ul>
            ) : (
              <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {s.stats.map((x, i) => (
                  <div key={i} className="rounded-control border border-line bg-surface-2/50 px-3 py-2">
                    <dd className="text-xl font-extrabold tabular-nums text-fg">{x.value.toLocaleString("de-DE")}</dd>
                    <dt className="text-xs text-muted">
                      {x.label}
                      {typeof x.delta === "number" && x.delta !== 0 && (
                        <span className={x.delta > 0 ? "ml-1 text-emerald-400" : "ml-1 text-red-400"}>
                          {x.delta > 0 ? "▲" : "▼"} {Math.abs(x.delta).toLocaleString("de-DE")}
                        </span>
                      )}
                    </dt>
                  </div>
                ))}
              </dl>
            )
          )}

          {s.people && s.people.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-3">
              {s.people.map((p, i) => (
                <li key={i} className="flex items-center gap-2 rounded-full border border-line bg-surface-2/50 py-1 pl-1 pr-3">
                  <PersonAvatar person={p} />
                  <span className="text-sm font-semibold text-fg">{s.kind === "ranking" ? `${i + 1}. ` : ""}{p.name}</span>
                  {p.note && <span className="text-xs text-muted">{p.note}</span>}
                </li>
              ))}
            </ul>
          )}

          {s.items && s.items.length > 0 && (
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {s.items.map((it, i) => {
                const inner = (
                  <>
                    <div className="aspect-video w-28 shrink-0 overflow-hidden rounded-md bg-surface-2">
                      {it.image && <img src={it.image} alt="" loading="lazy" className="size-full object-cover" />}
                    </div>
                    <div className="min-w-0">
                      <p className="line-clamp-2 text-sm font-bold text-fg">{it.title}</p>
                      {it.subtitle && <p className="mt-0.5 line-clamp-1 text-xs text-muted">{it.subtitle}</p>}
                      {it.people && it.people.length > 0 && <p className="mt-0.5 text-xs font-semibold" style={{ color: s.accent }}>{it.people.map(p => p.name).join(", ")}</p>}
                      {it.badge && <span className="mt-1 inline-block rounded-full border border-line px-2 py-0.5 text-[0.6875rem] text-primary-fg">{it.badge}</span>}
                    </div>
                  </>
                );
                const cls = "flex items-center gap-3 rounded-control border border-line bg-surface-2/40 p-2";
                return (
                  <li key={i}>
                    {it.href ? (/^https?:\/\//.test(it.href)
                      ? <a href={it.href} target="_blank" rel="noopener noreferrer" className={`${cls} card-hover`}>{inner}</a>
                      : <Link href={it.href} className={`${cls} card-hover`}>{inner}</Link>)
                      : <div className={cls}>{inner}</div>}
                  </li>
                );
              })}
            </ul>
          )}

          {s.cta && (
            external
              ? <a href={s.cta.href} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-sm font-semibold text-primary-fg hover:underline">{s.cta.label} →</a>
              : <Link href={s.cta.href} className="mt-4 inline-block text-sm font-semibold text-primary-fg hover:underline">{s.cta.label} →</Link>
          )}
        </div>
      </div>
    </section>
  );
}

function PersonAvatar({ person }: { person: NewsPerson }) {
  return person.image
    ? <img src={person.image} alt="" className="size-7 rounded-full object-cover" />
    : <span className="grid size-7 place-items-center rounded-full bg-surface-2 text-xs font-bold text-muted">{person.name.slice(0, 1).toUpperCase()}</span>;
}
