/* =========================================================================
   SMALL UTILITIES
   ========================================================================= */
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const TAU = Math.PI * 2;
const dist2d = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash2(x, y) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return lerp(
    lerp(hash2(ix, iy), hash2(ix + 1, iy), ux),
    lerp(hash2(ix, iy + 1), hash2(ix + 1, iy + 1), ux),
    uy
  );
}
function fbm(x, y, oct) {
  oct = oct || 4;
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += vnoise(x * f, y * f) * a; n += a; a *= 0.5; f *= 2; }
  return s / n;
}

/* Analytic island heightmap — the single source of truth for the ground.
   Season 9 drowned the coast: what is left is a scatter of islands on a ring,
   separated by open water, with beaches at every rim and deep sea outside. */
const DROWNED_ISLES = [
  { x: 0, z: 0, r: 62, peak: 34 },        // the crown cay, the biggest and highest
  { x: 168, z: 74, r: 50, peak: 24 },     // eastern shelf
  { x: -172, z: 58, r: 46, peak: 20 },    // western shelf
  { x: 96, z: -176, r: 54, peak: 28 },    // the southern reach
  { x: -140, z: -166, r: 44, peak: 17 },  // the low south-west flats
  { x: 16, z: 205, r: 40, peak: 12 },     // a long north sandbar
  // islets out in the channels, so the water is broken up rather than empty
  { x: 78, z: 118, r: 26, peak: 7 },
  { x: -86, z: -74, r: 24, peak: 6 },
  { x: -36, z: 148, r: 22, peak: 5 },
];

/* Causeways: low bars of sand that link the islands, so the coast reads as one
   drowned country with water in the gaps instead of six separate rocks. */
const DROWNED_LINKS = [
  { x1: 0, z1: 0, x2: 96, z2: -176, w: 20 },       // crown to the southern reach
  { x1: 0, z1: 0, x2: 168, z2: 74, w: 17 },        // crown to the eastern shelf
  { x1: 0, z1: 0, x2: 16, z2: 205, w: 14 },        // crown to the north sandbar
  { x1: 168, z1: 74, x2: -172, z2: 58, w: 11 },    // eastern to western, a thin bar
  { x1: -172, z1: 58, x2: -140, z2: -166, w: 12 }, // western to the south-west flats
  { x1: -140, z1: -166, x2: 96, z2: -176, w: 11 }, // the two southern islands
];

function distToLink(x, z, L) {
  const dx = L.x2 - L.x1, dz = L.z2 - L.z1;
  const len2 = dx * dx + dz * dz;
  let t = len2 > 0 ? ((x - L.x1) * dx + (z - L.z1) * dz) / len2 : 0;
  t = clamp(t, 0, 1);
  return Math.hypot(x - (L.x1 + dx * t), z - (L.z1 + dz * t));
}

/* =========================================================================
   CHAPTER 2 · TWO ISLANDS, ONE GAME
   The sea drained out of the Drowned Coast and left a live caldera; the Reload
   modes went back to the day-one island. Both are analytic height fields and
   one of them is live at a time, so the mesh, the minimap, the collision grid,
   the spawns and the storm all read the same ground. The drowned archipelago
   above is kept as data history: no map uses it any more.
   ========================================================================= */

/* Three ash flats: level ground on the caldera's flank, where the fighting
   settles. They are also where the loot is thickest. */
const ASH_FLATS = [
  { x: 168, z: 52, r: 46 },
  { x: -128, z: -128, r: 42 },
  { x: -22, z: 196, r: 44 },
];

/* THE CALDERA. A live volcano standing in what is left of the sea: a broad cone
   from the black-sand shore at 300 m up to a summit plateau, hills and basalt
   spines over the whole flank, three ash flats, and the vent's lava pool set
   into the top. There is no crater and no hole in the middle of it. */
function calderaHeight(x, z) {
  const r = Math.hypot(x, z);
  const detail = fbm(x * 0.0105 + 3.1, z * 0.0105 - 7.4, 3);
  const hills = fbm(x * 0.021 - 5.3, z * 0.021 + 1.7, 3);
  const ripple = fbm(x * 0.045 + 2.2, z * 0.045 - 4.1, 2);
  // the island: a cone from the sea at 300 m to the summit
  const outer = clamp((300 - r) / 204, 0, 1);
  const oS = outer * outer * (3 - 2 * outer);
  const dome = clamp((170 - r) / 110, 0, 1);
  const dS = dome * dome * (3 - 2 * dome);
  let h = -9 + 40 * oS + 20 * dS * oS;
  // hills over the whole flank: this island is a mountain range, not a bowl
  h += (detail - 0.5) * 22 * oS;
  h += (hills - 0.5) * 17 * oS * (0.3 + 0.7 * dS);
  h += (ripple - 0.5) * 4.4 * clamp(h / 3, 0, 1);
  // five basalt spines running down from the summit
  const ang = Math.atan2(z, x);
  for (let i = 0; i < 5; i++) {
    const a = 0.4 + i * (TAU / 5);
    const spine = Math.pow(Math.max(0, Math.cos(ang - a)), 10);
    const band = clamp((r - 74) / 54, 0, 1) * (1 - clamp((r - 206) / 88, 0, 1));
    h += spine * band * (11 + (i % 3) * 5);
  }
  // the ash flats: levelled ground at 9 m, where the fighting settles
  for (let i = 0; i < ASH_FLATS.length; i++) {
    const f = ASH_FLATS[i];
    const d = Math.hypot(x - f.x, z - f.z) / f.r;
    if (d >= 1) continue;
    const t = 1 - d;
    h = lerp(h, 9, t * t * (3 - 2 * t) * 0.8);
  }
  // the summit: the highest ground on the island, flat-topped, with the vent's
  // pool set into it — the middle of this island is solid ground, never a crater
  const flat = clamp((80 - r) / 44, 0, 1);
  const fS = flat * flat * (3 - 2 * flat);
  h = lerp(h, 68, fS);
  if (r < 30) h = 67.5;                     // the pool floor, a shallow bowl
  // nothing to stand on far past the island
  const edge = Math.max(0, (r - 300) / 70);
  return h - edge * edge * 26;
}

/* THE OG ISLAND. One island of radius ISLAND_R with hills: the day-one shape
   the classic palette was painted for, and where the Reload modes play now. */
function ogHeight(x, z) {
  const r = Math.hypot(x, z);
  const detail = fbm(x * 0.0105 + 3.1, z * 0.0105 - 7.4, 3);
  const hills = fbm(x * 0.019 - 2.7, z * 0.019 + 5.1, 3);
  const ripple = fbm(x * 0.045 + 1.3, z * 0.045 - 3.3, 2);
  const d = r / ISLAND_R;
  const shelf = clamp((1.18 - d) / 0.62, 0, 1);
  const t = shelf * shelf * (3 - 2 * shelf);
  let h = -9 + 35 * t;
  if (t > 0.03) {
    h += (detail - 0.5) * 18 * t;
    h += (hills - 0.5) * 14 * t;
    h += (ripple - 0.5) * 3.4 * t;
    // a roll of low hills, so it is an island and not a dome
    h += Math.max(0, Math.sin(x * 0.011) * Math.cos(z * 0.013)) * 11 * t;
  }
  const edge = Math.max(0, (r - 320) / 60);
  return h - edge * edge * 24;
}

/* THE MINI BR — Fortnite's small island. A quarter the size of the chapter's
   mountain: a green island of roughly 120 m radius, a 4 m beach up to a 26 m
   crown, with three flat pads cut into it for its three places. It is the map
   the FORTNITE mode plays on, and nothing else uses it. */
const MINI_R = 120;
/* The three places, each a flat pad: the height field levels the ground under
   them so a town sits on a square and not on a slope. */
const MINI_PADS = [
  { x: 0, z: -46, r: 30 },        // TILTED TOWERS, the north of the island
  { x: -62, z: 44, r: 26 },       // EL CALABOZO, the south-west
  { x: 66, z: 48, r: 24 },        // SALTY SPRINGS, the south-east
];

function miniHeight(x, z) {
  const r = Math.hypot(x, z);
  const detail = fbm(x * 0.032 + 7.1, z * 0.032 - 2.6, 3);
  const hills = fbm(x * 0.062 - 3.3, z * 0.062 + 5.7, 2);
  // the cone the island stands on: a 4 m shore at MINI_R, a 26 m crown at the
  // middle, and a soft dome rather than a spike
  const outer = clamp((MINI_R + 24 - r) / (MINI_R * 0.72), 0, 1);
  const oS = outer * outer * (3 - 2 * outer);
  let h = -6 + 30 * oS;
  h += (detail - 0.5) * 7.5 * oS;
  h += (hills - 0.5) * 4.2 * oS;
  // the three pads: flat squares at 9 m, so a town reads level
  for (let i = 0; i < MINI_PADS.length; i++) {
    const pad = MINI_PADS[i];
    const d = Math.hypot(x - pad.x, z - pad.z) / pad.r;
    if (d >= 1) continue;
    const t = 1 - d;
    h = lerp(h, 9, t * t * (3 - 2 * t) * 0.92);
  }
  // the shallow shelf out past the beach, then the drop to deep water
  const edge = Math.max(0, (r - MINI_R - 24) / 40);
  return h - edge * edge * 18;
}

const MAPS = { volcanic: calderaHeight, og: ogHeight, mini: miniHeight };
let activeMap = 'volcanic';
function mapOf(name) { return name === 'og' ? 'og' : (name === 'mini' ? 'mini' : 'volcanic'); }
function terrainHeightFor(map, x, z) { return MAPS[mapOf(map)](x, z); }
function terrainHeight(x, z) { return MAPS[activeMap](x, z); }
/* How big the map is, for every scatter and the bus: the caldera and the OG
   island are one size, the Mini BR is a quarter of it. */
function mapRadius(theme) {
  const t = theme || mapTheme();
  return t === 'mini' ? MINI_R + 10 : 292;
}

/* =========================================================================
   SEASON 10 · THE SEA MOVES
   The water is a level now, not a constant: it climbs through the match and the
   low roads go under. One offset drives the surface, the water mesh and every
   depth test, so the physics and the map agree.
   ========================================================================= */
const TIDE_MAX = 5.4;              // metres above the old waterline
const TIDE_RATE = 0.02;             // m/s: about four and a half minutes to the top
/* Season 10 · breath. The sea is cold: you can stay in it for BREATH_MAX
   seconds before you start to drown, and it comes back at BREATH_REFILL a
   second once you are out of the water. */
const BREATH_MAX = 18;
const BREATH_REFILL = 4.5;
const DROWN_DPS = 6;
const TIDE_MARKS = [
  { at: 1.2, text: 'THE TIDE IS COMING IN' },
  { at: 3.4, text: 'THE CAUSEWAYS ARE GOING UNDER' },
  { at: 5.4, text: 'HIGH WATER · THE LOW ROADS ARE GONE' },
];
const tide = { offset: 0, max: 0, rate: 0, live: false };

/* The sea's surface at a point; everything else measures from here. */
function waterSurfaceAt(x, z) { return WATER_Y + tide.offset + leveeBias(x, z); }

/* Work out what the sea does this match: still in the fast and stormless
   modes, climbing everywhere else. */
function setTideForMatch() {
  tide.offset = 0;
  tide.live = false;
  tide.max = 0;
  tide.rate = 0;
  if (waterMesh) waterMesh.position.y = WATER_Y;
  if (isBlitz() || isSandbox() || isGunGame() || isRumble() || isOG() || isAimTest()) return;
  // the Mini BR has no tide: a quarter-size island half under water is no island
  if (isFortnite()) return;
  // Tide Race: the sea does not stop coming in
  if (state.mode === 'tiderace') {
    tide.max = 12;
    tide.rate = 0.1;
    tide.live = true;
    return;
  }
  tide.max = TIDE_MAX;
  tide.rate = TIDE_RATE;
  tide.live = true;
}

/* One call-out each time the sea takes a little more of the map. */
function updateTide(dt) {
  if (!tide.live || tide.offset >= tide.max) return;
  if (state.phase !== 'play' && state.phase !== 'drop') return;
  const before = tide.offset;
  tide.offset = Math.min(tide.max, tide.offset + tide.rate * dt);
  if (waterMesh) waterMesh.position.y = WATER_Y + tide.offset;
  for (let i = 0; i < TIDE_MARKS.length; i++) {
    const m = TIDE_MARKS[i];
    if (before < m.at && tide.offset >= m.at) toast(m.text, 'sub');
  }
}

/* Water is a surface you swim on, not a floor you walk on. */
function waterDepthAt(x, z) { return waterSurfaceAt(x, z) - terrainHeight(x, z); }

/* =========================================================================
   SEASON 10 · THE SEA HAS CURRENTS
   The tide is one thing; the water under it moves. Three bands of current
   carry a swimmer and drift an unmanned hull, three undertows hold you under
   and bill you every half second, and a levee raised on a spit holds the tide
   out of the circle it encloses.
   ========================================================================= */
const CURRENTS = [
  { x: 118, z: -46, r: 34, ang: 0.6, speed: 2.4 },
  { x: -96, z: 96, r: 30, ang: 2.1, speed: 2.0 },
  { x: 24, z: 150, r: 28, ang: 4.4, speed: 2.2 },
];
const UNDERTOWS = [
  { x: -150, z: -60, r: 11 },
  { x: 60, z: 120, r: 10 },
  { x: 150, z: -140, r: 12 },
];
const LEVEE_COST = 60;        // wood for one levee
const LEVEE_RADIUS = 14;      // metres of sea it holds out
const LEVEE_POSTS = 10;
const LEVEE_MAX = 4;
let currents = [];            // live this match, each on water found by sampling
let undertows = [];
const levees = [];

/* A patch of open water, found by sampling, so nothing lands on an island. */
function deepSpotNear(x, z, spread, minDepth, rng) {
  rng = rng || Math.random;
  for (let t = 0; t < 40; t++) {
    const a = rng() * TAU;
    const d = rng() * spread;
    const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    if (Math.hypot(px, pz) > 300) continue;
    if (waterDepthAt(px, pz) < minDepth) continue;
    return { x: px, z: pz };
  }
  return null;
}

/* What the water does this match. The fast, the stormless and the labs have
   still water, and a levee never outlives the match it was raised in. */
function setSeaMotionForMatch(rng) {
  rng = rng || Math.random;
  currents = [];
  undertows = [];
  for (let i = 0; i < levees.length; i++) {
    const L = levees[i];
    if (L.root && L.root.parent) L.root.parent.remove(L.root);
  }
  levees.length = 0;
  if (isBlitz() || isSandbox() || isGunGame() || isRumble() || isOG() || isAimTest()) return;
  for (let i = 0; i < CURRENTS.length; i++) {
    const c = CURRENTS[i];
    const spot = deepSpotNear(c.x, c.z, 90, 3, rng);
    if (!spot) continue;
    currents.push({ x: spot.x, z: spot.z, r: c.r, dx: Math.cos(c.ang), dz: Math.sin(c.ang), speed: c.speed });
  }
  for (let i = 0; i < UNDERTOWS.length; i++) {
    const u = UNDERTOWS[i];
    const spot = deepSpotNear(u.x, u.z, 90, 4, rng);
    if (!spot) continue;
    undertows.push({ x: spot.x, z: spot.z, r: u.r });
  }
  // Riptide is the water mode: three more bands, and all of them push harder
  if (state.mode === 'riptide') {
    for (let i = 0; i < currents.length; i++) currents[i].speed *= 2;
    for (let i = 0; i < 3; i++) {
      const spot = deepSpotNear(rng() * 500 - 250, rng() * 500 - 250, 70, 3, rng);
      if (!spot) continue;
      const a = rng() * TAU;
      currents.push({ x: spot.x, z: spot.z, r: 30, dx: Math.cos(a), dz: Math.sin(a), speed: 3.4 });
    }
  }
}

function currentAt(x, z) {
  for (let i = 0; i < currents.length; i++) {
    const c = currents[i];
    if (Math.hypot(x - c.x, z - c.z) < c.r) return c;
  }
  return null;
}

function undertowAt(x, z) {
  for (let i = 0; i < undertows.length; i++) {
    const u = undertows[i];
    if (Math.hypot(x - u.x, z - u.z) < u.r) return u;
  }
  return null;
}

/* A levee holds the sea out of its circle: inside it the surface sits where
   the waterline was while the tide climbs outside. The physics reads this
   exactly; the water plane itself stays flat, so the drained patch is only
   approximate to look at. */
function leveeBias(x, z) {
  let held = 0;
  for (let i = 0; i < levees.length; i++) {
    const L = levees[i];
    const d = Math.hypot(x - L.x, z - L.z);
    if (d >= L.r) continue;
    const t = 1 - d / L.r;
    const e = t * t * (3 - 2 * t);
    held = Math.max(held, tide.offset * e);
  }
  return -held;
}

/* Raise one on the water ahead of you, if there is any there to hold back. */
function nearestLeveeSpot() {
  if (!player.alive || player.swimming || player.dropping || player.knocked) return null;
  if (player.driving || player.inBus) return null;
  if (levees.length >= LEVEE_MAX || tide.offset < 0.05) return null;
  const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
  const reach = [4, 6.5, 9];
  for (let i = 0; i < reach.length; i++) {
    const x = player.pos.x + fx * reach[i];
    const z = player.pos.z + fz * reach[i];
    const depth = waterDepthAt(x, z);
    if (depth < 1.2 || depth > 8) continue;
    let taken = false;
    for (let j = 0; j < levees.length; j++) {
      if (Math.hypot(levees[j].x - x, levees[j].z - z) < LEVEE_RADIUS) { taken = true; break; }
    }
    if (taken) continue;
    return { x, z };
  }
  return null;
}

function raiseLevee(spot) {
  const s = spot || nearestLeveeSpot();
  if (!s) return;
  if (levees.length >= LEVEE_MAX) { toast('THAT IS EVERY LEVEE THIS MATCH', 'sub'); sfx('reload'); return; }
  if (player.wood < LEVEE_COST) { toast('NEED ' + LEVEE_COST + ' WOOD FOR A LEVEE', 'sub'); sfx('reload'); return; }
  player.wood -= LEVEE_COST;
  const root = new THREE.Group();
  const postMat = mat(0x4a3524, true);
  const postGeo = new THREE.BoxGeometry(0.34, 2.8, 0.34);
  const deckGeo = new THREE.BoxGeometry(1.9, 0.16, 0.5);
  for (let i = 0; i < LEVEE_POSTS; i++) {
    const a = (i / LEVEE_POSTS) * TAU;
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(Math.cos(a) * LEVEE_RADIUS, 0.9, Math.sin(a) * LEVEE_RADIUS);
    post.rotation.y = a;
    root.add(post);
    const deck = new THREE.Mesh(deckGeo, postMat);
    deck.position.set(Math.cos(a) * LEVEE_RADIUS, 2.2, Math.sin(a) * LEVEE_RADIUS);
    deck.rotation.y = a + Math.PI / 2;
    root.add(deck);
  }
  root.position.set(s.x, waterSurfaceAt(s.x, s.z), s.z);
  propsGroup.add(root);
  levees.push({ x: s.x, z: s.z, r: LEVEE_RADIUS, root });
  sfx('build');
  toast('LEVEE UP · THE TIDE IS HELD OUT', 'sub');
  refreshHotbar();
}

/* An unmanned hull is carried by whatever current it is sitting in. */
function applyBoatCurrent(v, dt) {
  const p = v.group.position;
  const cur = currentAt(p.x, p.z);
  if (!cur) return;
  const nx = p.x + cur.dx * cur.speed * dt;
  const nz = p.z + cur.dz * cur.speed * dt;
  if (terrainHeight(nx, nz) > -0.7) return;    // it would run aground
  p.x = nx;
  p.z = nz;
}

/* Currents and undertows, once a frame, right after the player has moved. */
function updateSeaMotion(dt) {
  if (state.phase !== 'play' && state.phase !== 'drop') return;
  if (!player.alive || player.inBus || player.dropping || player.driving) return;
  if (!player.swimming) { player.undertow = 0; return; }
  const pos = player.pos;
  const cur = currentAt(pos.x, pos.z);
  if (cur) {
    pos.x += cur.dx * cur.speed * dt;
    pos.z += cur.dz * cur.speed * dt;
    resolveCollisions(pos, pos.y, PLAYER_R, 1.7);
    if (state.time > (player.driftAt || 0)) {
      player.driftAt = state.time + 14;
      toast('A CURRENT HAS YOU · SWIM ACROSS IT', 'sub');
    }
  }
  const hole = undertowAt(pos.x, pos.z);
  if (!hole) { player.undertow = 0; return; }
  // it holds you under, and it takes a bill every half second
  pos.y -= 3.2 * dt;
  player.vel.x *= 1 - 0.9 * dt;
  player.vel.z *= 1 - 0.9 * dt;
  player.undertow = (player.undertow || 0) + dt;
  if (player.undertow >= 0.5) {
    player.undertow = 0;
    // the tide set wears both halves of the sea: it pays no undertow damage
    if (!hasSet('tide')) hurtPlayer(4.5, 'The Undertow', false, pos.clone());
  }
}

/* The sea drains your breath while you are in it; once it is gone you drown in
   bills of DROWN_DPS every half second until you get out. Out of the water it
   comes back at BREATH_REFILL a second, so a crossing has to be planned.
   Read the water itself, not player.swimming: that is recomputed twice a frame
   (once for speed, once for the float) and the tide could disagree with it,
   which made the meter blink and the breath recharge in the gaps. */
function playerInSea() {
  if (!player.alive || player.inBus || player.driving) return false;
  const p = player.pos;
  return waterDepthAt(p.x, p.z) > 1.15 && p.y < waterSurfaceAt(p.x, p.z) + 0.45;
}

function updateBreath(dt) {
  if (!player.alive || state.phase === 'menu' || state.phase === 'over') return;
  if (player.breath === undefined) player.breath = BREATH_MAX;
  const inSea = playerInSea();
  if (!inSea) {
    player.breath = Math.min(BREATH_MAX, player.breath + BREATH_REFILL * dt);
    player.drownAcc = 0;
    player.drowning = false;
    return;
  }
  player.breath = Math.max(0, player.breath - dt);
  if (player.breath > 0) { player.drownAcc = 0; return; }
  if (!player.drowning) {
    player.drowning = true;
    toast('OUT OF BREATH · YOU ARE DROWNING', 'sub');
    shake(0.12);
  }
  player.drownAcc = (player.drownAcc || 0) + dt;
  if (player.drownAcc >= 0.5) {
    player.drownAcc = 0;
    hurtPlayer(DROWN_DPS * 0.5, 'Drowning', false, player.pos.clone());
  }
}

