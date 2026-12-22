/**
 * Mehrere Dateien in ein ZIP packen — ohne Komprimierung, denn PNGs sind schon komprimiert. Reicht für ein paar
 * Wallpaper auf einmal und spart eine Bibliothek.
 */
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = TABLE[(c ^ data[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function buildZip(files: { name: string; data: Uint8Array<ArrayBuffer> }[], date = new Date()): Blob {
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const parts: Uint8Array<ArrayBuffer>[] = [], central: Uint8Array<ArrayBuffer>[] = [];
  let offset = 0;
  for (const f of files) {
    const name = new TextEncoder().encode(f.name), crc = crc32(f.data), size = f.data.length;
    // Gemeinsamer Teil beider Köpfe: Version, UTF-8-Namen, keine Komprimierung, Zeit, Prüfsumme, Größen, Namenslänge
    const common = (v: DataView, at: number) => {
      v.setUint16(at, 20, true); v.setUint16(at + 2, 0x0800, true); v.setUint16(at + 4, 0, true);
      v.setUint16(at + 6, time, true); v.setUint16(at + 8, day, true); v.setUint32(at + 10, crc, true);
      v.setUint32(at + 14, size, true); v.setUint32(at + 18, size, true); v.setUint16(at + 22, name.length, true);
    };
    const local = new Uint8Array(30 + name.length), lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); common(lv, 4); local.set(name, 30);
    const entry = new Uint8Array(46 + name.length), ev = new DataView(entry.buffer);
    ev.setUint32(0, 0x02014b50, true); ev.setUint16(4, 20, true); common(ev, 6); ev.setUint32(42, offset, true); entry.set(name, 46);
    parts.push(local, f.data);
    central.push(entry);
    offset += local.length + size;
  }
  const end = new Uint8Array(22), v = new DataView(end.buffer);
  v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true);
  v.setUint32(12, central.reduce((s, c) => s + c.length, 0), true); v.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end], { type: "application/zip" });
}
