import assert from "node:assert/strict";
import { test } from "node:test";
import { fingerprintsFor, isDeletedMember, liftDeletedMember, loadDeletedMembers } from "./deleted-members";

type Db = NonNullable<Parameters<typeof isDeletedMember>[1]>;

function fakeDb() {
  const config = new Map<string, string>();
  const hashes = new Set<string>();
  const db = {
    botConfig: {
      findUnique: async ({ where }: { where: { key: string } }) => (config.has(where.key) ? { value: config.get(where.key) } : null),
      createMany: async ({ data }: { data: { key: string; value: string }[] }) => { for (const d of data) if (!config.has(d.key)) config.set(d.key, d.value); },
    },
    deletedDiscordMember: {
      findMany: async () => [...hashes].map((hash) => ({ hash })),
      count: async ({ where }: { where: { hash: string } }) => (hashes.has(where.hash) ? 1 : 0),
      deleteMany: async ({ where }: { where: { hash: string } }) => { hashes.delete(where.hash); },
    },
  } as unknown as Db;
  return { db, hashes };
}

const A = "123456789012345678", B = "223456789012345678";

test("leere Sperrliste sperrt niemanden", async () => {
  const { db } = fakeDb();
  assert.equal(await isDeletedMember(A, db), false);
  assert.equal((await loadDeletedMembers(db))(A), false);
});

test("nur die gelöschte Person ist gesperrt, die Discord-ID steht nirgends", async () => {
  const { db, hashes } = fakeDb();
  for (const { hash } of await fingerprintsFor([A, A], db)) hashes.add(hash);
  assert.equal(hashes.size, 1);
  assert.ok(![...hashes][0].includes(A));
  const blocked = await loadDeletedMembers(db);
  assert.deepEqual([blocked(A), blocked(B)], [true, false]);
  assert.deepEqual([await isDeletedMember(A, db), await isDeletedMember(B, db)], [true, false]);
});

test("ein Login hebt die Sperre auf, erneutes Löschen sperrt wieder", async () => {
  const { db, hashes } = fakeDb();
  const [first] = await fingerprintsFor([A], db);
  hashes.add(first.hash);
  await liftDeletedMember(A, db);
  assert.equal(await isDeletedMember(A, db), false);
  assert.deepEqual(await fingerprintsFor([A], db), [first]);
});
