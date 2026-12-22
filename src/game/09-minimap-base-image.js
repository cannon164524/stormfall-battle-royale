/* =========================================================================
   MINIMAP BASE IMAGE
   ========================================================================= */
/* One relief per island, built once and kept: the caldera and the OG island
   are both drawn from their own height field, so the map always matches the
   ground under the arrow. */
const mapBaseCache = Object.create(null);
let mapBaseCanvas = null;
/* The base is the island's own relief: the map is drawn close around you now,
   so it is sampled four times as finely and shaded as if the sun stood in the
   north-west — a slope facing it reads bright, a slope turned away dark — and
   the water runs deep navy out past the wet sand. */
function buildMinimapBase(map) {
  const key = mapOf(map);
  if (mapBaseCache[key]) {
    mapBaseCanvas = mapBaseCache[key];
    return mapBaseCanvas;
  }
  const volcanic = key === 'volcanic';
  const mini = key === 'mini';
  const size = 512;
  const cv = document.createElement('canvas');
  cv.width = size; cv.height = size;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(size, size);
  // the Mini BR is a quarter-size island: its relief covers the same 512 px
  // over its own span, so the map is as finely drawn as the big island's
  const MAPSPAN = mini ? (MINI_R + 32) * 2 : WORLD_SIZE * 0.82;
  const stepW = MAPSPAN / (size - 1);
  const hs = new Float32Array(size * size);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      hs[py * size + px] = terrainHeightFor(key,
        (px / (size - 1) - 0.5) * MAPSPAN,
        (py / (size - 1) - 0.5) * MAPSPAN);
    }
  }
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const h = hs[py * size + px];
      let r, g, b;
      if (volcanic) {
        const wx = (px / (size - 1) - 0.5) * MAPSPAN;
        const wz = (py / (size - 1) - 0.5) * MAPSPAN;
        if (Math.hypot(wx, wz) < LAVA_R) {
          // the vent at the summit: molten rock, crusting at its lip
          const t = clamp((h - 67) / 1.6, 0, 1);
          r = 236 - t * 40; g = 104 - t * 30; b = 34 - t * 12;
        } else if (h < 0.4) {
          const d = clamp(-h / 16, 0, 1);
          r = 18 - d * 10; g = 40 - d * 18; b = 44 - d * 18;
        } else if (h < 2.4) {
          r = 44; g = 40; b = 36;                     // wet black sand
        } else {
          const t = clamp((h - 2) / 40, 0, 1);
          r = 46 + t * 74; g = 42 + t * 58; b = 40 + t * 26;
        }
      } else if (mini) {
        // Fortnite's island: pale sand at the waterline, green all the way up
        if (h < 0.4) {
          const d = clamp(-h / 14, 0, 1);
          r = 40 - d * 18; g = 110 - d * 34; b = 150 - d * 44;
        } else if (h < 2.2) {
          r = 216; g = 202; b = 156;                  // the beach
        } else if (h > 22) {
          const t = clamp((h - 22) / 6, 0, 1);
          r = 104 + t * 40; g = 116 + t * 40; b = 100 + t * 44;   // the rock crown
        } else {
          const t = clamp((h - 2) / 22, 0, 1);
          r = 88 + t * 20; g = 150 + t * 44; b = 70 + t * 22;
        }
      } else if (h < 0.4) {
        const d = clamp(-h / 16, 0, 1);
        r = 22 - d * 12; g = 68 - d * 26; b = 80 - d * 28;
      } else if (h < 2.4) {
        r = 98; g = 136; b = 120;                    // wet sand at the shoreline
      } else {
        const t = clamp((h - 2) / 40, 0, 1);
        r = 42 + t * 92; g = 96 + t * 104; b = 84 + t * 100;
      }
      // the light stands in the north-west: the drop to the east and to the
      // south faces away from it, the rise towards it catches it
      const left = px > 0 ? hs[py * size + px - 1] : h;
      const up = py > 0 ? hs[(py - 1) * size + px] : h;
      const lit = clamp(1 - ((h - left) + (h - up)) / (stepW * 1.3), 0.55, 1.4);
      const i = (py * size + px) * 4;
      img.data[i] = clamp(r * lit, 0, 255);
      img.data[i + 1] = clamp(g * lit, 0, 255);
      img.data[i + 2] = clamp(b * lit, 0, 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  mapBaseCache[key] = cv;
  mapBaseCanvas = cv;
  return cv;
}

