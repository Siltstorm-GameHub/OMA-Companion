import assert from "node:assert/strict";
import { test } from "node:test";
import { hasRight, parseExtraRights } from "./extra-rights";

test("Spendenpool: Admins immer, alle anderen nur als Kassenwart", () => {
  assert.equal(hasRight({ role: "admin", extraRights: [] }, "treasurer"), true);
  assert.equal(hasRight({ role: "moderator", extraRights: [] }, "treasurer"), false);
  assert.equal(hasRight({ role: "user", extraRights: [] }, "treasurer"), false);
  assert.equal(hasRight({ role: "moderator", extraRights: ["treasurer"] }, "treasurer"), true);
  assert.equal(hasRight({ role: "user", extraRights: ["treasurer"] }, "treasurer"), true);
});

test("Rechte lassen sich kombinieren und gelten nur für ihre Aufgabe", () => {
  const all = { role: "moderator", extraRights: ["treasurer", "servers"] };
  assert.deepEqual([hasRight(all, "treasurer"), hasRight(all, "servers")], [true, true]);
  assert.equal(hasRight({ role: "user", extraRights: ["treasurer"] }, "servers"), false);
  assert.equal(hasRight({ role: "moderator", extraRights: [] }, "servers"), false);
  assert.deepEqual(parseExtraRights(["treasurer", "servers"]), ["treasurer", "servers"]);
});

test("nur bekannte Zusatzrechte werden angenommen", () => {
  assert.deepEqual(parseExtraRights([]), []);
  assert.deepEqual(parseExtraRights(["treasurer", "treasurer"]), ["treasurer"]);
  assert.equal(parseExtraRights(["admin"]), null);
  assert.equal(parseExtraRights("treasurer"), null);
});
