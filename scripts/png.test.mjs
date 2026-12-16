// Tests for scripts/png.mjs. Run: npm run test:scripts
import { test } from "node:test";
import assert from "node:assert/strict";
import { crc32, deflateSync } from "node:zlib";
import { pngChunks } from "./png.mjs";

const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
function chunk(type, data = Buffer.alloc(0)) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "latin1");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])));
  return Buffer.concat([head, data, crc]);
}
const ihdr = () => {
  const d = Buffer.alloc(13);
  d.writeUInt32BE(1, 0); // 1 x 1
  d.writeUInt32BE(1, 4);
  d[8] = 8; // bit depth
  d[9] = 6; // RGBA
  return chunk("IHDR", d);
};
const idat = () => chunk("IDAT", deflateSync(Buffer.from([0, 255, 0, 0, 255])));
const png = (...chunks) => Buffer.concat([SIG, ...chunks]);
const valid = () => png(ihdr(), idat(), chunk("IEND"));

test("a well-formed PNG lists its chunks in order", () => {
  assert.deepEqual(pngChunks(valid()).map((c) => c.type), ["IHDR", "IDAT", "IEND"]);
});

test("refuses files whose structure is off", () => {
  const cases = {
    "no PNG signature": Buffer.concat([Buffer.from("GIF89a.."), valid().subarray(8)]),
    "bytes after IEND": Buffer.concat([valid(), Buffer.from("extra")]),
    "CRC mismatch": (() => {
      const b = valid();
      b[8 + 8 + 2] ^= 1; // a byte of IHDR's data
      return b;
    })(),
    "runs past the end": valid().subarray(0, 8 + 25 + 12), // IDAT header whole, its data cut off
    "cut off": valid().subarray(0, 8 + 25 + 6),
    "IHDR is not the first chunk": png(idat(), ihdr(), chunk("IEND")),
    "no IEND": png(ihdr(), idat()),
    "no IDAT": png(ihdr(), chunk("IEND")),
    "not consecutive": png(ihdr(), idat(), chunk("tEXt", Buffer.from("k\0v")), idat(), chunk("IEND")),
  };
  for (const [why, buf] of Object.entries(cases)) assert.throws(() => pngChunks(buf), new RegExp(why), why);
});
