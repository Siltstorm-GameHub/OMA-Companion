"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { GoldColor as Euro } from "@/components/icons-color";
import { Check, Pencil, Repeat, Trash2, X } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import { NumberInput } from "@/components/ui/NumberInput";
import { formatBerlinDate, getBerlinDateParts } from "@/lib/time";
import { monthlyRunRate } from "@/lib/donation-pool";

export type FixedCost = {
  id: string; title: string; description: string | null; amount: number;
  interval: string; nextDueAt: Date | string; active: boolean;
};
export type PaidExpense = {
  id: string; title: string; description: string | null; amount: number; date: Date | string; fixedCostId: string | null;
};

const fmt = (n: number) => n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const toDateInput = (d: Date | string) => {
  const p = getBerlinDateParts(d);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
};
// Mittag UTC: bleibt in Berlin sicher auf demselben Kalendertag
const fromDateInput = (s: string) => `${s}T12:00:00.000Z`;

const fieldCls = "w-full rounded-control border border-line-strong bg-surface-2 py-2.5 text-sm text-fg outline-none focus:border-primary";
const inputCls = `${fieldCls} px-3`;
const euroCls = `${fieldCls} pl-8 pr-3`;

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs text-subtle mb-1 block">{label}</label>
      {children}
    </div>
  );
}

/**
 * Wiederkehrende Kosten. Sie werden auf der Spenden-Seite vor den Zielen gedeckt.
 * "Bezahlt" bucht die Zahlung als Ausgabe und schiebt die Fälligkeit weiter.
 */
export default function FixedCosts({
  initial,
  onPaid,
}: {
  initial: FixedCost[];
  onPaid: (expense: PaidExpense) => void;
}) {
  const { confirm, ConfirmDialogElement } = useConfirm();
  const [costs, setCosts] = useState(initial);
  const [isPending, startTransition] = useTransition();

  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [amount, setAmount] = useState("");
  const [interval, setInterval] = useState<"monthly" | "yearly">("monthly");
  const [due, setDue] = useState(toDateInput(new Date()));

  const [editingId, setEditingId] = useState<string | null>(null);
  const [edit, setEdit] = useState({ title: "", amount: "", interval: "monthly", due: "" });

  const sorted = [...costs].sort((a, b) => new Date(a.nextDueAt).getTime() - new Date(b.nextDueAt).getTime());
  const runRate = monthlyRunRate(costs.filter((c) => c.active));

  function replace(updated: FixedCost) {
    setCosts((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  }

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !amount || !due) return;
    startTransition(async () => {
      const res = await fetch("/api/admin/donations/fixed-costs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description: desc || null, amount: parseFloat(amount), interval, nextDueAt: fromDateInput(due) }),
      });
      if (!res.ok) { toast.error("Fehler beim Speichern"); return; }
      const cost = await res.json();
      setCosts((prev) => [...prev, cost]);
      setTitle(""); setDesc(""); setAmount("");
      toast.success("Fixkosten angelegt");
    });
  }

  function handlePaid(cost: FixedCost) {
    startTransition(async () => {
      const res = await fetch(`/api/admin/donations/fixed-costs/${cost.id}/paid`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      if (!res.ok) { toast.error("Fehler beim Buchen"); return; }
      const { expense, cost: updated } = await res.json();
      replace(updated);
      onPaid(expense);
      toast.success(`Als Ausgabe gebucht · nächste Fälligkeit ${formatBerlinDate(updated.nextDueAt)}`);
    });
  }

  function handleToggle(cost: FixedCost) {
    startTransition(async () => {
      const res = await fetch(`/api/admin/donations/fixed-costs/${cost.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ active: !cost.active }),
      });
      if (!res.ok) { toast.error("Fehler beim Speichern"); return; }
      replace(await res.json());
    });
  }

  async function handleDelete({ id, title: name }: FixedCost) {
    if (!(await confirm({ title: "Laufende Kosten löschen?", description: `„${name}“ wird endgültig entfernt. Schon gebuchte Zahlungen bleiben als Ausgaben stehen.`, confirmLabel: "Löschen", variant: "danger" }))) return;
    startTransition(async () => {
      const res = await fetch(`/api/admin/donations/fixed-costs/${id}`, { method: "DELETE" });
      if (!res.ok) { toast.error("Löschen fehlgeschlagen"); return; }
      setCosts((prev) => prev.filter((c) => c.id !== id));
    });
  }

  function startEdit(c: FixedCost) {
    setEditingId(c.id);
    setEdit({ title: c.title, amount: String(c.amount), interval: c.interval, due: toDateInput(c.nextDueAt) });
  }

  function handleSaveEdit(id: string) {
    startTransition(async () => {
      const res = await fetch(`/api/admin/donations/fixed-costs/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: edit.title, amount: parseFloat(edit.amount), interval: edit.interval, nextDueAt: fromDateInput(edit.due) }),
      });
      if (!res.ok) { toast.error("Fehler beim Speichern"); return; }
      replace(await res.json());
      setEditingId(null);
    });
  }

  return (
    <section>
      {ConfirmDialogElement}
      <h2 className="text-sm font-semibold text-muted uppercase tracking-wider mb-1 flex items-center gap-2">
        <Repeat className="w-4 h-4 text-sky-400" /> Laufende Kosten
      </h2>
      <p className="text-xs text-subtle mb-3">
        Werden auf der Spenden-Seite immer zuerst gedeckt, erst danach fließt Geld in die Ziele.
        {costs.some((c) => c.active) && <> Aktuell ca. <span className="text-sky-300 font-semibold">{fmt(runRate)} € / Monat</span>.</>}
      </p>

      <form onSubmit={handleAdd} className="rounded-card border border-line bg-surface p-4 sm:p-5 space-y-3 mb-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <Field label="Titel">
              <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} required
                placeholder="z.B. Hosting Gameserver" className={inputCls} />
            </Field>
          </div>
          <Field label="Betrag je Zahlung (€)">
            <div className="relative">
              <Euro className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-subtle" />
              <NumberInput min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required placeholder="9.99"
                className={euroCls} />
            </div>
          </Field>
          <Field label="Intervall">
            <select value={interval} onChange={(e) => setInterval(e.target.value as "monthly" | "yearly")} className={inputCls}>
              <option value="monthly">monatlich</option>
              <option value="yearly">jährlich</option>
            </select>
          </Field>
          <Field label="Nächste Fälligkeit">
            <input type="date" value={due} onChange={(e) => setDue(e.target.value)} required className={inputCls} />
          </Field>
          <Field label="Beschreibung (optional, öffentlich)">
            <input type="text" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="z.B. bei Hetzner"
              className={inputCls} />
          </Field>
        </div>
        <Button type="submit" className="w-full" loading={isPending} disabled={!title.trim()}>Fixkosten anlegen</Button>
      </form>

      {sorted.length === 0 ? (
        <p className="text-sm text-subtle text-center py-4">Noch keine laufenden Kosten eingetragen.</p>
      ) : (
        <div className="space-y-2">
          {sorted.map((c) => (
            <div key={c.id} className={`rounded-card border border-line bg-surface px-4 py-3 ${c.active ? "" : "opacity-50"}`}>
              {editingId === c.id ? (
                <div className="space-y-2">
                  <input value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} className={inputCls} />
                  <div className="grid grid-cols-3 gap-2">
                    <NumberInput min="0.01" step="0.01" value={edit.amount} onChange={(e) => setEdit({ ...edit, amount: e.target.value })}
                      className={inputCls} />
                    <select value={edit.interval} onChange={(e) => setEdit({ ...edit, interval: e.target.value })} className={inputCls}>
                      <option value="monthly">monatlich</option>
                      <option value="yearly">jährlich</option>
                    </select>
                    <input type="date" value={edit.due} onChange={(e) => setEdit({ ...edit, due: e.target.value })} className={inputCls} />
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => handleSaveEdit(c.id)} loading={isPending} icon={<Check className="size-3.5" />}>Speichern</Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditingId(null)} icon={<X className="size-3.5" />}>Abbrechen</Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <Repeat className="w-4 h-4 text-sky-400 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-fg truncate">{c.title}</p>
                    <p className="text-xs text-subtle">
                      {fmt(c.amount)} € {c.interval === "yearly" ? "jährlich" : "monatlich"} · fällig {formatBerlinDate(c.nextDueAt)}
                      {!c.active && " · pausiert"}
                    </p>
                  </div>
                  {c.active && (
                    <button onClick={() => handlePaid(c)} disabled={isPending}
                      title="Zahlung als Ausgabe buchen und Fälligkeit weiterschieben"
                      className="shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-sky-200 bg-sky-500/15 border border-sky-500/25 hover:bg-sky-500/25">
                      Bezahlt
                    </button>
                  )}
                  <button onClick={() => handleToggle(c)} disabled={isPending}
                    className="shrink-0 rounded-lg px-2 py-1.5 text-xs text-subtle hover:text-fg hover:bg-line">
                    {c.active ? "Pausieren" : "Aktivieren"}
                  </button>
                  <button onClick={() => startEdit(c)} disabled={isPending} aria-label="Bearbeiten"
                    className="text-subtle hover:text-sky-300 p-1.5 rounded-lg hover:bg-sky-500/10 shrink-0">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button onClick={() => handleDelete(c)} disabled={isPending} aria-label="Löschen"
                    className="text-subtle hover:text-red-400 p-1.5 rounded-lg hover:bg-red-500/10 shrink-0">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
