import { test } from "node:test";
import assert from "node:assert/strict";
import { STUDIO_CHANNELS_MAX_EXTRA, buildStudioChannels, parseExtraLogins } from "./channels";

test("Multichat-Kanäle: eigener zuerst, dann live, Logos und Gäste", () => {
  const r = buildStudioChannels({
    members: [
      { id: "1", name: null, username: "Anna", twitchLogin: "Anna_TV" },
      { id: "2", name: "Ben", username: null, twitchLogin: "benlive" },
      { id: "3", name: null, username: "Me", twitchLogin: "siltstorm" },
      { id: "4", name: null, username: "Kein", twitchLogin: null },
      { id: "5", name: null, username: "Doppelt", twitchLogin: "benlive" },
    ],
    live: new Map([["2", { game: "CS2", title: "Ranked", viewers: 12 }]]),
    profiles: new Map([["siltstorm", { displayName: "Siltstorm", logo: "https://static-cdn.jtvnw.net/x.png" }], ["gast", { displayName: "Gast", logo: null }]]),
    me: "siltstorm",
    extra: ["gast", "benlive"],
  });
  assert.deepEqual(r.channels.map(c => c.login), ["siltstorm", "benlive", "anna_tv"]);
  assert.equal(r.channels[0].logo, "https://static-cdn.jtvnw.net/x.png");
  assert.equal(r.channels[0].displayName, "Siltstorm");
  assert.equal(r.channels[1].live, true);
  assert.equal(r.channels[1].member, "Ben");
  assert.deepEqual(r.extra.map(c => c.login), ["gast"], "Mitglieder tauchen nicht doppelt als Gast auf");
  assert.equal(r.extra[0].member, null);
});

test("Gäste-Logins: nur gültige Twitch-Namen, begrenzt", () => {
  assert.deepEqual(parseExtraLogins(" A_b ,x,../evil,a_b,ok_name"), ["a_b", "ok_name"]);
  assert.equal(parseExtraLogins(Array.from({ length: 30 }, (_, i) => `user${i}`).join(",")).length, STUDIO_CHANNELS_MAX_EXTRA);
  assert.deepEqual(parseExtraLogins(null), []);
});
