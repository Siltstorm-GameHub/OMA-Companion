-- Stat-Formate (ffa, coop_stats, avg_stats): Die Match-Nummer steht in "position", "round" bleibt 1
-- (siehe src/lib/tournaments/stat-rounds.ts). Das iCUE-Widget hat die Nummer bis Version 1.5.0 in
-- "round" gespeichert (position = 1) — die Website zeigte diese Matches deshalb alle als "Match 1".
-- Hier werden sie auf das richtige Schema umgestellt: position = bisherige round, round = 1.
-- Betrifft nur Matches mit round > 1 in Stat-Formaten; Matches aus der Website (round = 1) bleiben
-- unverändert. Kein Unique-Index auf (eventId, round, position) — doppelte Nummern sind erlaubt.

-- Vorschau:
-- SELECT e.title, m.round, m.position FROM "Match" m JOIN "Event" e ON e.id = m."eventId"
--  WHERE e.format IN ('ffa', 'coop_stats', 'avg_stats') AND m.round > 1 ORDER BY e.title, m.round;

UPDATE "Match" AS m
SET position = m.round, round = 1
FROM "Event" AS e
WHERE m."eventId" = e.id
  AND e.format IN ('ffa', 'coop_stats', 'avg_stats')
  AND m.round > 1;
