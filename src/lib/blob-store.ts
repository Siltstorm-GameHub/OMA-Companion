/**
 * Store-ID für Vercel Blob auflösen.
 *
 * Der SDK liest ausschliesslich `BLOB_STORE_ID`. Vercel stellt den
 * Store-Variablen beim Verbinden aber ein frei wählbares Präfix voran — heißt
 * das Präfix z.B. "BLOB_READ_WRITE_TOKEN", landet die ID in
 * `BLOB_READ_WRITE_TOKEN_STORE_ID` und der SDK findet sie nicht. Darum suchen
 * wir selbst und übergeben sie explizit an put()/list()/del().
 *
 * Geteilt zwischen /api/upload (Bild-Upload) und dem Clip-Cleanup-Cronjob —
 * beide sprechen denselben Blob-Store an.
 */
export function resolveStoreId(): string | undefined {
  const direct = process.env.BLOB_STORE_ID?.trim();
  if (direct) return direct;

  // Beliebiges Präfix: die erste Variable nehmen, die auf _STORE_ID endet und
  // zum Blob-Store gehört.
  for (const [key, value] of Object.entries(process.env)) {
    if (key.endsWith("_STORE_ID") && key.includes("BLOB") && value?.trim()) {
      return value.trim();
    }
  }
  return undefined;
}

/**
 * Öffentlicher Webhook-Schlüssel des Blob-Stores — gleiches Präfix-Problem wie bei der Store-ID:
 * der SDK liest nur `BLOB_WEBHOOK_PUBLIC_KEY`, Vercel legt ihn hier als
 * `BLOB_READ_WRITE_TOKEN_WEBHOOK_PUBLIC_KEY` an. handleUploadPresigned verlangt ihn
 * (zum Prüfen von Upload-Callbacks), auch wenn wir keine Callbacks nutzen.
 */
export function resolveWebhookPublicKey(): string | undefined {
  const direct = process.env.BLOB_WEBHOOK_PUBLIC_KEY?.trim();
  if (direct) return direct;
  for (const [key, value] of Object.entries(process.env)) {
    if (key.endsWith("_WEBHOOK_PUBLIC_KEY") && key.includes("BLOB") && value?.trim()) {
      return value.trim();
    }
  }
  return undefined;
}
