/**
 * Liest das Programm-Icon aus einer Windows-.exe (bzw. .dll) — im Browser, beim Upload im
 * Admin-Bereich (OMA Hub → Downloads). Ergebnis: ein PNG (max. 256 px) oder null.
 *
 * Gelesen werden nur die nötigen Teile der Datei (Header + Ressourcen-Abschnitt) per
 * File.slice — eine 500-MB-Setup-Datei wird also nicht komplett in den Speicher geladen.
 *
 * Aufbau (PE-Format): DOS-Header → PE-Header → Abschnittstabelle → Ressourcen-Verzeichnis
 * (Typ → Name → Sprache). RT_GROUP_ICON (14) listet die Icon-Größen und verweist per ID auf die
 * eigentlichen Bilder in RT_ICON (3). Wir nehmen das größte Bild, packen es in eine .ico-Datei
 * mit nur diesem Bild und lassen den Browser sie dekodieren (kann PNG- und BMP-Icons).
 */

const RT_ICON = 3;
const RT_GROUP_ICON = 14;
/** Ressourcen-Abschnitte von Installern können riesig sein (eingebettete Daten) — Obergrenze fürs Einlesen. */
const MAX_RSRC_BYTES = 64 * 1024 * 1024;

type Section = { va: number; vsize: number; rawPtr: number; rawSize: number };

async function readBytes(file: Blob, start: number, length: number): Promise<DataView> {
  const buf = await file.slice(start, start + length).arrayBuffer();
  return new DataView(buf);
}

export function isPeFileName(name: string): boolean {
  return /\.(exe|dll)$/i.test(name);
}

/** Größtes Icon-Bild aus einer PE-Datei als .ico mit genau diesem Bild (ohne DOM — auch in Node testbar). */
export async function extractExeIconBytes(file: Blob): Promise<{ ico: Uint8Array; image: Uint8Array; isPng: boolean; width: number; height: number } | null> {
  try {
    const dos = await readBytes(file, 0, 64);
    if (dos.byteLength < 64 || dos.getUint16(0, true) !== 0x5a4d) return null; // "MZ"
    const peOff = dos.getUint32(0x3c, true);

    const pe = await readBytes(file, peOff, 24 + 240);
    if (pe.getUint32(0, true) !== 0x00004550) return null; // "PE\0\0"
    const numSections = pe.getUint16(6, true);
    const optSize = pe.getUint16(20, true);
    const optOff = 24;
    const magic = pe.getUint16(optOff, true);
    const dataDirOff = optOff + (magic === 0x20b ? 112 : 96); // PE32+ : PE32
    const rsrcRva = pe.getUint32(dataDirOff + 2 * 8, true); // Datenverzeichnis 2 = Ressourcen
    if (!rsrcRva) return null;

    const secTable = await readBytes(file, peOff + 24 + optSize, numSections * 40);
    const sections: Section[] = [];
    for (let i = 0; i < numSections; i++) {
      const o = i * 40;
      sections.push({
        vsize: secTable.getUint32(o + 8, true),
        va: secTable.getUint32(o + 12, true),
        rawSize: secTable.getUint32(o + 16, true),
        rawPtr: secTable.getUint32(o + 20, true),
      });
    }
    const sec = sections.find((s) => rsrcRva >= s.va && rsrcRva < s.va + Math.max(s.vsize, s.rawSize));
    if (!sec) return null;

    const rsrcStart = sec.rawPtr + (rsrcRva - sec.va);
    const rsrcLen = Math.min(sec.rawSize - (rsrcRva - sec.va), MAX_RSRC_BYTES);
    const rsrc = await readBytes(file, rsrcStart, rsrcLen);
    /** RVA → Offset innerhalb des eingelesenen Ressourcen-Abschnitts */
    const rvaToOff = (rva: number) => rva - rsrcRva;

    type Entry = { id: number | null; offset: number; isDir: boolean };
    const readDir = (off: number): Entry[] => {
      const named = rsrc.getUint16(off + 12, true);
      const ids = rsrc.getUint16(off + 14, true);
      const out: Entry[] = [];
      for (let i = 0; i < named + ids; i++) {
        const e = off + 16 + i * 8;
        const name = rsrc.getUint32(e, true);
        const data = rsrc.getUint32(e + 4, true);
        out.push({
          id: name & 0x80000000 ? null : name & 0xffff,
          offset: data & 0x7fffffff,
          isDir: (data & 0x80000000) !== 0,
        });
      }
      return out;
    };
    /** Erste Datenzeile unter einem Eintrag (Sprache egal) → { off, size } */
    const firstData = (entry: Entry): { off: number; size: number } | null => {
      let e = entry;
      for (let depth = 0; depth < 4 && e.isDir; depth++) {
        const next = readDir(e.offset)[0];
        if (!next) return null;
        e = next;
      }
      const dataRva = rsrc.getUint32(e.offset, true);
      const size = rsrc.getUint32(e.offset + 4, true);
      const off = rvaToOff(dataRva);
      if (off < 0 || off + size > rsrc.byteLength) return null;
      return { off, size };
    };

    const root = readDir(0);
    const groupType = root.find((e) => e.id === RT_GROUP_ICON);
    const iconType = root.find((e) => e.id === RT_ICON);
    if (!groupType?.isDir || !iconType?.isDir) return null;

    const firstGroup = readDir(groupType.offset)[0];
    if (!firstGroup) return null;
    const group = firstData(firstGroup);
    if (!group) return null;

    // GRPICONDIR: reserved, type, count — danach je 14 Byte pro Bild
    const count = rsrc.getUint16(group.off + 4, true);
    let best: { w: number; h: number; colors: number; planes: number; bits: number; id: number } | null = null;
    for (let i = 0; i < count; i++) {
      const o = group.off + 6 + i * 14;
      const w = rsrc.getUint8(o) || 256;
      const h = rsrc.getUint8(o + 1) || 256;
      const cand = {
        w, h,
        colors: rsrc.getUint8(o + 2),
        planes: rsrc.getUint16(o + 4, true),
        bits: rsrc.getUint16(o + 6, true),
        id: rsrc.getUint16(o + 12, true),
      };
      if (!best || cand.w > best.w || (cand.w === best.w && cand.bits > best.bits)) best = cand;
    }
    if (!best) return null;

    const iconEntry = readDir(iconType.offset).find((e) => e.id === best!.id);
    if (!iconEntry) return null;
    const img = firstData(iconEntry);
    if (!img) return null;
    const imgBytes = new Uint8Array(rsrc.buffer, rsrc.byteOffset + img.off, img.size);

    // .ico mit genau einem Bild bauen (ICONDIR 6 Byte + ICONDIRENTRY 16 Byte + Bilddaten)
    const ico = new Uint8Array(22 + img.size);
    const v = new DataView(ico.buffer);
    v.setUint16(2, 1, true); // Typ: Icon
    v.setUint16(4, 1, true); // Anzahl
    v.setUint8(6, best.w >= 256 ? 0 : best.w);
    v.setUint8(7, best.h >= 256 ? 0 : best.h);
    v.setUint8(8, best.colors);
    v.setUint16(10, best.planes, true);
    v.setUint16(12, best.bits, true);
    v.setUint32(14, img.size, true);
    v.setUint32(18, 22, true);
    ico.set(imgBytes, 22);

    const isPng = imgBytes[0] === 0x89 && imgBytes[1] === 0x50;
    return { ico, image: new Uint8Array(imgBytes), isPng, width: best.w, height: best.h };
  } catch {
    return null; // kein/ungültiges Icon: dann eben ohne
  }
}

/** Programm-Icon einer .exe als PNG (max. maxSize px) — im Browser. */
export async function extractExeIcon(file: Blob, maxSize = 256): Promise<Blob | null> {
  const found = await extractExeIconBytes(file);
  if (!found) return null;
  try {
    return await rasterToPng(new Blob([new Uint8Array(found.ico)], { type: "image/x-icon" }), found.isPng ? found.image : null, maxSize);
  } catch {
    return null;
  }
}

/** Icon im Browser dekodieren und als PNG (max. maxSize px) neu schreiben. */
async function rasterToPng(icoBlob: Blob, pngBytes: Uint8Array | null, maxSize: number): Promise<Blob | null> {
  const src = pngBytes ? new Blob([new Uint8Array(pngBytes)], { type: "image/png" }) : icoBlob;
  const url = URL.createObjectURL(src);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Icon nicht lesbar"));
      i.src = url;
    });
    const scale = Math.min(1, maxSize / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, w, h);
    return await new Promise((r) => canvas.toBlob(r, "image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Pixelmaße einer Bilddatei bzw. Bild-URL (im Browser). */
export async function readImageSize(src: Blob | string): Promise<{ width: number; height: number } | null> {
  const url = typeof src === "string" ? src : URL.createObjectURL(src);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.crossOrigin = "anonymous";
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Bild nicht lesbar"));
      i.src = url;
    });
    return { width: img.naturalWidth, height: img.naturalHeight };
  } catch {
    return null;
  } finally {
    if (typeof src !== "string") URL.revokeObjectURL(url);
  }
}
