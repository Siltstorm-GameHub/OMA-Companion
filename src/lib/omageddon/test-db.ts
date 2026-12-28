// Kleine Datenbank im Speicher für die Tests: nur, was service.ts und ranking.ts benutzen

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

const cmp = (a: unknown, b: unknown) => { const [x, y] = [a, b].map((v) => (v instanceof Date ? v.getTime() : v)) as [string, string]; return x < y ? -1 : x > y ? 1 : 0; };
function match(r: Row, w: Where): boolean {
  return Object.entries(w).every(([k, v]) => {
    if (k === "OR") return (v as Where[]).some((o) => match(r, o));
    // Zusammengesetzter Schlüssel (userId_season)
    if (!(k in r) && v && typeof v === "object" && k.includes("_")) return match(r, v as Where);
    if (v === null || typeof v !== "object" || v instanceof Date) return cmp(r[k], v) === 0;
    return Object.entries(v).every(([op, x]) => (op === "not" ? r[k] !== x : op === "gt" ? cmp(r[k], x) > 0 : op === "gte" ? cmp(r[k], x) >= 0 : op === "lt" ? cmp(r[k], x) < 0 : op === "lte" ? cmp(r[k], x) <= 0 : op === "startsWith" ? String(r[k]).startsWith(x as string) : op === "contains" ? String(r[k]).includes(x as string) : op === "in" ? (x as unknown[]).includes(r[k]) : false));
  });
}

let count = 0;
function table(defaults: Row = {}, unique: string[] = []) {
  const rows: Row[] = [];
  const add = (data: Row) => { rows.push({ id: `nr${++count}`, ...defaults, ...data }); return data; };
  return {
    rows,
    findUnique: async ({ where }: { where: Where }) => { const r = rows.find((x) => match(x, where)); return r ? { ...r } : null; },
    findMany: async ({ where = {}, orderBy = [], take, distinct }: { where?: Where; orderBy?: Record<string, string>[]; take?: number; distinct?: string[] } = {}) => {
      let list = rows.filter((r) => match(r, where)).map((r) => ({ ...r, user: { username: r.userId, name: null, image: null } }) as Row);
      list.sort((a, b) => { for (const o of orderBy) { const [[k, dir]] = Object.entries(o), c = cmp(a[k], b[k]); if (c) return dir === "desc" ? -c : c; } return 0; });
      if (distinct) list = list.filter((r, i) => list.findIndex((x) => x[distinct[0]] === r[distinct[0]]) === i);
      return list.slice(0, take);
    },
    findFirst: async ({ where }: { where: Where }) => rows.find((x) => match(x, where)) ?? null,
    createMany: async ({ data }: { data: Row[] }) => { const fresh = data.filter((d) => !unique.length || !rows.some((r) => unique.every((k) => r[k] === d[k]))); fresh.forEach(add); return { count: fresh.length }; },
    deleteMany: async ({ where }: { where: Where }) => { const keep = rows.filter((r) => !match(r, where)), count = rows.length - keep.length; rows.splice(0, rows.length, ...keep); return { count }; },
    count: async ({ where }: { where: Where }) => rows.filter((r) => match(r, where)).length,
    create: async ({ data }: { data: Row }) => { if (unique.length && rows.some((r) => unique.every((k) => r[k] === data[k]))) throw new Error("doppelt"); return add(data); },
    update: async ({ where, data }: { where: Where; data: Row }) => {
      const r = rows.find((x) => match(x, where)) ?? rows[rows.push({ ...defaults, id: where.id }) - 1];
      for (const [k, v] of Object.entries(data)) r[k] = v && typeof v === "object" && "increment" in v ? ((r[k] as number) ?? 0) + (v.increment as number) : v;
    },
    updateMany: async ({ where, data }: { where: Where; data: Row }) => { const hit = rows.filter((r) => match(r, where)); hit.forEach((r) => Object.assign(r, data)); return { count: hit.length }; },
    upsert: async ({ where, create, update }: { where: Where; create: Row; update: Row }) => { const r = rows.find((x) => match(x, where)); if (!r) { add(create); return; } for (const [k, v] of Object.entries(update)) r[k] = v && typeof v === "object" && "increment" in v ? (r[k] as number) + (v.increment as number) : v; },
  };
}

export function testDb() {
  const db = {
    omageddonPlayer: table({ progressJson: "{}", bestScore: 0, bestAt: null, runId: null, runStartedAt: null, runWeek: null, weekKey: null, weekScore: 0, weekWave: 0, weekPaid: null }),
    omageddonScenario: table({ bestScore: 0 }),
    omageddonCampaign: table({ status: "entwurf", version: 0, publishedAt: null, updatedAt: new Date(0) }, ["id"]),
    omageddonCampaignVersion: table({}, ["campaignId", "version"]),
    event: table({ hidden: false, series: null, status: "finished" }, ["id"]),
    omageddonBest: table(),
    omageddonSeason: table({}, ["season"]),
    omageddonTally: table(),
    gameGoal: table({ published: false, endAt: null, reachedAt: null, announcedAt: null, reachedNotifiedAt: null, notifiedPct: 0, unlocks: [], text: "" }, ["id"]),
    gameGoalReward: table({}, ["goalId", "userId", "step"]),
    blocksRun: { ...table(), groupBy: async () => [] as Row[] },
    pointTransaction: table(),
    botConfig: table(),
    user: table({ points: 0, rankPoints: 0, deletedAt: null, leftServerAt: null }),
  };
  const full = Object.assign(db, { $transaction: async (f: (tx: unknown) => unknown) => f(db) });
  (globalThis as unknown as { prisma: unknown }).prisma = full;
  return full;
}
