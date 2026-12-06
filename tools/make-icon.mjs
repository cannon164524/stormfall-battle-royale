#!/usr/bin/env node
/**
 * Draws build/icon.ico: the game's own mark — the lime bolt from the tab icon,
 * on the dark navy of the shell — as a Windows icon with 256, 64, 48, 32 and 16
 * pixel images.
 *
 * Windows icons carry uncompressed BMP images, so this draws the bolt straight
 * into pixels: no image library, no dependencies. Run `node tools/make-icon.mjs`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SIZES = [256, 64, 48, 32, 16];
const BOLT = [[40, 6], [16, 36], [29, 36], [24, 58], [48, 26], [34, 26]];
const BOLT_SIZE = 64;

const BG_TOP = [12, 22, 30];
const BG_BOTTOM = [5, 11, 20];
const BOLT_INK = [194, 255, 61];

/** Even-odd hit test: is (x, y) inside the bolt polygon? */
function inside(poly, x, y) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** One image, bottom-up BGRA pixels with a fully opaque alpha. */
function paint(size) {
  const px = Buffer.alloc(size * size * 4);
  const scale = size / BOLT_SIZE;
  for (let y = 0; y < size; y++) {
    const mix = y / Math.max(1, size - 1);
    const back = [
      Math.round(BG_TOP[0] + (BG_BOTTOM[0] - BG_TOP[0]) * mix),
      Math.round(BG_TOP[1] + (BG_BOTTOM[1] - BG_TOP[1]) * mix),
      Math.round(BG_TOP[2] + (BG_BOTTOM[2] - BG_TOP[2]) * mix),
    ];
    for (let x = 0; x < size; x++) {
      const sx = (x + 0.5) / scale;
      const sy = (y + 0.5) / scale;
      const ink = inside(BOLT, sx, sy) ? BOLT_INK : back;
      const i = (y * size + x) * 4;
      px[i] = ink[2];
      px[i + 1] = ink[1];
      px[i + 2] = ink[0];
      px[i + 3] = 255;
    }
  }
  return px;
}

/** A BMP image the way an .ico holds one: header, bottom-up pixels, AND mask. */
function bmp(size) {
  const px = paint(size);
  const maskRow = Math.ceil(size / 8 / 4) * 4;
  const mask = Buffer.alloc(maskRow * size); // all zero: the whole image shows
  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0);
  header.writeInt32LE(size, 4);
  header.writeInt32LE(size * 2, 8); // image + mask
  header.writeUInt16LE(1, 12);
  header.writeUInt16LE(32, 14);
  header.writeUInt32LE(0, 16); // BI_RGB
  header.writeUInt32LE(px.length, 20);

  const rows = Buffer.alloc(px.length);
  for (let y = 0; y < size; y++) {
    px.copy(rows, y * size * 4, (size - 1 - y) * size * 4, (size - y) * size * 4);
  }
  return Buffer.concat([header, rows, mask]);
}

const images = SIZES.map((size) => ({ size, data: bmp(size) }));

const head = Buffer.alloc(6);
head.writeUInt16LE(0, 0);
head.writeUInt16LE(1, 2); // icon
head.writeUInt16LE(images.length, 4);

const entries = Buffer.alloc(16 * images.length);
let offset = head.length + entries.length;
images.forEach((image, index) => {
  const at = index * 16;
  const edge = image.size >= 256 ? 0 : image.size;
  entries.writeUInt8(edge, at);
  entries.writeUInt8(edge, at + 1);
  entries.writeUInt8(0, at + 2);
  entries.writeUInt8(0, at + 3);
  entries.writeUInt16LE(1, at + 4);
  entries.writeUInt16LE(32, at + 6);
  entries.writeUInt32LE(image.data.length, at + 8);
  entries.writeUInt32LE(offset, at + 12);
  offset += image.data.length;
});

mkdirSync(join(process.cwd(), 'build'), { recursive: true });
writeFileSync(
  join(process.cwd(), 'build/icon.ico'),
  Buffer.concat([head, entries, ...images.map((image) => image.data)]),
);
console.log('icon: build/icon.ico (' + images.map((image) => image.size).join(', ') + ')');
