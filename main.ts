// Draw the Cutest Puppy — a cartoon puppy drawn entirely with code.
//
// No image assets, no libraries: the picture is painted pixel by pixel
// from signed-distance shapes (circles, ellipses, a heart, a bow) into an
// RGBA buffer, then encoded as a PNG with node:zlib. Deterministic: the
// same program always writes the same entry.png.

import { deflateSync } from "node:zlib";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const W = 1024;
const H = 1024;

// The pixel buffer, RGBA, fully opaque.
const px = new Uint8ClampedArray(W * H * 4);
for (let i = 3; i < px.length; i += 4) px[i] = 255;

type Rgb = [number, number, number];

function setPixel(x: number, y: number, c: Rgb, a: number): void {
  if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return;
  const i = (y * W + x) * 4;
  const t = a >= 1 ? 1 : a;
  px[i] = px[i] * (1 - t) + c[0] * t;
  px[i + 1] = px[i + 1] * (1 - t) + c[1] * t;
  px[i + 2] = px[i + 2] * (1 - t) + c[2] * t;
}

// ---- PNG encoding (stdlib zlib, CRC32 by hand) ----

const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePng(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type RGBA
  const raw = Buffer.alloc(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    const row = y * (1 + W * 4);
    raw[row] = 0; // filter: none
    Buffer.from(px.buffer, y * W * 4, W * 4).copy(raw, row + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---- Signed-distance shapes, painted with soft anti-aliased edges ----

type Sdf = (x: number, y: number) => number;

function circleSdf(cx: number, cy: number, r: number): Sdf {
  return (x, y) => Math.hypot(x - cx, y - cy) - r;
}

function ellipseSdf(cx: number, cy: number, rx: number, ry: number, rot = 0): Sdf {
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  return (x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    const lx = dx * cos + dy * sin;
    const ly = -dx * sin + dy * cos;
    const qx = Math.abs(lx) / rx;
    const qy = Math.abs(ly) / ry;
    const k = Math.hypot(qx, qy);
    return k === 0 ? -Math.min(rx, ry) : (k - 1) * Math.min(rx, ry);
  };
}

// A plump heart centred at (cx, cy), roughly 2s pixels tall
// (the classic analytic heart field, in y-up local space).
function heartSdf(cx: number, cy: number, s: number): Sdf {
  return (x, y) => {
    let px2 = Math.abs((x - cx) / s);
    const py2 = -(y - cy) / s;
    let d: number;
    if (py2 + px2 > 1.0) {
      d = Math.hypot(px2 - 0.25, py2 - 0.75) - Math.SQRT2 / 4;
    } else {
      const a = Math.hypot(px2, py2 - 1.0);
      const m = Math.max(px2 + py2, 0) * 0.5;
      const b = Math.hypot(px2 - m, py2 - m);
      d = Math.min(a, b) * Math.sign(px2 - py2);
    }
    return d * s;
  };
}

// Paint one shape: solid colour where the field is inside, feathered rim.
function paint(sdf: Sdf, c: Rgb, alpha = 1, feather = 1.6): void {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const d = sdf(x + 0.5, y + 0.5);
      if (d < feather) setPixel(x, y, c, alpha * Math.min(1, (feather - d) / (2 * feather) + 0.5));
    }
  }
}

const CREAM: Rgb = [255, 243, 224];
const CREAM_SHADE: Rgb = [250, 226, 188];
const CARAMEL: Rgb = [196, 132, 82];
const CARAMEL_DARK: Rgb = [164, 102, 58];
const WHITE: Rgb = [255, 253, 248];

// ---- Background: a soft blush-pink room with polka dots and sparkles ----

function background(): void {
  const top: Rgb = [255, 238, 246];
  const bottom: Rgb = [255, 205, 226];
  for (let y = 0; y < H; y++) {
    const t = y / H;
    const c: Rgb = [
      top[0] + (bottom[0] - top[0]) * t,
      top[1] + (bottom[1] - top[1]) * t,
      top[2] + (bottom[2] - top[2]) * t,
    ];
    for (let x = 0; x < W; x++) setPixel(x, y, c, 1);
  }
  // Gentle polka dots, offset rows, kept faint so the puppy stays the star.
  const dot: Rgb = [255, 255, 255];
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 7; col++) {
      const cx = 80 + col * 150 + (row % 2 ? 70 : 0);
      const cy = 70 + row * 145;
      paint(circleSdf(cx, cy, 15), dot, 0.35, 2.5);
    }
  }
  // A soft mint rug the puppy sits on.
  paint(ellipseSdf(512, 905, 400, 82), [178, 230, 199], 1, 3);
  paint(ellipseSdf(512, 895, 330, 60), [198, 240, 214], 1, 3);
}

// ---- Body first (head is painted over it later) ----

function body(): void {
  // Soft contact shadow so the puppy sits on the rug instead of floating.
  paint(ellipseSdf(512, 878, 265, 40), [140, 190, 160], 0.5, 6);
  // Wagging tail peeking out on the right, drawn as a tilted caramel oval.
  paint(ellipseSdf(706, 690, 52, 118, -0.65), CARAMEL, 1);
  paint(ellipseSdf(728, 622, 30, 46, -0.65), CARAMEL_DARK, 0.55);
  // Plump little body.
  paint(ellipseSdf(512, 735, 198, 158), CREAM, 1);
  paint(ellipseSdf(512, 700, 150, 118), [255, 248, 236], 0.8);
  // A caramel patch on the tummy side, for character.
  paint(ellipseSdf(392, 760, 62, 88, 0.3), CREAM_SHADE, 0.9);
  // Two front paws resting side by side, toes marked with soft lines.
  for (const cx of [415, 609]) {
    paint(ellipseSdf(cx, 862, 66, 36), CREAM, 1);
    paint(ellipseSdf(cx - 22, 850, 3.2, 13), CARAMEL, 0.5, 1.2);
    paint(ellipseSdf(cx + 22, 850, 3.2, 13), CARAMEL, 0.5, 1.2);
  }
}

// ---- Head: big and round, ears flopping down both sides ----

function head(): void {
  // Ears first so the crown of the head overlaps their tops.
  paint(ellipseSdf(296, 415, 80, 158, 0.42), CARAMEL, 1);
  paint(ellipseSdf(728, 415, 80, 158, -0.42), CARAMEL, 1);
  paint(ellipseSdf(302, 425, 44, 104, 0.42), CARAMEL_DARK, 0.6);
  paint(ellipseSdf(722, 425, 44, 104, -0.42), CARAMEL_DARK, 0.6);
  // The head itself, with a tiny cowlick tuft on top.
  paint(circleSdf(478, 208, 34), CREAM, 1);
  paint(circleSdf(540, 200, 28), CREAM, 1);
  paint(circleSdf(512, 438, 238), CREAM, 1);
  // A warm caramel cap over one eye side, classic puppy marking.
  paint(ellipseSdf(636, 330, 120, 96, -0.35), CREAM_SHADE, 0.85);
  // Pale brow dots above both eyes.
  paint(ellipseSdf(408, 348, 32, 17, -0.15), [238, 186, 130], 0.95);
  paint(ellipseSdf(616, 348, 32, 17, 0.15), [238, 186, 130], 0.95);
}

function face(): void {
  // Soft white muzzle.
  paint(ellipseSdf(512, 548, 116, 82), WHITE, 1);
  // Tongue peeking out, happy and a little silly.
  paint(ellipseSdf(512, 596, 32, 44), [255, 138, 168], 1);
  paint(ellipseSdf(512, 590, 3, 26), [232, 96, 132], 0.7, 1.2);
  // Nose: dark cocoa, with a shine spot.
  paint(ellipseSdf(512, 508, 36, 25), [74, 44, 40], 1);
  paint(circleSdf(500, 499, 8), [255, 255, 255], 0.75, 1.2);
  // A small smile: two soft arcs under the nose.
  paint(ellipseSdf(486, 540, 3.4, 12, 0.5), [120, 78, 60], 0.8, 1.2);
  paint(ellipseSdf(538, 540, 3.4, 12, -0.5), [120, 78, 60], 0.8, 1.2);
  // The eyes: oversized, glossy, with two highlights each.
  for (const cx of [408, 616]) {
    paint(circleSdf(cx, 428, 47), [52, 32, 26], 1);
    paint(circleSdf(cx - 15, 412, 15), [255, 255, 255], 0.95, 1.4);
    paint(circleSdf(cx + 13, 444, 7), [255, 255, 255], 0.8, 1.2);
    paint(ellipseSdf(cx, 389, 40, 10), [120, 78, 60], 0.55, 1.6); // lid line
  }
  // Rosy blush on both cheeks.
  paint(ellipseSdf(322, 528, 44, 23, -0.2), [255, 150, 175], 0.55, 4);
  paint(ellipseSdf(702, 528, 44, 23, 0.2), [255, 150, 175], 0.55, 4);
}

// ---- The pink bow, perched by the right ear ----

function bow(): void {
  const pink: Rgb = [255, 111, 161];
  const deep: Rgb = [236, 72, 130];
  paint(ellipseSdf(664, 218, 52, 34, 0.6), pink, 1);
  paint(ellipseSdf(756, 218, 52, 34, -0.6), pink, 1);
  paint(ellipseSdf(664, 218, 52, 34, 0.6), deep, 0.35);
  paint(circleSdf(710, 222, 21), deep, 1);
  paint(circleSdf(704, 215, 7), [255, 255, 255], 0.65, 1.2);
}

// ---- Floating hearts and sparkles around the puppy ----

function decorations(): void {
  paint(heartSdf(168, 268, 36), [255, 120, 165], 0.9, 2);
  paint(heartSdf(872, 330, 27), [255, 150, 185], 0.85, 2);
  paint(heartSdf(838, 168, 17), [255, 120, 165], 0.7, 2);
  const sparkle: Sdf = (cx, cy, s) => (x, y) => {
    const dx = Math.abs(x - cx) / s;
    const dy = Math.abs(y - cy) / s;
    return (Math.pow(dx, 0.6) + Math.pow(dy, 0.6) - 1) * s * 0.4;
  };
  paint(sparkle(150, 470, 26), [255, 214, 120], 0.95, 2);
  paint(sparkle(884, 540, 20), [255, 214, 120], 0.9, 2);
  paint(sparkle(238, 130, 18), [255, 255, 255], 0.9, 2);
}

// ---- Render, write, then verify what was written ----

function verify(path: string): void {
  const buf = readFileSync(path);
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buf.length < 33 || sig.some((b, i) => buf[i] !== b)) {
    throw new Error("entry.png is not a whole PNG");
  }
  const w = buf.readUInt32BE(16);
  const h = buf.readUInt32BE(20);
  if (w > 1024 || h > 1024) throw new Error(`entry.png too large: ${w}x${h}`);
  if (buf.length > 1_048_576) throw new Error(`entry.png over 1 MiB: ${buf.length}`);
  console.log(`entry.png verified: ${w}x${h}, ${buf.length} bytes`);
}

function main(): void {
  background();
  body();
  head();
  face();
  bow();
  decorations();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  const path = join(outDir, "entry.png");
  writeFileSync(path, encodePng());
  verify(path);
}

main();
