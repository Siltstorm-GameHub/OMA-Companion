import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { clipPath, clipPostHref, clipRefOf, parseClipRef } from "./clip-ref";

describe("Clip-Verweise", () => {
  test("hin und zurück", () => {
    assert.deepEqual(parseClipRef(clipRefOf("studio", "clx123abc")), { source: "studio", id: "clx123abc" });
    assert.deepEqual(parseClipRef(clipRefOf("nomination", "cm9zzz999")), { source: "nomination", id: "cm9zzz999" });
  });
  test("Unsinn wird abgelehnt", () => {
    for (const bad of [null, "", "x-clx123abc", "s-", "s-ab", "s-../../etc", "n-abc def ghi"]) assert.equal(parseClipRef(bad), null);
  });
  test("Links", () => {
    assert.equal(clipPath("s-clx123abc"), "/community-board/clip/s-clx123abc");
    assert.equal(clipPostHref("n-cm9zzz999"), "/community-board?neu=beitrag&clip=n-cm9zzz999");
  });
});
