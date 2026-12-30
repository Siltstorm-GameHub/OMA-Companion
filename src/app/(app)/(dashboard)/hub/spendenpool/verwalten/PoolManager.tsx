"use client";
import { GoldColor as Euro } from "@/components/icons-color";
import { useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";
import { TrendingDown } from "@/components/icons";
import { Trash2, Plus, ShoppingCart, Wallet, Lightbulb, Pencil, Check, X } from "@/components/icons";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import { formatBerlinDate, getBerlinDateParts } from "@/lib/time";
import { NumberInput } from "@/components/ui/NumberInput";
import FixedCosts, { type FixedCost } from "./FixedCosts";

const MONTH_NAMES = ["Januar", "Februar", "März", "April", "Mai", "Juni",
  "Juli", "August", "September", "Oktober", "November", "Dezember"];

type Donation = {
  id: string; userId: string; amount: number; month: number; year: number;
  note: string | null; createdAt: Date | string;
  user: { id: string; name: string | null; image: string | null };
};
type Expense = {
  id: string; title: string; description: string | null;
  amount: number; date: Date | string; fixedCostId?: string | null;
};
type Idea = { id: string; title: string; description: string | null; estimatedCost: number | null };
type User = { id: string; name: string | null; image: string | null };

const now = new Date();
const nowBerlin = getBerlinDateParts(now);

function fmt(n: number) {
  return n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function Input({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs text-subtle mb-1 block">{label}</label>
      {children}
    </div>
  );
}

const fieldCls = "w-full rounded-control border border-line-strong bg-surface-2 py-2.5 text-sm text-fg outline-none focus:border-primary";
const inputCls = `${fieldCls} px-3`;
const euroCls = `${fieldCls} pl-8 pr-3`;

const TABS = [
  { key: "bookings", label: "Spenden & Ausgaben" },
  { key: "fixed", label: "Laufende Kosten" },
  { key: "goals", label: "Ziele" },
] as const;

/** Pflege des Spendenpools (nur Kassenwart und Admins, /hub/spendenpool/verwalten). */
export default function PoolManager({
  donations: initial,
  users,
  expenses: initialExpenses,
  ideas: initialIdeas,
  fixedCosts,
}: {
  donations: Donation[];
  users: User[];
  expenses: Expense[];
  ideas: Idea[];
  fixedCosts: FixedCost[];
}) {
  const router = useRouter();
  const { confirm, ConfirmDialogElement } = useConfirm();
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("bookings");
  const [donations, setDonations] = useState(initial);
  const [expenses,  setExpenses]  = useState(initialExpenses);
  const [ideas,     setIdeas]     = useState(initialIdeas);
  const [isPending, startTransition] = useTransition();

  // Donation form
  const [userId, setUserId] = useState("");
  const [amount, setAmount] = useState("");
  const [month,  setMonth]  = useState(nowBerlin.month);
  const [year,   setYear]   = useState(nowBerlin.year);
  const [note,   setNote]   = useState("");

  // Expense form
  const [exTitle, setExTitle]  = useState("");
  const [exDesc,  setExDesc]   = useState("");
  const [exAmt,   setExAmt]    = useState("");
  const [exDate,  setExDate]   = useState(`${nowBerlin.year}-${String(nowBerlin.month).padStart(2, "0")}-${String(nowBerlin.day).padStart(2, "0")}`);

  // Idea form
  const [ideaTitle, setIdeaTitle] = useState("");
  const [ideaDesc,  setIdeaDesc]  = useState("");
  const [ideaCost,  setIdeaCost]  = useState("");

  // Inline editing
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc,  setEditDesc]  = useState("");
  const [editCost,  setEditCost]  = useState("");

  const totalPool  = donations.reduce((s, d) => s + d.amount, 0);
  const totalSpent = expenses.reduce((s, e) => s + e.amount, 0);
  const balance    = totalPool - totalSpent;
  const years = [nowBerlin.year + 1, nowBerlin.year, nowBerlin.year - 1];

  async function handleAddDonation(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !amount) return;
    startTransition(async () => {
      const res = await fetch("/api/admin/donations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, amount: parseFloat(amount), month, year, note: note || null }),
      });
      if (!res.ok) { toast.error("Fehler beim Speichern"); return; }
      toast.success("Spende eingetragen");
      setAmount(""); setNote(""); setUserId("");
      router.refresh();
      const updated = await fetch("/api/admin/donations").then(r => r.json());
      setDonations(updated);
    });
  }

  async function handleDeleteDonation(d: Donation) {
    const { id } = d;
    if (!(await confirm({ title: "Spende löschen?", description: `${fmt(d.amount)} € von ${d.user.name ?? "Unbekannt"} (${MONTH_NAMES[d.month - 1]} ${d.year}) wird endgültig entfernt.`, confirmLabel: "Löschen", variant: "danger" }))) return;
    startTransition(async () => {
      const res = await fetch(`/api/admin/donations/${id}`, { method: "DELETE" });
      if (!res.ok) { toast.error("Löschen fehlgeschlagen"); return; }
      toast.success("Spende gelöscht");
      setDonations(prev => prev.filter(d => d.id !== id));
    });
  }

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    if (!exTitle || !exAmt || !exDate) return;
    startTransition(async () => {
      const res = await fetch("/api/admin/donations/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: exTitle, description: exDesc || null, amount: parseFloat(exAmt), date: exDate }),
      });
      if (!res.ok) { toast.error("Fehler beim Speichern"); return; }
      toast.success("Ausgabe eingetragen");
      setExTitle(""); setExDesc(""); setExAmt(""); setExDate(now.toISOString().slice(0, 10));
      const updated = await fetch("/api/admin/donations/expenses").then(r => r.json());
      setExpenses(updated);
    });
  }

  async function handleDeleteExpense(e: Expense) {
    const { id } = e;
    if (!(await confirm({ title: "Ausgabe löschen?", description: `„${e.title}“ über ${fmt(e.amount)} € wird endgültig entfernt.`, confirmLabel: "Löschen", variant: "danger" }))) return;
    startTransition(async () => {
      const res = await fetch(`/api/admin/donations/expenses/${id}`, { method: "DELETE" });
      if (!res.ok) { toast.error("Löschen fehlgeschlagen"); return; }
      toast.success("Ausgabe gelöscht");
      setExpenses(prev => prev.filter(e => e.id !== id));
    });
  }

  async function handleAddIdea(e: React.FormEvent) {
    e.preventDefault();
    if (!ideaTitle.trim()) return;
    startTransition(async () => {
      const res = await fetch("/api/admin/donations/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: ideaTitle, description: ideaDesc || null, estimatedCost: ideaCost || null }),
      });
      if (!res.ok) { toast.error("Fehler beim Speichern"); return; }
      const idea = await res.json();
      setIdeas(prev => [...prev, idea]);
      setIdeaTitle(""); setIdeaDesc(""); setIdeaCost("");
      router.refresh();
    });
  }

  async function handleDeleteIdea({ id, title }: Idea) {
    if (!(await confirm({ title: "Ziel löschen?", description: `„${title}“ wird endgültig entfernt.`, confirmLabel: "Löschen", variant: "danger" }))) return;
    startTransition(async () => {
      const res = await fetch(`/api/admin/donations/ideas/${id}`, { method: "DELETE" });
      if (!res.ok) { toast.error("Löschen fehlgeschlagen"); return; }
      setIdeas(prev => prev.filter(i => i.id !== id));
      router.refresh();
    });
  }

  function startEdit(idea: Idea) {
    setEditingId(idea.id);
    setEditTitle(idea.title);
    setEditDesc(idea.description ?? "");
    setEditCost(idea.estimatedCost != null ? String(idea.estimatedCost) : "");
  }

  async function handleSaveEdit(id: string) {
    startTransition(async () => {
      const res = await fetch(`/api/admin/donations/ideas/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: editTitle, description: editDesc || null, estimatedCost: editCost || null }),
      });
      if (!res.ok) { toast.error("Fehler beim Speichern"); return; }
      const updated = await res.json();
      setIdeas(prev => prev.map(i => i.id === id ? updated : i));
      setEditingId(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      {ConfirmDialogElement}

      {/* Bilanz-Karten */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Einnahmen", value: totalPool, icon: Euro, color: "var(--color-primary)", bg: "color-mix(in srgb, var(--color-primary) 8%, transparent)", border: "color-mix(in srgb, var(--color-primary) 18%, transparent)" },
          { label: "Ausgaben",  value: totalSpent, icon: TrendingDown, color: "#f87171", bg: "rgba(239,68,68,0.06)", border: "rgba(239,68,68,0.15)" },
          { label: "Guthaben",  value: balance, icon: Wallet, color: balance >= 0 ? "#4ade80" : "#f87171", bg: balance >= 0 ? "rgba(74,222,128,0.07)" : "rgba(239,68,68,0.07)", border: balance >= 0 ? "rgba(74,222,128,0.18)" : "rgba(239,68,68,0.18)" },
        ].map(({ label, value, icon: Icon, color, bg, border }) => (
          <div key={label} className="rounded-2xl p-4 text-center" style={{ background: bg, border: `1px solid ${border}` }}>
            <Icon className="w-4 h-4 mx-auto mb-1.5" style={{ color }} />
            <p className="text-xs text-subtle mb-1">{label}</p>
            <p className="text-lg font-extrabold text-fg tabular-nums">{fmt(Math.abs(value))} <span className="text-sm" style={{ color }}>€</span></p>
          </div>
        ))}
      </div>

      <nav aria-label="Bereich" className="flex flex-wrap gap-1.5">
        {TABS.map((t) => (
          <button key={t.key} type="button" onClick={() => setTab(t.key)} aria-pressed={tab === t.key}
            className={`inline-flex min-h-9 items-center rounded-full border px-3.5 text-sm font-semibold transition-colors ${
              tab === t.key ? "border-primary/40 bg-primary-soft text-primary-fg" : "border-line bg-surface text-muted hover:border-line-strong hover:text-fg"
            }`}>{t.label}</button>
        ))}
      </nav>

      {/* Ausgeblendet statt ausgebaut, damit Eingaben und gebuchte Änderungen beim Wechsel erhalten bleiben */}
      <div hidden={tab !== "bookings"}>
        <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
          <div className="space-y-6">
            {/* ── Spende eintragen ─────────────────────────────────────── */}
            <form onSubmit={handleAddDonation} className="rounded-card border border-line bg-surface p-4 sm:p-5 space-y-4">
              <h2 className="text-sm font-semibold text-muted flex items-center gap-2">
                <Plus className="w-4 h-4 text-primary" /> Spende eintragen
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <Input label="Spender">
                    <select value={userId} onChange={e => setUserId(e.target.value)} required
                      className={inputCls}>
                      <option value="">– User auswählen –</option>
                      {users.map(u => <option key={u.id} value={u.id}>{u.name ?? u.id}</option>)}
                    </select>
                  </Input>
                </div>
                <Input label="Betrag (€)">
                  <div className="relative">
                    <Euro className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-subtle" />
                    <NumberInput min="0.01" step="0.01" value={amount}
                      onChange={e => setAmount(e.target.value)} required placeholder="5.00"
                      className={euroCls} />
                  </div>
                </Input>
                <Input label="Monat">
                  <select value={month} onChange={e => setMonth(Number(e.target.value))}
                    className={inputCls}>
                    {MONTH_NAMES.map((n, i) => <option key={i + 1} value={i + 1}>{n}</option>)}
                  </select>
                </Input>
                <Input label="Jahr">
                  <select value={year} onChange={e => setYear(Number(e.target.value))}
                    className={inputCls}>
                    {years.map(y => <option key={y} value={y}>{y}</option>)}
                  </select>
                </Input>
                <div className="col-span-2">
                  <Input label="Notiz (optional, nur fürs Team)">
                    <input type="text" value={note} onChange={e => setNote(e.target.value)}
                      placeholder="z.B. PayPal-Referenz" className={inputCls} />
                  </Input>
                </div>
              </div>
              <Button type="submit" className="w-full" loading={isPending}>Spende eintragen</Button>
            </form>

            {/* ── Spenden-Liste ────────────────────────────────────────── */}
            <section>
              <h2 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">Alle Spenden</h2>
              {donations.length === 0 ? (
                <p className="text-sm text-subtle text-center py-6">Noch keine Spenden eingetragen.</p>
              ) : (
                <div className="space-y-2">
                  {donations.map(d => (
                    <div key={d.id} className="flex items-center gap-3 rounded-card border border-line bg-surface px-4 py-3">
                      <Link href={`/profile/${d.user.id}`} className="flex items-center gap-3 flex-1 min-w-0 hover:opacity-80 transition-opacity">
                        {d.user.image ? (
                          <Image src={d.user.image} alt={d.user.name ?? ""} width={32} height={32} className="w-8 h-8 rounded-full shrink-0" />
                        ) : (
                          <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                            style={{ background: "linear-gradient(135deg,#0d9488,#115e59)" }}>
                            {d.user.name?.[0] ?? "?"}
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-fg truncate">{d.user.name ?? "Unbekannt"}</p>
                          <p className="text-xs text-subtle">
                            {MONTH_NAMES[d.month - 1]} {d.year}
                            {d.note && <span className="ml-1 text-subtle">· {d.note}</span>}
                          </p>
                        </div>
                      </Link>
                      <span className="text-sm font-bold text-primary shrink-0">{fmt(d.amount)} €</span>
                      <button onClick={() => handleDeleteDonation(d)} disabled={isPending} aria-label="Löschen"
                        className="text-subtle hover:text-red-400 transition-colors p-1.5 rounded-lg hover:bg-red-500/10 shrink-0">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
          <div className="space-y-6">
            {/* ── Ausgabe eintragen ────────────────────────────────────── */}
            <form onSubmit={handleAddExpense} className="rounded-card border border-line bg-surface p-4 sm:p-5 space-y-4">
              <h2 className="text-sm font-semibold text-muted flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-red-400" /> Ausgabe dokumentieren
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <Input label="Titel">
                    <input type="text" value={exTitle} onChange={e => setExTitle(e.target.value)} required
                      placeholder="z.B. Minecraft Server Oktober"
                      className={inputCls} />
                  </Input>
                </div>
                <Input label="Betrag (€)">
                  <div className="relative">
                    <Euro className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-subtle" />
                    <NumberInput min="0.01" step="0.01" value={exAmt}
                      onChange={e => setExAmt(e.target.value)} required placeholder="9.99"
                      className={euroCls} />
                  </div>
                </Input>
                <Input label="Datum">
                  <input type="date" value={exDate} onChange={e => setExDate(e.target.value)} required
                    className={inputCls} />
                </Input>
                <div className="col-span-2">
                  <Input label="Beschreibung (optional, öffentlich sichtbar)">
                    <input type="text" value={exDesc} onChange={e => setExDesc(e.target.value)}
                      placeholder="z.B. Monatliche Servergebühr bei Hetzner"
                      className={inputCls} />
                  </Input>
                </div>
              </div>
              <Button type="submit" className="w-full" loading={isPending}>Ausgabe eintragen</Button>
            </form>

            {/* ── Ausgaben-Liste ───────────────────────────────────────── */}
            <section>
              <h2 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">Ausgaben</h2>
              {expenses.length === 0 ? (
                <p className="text-sm text-subtle text-center py-6">Noch keine Ausgaben eingetragen.</p>
              ) : (
                <div className="space-y-2">
                  {expenses.map(e => (
                    <div key={e.id} className="flex items-center gap-3 rounded-card border border-line bg-surface px-4 py-3">
                      <ShoppingCart className="w-4 h-4 text-red-400 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-fg truncate">{e.title}</p>
                        <p className="text-xs text-subtle">
                          {formatBerlinDate(e.date)}
                          {e.description && <span className="ml-1">· {e.description}</span>}
                        </p>
                      </div>
                      <span className="text-sm font-bold text-red-400 shrink-0">−{fmt(e.amount)} €</span>
                      <button onClick={() => handleDeleteExpense(e)} disabled={isPending} aria-label="Löschen"
                        className="text-subtle hover:text-red-400 transition-colors p-1.5 rounded-lg hover:bg-red-500/10 shrink-0">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

          </div>
        </div>
      </div>

      <div hidden={tab !== "fixed"}>
        {/* ── Laufende Kosten ─────────────────────────────────────── */}
        <FixedCosts initial={fixedCosts} onPaid={(e) => setExpenses(prev => [e, ...prev])} />

      </div>

      <div hidden={tab !== "goals"}>
        {/* ── Ideen verwalten ─────────────────────────────────────── */}
        <section>
          <h2 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3 flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-yellow-400" /> Ziele (der Reihe nach, nach den laufenden Kosten)
          </h2>
          <form onSubmit={handleAddIdea} className="rounded-card border border-line bg-surface p-4 sm:p-5 space-y-3 mb-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <Input label="Titel">
                  <input type="text" value={ideaTitle} onChange={e => setIdeaTitle(e.target.value)} required
                    placeholder="z.B. Neuer Gameserver"
                    className={inputCls} />
                </Input>
              </div>
              <Input label="Beschreibung (optional)">
                <input type="text" value={ideaDesc} onChange={e => setIdeaDesc(e.target.value)}
                  placeholder="Details zum Ziel"
                  className={inputCls} />
              </Input>
              <Input label="Schätzpreis in € (optional)">
                <div className="relative">
                  <Euro className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-subtle" />
                  <NumberInput min="0" step="0.01" value={ideaCost} onChange={e => setIdeaCost(e.target.value)}
                    placeholder="0.00"
                    className={euroCls} />
                </div>
              </Input>
            </div>
            <Button type="submit" className="w-full" loading={isPending} disabled={!ideaTitle.trim()}>Ziel hinzufügen</Button>
          </form>

          {ideas.length === 0 ? (
            <p className="text-sm text-subtle text-center py-4">Noch keine Ziele eingetragen.</p>
          ) : (
            <div className="space-y-2">
              {ideas.map(idea => (
                <div key={idea.id} className="rounded-card border border-line bg-surface px-4 py-3">
                  {editingId === idea.id ? (
                    <div className="space-y-2">
                      <input value={editTitle} onChange={e => setEditTitle(e.target.value)}
                        className={inputCls} />
                      <div className="grid grid-cols-2 gap-2">
                        <input value={editDesc} onChange={e => setEditDesc(e.target.value)}
                          placeholder="Beschreibung"
                          className={inputCls} />
                        <div className="relative">
                          <Euro className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-subtle" />
                          <NumberInput min="0" step="0.01" value={editCost} onChange={e => setEditCost(e.target.value)}
                            placeholder="Schätzpreis"
                            className={euroCls} />
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => handleSaveEdit(idea.id)} loading={isPending} icon={<Check className="size-3.5" />}>Speichern</Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditingId(null)} icon={<X className="size-3.5" />}>Abbrechen</Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3">
                      <Lightbulb className="w-4 h-4 text-yellow-400 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-fg">{idea.title}</p>
                        {idea.description && <p className="text-xs text-subtle">{idea.description}</p>}
                      </div>
                      {idea.estimatedCost != null && (
                        <span className="text-sm font-bold text-yellow-400 shrink-0 tabular-nums">
                          ~{fmt(idea.estimatedCost)} €
                        </span>
                      )}
                      <button onClick={() => startEdit(idea)} disabled={isPending} aria-label="Bearbeiten"
                        className="text-subtle hover:text-yellow-400 transition-colors p-1.5 rounded-lg hover:bg-yellow-500/10 shrink-0">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDeleteIdea(idea)} disabled={isPending} aria-label="Löschen"
                        className="text-subtle hover:text-red-400 transition-colors p-1.5 rounded-lg hover:bg-red-500/10 shrink-0">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

      </div>
    </div>
  );
}
