// OMA Blocks — Hintergrundfarben: Jedes Level bekommt seine eigene, nach acht Leveln geht es von vorn los

const PALETTES: [string, string, string][] = [
  ["#6d3df0", "#2f1a78", "#120a2c"],
  ["#4657ee", "#1f2a84", "#0b0f30"],
  ["#1d7fe0", "#123f86", "#07162f"],
  ["#0f93b4", "#0c4a68", "#06202c"],
  ["#0fa58a", "#0b5751", "#061f22"],
  ["#b9771a", "#64390f", "#221206"],
  ["#d8553a", "#7a2620", "#280c0d"],
  ["#e0407f", "#7a1b56", "#280a24"],
];

export function levelBackground(level: number): string {
  const [a, b, c] = PALETTES[(Math.max(1, level) - 1) % PALETTES.length];
  return `radial-gradient(120% 60% at 50% 0, ${a}, ${b} 50%, ${c})`;
}
