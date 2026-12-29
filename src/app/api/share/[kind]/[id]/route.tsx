import { ImageResponse } from "next/og";
import { auth } from "@/auth";
import { BRAND } from "@/lib/brand";
import { loadLogoDataUri } from "@/lib/og";
import { qrDataUri, shareLink } from "@/lib/share-card/assets";
import { CARDS } from "@/lib/share-card/cards";
import { ShareFrame } from "@/lib/share-card/frame";
import { cardLayout, isShareKind, parseShareFormat, SHARE_FORMATS } from "@/lib/share-card/kinds";

/**
 * Teilbare Bildkarte als PNG: /api/share/<kind>/<id>?format=story|post|short (+ kartenabhängige Parameter,
 * z.B. ?e=<eventId> beim Wanderpokal, ?y=2025 beim Jahresrückblick).
 *
 * Personalisiert wird über die Sitzung, nicht über einen URL-Parameter: "Ich bin dabei" zeigt immer
 * die Person, die das Bild abruft — so kann niemand Karten im Namen anderer erzeugen. Darum wird das
 * Bild auch nur privat gecacht. Inhalte: lib/share-card/cards.tsx, Rahmen: lib/share-card/frame.tsx.
 */
export async function GET(req: Request, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  const url = new URL(req.url);
  const format = parseShareFormat(url.searchParams.get("format"));
  const size = SHARE_FORMATS[format];
  if (!isShareKind(kind)) return new Response("Unbekannte Karte", { status: 404 });

  const session = await auth();
  const viewerId = (session?.user as { id?: string } | undefined)?.id ?? null;
  const [card, logo] = await Promise.all([
    CARDS[kind]({ id, format: cardLayout(format).format, params: url.searchParams, viewerId, now: new Date() }).catch(err => {
      console.error("[share-card]", kind, id, err);
      return null;
    }),
    loadLogoDataUri(),
  ]);

  const link = shareLink(card?.link?.kind ?? kind, card?.link?.id ?? id);
  const qr = await qrDataUri(link.url);

  if (!card) {
    return new ImageResponse(
      (
        <ShareFrame format={format} logo={logo} qr={qr} link={link.label} kicker="OLD MASTERS ALLY">
          <div style={{ display: "flex", fontSize: 80, fontWeight: 800 }}>Gaming-Community</div>
          <div style={{ display: "flex", fontSize: 36, color: BRAND.textDim, marginTop: 16 }}>Diese Karte ist nicht verfügbar.</div>
        </ShareFrame>
      ),
      { width: size.width, height: size.height, status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  return new ImageResponse(
    (
      <ShareFrame format={format} logo={logo} qr={qr} link={link.label} kicker={card.kicker} accent={card.accent}
        backdrop={card.backdrop} cta={card.cta}>
        {card.body}
      </ShareFrame>
    ),
    { width: size.width, height: size.height, headers: { "Cache-Control": "private, max-age=300" } },
  );
}
