/**
 * Texte der Admin-Regeln sind für Discord geschrieben (**fett**, Zeilenumbrüche, Emoji am Anfang).
 * Für App und Push werden sie hier geglättet — Discord bekommt weiter den Originaltext.
 */

const LEADING_EMOJI = /^(\p{Extended_Pictographic}(\uFE0F|\u200D\p{Extended_Pictographic})*\s*)+/u;

/** Discord-Markdown entfernen (fett, kursiv mit __, durchgestrichen, Code) und Leerraum glätten */
export function stripDiscordMarkdown(text: string): string {
  return text
    .replace(/\*\*([\s\S]+?)\*\*/g, "$1")
    .replace(/__([\s\S]+?)__/g, "$1")
    .replace(/~~([\s\S]+?)~~/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Titel und Text für App und Push: ohne Markdown, ohne das Emoji am Textanfang, wenn der Titel es schon zeigt */
export function plainNotificationText(title: string, body: string): { title: string; body: string } {
  const t = stripDiscordMarkdown(title);
  let b = stripDiscordMarkdown(body);
  const titleEmoji = t.match(LEADING_EMOJI)?.[0].trim();
  const bodyEmoji = b.match(LEADING_EMOJI)?.[0];
  if (titleEmoji && bodyEmoji && bodyEmoji.trim() === titleEmoji) b = b.slice(bodyEmoji.length).trimStart();
  return { title: t, body: b };
}
