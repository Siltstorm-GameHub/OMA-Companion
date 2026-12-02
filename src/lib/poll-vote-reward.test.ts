import { test } from "node:test";
import assert from "node:assert/strict";
import { eventVoteReward, withVoteReward } from "./poll-vote-reward";

test("eventVoteReward nimmt den höchsten Wert je Feld", () => {
  assert.deepEqual(
    eventVoteReward([
      { participationCoins: 5, participationSeriesPoints: 0 },
      { participationCoins: 10, participationSeriesPoints: 2 },
    ]),
    { participationCoins: 10, participationSeriesPoints: 2 },
  );
  assert.deepEqual(eventVoteReward([]), { participationCoins: 0, participationSeriesPoints: 0 });
});

test("withVoteReward setzt den Wert in allen Umfragen", () => {
  const polls = [
    { label: "MVP", participationCoins: 5, participationSeriesPoints: 0 },
    { label: "Clip", participationCoins: 10, participationSeriesPoints: 1 },
  ];
  const out = withVoteReward(polls, { participationCoins: 7 });
  assert.deepEqual(out.map(p => [p.label, p.participationCoins, p.participationSeriesPoints]), [["MVP", 7, 0], ["Clip", 7, 1]]);
});
