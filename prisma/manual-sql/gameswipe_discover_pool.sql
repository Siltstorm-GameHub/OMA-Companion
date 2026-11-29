-- GameSwipe-Entdecken-Pool (lib/games/discover-pool.ts): Mehrspieler-Spiele aus Steams Topsellern, die über
-- Wochen wachsen. Rein additiv — db push im Build legt die Tabelle auch selbst an; dieses Skript ist für
-- den Fall, dass du sie vorab einspielen willst.
-- Ausführen im Supabase SQL-Editor: https://supabase.com/dashboard → SQL Editor
-- Idempotent: mehrfaches Ausführen ist unproblematisch. Es wird nichts gelöscht.

CREATE TABLE IF NOT EXISTS "DiscoverPoolGame" (
  "steamAppId"        INTEGER      NOT NULL,
  "name"              TEXT         NOT NULL,
  "status"            TEXT         NOT NULL DEFAULT 'pending',
  "rank"              INTEGER      NOT NULL DEFAULT 9999,
  "steamTags"         TEXT[]       DEFAULT ARRAY[]::TEXT[],
  "coverUrl"          TEXT,
  "description"       TEXT,
  "genres"            TEXT[]       DEFAULT ARRAY[]::TEXT[],
  "modes"             TEXT[]       DEFAULT ARRAY[]::TEXT[],
  "platforms"         TEXT[]       DEFAULT ARRAY[]::TEXT[],
  "crossplay"         BOOLEAN      NOT NULL DEFAULT false,
  "isFree"            BOOLEAN,
  "minPlayers"        INTEGER,
  "maxPlayers"        INTEGER,
  "sessionLength"     TEXT,
  "releaseYear"       INTEGER,
  "priceCents"        INTEGER,
  "priceInitialCents" INTEGER,
  "discountPercent"   INTEGER      NOT NULL DEFAULT 0,
  "priceCurrency"     TEXT,
  "createdAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "checkedAt"         TIMESTAMP(3),
  CONSTRAINT "DiscoverPoolGame_pkey" PRIMARY KEY ("steamAppId")
);
CREATE INDEX IF NOT EXISTS "DiscoverPoolGame_status_rank_idx" ON "DiscoverPoolGame"("status", "rank");
