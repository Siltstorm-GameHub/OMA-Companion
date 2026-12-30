// Zerlegt die Vorstellung einer Funktion (catalog.ts, body) in Abschnitte zum Aufklappen.

export interface BodySection {
  /** null = Text vor der ersten Überschrift */
  title: string | null;
  text: string;
}

/** Ein Absatz mit "**Überschrift:** …" oder einer fetten ersten Zeile beginnt einen Abschnitt, andere gehören zum vorigen. */
export function bodySections(body: string): BodySection[] {
  const out: BodySection[] = [];
  for (const p of body.split("\n\n")) {
    const m = /^\*\*([^*\n]+):\*\*\s*([\s\S]+)$/.exec(p) ?? /^\*\*([^*\n]+)\*\*\n([\s\S]+)$/.exec(p);
    if (m) out.push({ title: m[1].replace(/:$/, "").trim(), text: m[2] });
    else if (out.length > 0) out[out.length - 1].text += `\n\n${p}`;
    else out.push({ title: null, text: p });
  }
  return out;
}
