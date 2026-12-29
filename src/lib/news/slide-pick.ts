import type { NewsFormat, NewsSlide } from "./types";

/** Folie aus der Liste wählen: per Schlüssel (?k=) oder Nummer (?i=); Position "3 / 9" optional per ?pos=&of=. */
export function pickSlide(slides: NewsSlide[], url: URL): { slide: NewsSlide; index: number; total: number } | null {
  if (slides.length === 0) return null;
  const k = url.searchParams.get("k");
  const byKey = k ? slides.findIndex(s => s.key === k) : -1;
  if (k && byKey < 0) return null;
  const index = byKey >= 0 ? byKey : Math.max(0, Math.min(slides.length - 1, Number(url.searchParams.get("i") ?? 0) || 0));
  const pos = Number(url.searchParams.get("pos"));
  const of = Number(url.searchParams.get("of"));
  const ok = Number.isInteger(pos) && Number.isInteger(of) && of > 0 && pos >= 0 && pos < of && url.searchParams.has("pos");
  return { slide: slides[index], index: ok ? pos : index, total: ok ? of : slides.length };
}

export function slideFormat(url: URL): NewsFormat {
  const f = url.searchParams.get("format");
  return f === "landscape" || f === "post" ? f : "portrait";
}
