// ============================================
// OMAgeddon-Werkstatt — Entwurf im Browser: speichert sich selbst, mit „Rückgängig“
// ============================================
// Lebt außerhalb der Oberfläche: Wer die Seite wechselt, verliert nichts, auch wenn das Speichern noch läuft. Es ist immer
// nur eine Anfrage unterwegs, denn jede baut auf dem Stand (`stamp`) der vorigen auf.

import { campaignPrint, type Campaign } from "@/lib/omageddon/campaign";
import type { Draft, Saved } from "@/lib/omageddon/campaigns";

export type Answer = { ok: true; data: Saved } | { ok: false; error: string; /** Jemand anderes hat gespeichert: Nur neu laden hilft */ stale: boolean };
export type SaveFn = (id: string, campaign: Campaign, stamp: string, publish: boolean) => Promise<Answer>;
export interface DraftView { campaign: Campaign; stand: Saved; /** Fassung, die Mitglieder spielen */ livePrint: string | null; saving: boolean; dirty: boolean; error: { text: string; stale: boolean } | null; undos: number }

const WAIT_MS = 1200, RETRY_MS = 6000, TYPING_MS = 1500, MAX_UNDO = 60;

export class DraftStore {
  private view: DraftView;
  private listeners = new Set<() => void>();
  private past: Campaign[] = [];
  private last = { key: "", at: 0 };
  private edits = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private running: Promise<boolean> | null = null;

  constructor(readonly id: string, draft: Draft, private save: SaveFn, private now: () => number = Date.now) {
    this.view = { campaign: draft.campaign, stand: { stamp: draft.stamp, version: draft.version, status: draft.status }, livePrint: draft.livePrint, saving: false, dirty: false, error: null, undos: 0 };
  }

  get = (): DraftView => this.view;
  subscribe = (on: () => void): (() => void) => { this.listeners.add(on); return () => { this.listeners.delete(on); }; };
  private set(part: Partial<DraftView>) { this.view = { ...this.view, ...part }; this.listeners.forEach((l) => l()); }

  /** `key`: Änderungen am selben Feld kurz hintereinander zählen als ein Schritt */
  change = (part: Partial<Campaign>, key = ""): void => {
    const at = this.now();
    if (!key || key !== this.last.key || at - this.last.at > TYPING_MS) this.past = [...this.past.slice(1 - MAX_UNDO), this.view.campaign];
    this.last = { key, at };
    this.put({ ...this.view.campaign, ...part });
  };
  undo = (): void => {
    const before = this.past.pop();
    if (!before) return;
    this.last = { key: "", at: 0 };
    this.put(before);
  };
  private put(campaign: Campaign) {
    this.edits++;
    this.set({ campaign, dirty: true, undos: this.past.length });
    this.plan(WAIT_MS);
  }
  private plan(ms: number) {
    clearTimeout(this.timer);
    if (!this.view.error?.stale) this.timer = setTimeout(() => void this.flush(), ms);
  }

  /** Sofort sichern. false: hat nicht geklappt, `error` sagt warum */
  flush = async (): Promise<boolean> => {
    clearTimeout(this.timer);
    while (this.running) await this.running;
    if (!this.view.dirty) return true;
    if (this.view.error?.stale) return false;
    return this.send(false).then((ok) => (ok && this.view.dirty ? this.flush() : ok));
  };
  publish = async (): Promise<boolean> => {
    clearTimeout(this.timer);
    while (this.running) await this.running;
    return !this.view.error?.stale && this.send(true);
  };
  withdrawn = (stamp: string): void => this.set({ stand: { ...this.view.stand, stamp, status: "zurueckgezogen" } });

  /** Ungespeichertes aufgeben: Beim nächsten Öffnen gilt der Stand vom Server */
  drop = (): void => { clearTimeout(this.timer); this.set({ dirty: false, saving: false, error: null }); if (open.get(this.id) === this) open.delete(this.id); };

  private send(publish: boolean): Promise<boolean> {
    const at = this.edits, { campaign, stand } = this.view;
    this.set({ saving: true });
    this.running = this.save(this.id, campaign, stand.stamp, publish).then((r) => {
      this.running = null;
      if (r.ok) {
        this.set({ saving: false, error: null, stand: r.data, dirty: this.edits !== at, ...(publish && { livePrint: campaignPrint(campaign) }) });
        if (this.edits !== at) this.plan(WAIT_MS);
      } else {
        this.set({ saving: false, error: { text: r.error, stale: r.stale } });
        if (this.view.dirty) this.plan(RETRY_MS);
      }
      return r.ok;
    });
    return this.running;
  }
}

const open = new Map<string, DraftStore>();
/** Nimmt den Stand im Browser weiter, solange der Server nichts Neueres hat (die Zurück-Taste zeigt eine alte Seite) */
export function openDraft(draft: Draft, save: SaveFn): DraftStore {
  const have = open.get(draft.id), v = have?.get();
  if (have && v && !v.error?.stale && (v.dirty || v.saving || v.stand.stamp >= draft.stamp)) return have;
  const store = new DraftStore(draft.id, draft, save);
  open.set(draft.id, store);
  return store;
}
