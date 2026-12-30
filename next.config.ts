import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // Kennung dieses Builds — wird beim Build fest in Server- UND Browser-Code eingesetzt. Die
  // OBS-Overlays vergleichen damit ihren geladenen Code mit dem des Servers und laden sich nach
  // einem Deployment selbst neu (OBS-Browserquellen lädt sonst niemand je neu, siehe
  // useOverlayStream). Lokal "dev", dann findet nie ein Neuladen statt.
  env: {
    OMA_BUILD_ID: process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_DEPLOYMENT_ID || "dev",
  },
  turbopack: {
    root: path.resolve(__dirname),
  },
  // sharp (Discord-Cover-Generierung, siehe src/lib/branded-cover.ts) wird von der automatischen
  // Output-File-Tracing manchmal nicht korrekt mit seinen nativen Plattform-Binaries (@img/sharp-*)
  // ins Vercel-Deployment übernommen -> ERR_DLOPEN_FAILED zur Laufzeit. Explizit einschließen behebt das.
  // NUR für Routen, die sharp (direkt oder über branded-cover → discord-events → event-publish /
  // event-lifecycle) importieren: vorher hing "/*" die ~20-40 MB nativen Binaries an JEDE
  // Function und sprengte fast das Free-Plan-Limit "Functions Storage". Neue Routen, die eine
  // dieser Libs importieren, hier ergänzen (discord-events fällt ohne sharp auf "kein Cover" zurück).
  outputFileTracingIncludes: Object.fromEntries([
    ...[
      // Seiten (event-lifecycle veröffentlicht fällige Events lazy beim Rendern)
      "/admin/events", "/admin/events/*", "/admin/series/*", "/dashboard", "/events", "/tournament/*",
      // API
      "/api/admin/event-series/generate", "/api/admin/events", "/api/admin/events/**", "/api/admin/series/**",
      "/api/cron/close-event-polls", "/api/cron/event-reminders",
      "/api/discord/cover/*", "/api/discord/podium/*",
      "/api/events", "/api/events/series", "/api/sync", "/api/upload",
    // public/event-covers, public/game-covers: Vorlagen-Cover und Titelbilder eigener Spiele, die branded-cover.ts für Discord von der Platte liest
    ].map((route) => [route, ["node_modules/sharp/**/*", "node_modules/@img/**/*", "public/event-covers/**/*", "public/game-covers/**/*"]] as const),
    // Social-Media-Redaktion: Folien als Bild zeichnen (Schriften, Logo) und für Instagram in JPEG wandeln (lib/content)
    ...["/api/cron/content-reminders", "/api/admin/content/*/slide"].map(route => [route, ["node_modules/sharp/**/*", "node_modules/@img/**/*", "public/fonts/stories/**/*", "public/brand/logo-256.png", "public/event-covers/**/*", "public/game-covers/**/*"]] as const),
  ]),
  // Gegenstück dazu: Dateien, die keine Function zur Laufzeit von der Platte liest, die das Tracing
  // aber trotzdem einpackt (zählt bei Vercel als "Function Storage", je Deployment erneut).
  //  - public/…: share-card/assets.ts und branded-cover.ts lesen Bilder über einen erst zur Laufzeit
  //    bekannten Pfad, deshalb landet sonst ganz public/ in ~50 Functions. Im Browser bleiben die
  //    Dateien normal erreichbar. Wer eins dieser Bilder serverseitig einlesen will, nimmt es hier raus.
  //  - Prisma-WASM: Engines für andere Datenbanken/Edge — hier läuft die native Engine (library.js).
  outputFileTracingExcludes: {
    "/*": [
      "public/overlay/**/*",
      "public/infografik/**/*",
      "public/pokale/gold-*.svg",
      "public/pokale/*-klein.svg",
      "public/OMALogoNew.png",
      "node_modules/@prisma/client/runtime/*.wasm",
    ],
  },
  // /games ist die Übersicht des Games-Bereichs (OMA GameSwipe + OMA Blocks), OMA Blocks liegt unter /games/blocks
  // (Solo: /games/blocks/solo). OMA Gems ist entfernt, ebenso das frühere
  // Karten-/Kampfsystem (Battle Cards), OMA Quest und OMA Duels — alte Links leiten dauerhaft (308) weiter.
  async redirects() {
    return [
      // "Studio-App verbinden" liegt seit 2026-12 im Profil unter OBS-Overlay. Ältere Versionen der
      // Desktop-App öffnen noch /hub/studio?code=… — die Weiterleitung behält den Code bei.
      { source: "/hub/studio", destination: "/profile/overlay/studio", permanent: false },
      { source: "/blocks", destination: "/games/blocks", permanent: false },
      // Squads heißen seit 2026-12 „Teams“ (im Code weiterhin Squad)
      { source: "/squads", destination: "/teams", permanent: true },
      { source: "/squads/:id", destination: "/teams/:id", permanent: true },
      // Bis 2026-11 lag der Hub unter /gems — OMA Blocks zieht mit, alles andere landet in der Übersicht.
      { source: "/gems/blocks", destination: "/games/blocks/solo", permanent: true },
      { source: "/gems/blocks/:path+", destination: "/games/blocks/:path+", permanent: true },
      { source: "/gems", destination: "/games", permanent: true },
      { source: "/gems/:path+", destination: "/games", permanent: true },
      { source: "/gems-assets/:path+", destination: "/games", permanent: true },
      { source: "/battle-cards", destination: "/games", permanent: true },
      { source: "/battle-cards/:path+", destination: "/games", permanent: true },
      { source: "/oma-quest/:path*", destination: "/games", permanent: true },
      { source: "/dnd/:path*", destination: "/games", permanent: true },
      { source: "/admin/gems", destination: "/admin/minigames", permanent: true },
      { source: "/admin/gems/:path+", destination: "/admin/minigames", permanent: true },
      { source: "/admin/battle-cards/:path*", destination: "/admin/minigames", permanent: true },
      // Bis 2026-11 lag die Event-Verwaltung im Admin-Bereich — jetzt Events → Reiter "Verwalten".
      // Alte Links (Discord-Posts, Benachrichtigungen, Lesezeichen) leiten weiter.
      { source: "/admin/events", destination: "/events/verwalten", permanent: true },
      { source: "/admin/events/new", destination: "/events/verwalten/neu", permanent: true },
      { source: "/admin/events/:path+", destination: "/events/verwalten/:path+", permanent: true },
      { source: "/admin/series", destination: "/events/verwalten", permanent: true },
      { source: "/admin/series/:id", destination: "/events/verwalten/reihen/:id", permanent: true },
      { source: "/admin/series/:id/:path+", destination: "/events/verwalten/reihen/:id/:path+", permanent: true },
      // Community-Jobs gibt es seit 2026-12 nicht mehr — moderiert wird direkt im Community-Board.
      { source: "/admin/community-jobs/:path*", destination: "/community-board/moderation", permanent: true },
      // Bis 2026-12 gab es eine eigene Team-Verwaltung im Admin-Bereich — jetzt auf der Team-Seite.
      { source: "/admin/squads", destination: "/teams", permanent: true },
      { source: "/admin/squads/:id", destination: "/teams/:id", permanent: true },
      // Bis 2026-12 lag die Gameserver-Verwaltung im Admin-Bereich — jetzt auf der Gameserver-Seite.
      { source: "/admin/servers", destination: "/servers", permanent: true },
      { source: "/admin/servers/:id/applications", destination: "/servers/:id/bewerbungen", permanent: true },
      // Bis 2026-12 lag die Pflege der Spieleliste im Admin-Bereich — jetzt bei der Spieleliste.
      { source: "/admin/spiele", destination: "/spiele/verwalten", permanent: true },
      // Bis 2026-12 vier einzelne Admin-Seiten — jetzt Reiter unter "Clips & Partner".
      { source: "/admin/studio-clips", destination: "/admin/clips", permanent: true },
      { source: "/admin/highlight-clips", destination: "/admin/clips/abstimmungen", permanent: true },
      { source: "/admin/overlay-clips", destination: "/admin/clips/overlay", permanent: true },
      { source: "/admin/partners", destination: "/admin/clips/partner", permanent: true },
      // Bis 2026-12 lag die Pflege von Spendenpool und Downloads im Admin-Bereich — jetzt im OMA Hub.
      { source: "/admin/donations", destination: "/hub/spendenpool/verwalten", permanent: true },
      { source: "/admin/downloads", destination: "/hub/downloads/verwalten", permanent: true },
      // Bis 2026-11 lagen Spendenpool und Fanshop unter /donations — jetzt OMA Hub (Bot-Posts, Lesezeichen).
      { source: "/donations", destination: "/hub", permanent: true },
    ];
  },
  images: {
    // 75 = Standard; 90/100 für Hintergrundbilder: stärker komprimiert zeigen dunkle Verläufe sichtbare Stufen (lib/hub-downloads.ts)
    qualities: [75, 90, 100],
    remotePatterns: [
      // Discord CDN (avatars, server icons)
      { protocol: "https", hostname: "cdn.discordapp.com" },
      { protocol: "https", hostname: "media.discordapp.net" },
      // GitHub avatars (falls NextAuth GitHub-Provider)
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
      // Google (falls NextAuth Google-Provider)
      { protocol: "https", hostname: "*.googleusercontent.com" },
      // Allgemeiner Fallback für weitere OAuth-Provider
      { protocol: "https", hostname: "*.githubusercontent.com" },
      // Twitch (Partner-Logos, Stream-Thumbnails)
      { protocol: "https", hostname: "static-cdn.jtvnw.net" },
      // Vercel Blob (Event-Cover, Abzeichen — siehe /api/upload)
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
    ],
  },
};

export default nextConfig;
