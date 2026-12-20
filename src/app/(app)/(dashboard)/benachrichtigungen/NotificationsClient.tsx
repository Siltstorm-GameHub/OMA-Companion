"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { NotificationGlyph } from "@/components/ui/Glyph";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Bell, Check, Loader2, Settings, Trash2 } from "@/components/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonClasses } from "@/components/ui/button-styles";
import { RelativeTime } from "@/components/RelativeTime";
import { PREF_CATEGORIES, PREF_KEY, type NotificationType, type PrefCategory } from "@/lib/notification-prefs";

type Notification = { id: string; type: string; title: string; body: string; url?: string | null; read: boolean; createdAt: string };

/** Kategorie einer gespeicherten Meldung (unbekannte Typen → "Nachrichten vom Team") */
const categoryOf = (type: string): PrefCategory => PREF_KEY[type as NotificationType] ?? "admin";

const DAY_FMT = new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Berlin" });
const DAY_KEY = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }); // YYYY-MM-DD

function dayLabel(dayKey: string, now: Date): string {
  const today = DAY_KEY.format(now);
  const yesterday = DAY_KEY.format(new Date(now.getTime() - 86_400_000));
  if (dayKey === today) return "Heute";
  if (dayKey === yesterday) return "Gestern";
  return DAY_FMT.format(new Date(`${dayKey}T12:00:00`));
}

/**
 * Benachrichtigungen als ganze Seite: dieselbe Quelle wie das Panel hinter der Glocke
 * (/api/notifications), mit Filter nach Thema und „Ungelesen“, nach Tagen gruppiert,
 * alles lesen/löschen und Link zu den Einstellungen.
 */
export default function NotificationsClient() {
  const router = useRouter();
  const [items, setItems] = useState<Notification[] | null>(null);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [category, setCategory] = useState<PrefCategory | "all">("all");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) { setItems([]); return; }
      const data = (await res.json()) as { notifications: Notification[] };
      setItems(data.notifications);
    } catch { setItems([]); }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- einmal laden beim Öffnen
  useEffect(() => { load(); }, [load]);

  const post = (url: string, body: unknown) =>
    fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => {});

  async function open(n: Notification) {
    if (!n.read) {
      setItems((prev) => prev?.map((x) => (x.id === n.id ? { ...x, read: true } : x)) ?? null);
      await post("/api/notifications/read", { id: n.id });
    }
    if (n.url) router.push(n.url);
  }
  async function markAll() {
    setItems((prev) => prev?.map((x) => ({ ...x, read: true })) ?? null);
    await post("/api/notifications/read", { all: true });
  }
  async function remove(id: string) {
    setItems((prev) => prev?.filter((x) => x.id !== id) ?? null);
    await post("/api/notifications/delete", { id });
  }
  async function removeAll() {
    if (!window.confirm("Alle Benachrichtigungen löschen?")) return;
    setItems([]);
    await post("/api/notifications/delete", { all: true });
  }

  const unread = items?.filter((n) => !n.read).length ?? 0;

  // Nur Themen anbieten, zu denen es Meldungen gibt — mit Zahl der ungelesenen
  const topics = useMemo(() => {
    const count = new Map<PrefCategory, { total: number; unread: number }>();
    for (const n of items ?? []) {
      const c = categoryOf(n.type);
      const e = count.get(c) ?? { total: 0, unread: 0 };
      e.total++;
      if (!n.read) e.unread++;
      count.set(c, e);
    }
    return PREF_CATEGORIES.filter((c) => count.has(c.key)).map((c) => ({ ...c, ...count.get(c.key)! }));
  }, [items]);
  const activeCategory = category !== "all" && topics.some((t) => t.key === category) ? category : "all";

  const groups = useMemo(() => {
    const now = new Date();
    const out: { key: string; label: string; list: Notification[] }[] = [];
    for (const n of items ?? []) {
      if (unreadOnly && n.read) continue;
      if (activeCategory !== "all" && categoryOf(n.type) !== activeCategory) continue;
      const key = DAY_KEY.format(new Date(n.createdAt));
      const last = out[out.length - 1];
      if (last?.key === key) last.list.push(n);
      else out.push({ key, label: dayLabel(key, now), list: [n] });
    }
    return out;
  }, [items, unreadOnly, activeCategory]);

  const chip = (active: boolean) =>
    `inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors ${
      active ? "border-primary/40 bg-primary-soft text-primary-fg" : "border-line bg-surface text-gray-300 hover:border-line-strong hover:bg-surface-2"
    }`;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Benachrichtigungen"
        description={unread > 0 ? `${unread} ungelesen` : "Alles gelesen"}
        actions={<Link href="/profile?tab=einstellungen#notifications" className={buttonClasses("secondary", "md")}><Settings className="w-4 h-4" /> Einstellungen</Link>}
      />

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" aria-pressed={!unreadOnly} onClick={() => setUnreadOnly(false)} className={chip(!unreadOnly)}>Alle</button>
          <button type="button" aria-pressed={unreadOnly} onClick={() => setUnreadOnly(true)} className={chip(unreadOnly)}>
            Ungelesen{unread ? ` (${unread})` : ""}
          </button>
          <div className="ml-auto flex gap-2">
            {unread > 0 && <button type="button" onClick={markAll} className={buttonClasses("ghost", "sm")}><Check className="w-4 h-4" /> Alle gelesen</button>}
            {(items?.length ?? 0) > 0 && <button type="button" onClick={removeAll} className={buttonClasses("ghost", "sm")}><Trash2 className="w-4 h-4" /> Alle löschen</button>}
          </div>
        </div>

        {topics.length > 1 && (
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Nach Thema filtern">
            <button type="button" aria-pressed={activeCategory === "all"} onClick={() => setCategory("all")} className={chip(activeCategory === "all")}>
              Alle Themen
            </button>
            {topics.map((t) => (
              <button key={t.key} type="button" aria-pressed={activeCategory === t.key}
                onClick={() => setCategory(activeCategory === t.key ? "all" : t.key)} className={chip(activeCategory === t.key)}>
                {t.label}
                {t.unread > 0 && <span className="rounded-full bg-live/20 px-1.5 text-xs text-fg">{t.unread}</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      {items === null ? (
        <div className="flex justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-primary-fg" /></div>
      ) : groups.length === 0 ? (
        <div className="rounded-card border border-line bg-surface px-6 py-12 text-center">
          <span className="mx-auto mb-4 grid size-14 place-items-center rounded-card bg-primary-soft text-primary-fg"><Bell className="size-6" /></span>
          <p className="text-base font-extrabold text-fg">{unreadOnly ? "Nichts Ungelesenes" : "Noch keine Benachrichtigungen"}</p>
          <p className="mt-1 text-sm text-muted">Hier landet alles zu deinen Events, Teams, Münzen, Quests und Clips.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <section key={g.key} aria-label={g.label}>
              <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-subtle">{g.label}</h2>
              <ul className="rounded-card border border-line bg-surface divide-y divide-line overflow-hidden">
                {g.list.map((n) => (
                  <li key={n.id} className={`group flex items-start gap-3 px-4 py-3.5 ${n.read ? "" : "bg-primary-soft/40"}`}>
                    <span className="grid size-10 shrink-0 place-items-center rounded-control bg-primary-soft text-primary-fg"><NotificationGlyph type={n.type} className="size-[1.125rem]" /></span>
                    <button type="button" onClick={() => open(n)} className="min-w-0 flex-1 text-left">
                      <span className="flex items-center gap-2">
                        <span className={`truncate text-sm ${n.read ? "font-semibold text-gray-200" : "font-extrabold text-fg"}`}>{n.title}</span>
                        {!n.read && <span className="size-2 shrink-0 rounded-full bg-live" aria-label="ungelesen" />}
                      </span>
                      <span className="mt-0.5 block text-sm text-muted line-clamp-2">{n.body}</span>
                      <span className="mt-1 block text-xs text-subtle"><RelativeTime date={n.createdAt} /></span>
                    </button>
                    <button type="button" onClick={() => remove(n.id)} aria-label="Benachrichtigung löschen"
                      className="grid size-9 shrink-0 place-items-center rounded-control text-subtle hover:bg-surface-2 hover:text-fg">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {(items?.length ?? 0) >= 150 && (
            <p className="text-center text-xs text-subtle">Es werden die letzten 150 Benachrichtigungen angezeigt.</p>
          )}
        </div>
      )}
    </div>
  );
}
