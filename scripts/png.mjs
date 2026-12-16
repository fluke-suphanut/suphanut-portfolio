// Reads a PNG's chunk list and refuses a file whose structure is off: the 8-byte signature, IHDR first (13 bytes),
// every chunk inside the file with a 4-letter type and a correct CRC, IDAT chunks in one run, IEND last and
// nothing after it. Used by check-leaks.mjs for the link-preview image.
import { crc32 } from "node:zlib";

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** @returns {{ type: string, data: Buffer }[]} the chunks in file order; throws with the reason otherwise */
export function pngChunks(buf) {
  if (buf.length < SIGNATURE.length || !buf.subarray(0, SIGNATURE.length).equals(SIGNATURE)) throw new Error("no PNG signature");
  const chunks = [];
  for (let i = SIGNATURE.length; i < buf.length; ) {
    if (i + 12 > buf.length) throw new Error(`chunk header cut off at byte ${i}`);
    const len = buf.readUInt32BE(i);
    const end = i + 12 + len;
    if (end > buf.length) throw new Error(`chunk at byte ${i} runs past the end of the file`);
    const type = buf.toString("latin1", i + 4, i + 8);
    if (!/^[A-Za-z]{4}$/.test(type)) throw new Error(`chunk at byte ${i} has no valid type`);
    if (crc32(buf.subarray(i + 4, i + 8 + len)) !== buf.readUInt32BE(i + 8 + len)) throw new Error(`${type} at byte ${i}: CRC mismatch`);
    chunks.push({ type, data: buf.subarray(i + 8, i + 8 + len) });
    if (type === "IEND" && end !== buf.length) throw new Error(`${buf.length - end} bytes after IEND`);
    i = end;
  }
  if (chunks[0]?.type !== "IHDR" || chunks[0].data.length !== 13) throw new Error("IHDR is not the first chunk");
  if (chunks.at(-1)?.type !== "IEND") throw new Error("no IEND at the end");
  const idat = chunks.flatMap((c, k) => (c.type === "IDAT" ? [k] : []));
  if (!idat.length) throw new Error("no IDAT chunk");
  if (idat.at(-1) - idat[0] !== idat.length - 1) throw new Error("IDAT chunks are not consecutive");
  return chunks;
}
