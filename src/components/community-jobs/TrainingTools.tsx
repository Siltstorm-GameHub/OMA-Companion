"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ChevronRight, Copy, Star } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { NumberInput } from "@/components/ui/NumberInput";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import VotesModal from "@/components/community-jobs/VotesModal";
import { formatFixed } from "@/lib/format-number";
import { formatBerlinDate, formatBerlinDateTime } from "@/lib/time";

/** "Anderen helfen" (/community-board/buero/helfen): Trainings-Termine anlegen, ändern, besuchen und erhaltene Bewertungen. */

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error ?? "Etwas ist schiefgelaufen");
  return data as T;
}

/** Vorbelegung für einen neuen Termin (z. B. beim Duplizieren) */
export interface TrainingPrefill {
  title?: string; body?: string; startAt?: string; capacity?: string; eventId?: string; meetingUrl?: string;
}

interface EventOption { id: string; title: string; startAt: string }

function EditDeleteBar({
  onEdit, onDelete,
}: { onEdit: () => void; onDelete: () => void }) {
  return (
    <span className="flex items-center gap-1.5 shrink-0">
      <button onClick={onEdit} className="text-xs text-subtle hover:text-primary transition-colors">Bearbeiten</button>
      <button onClick={onDelete} className="text-xs text-subtle hover:text-red-400 transition-colors">Löschen</button>
    </span>
  );
}

interface TrainingSession {
  id: string; title: string; description?: string | null; eventId?: string | null; seriesId?: string | null; meetingUrl?: string | null;
  startAt: string; capacity: number | null;
  isMine: boolean; signedUp: boolean; onWaitlist?: boolean; waitlistCount?: number;
  coach: { id: string; username: string | null; name: string | null };
  _count: { signups: number };
  participants?: { id: string; username: string | null; name: string | null }[];
}

function pad2(n: number): string { return String(n).padStart(2, "0"); }
/** Wert für <input type="datetime-local"> (lokale Zeit des Browsers). */
function toLocalInput(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
function defaultTrainingStart(): string {
  const d = new Date(Date.now() + 86_400_000);
  d.setHours(18, 0, 0, 0);
  return toLocalInput(d);
}

const INPUT_CLS = "bg-surface-2 border border-line rounded-control px-2 py-1 text-xs text-fg focus:outline-none focus:border-primary";

function MeetingLink({ url }: { url?: string | null }) {
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="text-primary-fg hover:text-primary-fg underline underline-offset-2" onClick={e => e.stopPropagation()}>
      Treffpunkt
    </a>
  );
}

export function TrainingSessionList({ onDuplicate }: { onDuplicate?: (prefill: TrainingPrefill) => void }) {
  const [promo, setPromo] = useState<{ requested: string[]; promoted: string[] }>({ requested: [], promoted: [] });
  function loadPromo() {
    api<{ requested: string[]; promoted: string[] }>("/api/community-jobs/promotion-requests?scope=mine").then(setPromo).catch(() => {});
  }
  useEffect(loadPromo, []);
  async function requestPromo(sessionId: string) {
    const note = prompt("Kurze Notiz an die anderen (optional, z.B. Zielgruppe):") ?? undefined;
    try {
      await api("/api/community-jobs/promotion-requests", { method: "POST", body: JSON.stringify({ trainingSessionId: sessionId, note }) });
      toast.success("Werbe-Anfrage verschickt");
      loadPromo();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
  }
  const [items, setItems] = useState<TrainingSession[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState({ title: "", startAt: "", capacity: "", meetingUrl: "", message: "", wholeSeries: false });
  const [deleting, setDeleting] = useState<{ id: string; message: string } | null>(null);
  const [openParticipants, setOpenParticipants] = useState<string | null>(null);
  const { confirm, ConfirmDialogElement } = useConfirm();

  function reload() {
    api<{ sessions: TrainingSession[] }>("/api/community-jobs/coach/training-sessions").then(d => setItems(d.sessions)).catch(() => setItems([]));
  }
  useEffect(reload, []);

  async function run(id: string, fn: () => Promise<unknown>, successMsg: string) {
    setBusy(id);
    try {
      await fn();
      toast.success(successMsg);
      reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Fehlgeschlagen");
    } finally {
      setBusy(null);
    }
  }

  function startEdit(s: TrainingSession) {
    setEditing(s.id);
    setDeleting(null);
    setForm({
      title: s.title, startAt: toLocalInput(new Date(s.startAt)), capacity: s.capacity != null ? String(s.capacity) : "",
      meetingUrl: s.meetingUrl ?? "", message: "", wholeSeries: false,
    });
  }
  async function save(s: TrainingSession) {
    await run(s.id, async () => {
      await api(`/api/community-jobs/coach/training-sessions/${s.id}`, {
        method: "PATCH", body: JSON.stringify({
          title: form.title, startAt: new Date(form.startAt).toISOString(),
          capacity: form.capacity.trim() ? Number(form.capacity) : null,
          meetingUrl: form.meetingUrl.trim() || null,
          scope: form.wholeSeries ? "series" : "single", message: form.message.trim() || undefined,
        }),
      });
      setEditing(null);
    }, form.wholeSeries ? "Serie gespeichert" : "Gespeichert");
  }
  async function remove(s: TrainingSession) {
    // Termine einer Serie: Auswahl "nur dieser" / "ab hier alle" inline statt einfachem Bestätigen.
    if (s.seriesId) { setDeleting({ id: s.id, message: "" }); setEditing(null); return; }
    const ok = await confirm({
      title: "Termin löschen?",
      description: `„${s.title}“ wird gelöscht${s._count.signups > 0 ? ` — ${s._count.signups} angemeldete Teilnehmer werden benachrichtigt` : ""}.`,
      confirmLabel: "Löschen", variant: "danger",
    });
    if (!ok) return;
    await run(s.id, () => api(`/api/community-jobs/coach/training-sessions/${s.id}`, { method: "DELETE" }), "Gelöscht");
  }
  async function removeSeries(s: TrainingSession, scope: "single" | "series", message: string) {
    const qs = new URLSearchParams({ scope });
    if (message.trim()) qs.set("message", message.trim());
    setDeleting(null);
    await run(s.id, () => api(`/api/community-jobs/coach/training-sessions/${s.id}?${qs}`, { method: "DELETE" }), scope === "series" ? "Serie abgesagt" : "Gelöscht");
  }

  if (!items) return null;
  const mine = items.filter(s => s.isMine);
  const others = items.filter(s => !s.isMine);
  if (items.length === 0) return <p className="text-xs text-subtle">Keine anstehenden Trainings-Termine.</p>;

  return (
    <div className="space-y-3">
      {mine.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-subtle uppercase tracking-widest">Meine Termine</p>
          {mine.map(s => editing === s.id ? (
            <div key={s.id} className="space-y-1.5 bg-surface-2 rounded-lg p-2">
              <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Titel" className={`w-full ${INPUT_CLS}`} />
              <div className="flex flex-wrap items-center gap-2">
                <input type="datetime-local" value={form.startAt} onChange={e => setForm(f => ({ ...f, startAt: e.target.value }))} className={INPUT_CLS} />
                <label className="flex items-center gap-1 text-xs text-subtle">
                  Plätze
                  <NumberInput min={1} value={form.capacity} placeholder="∞" onChange={e => setForm(f => ({ ...f, capacity: e.target.value }))} className={`w-16 ${INPUT_CLS}`} />
                </label>
              </div>
              <input value={form.meetingUrl} onChange={e => setForm(f => ({ ...f, meetingUrl: e.target.value }))} placeholder="Treffpunkt-Link (z.B. Discord-Voice-Kanal)" className={`w-full ${INPUT_CLS}`} />
              <input value={form.message} onChange={e => setForm(f => ({ ...f, message: e.target.value }))} maxLength={200} placeholder="Hinweis an die Teilnehmer (optional)" className={`w-full ${INPUT_CLS}`} />
              {s.seriesId && (
                <label className="flex items-center gap-1.5 text-xs text-muted">
                  <input type="checkbox" checked={form.wholeSeries} onChange={e => setForm(f => ({ ...f, wholeSeries: e.target.checked }))} />
                  Für diesen und alle folgenden Termine der Serie übernehmen (Zeit wird um dieselbe Differenz verschoben)
                </label>
              )}
              <div className="flex justify-end gap-1.5">
                <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>Abbrechen</Button>
                <Button size="sm" loading={busy === s.id} disabled={!form.title.trim() || !form.startAt} onClick={() => save(s)}>Speichern</Button>
              </div>
            </div>
          ) : deleting?.id === s.id ? (
            <div key={s.id} className="space-y-1.5 bg-red-500/[0.06] border border-red-500/20 rounded-lg p-2">
              <p className="text-xs text-fg/90">„{s.title}“ gehört zu einer Serie. Was absagen?</p>
              <input value={deleting.message} onChange={e => setDeleting({ id: s.id, message: e.target.value })} maxLength={200}
                placeholder="Hinweis an die Teilnehmer (optional)" className={`w-full ${INPUT_CLS}`} />
              <div className="flex flex-wrap justify-end gap-1.5">
                <Button size="sm" variant="ghost" onClick={() => setDeleting(null)}>Abbrechen</Button>
                <Button size="sm" variant="outline" onClick={() => removeSeries(s, "single", deleting.message)}>Nur diesen Termin</Button>
                <Button size="sm" variant="danger" onClick={() => removeSeries(s, "series", deleting.message)}>Diesen + alle folgenden</Button>
              </div>
            </div>
          ) : (
            <div key={s.id} className="space-y-1">
              <div className="flex flex-col gap-1 text-xs sm:flex-row sm:items-center sm:justify-between sm:gap-2">
                <span className="min-w-0 break-words text-fg/85 sm:truncate">
                  {s.title} — {formatBerlinDateTime(s.startAt)}
                  {s.seriesId && <span className="text-subtle"> · Serie</span>}
                  {s.meetingUrl && <> · <MeetingLink url={s.meetingUrl} /></>}
                </span>
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:shrink-0 sm:gap-x-2">
                  <button onClick={() => setOpenParticipants(openParticipants === s.id ? null : s.id)}
                    className="text-subtle hover:text-primary transition-colors" aria-expanded={openParticipants === s.id}>
                    {s._count.signups}{s.capacity != null ? `/${s.capacity}` : ""} angemeldet{(s.waitlistCount ?? 0) > 0 ? ` · ${s.waitlistCount} wartend` : ""}
                  </button>
                  {onDuplicate && (
                    <button title="Duplizieren (Vorschlag: eine Woche später)" aria-label="Termin duplizieren"
                      onClick={() => onDuplicate({
                        title: s.title, body: s.description ?? "",
                        startAt: toLocalInput(new Date(new Date(s.startAt).getTime() + 7 * 86_400_000)),
                        capacity: s.capacity != null ? String(s.capacity) : undefined, eventId: s.eventId ?? undefined,
                        meetingUrl: s.meetingUrl ?? undefined,
                      })}
                      className="p-1 text-subtle hover:text-primary transition-colors">
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {promo.promoted.includes(s.id)
                    ? <span className="text-xs text-success">✓ beworben</span>
                    : promo.requested.includes(s.id)
                      ? <span className="text-xs text-coin">Werbung angefragt</span>
                      : <button onClick={() => requestPromo(s.id)} title="Andere bitten, diesen Termin zu bewerben" className="text-xs text-subtle hover:text-primary transition-colors">Werbung anfragen</button>}
                  <EditDeleteBar onEdit={() => startEdit(s)} onDelete={() => remove(s)} />
                </span>
              </div>
              {openParticipants === s.id && (
                <p className="pl-3 text-xs text-subtle">
                  {s.participants && s.participants.length > 0
                    ? s.participants.map(p => p.username ?? p.name ?? "?").join(", ")
                    : "Noch keine Anmeldungen."}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {others.length > 0 && (
        <div className="space-y-1.5">
          {mine.length > 0 && <p className="text-xs font-semibold text-subtle uppercase tracking-widest">Weitere Termine</p>}
          {others.map(s => {
            const full = s.capacity != null && s._count.signups >= s.capacity;
            return (
              <div key={s.id} className="flex flex-col gap-1 text-xs sm:flex-row sm:items-center sm:justify-between sm:gap-2">
                <span className="min-w-0 break-words text-fg/85 sm:truncate">{s.title} — {formatBerlinDateTime(s.startAt)}
                  <span className="text-subtle"> · {s.coach.username ?? s.coach.name}</span>
                  {s.signedUp && s.meetingUrl && <> · <MeetingLink url={s.meetingUrl} /></>}
                </span>
                <span className="flex items-center gap-2 shrink-0">
                  <span className="text-subtle">{s._count.signups}{s.capacity != null ? `/${s.capacity}` : ""} angemeldet</span>
                  {s.signedUp ? (
                    <Button size="sm" variant="ghost" disabled={busy === s.id}
                      onClick={() => run(s.id, () => api(`/api/community-jobs/coach/training-sessions/${s.id}/signup`, { method: "DELETE" }), "Abgemeldet")}>Abmelden</Button>
                  ) : s.onWaitlist ? (
                    <Button size="sm" variant="ghost" disabled={busy === s.id}
                      onClick={() => run(s.id, () => api(`/api/community-jobs/coach/training-sessions/${s.id}/waitlist`, { method: "DELETE" }), "Von der Warteliste entfernt")}>
                      Warteliste verlassen
                    </Button>
                  ) : full ? (
                    <Button size="sm" variant="outline" disabled={busy === s.id}
                      onClick={() => run(s.id, () => api(`/api/community-jobs/coach/training-sessions/${s.id}/waitlist`, { method: "POST" }), "Du stehst auf der Warteliste")}>
                      Auf Warteliste{(s.waitlistCount ?? 0) > 0 ? ` (${s.waitlistCount})` : ""}
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" disabled={busy === s.id}
                      onClick={() => run(s.id, () => api(`/api/community-jobs/coach/training-sessions/${s.id}/signup`, { method: "POST" }), "Angemeldet")}>
                      Anmelden
                    </Button>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      )}
      {ConfirmDialogElement}
    </div>
  );
}

export function CoachRatingsReceived() {
  const [items, setItems] = useState<{ id: string; stars: number; reason: string; rater: { username: string | null; name: string | null } }[] | null>(null);
  const [votesOpen, setVotesOpen] = useState(false);

  useEffect(() => {
    api<{ ratings: typeof items }>("/api/community-jobs/coach/ratings").then(d => setItems(d.ratings)).catch(() => {});
  }, []);

  if (!items) return null;
  const average = items.length > 0 ? items.reduce((sum, r) => sum + r.stars, 0) / items.length : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-subtle uppercase tracking-widest">Meine Bewertungen</p>
        {items.length > 0 && <Button size="sm" variant="ghost" onClick={() => setVotesOpen(true)}>Ansehen</Button>}
      </div>
      {items.length === 0 && <p className="text-xs text-subtle">Noch keine Bewertungen erhalten.</p>}
      {items.length > 0 && (
        <>
          <p className="text-xs text-fg/85 flex items-center gap-1">
            <Star className="w-3.5 h-3.5 text-coin fill-amber-400" />
            <span className="font-semibold">{formatFixed(average, 1)}</span>
            <span className="text-subtle">· {items.length} {items.length === 1 ? "Bewertung" : "Bewertungen"}</span>
          </p>
          <div className="space-y-1">
            {items.slice(0, 5).map(r => (
              <div key={r.id} className="text-xs text-subtle flex items-start gap-2">
                <span className="text-coin shrink-0">{"★".repeat(r.stars)}<span className="text-gray-700">{"★".repeat(5 - r.stars)}</span></span>
                <span className="min-w-0">
                  <span className="text-muted">{r.rater.username ?? r.rater.name ?? "?"}:</span> {r.reason}
                </span>
              </div>
            ))}
            {items.length > 5 && <p className="text-xs text-subtle">+{items.length - 5} weitere unter „Ansehen“</p>}
          </div>
        </>
      )}
      <VotesModal open={votesOpen} onClose={() => setVotesOpen(false)}
        fetchUrl="/api/community-jobs/coach/ratings" listKey="ratings" voterField="rater" />
    </div>
  );
}

interface DiscordChannel { id: string; name: string; category: string | null }

/** Neuer Trainings-Termin, auf Wunsch wöchentlich wiederholt und zu einem Event. */
export function TrainingForm({ prefill, onDone, onCancel }: { prefill?: TrainingPrefill; onDone: () => void; onCancel: () => void }) {
  const [title, setTitle] = useState(prefill?.title ?? "");
  const [body, setBody] = useState(prefill?.body ?? "");
  const [busy, setBusy] = useState(false);
  const [channels, setChannels] = useState<DiscordChannel[]>([]);
  const [channelId, setChannelId] = useState("");
  const [startAt, setStartAt] = useState(() => prefill?.startAt ?? defaultTrainingStart());
  const [capacity, setCapacity] = useState(prefill?.capacity ?? "");
  const [coachEventId, setCoachEventId] = useState(prefill?.eventId ?? "");
  const [repeatWeeks, setRepeatWeeks] = useState(1);
  const [meetingUrl, setMeetingUrl] = useState(prefill?.meetingUrl ?? "");
  const [events, setEvents] = useState<EventOption[]>([]);

  useEffect(() => {
    api<{ channels: DiscordChannel[] }>("/api/community-jobs/discord-channels").then(d => setChannels(d.channels)).catch(() => {});
    api<EventOption[]>("/api/events").then(all => {
      const upcoming = all.filter(e => new Date(e.startAt).getTime() > Date.now());
      setEvents(upcoming);
      // Vom Event aus gestartet (Empfehlung): Titel vorschlagen, wenn noch keiner da ist.
      const preset = upcoming.find(e => e.id === prefill?.eventId);
      if (preset) setTitle(t => t || `Vorbereitung: ${preset.title}`);
    }).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- nur beim Öffnen laden

  async function submit() {
    setBusy(true);
    try {
      await api("/api/community-jobs/coach/training-sessions", {
        method: "POST", body: JSON.stringify({
          title, description: body, startAt: new Date(startAt).toISOString(),
          capacity: capacity.trim() ? Number(capacity) : undefined,
          eventId: coachEventId || undefined, repeatWeeks: repeatWeeks > 1 ? repeatWeeks : undefined,
          meetingUrl: meetingUrl.trim() || undefined,
          discordChannelId: channelId || undefined,
        }),
      });
      toast.success("Training ist online");
      onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Fehlgeschlagen");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Titel"
        className="w-full bg-surface-2 border border-line rounded-control px-3 py-2 text-sm text-fg placeholder:text-subtle focus:outline-none focus:border-primary" />
      <textarea value={body} onChange={e => setBody(e.target.value)} placeholder="Was habt ihr vor, und für wen ist es gedacht?" rows={5}
        className="w-full bg-surface-2 border border-line rounded-control px-3 py-2 text-sm text-fg placeholder:text-subtle focus:outline-none focus:border-primary resize-none" />
      <div className="flex flex-wrap items-end gap-3">
        <label className="space-y-1 text-xs text-subtle">
          Beginn
          <input type="datetime-local" value={startAt} min={toLocalInput(new Date())} onChange={e => setStartAt(e.target.value)}
            className="block bg-surface-2 border border-line rounded-control px-3 py-2 text-sm text-fg focus:outline-none focus:border-primary" />
        </label>
        <label className="space-y-1 text-xs text-subtle">
          Plätze (optional)
          <NumberInput min={1} value={capacity} placeholder="unbegrenzt" onChange={e => setCapacity(e.target.value)}
            className="block w-28 bg-line border border-line-strong rounded-lg px-3 py-2 text-sm text-fg placeholder:text-subtle focus:outline-none focus:border-primary/40" />
        </label>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="space-y-1 text-xs text-subtle flex-1 min-w-[200px]">
          Vorbereitung für Event (optional)
          <Select value={coachEventId} className="w-full" onChange={e => {
            setCoachEventId(e.target.value);
            const ev = events.find(x => x.id === e.target.value);
            if (ev) setTitle(t => t || `Vorbereitung: ${ev.title}`);
          }}>
            <option value="">Kein Event</option>
            {events.map(ev => <option key={ev.id} value={ev.id}>{ev.title} — {formatBerlinDate(ev.startAt)}</option>)}
          </Select>
        </label>
        <label className="space-y-1 text-xs text-subtle">
          Wiederholung
          <Select value={String(repeatWeeks)} className="w-full" onChange={e => setRepeatWeeks(Number(e.target.value))}>
            <option value="1">Einmalig</option>
            <option value="4">Wöchentlich, 4 Termine</option>
            <option value="8">Wöchentlich, 8 Termine</option>
          </Select>
        </label>
      </div>
      <input value={meetingUrl} onChange={e => setMeetingUrl(e.target.value)} maxLength={300} placeholder="Treffpunkt-Link (optional, z.B. Discord-Voice-Kanal)"
        className="w-full bg-surface-2 border border-line rounded-control px-3 py-2 text-sm text-fg placeholder:text-subtle focus:outline-none focus:border-primary" />
      {channels.length > 0 && (
        <Select value={channelId} onChange={e => setChannelId(e.target.value)} className="w-full">
          <option value="">Keine Discord-Ankündigung</option>
          {channels.map(c => <option key={c.id} value={c.id}>{c.category ? `${c.category} / ` : ""}#{c.name}</option>)}
        </Select>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>Abbrechen</Button>
        <Button loading={busy} disabled={!title.trim() || !body.trim() || !startAt} icon={<ChevronRight className="w-3.5 h-3.5" />} onClick={submit}>
          Veröffentlichen
        </Button>
      </div>
    </div>
  );
}
