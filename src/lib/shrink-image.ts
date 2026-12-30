/** Ab dieser Größe wird schon im Browser verkleinert (Upload-Grenze 4 MB, Handyfotos liegen oft darüber) */
const SHRINK_ABOVE = 3_500_000;

/** Großes Foto im Browser auf höchstens 1600 px verkleinern. Nur im Browser. */
export async function shrinkImage(file: File): Promise<Blob> {
  if (file.size <= SHRINK_ABOVE) return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error("Bild konnte nicht verkleinert werden"))), "image/jpeg", 0.9));
}
