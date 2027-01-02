"use client";
// ============================================
// OMA Blocks — Menüs mit dem Controller bedienen
// ============================================
// Steuerkreuz / linker Stick bewegen den Fokus räumlich zwischen Buttons, Links und Eingabefeldern
// (nächstes Element in der gedrückten Richtung; Schieberegler: links/rechts verstellt), A klickt das fokussierte Element, B schließt einen offenen
// Dialog. Gedrückt halten wiederholt die Bewegung.
//
// Sicherheit: A klickt nur ein Element, das per Controller fokussiert wurde. Ist noch nichts per Controller
// gewählt (z.B. A wird beim Game Over noch gehämmert), fokussiert A nur das Startelement (data-pad-default).
// Ausnahme: Startelemente mit data-pad-instant löst A sofort aus (z.B. „Weiter“ in einem Gespräch).
// Schnelltasten: data-pad-key="2" löst das Element mit dieser Taste aus, egal wo der Fokus steht. Der rechte Stick scrollt.
// Verschwindet das gewählte Element oder wird es gesperrt (gekauft, verkauft), springt die Auswahl auf das nächstgelegene.
// Die Belegung ist bewusst fest (unabhängig von der Spiel-Belegung), wie bei Konsolen-Menüs üblich.

import { useEffect } from "react";
import { STICK_DOWN, STICK_LEFT, STICK_RIGHT, STICK_UP } from "./settings";
import { subscribePadButtons } from "./gamepad";

type Dir = "up" | "down" | "left" | "right";

const DIR_BUTTONS: Record<number, Dir> = {
  12: "up", 13: "down", 14: "left", 15: "right",
  [STICK_UP]: "up", [STICK_DOWN]: "down", [STICK_LEFT]: "left", [STICK_RIGHT]: "right",
};
const CONFIRM = 0;
const BACK = 1;

const REPEAT_DELAY_MS = 380;
const REPEAT_MS = 140;

const FOCUSABLE = "button, a[href], input:not([type=hidden]), select, textarea, [tabindex]:not([tabindex='-1'])";

/** Bevorzugtes Startelement, wenn noch nichts gewählt ist (z.B. „Spielen“). */
const DEFAULT_ATTR = "data-pad-default";

function firstOf(list: HTMLElement[]): HTMLElement {
  return list.find((el) => el.hasAttribute(DEFAULT_ATTR)) ?? list[0];
}

/** Markiert per Controller fokussierte Elemente (sichtbarer Fokus-Ring, siehe globals.css). */
const PAD_ATTR = "data-pad-focus";

/** Nur hier nach Dialogen suchen: Was die App hinter einem bildschirmfüllenden Spiel öffnet, darf die Auswahl nicht wegschnappen */
let scope: string | undefined;
function topDialog(): HTMLElement | null {
  const inside = (scope && document.querySelector(scope)) || document;
  return [...inside.querySelectorAll<HTMLElement>("[role=dialog][aria-modal=true]")].at(-1) ?? null;
}
const root = (): ParentNode => topDialog() ?? ((scope && document.querySelector(scope)) || document);

function candidates(): HTMLElement[] {
  return [...root().querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => {
    if ((el as HTMLButtonElement).disabled || el.getAttribute("aria-hidden") === "true" || el.closest("[inert]")) return false;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    const style = getComputedStyle(el);
    return style.visibility !== "hidden" && style.pointerEvents !== "none";
  });
}

type Box = Pick<DOMRect, "left" | "right" | "top" | "bottom">;

/** Liegt etwas in der gedrückten Richtung nur zum Teil weiter, zählt es als letzte Wahl */
const OVERLAP_COST = 2000;
/** So viele Pixel daneben zählt etwas noch als „in dieser Richtung“, auch wenn es direkt anschließt */
const SIDE_LIMIT = 160;

/**
 * Nächstes Feld in Richtung `dir` (-1 = keins). Seitlich zählt vor allem die Lücke zwischen den Kanten: Ein breiter
 * Knopf direkt darunter ist auch dann der nächste, wenn seine Mitte weit daneben liegt.
 */
export function nextBox(a: Box, list: Box[], dir: Dir): number {
  const flat = dir === "left" || dir === "right", sign = dir === "right" || dir === "down" ? 1 : -1;
  // Alles so drehen, dass es nach „vorwärts“ geht: [Anfang, Ende] entlang der Richtung und quer dazu
  const along = (b: Box) => { const [s, e] = flat ? [b.left, b.right] : [b.top, b.bottom]; return sign > 0 ? [s, e] : [-e, -s]; };
  const across = (b: Box) => (flat ? [b.top, b.bottom] : [b.left, b.right]);
  const [as, ae] = along(a), [cs, ce] = across(a);
  let best = -1, bestScore = Infinity;
  list.forEach((b, i) => {
    const [bs, be] = along(b), [ds, de] = across(b);
    if (bs + be <= as + ae + 2) return;
    const overlap = ae - bs > Math.min(ae - as, be - bs) / 2;
    const ahead = Math.max(0, bs - ae), gap = Math.max(0, ds - ce, cs - de), off = Math.abs(ds + de - cs - ce) / 2;
    // Weit zur Seite statt in die gedrückte Richtung: lieber stehen bleiben
    if (gap > ahead * 1.5 + SIDE_LIMIT) return;
    const score = ahead + gap * 2 + off * 0.2 + (overlap ? OVERLAP_COST : 0);
    if (score < bestScore) { bestScore = score; best = i; }
  });
  return best;
}
function findNext(from: HTMLElement, list: HTMLElement[], dir: Dir): HTMLElement | null {
  const others = list.filter((el) => el !== from);
  return others[nextBox(from.getBoundingClientRect(), others.map((el) => el.getBoundingClientRect()), dir)] ?? null;
}

/** Zuletzt gewähltes Element, sein Platz und sein Dialog */
let last: { el: HTMLElement; x: number; y: number; dialog: HTMLElement | null } | null = null;
/** Bis dahin löst A nichts aus: Der nächste schnelle Druck soll nach einem Kauf nicht den Nachbarn treffen */
let calmUntil = 0;
const CALM_MS = 250;
/** So lange nach einem Druck auf A wird nachgesehen, ob das Element noch da ist */
const REPAIR_MS = [40, 400];

const middle = (el: HTMLElement) => { const r = el.getBoundingClientRect(); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }; };

function padFocus(el: HTMLElement): void {
  document.querySelectorAll(`[${PAD_ATTR}]`).forEach((e) => e.removeAttribute(PAD_ATTR));
  el.setAttribute(PAD_ATTR, "");
  // focusVisible: Fokus-Ring auch bei programmatischem Fokus (ältere Browser ignorieren die Option → PAD_ATTR-Stil)
  el.focus({ preventScroll: true, focusVisible: true } as FocusOptions);
  el.scrollIntoView({ block: "nearest", inline: "nearest" });
  last = { el, ...middle(el), dialog: topDialog() };
}

/** Ist die Auswahl im selben Dialog verloren gegangen, sie in der Nähe wieder aufnehmen. Liefert, ob das nötig war. */
function repair(): boolean {
  if (!last || last.dialog !== topDialog() || padFocused()) return false;
  const list = candidates(), active = document.activeElement as HTMLElement, { x, y } = last;
  if (!list.length) return false;
  const away = (el: HTMLElement) => { const m = middle(el); return Math.hypot(m.x - x, m.y - y); };
  // Hat das Menü selbst etwas ausgewählt („Platz schaffen“ springt zu den Waffen), gilt das
  padFocus(list.includes(active) ? active : list.reduce((a, b) => (away(b) < away(a) ? b : a)));
  calmUntil = performance.now() + CALM_MS;
  return true;
}
function press(el: HTMLElement): void {
  el.click();
  for (const ms of REPAIR_MS) setTimeout(() => { if (enabledMenus) repair(); }, ms);
}
let enabledMenus = 0;

function padFocused(): HTMLElement | null {
  const el = document.activeElement as HTMLElement | null;
  return el && el.hasAttribute(PAD_ATTR) && candidates().includes(el) ? el : null;
}

function move(dir: Dir): void {
  // Auswahl verloren: Der erste Druck holt sie zurück
  if (repair()) return;
  const list = candidates();
  if (!list.length) return;
  const current = padFocused() ?? (list.includes(document.activeElement as HTMLElement) ? (document.activeElement as HTMLElement) : null);
  if (!current) {
    padFocus(firstOf(list));
    return;
  }
  // Schieberegler: links/rechts verstellt den Wert (React bekommt ein echtes input-Ereignis)
  if (current instanceof HTMLInputElement && current.type === "range" && (dir === "left" || dir === "right")) {
    const before = current.value;
    if (dir === "left") current.stepDown();
    else current.stepUp();
    const after = current.value;
    if (after !== before) {
      // React merkt sich den letzten Wert — über den nativen Setter setzen, damit onChange feuert
      current.value = before;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(current, after);
      current.dispatchEvent(new Event("input", { bubbles: true }));
    }
    if (!current.hasAttribute(PAD_ATTR)) padFocus(current);
    return;
  }
  const next = findNext(current, list, dir);
  if (next) padFocus(next);
  else if (!current.hasAttribute(PAD_ATTR)) padFocus(current);
}

function confirm(): void {
  if (performance.now() < calmUntil || repair()) return;
  const el = padFocused();
  if (!el) {
    const list = candidates(), first = list.length ? firstOf(list) : null;
    // Startelement gerade gesperrt (z.B. wird noch gespeichert): nichts anderes wählen, sonst träfe es der nächste Druck
    if (!first || (!first.hasAttribute(DEFAULT_ATTR) && root().querySelector(`[${DEFAULT_ATTR}]`))) return;
    padFocus(first);
    if (first.hasAttribute("data-pad-instant")) press(first);
    return;
  }
  if (el instanceof HTMLInputElement && el.type !== "checkbox" && el.type !== "radio" && el.type !== "button" && el.type !== "submit") {
    el.select?.();
    return;
  }
  press(el);
}

function back(): void {
  const el = topDialog()?.querySelector<HTMLElement>("button[aria-label='Schließen'], [data-pad-back]");
  if (el) press(el);
}

/** Schnelltaste eines sichtbaren, nicht gesperrten Elements */
function shortcut(button: number): void {
  const el = candidates().find((c) => c.getAttribute("data-pad-key") === String(button));
  if (el) press(el);
}

const SCROLL_PX_PER_MS = 1.1;
const SCROLL_DEADZONE = 0.25;

function scrolls(el: HTMLElement): boolean {
  return el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY);
}
/** Was der rechte Stick im offenen Dialog bewegt: den Bereich um den Fokus, sonst den ersten, der sich scrollen lässt */
function scrollArea(): HTMLElement | null {
  const dialog = root();
  if (!(dialog instanceof HTMLElement)) return null;
  for (let el = document.activeElement as HTMLElement | null; el && dialog.contains(el); el = el.parentElement) if (scrolls(el)) return el;
  return [dialog, ...dialog.querySelectorAll<HTMLElement>("*")].find(scrolls) ?? null;
}
function rightStick(): number {
  try {
    for (const pad of navigator.getGamepads?.() ?? []) {
      const y = pad?.connected && pad.mapping === "standard" ? pad.axes[3] ?? 0 : 0;
      if (Math.abs(y) > SCROLL_DEADZONE) return y;
    }
  } catch { /* z.B. durch Permissions-Policy gesperrt */ }
  return 0;
}

/** Controller-Menüsteuerung, solange `enabled` (also nicht während man selbst spielt). `within`: Selektor des Spiels, wenn es den ganzen Bildschirm füllt */
export function useGamepadMenu(enabled: boolean, within?: string): void {
  useEffect(() => {
    if (!enabled) return;
    enabledMenus++;
    scope = within;
    let held: Dir | null = null;
    let heldButton = -1;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const stop = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      held = null;
      heldButton = -1;
    };
    const repeat = () => {
      if (!held) return;
      move(held);
      timer = setTimeout(repeat, REPEAT_MS);
    };
    const unsubscribe = subscribePadButtons((pressed, released) => {
      if (released.includes(heldButton)) stop();
      for (const b of pressed) {
        const dir = DIR_BUTTONS[b];
        if (dir) {
          stop();
          held = dir;
          heldButton = b;
          move(dir);
          timer = setTimeout(repeat, REPEAT_DELAY_MS);
        } else if (b === CONFIRM) confirm();
        else if (b === BACK) back();
        else shortcut(b);
      }
    });
    let area: HTMLElement | null = null, before = performance.now(), raf = 0;
    const scroll = (now: number) => {
      const y = rightStick();
      // Den Bereich nur beim Ausschlagen suchen, nicht in jedem Bild
      if (y === 0) area = null;
      else (area ??= scrollArea())?.scrollBy({ top: y * SCROLL_PX_PER_MS * Math.min(50, now - before), behavior: "instant" });
      before = now;
      raf = requestAnimationFrame(scroll);
    };
    raf = requestAnimationFrame(scroll);
    return () => {
      enabledMenus--;
      scope = undefined;
      last = null;
      unsubscribe();
      stop();
      cancelAnimationFrame(raf);
      document.querySelectorAll(`[${PAD_ATTR}]`).forEach((e) => e.removeAttribute(PAD_ATTR));
    };
  }, [enabled, within]);
}
