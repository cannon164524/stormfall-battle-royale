/* Stormfall — Season 9. The game: three.js world, movement, combat, bots,
   modes, meta progression and multiplayer. It was one inline module in a
   single index.html; it is still one module, now a file of its own. */
import * as THREE from 'three';

/* =========================================================================
   CONFIG
   ========================================================================= */
const TILE = 4;                 // build grid unit
const WORLD_SIZE = 760;         // terrain plane size
const ISLAND_R = 330;           // island radius used by the height falloff
const WATER_Y = 0;
const GRAVITY = 26;
const STEP_UP = 0.62;
const PLAYER_R = 0.42;
const EYE = 1.58;
const TERRAIN_FLOOR = WATER_Y - 1.0;
const WORLD_EDGE = 362;         // deep ocean, well past the walkable shoreline

const state = {
  phase: 'menu',         // menu | drop | play | over
  time: 0,
  botsWanted: 20,
  alive: 0,
  paused: false,
  ended: false,
  mode: 'br',
  tourneyId: null,
  timeScale: 1,
  tourPoints: 0,
  tourPlaceAwarded: 0,
  rpPoints: 0,
  rpPlaceAwarded: 0,
  teamMode: false,       // bot teams matter (rumble / duos)
  mods: {},              // active modifiers, latched at match start
  score: { 0: 0, 1: 0 }, // team rumble score
  botTier: 0,            // 0..1, difficulty of the lobby (ranked)
};

const RELOAD_LIVES = 3;    // 1 life + 2 respawns
const RELOAD_TOTAL = 15;   // participants in a Reload match
const POCKET_COOLDOWN = 15; // seconds per pocket shockwave charge
const RUMBLE_TEAMMATES = 5;
const RUMBLE_ENEMIES = 11;
const RUMBLE_TARGET = 30;
const DUO_ENEMY_TEAMS = 8;
const KNOCK_BLEED = 42;
const REVIVE_TIME = 3.4;
const REVIVE_RANGE = 3.6;
const REBOOT_TIME = 10;
const SURVIVE_TIME = 20;   // Reload Duos: how long your mate must stay alive
const GUN_ORDER = ['tidepistol', 'riptide', 'coralgun', 'driftwood', 'saltburst', 'undertow', 'saltwind', 'brine', 'tideshot', 'floodlance', 'squall', 'deepwater', 'geyser'];

const MODE_DEFS = {
  br: {
    name: 'BATTLE ROYALE', short: 'SOLO', kicker: 'SOLO',
    desc: 'Drop in, loot up, build and outlast the storm. Last one standing wins.',
    rules: ['<b>1</b> LIFE', 'STORM', 'FULL LOOT'],
    queue: (n) => n + ' OPPONENTS', adjustable: true,
  },
  ranked: {
    name: 'RANKED BR', short: 'RANKED', kicker: 'COMPETITIVE',
    desc: 'The same island, but the lobby sharpens with every rank you climb.',
    rules: ['<b>1</b> LIFE', 'STRONGER BOTS', 'RANK POINTS'],
    adjustable: true,
    queue: (n) => n + ' OPPONENTS · RANKED',
  },
  rankedduos: {
    name: 'RANKED DUOS', short: 'R-DUOS', kicker: 'RANKED · DUO',
    desc: 'Ranked rules with a bot partner: knock, revive, reboot and earn RP together.',
    rules: ['<b>2</b> PER TEAM', 'KNOCK &amp; REBOOT', 'RANK POINTS'],
    toggle: true,
    queue: () => 'YOU + MATE · RANKED',
  },
  rankedreload: {
    name: 'RANKED RELOAD', short: 'R-RELOAD', kicker: 'COMPETITIVE · 3 LIVES',
    desc: 'Ranked Reload: 15 players, three lives each, and a Reload ladder that climbs on its own — your Battle Royale rank stays where it is.',
    rules: ['<b>15</b> PLAYERS', '<b>3</b> LIVES', 'RELOAD RP'],
    queue: () => '15 PLAYERS · 3 LIVES · RP',
  },
  duos: {
    name: 'DUOS', short: 'DUOS', kicker: 'BOT MATE',
    desc: 'You and a bot partner against eight rival pairs. Go down and your mate can pick you up.',
    rules: ['<b>2</b> PER TEAM', 'KNOCK &amp; REBOOT', 'REBOOT VANS'],
    toggle: true,
    queue: () => 'YOU + MATE · 8 PAIRS',
  },
  reload: {
    name: 'RELOAD', short: 'RELOAD', kicker: '3 LIVES',
    desc: '15 players, three lives each. Die and you are back in after 5 seconds.',
    rules: ['<b>15</b> PLAYERS', '<b>3</b> LIVES', '<b>5s</b> RESPAWN'],
    queue: () => '15 PLAYERS · 3 LIVES',
  },
  reloadduos: {
    name: 'RELOAD DUOS', short: 'R-DUOS', kicker: 'SURVIVE',
    desc: 'Pairs with three lives. When you die your mate must stay alive for 20 seconds to bring you back.',
    rules: ['<b>3</b> LIVES', 'MATE SURVIVES <b>20s</b>', 'SPECTATE'],
    toggle: true,
    queue: () => 'YOU + MATE · SURVIVE 20s',
  },
  gungame: {
    name: 'GUN GAME', short: 'GUN GAME', kicker: 'ARMS RACE',
    desc: 'No loot. Start on the Flintlock and climb the whole Season 7 ladder, one elimination per rung.',
    rules: ['<b>13</b> WEAPONS', 'NO LOOT', 'NO STORM', 'UPGRADE ON ELIM'],
    adjustable: true,
    queue: (n) => n + ' OPPONENTS · 13 WEAPONS',
  },
  blitz: {
    name: 'BLITZ', short: 'BLITZ', kicker: 'FAST',
    desc: 'Straight into the fight. No drop, the storm is already moving, and every kill or storm circle levels you up into a free mythic or exotic.',
    rules: ['<b>7</b> MINUTES', 'FAST STORM', 'LEVEL UP <b>MYTHICS</b>'],
    adjustable: true,
    queue: (n) => n + ' OPPONENTS · FAST',
  },
  rumble: {
    name: 'TEAM RUMBLE', short: 'RUMBLE', kicker: '2 TEAMS',
    desc: 'Blue against red, endless respawns, first team to thirty eliminations takes it.',
    rules: ['<b>6v12</b>', 'ENDLESS RESPAWN', 'FIRST TO <b>30</b>'],
    toggle: true,
    queue: () => 'FIRST TO ' + RUMBLE_TARGET,
  },
  sandbox: {
    name: 'SANDBOX', short: 'CREATIVE', kicker: 'CREATIVE',
    desc: 'Infinite mats, no storm, no enemies. Build, test guns, wander the island.',
    rules: ['INFINITE MATS', 'NO STORM', 'NO BOTS'],
    queue: () => 'INFINITE MATS · NO STORM',
  },
  aimtest: {
    name: 'AIM MECHANIC TESTING', short: 'AIM TEST', kicker: 'LAB',
    desc: 'A pure aim lab against live opponents: zero bloom on every gun, so the shot leaves exactly along the reticle, and every round travels. Nothing is homing — if they strafe out of your line while it is in the air, it misses. This is where you learn to lead.',
    rules: ['<b>0</b> BLOOM', 'LEAD YOUR SHOTS', 'FULL LOOT'],
    adjustable: true,
    queue: (n) => n + ' TARGETS · EVERY ROUND TRAVELS',
  },
  og: {
    name: 'OG', short: 'OG', kicker: 'PLAYTEST',
    desc: 'The game as it first shipped: the navy day-one build, the original thirteen guns on the green island, hitscan marksman rifles and all. No sprites, boons, vending machines or boats. Drop, loot, outlast.',
    rules: ['<b>13</b> OG GUNS', 'STORM', 'NAVY BUILD'],
    adjustable: true,
    queue: (n) => n + ' OPPONENTS · OG RULES',
  },
};
const MODE_KEYS = Object.keys(MODE_DEFS);

function modeDef() { return MODE_DEFS[state.mode] || MODE_DEFS.br; }
function isReload() { return state.mode === 'reload' || state.mode === 'rankedreload'; }
function isReloadDuos() { return state.mode === 'reloadduos'; }
function isRumble() { return state.mode === 'rumble'; }
function isOG() { return state.mode === 'og'; }
function isDuos() { return state.mode === 'duos' || state.mode === 'rankedduos' || state.mode === 'reloadduos'; }
function isKnockMode() { return state.mode === 'duos' || state.mode === 'rankedduos'; }
function isGunGame() { return state.mode === 'gungame'; }
function isSandbox() { return state.mode === 'sandbox'; }
function isRankedReload() { return state.mode === 'rankedreload'; }
function isRanked() { return state.mode === 'ranked' || state.mode === 'rankedduos' || state.mode === 'rankedreload'; }
function isBlitz() { return state.mode === 'blitz'; }
const AIM_TEST_SPEED = 320;   // m/s every round travels at in Aim Mechanic Testing
function isAimTest() { return state.mode === 'aimtest'; }
function respawnMode() { return state.mode === 'reload' || state.mode === 'rankedreload' || state.mode === 'reloadduos' || state.mode === 'rumble' || state.mode === 'gungame'; }
function noStorm() { return state.mode === 'rumble' || state.mode === 'sandbox' || state.mode === 'gungame'; }
function groundStart() { return state.mode === 'blitz' || state.mode === 'rumble'; }
/* Modes that open on the battle bus. The labs skip it, so you can shoot and
   build the moment they load. */
function usesBus() { return state.mode !== 'aimtest' && state.mode !== 'sandbox'; }
const SIPHON_AMOUNT = 100;
function siphonActive() { return isRanked() || !!state.tourneyId; }
function mod(key) { return !!state.mods[key]; }
function gravityNow() { return GRAVITY * ((mod('lowgrav') || anomaly.type === 'moongrav') ? 0.45 : 1); }
/* The storm clock. The big-lobby battle royale stretches every wait and
   every close so a full lobby has room to breathe; Reload and Blitz keep
   their quick tempo, and the faststorm modifier overrides it all. */
function stormScale() {
  let s = mod('faststorm') ? 0.5 : 1;
  if (!mod('faststorm') && !isBlitz() && mapTheme() !== 'classic' && !isGunGame()) s *= 1.5;
  return s;
}

/* Ranked: RP ladder, Bronze III up to Unreal. */
const RANKS = [
  { name: 'BRONZE', color: '#b4785a' },
  { name: 'SILVER', color: '#b9c6d2' },
  { name: 'GOLD', color: '#ffc844' },
  { name: 'PLATINUM', color: '#7fe3ff' },
  { name: 'DIAMOND', color: '#8fa8ff' },
  { name: 'ELITE', color: '#c58bff' },
  { name: 'CHAMPION', color: '#ff7fd0' },
  { name: 'UNREAL', color: '#ff4d5e' },
];
/* Early ranks are cheap: each tier costs less RP low down and more as you climb. */
const RANK_STEPS = [100, 130, 160, 190, 220, 250, 280, 310];
const RP_PER_RANK = 220;
const RANK_TOTAL = RANK_STEPS.reduce((a, b) => a + b, 0);
const ROMAN = ['I', 'II', 'III'];

/* One emblem per rank, drawn in the crest and on the ranked recap. */
const RANK_ICONS = [
  '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 5l7 7-2.6 2.6L12 10.2 7.6 14.6 5 12z"/></svg>',
  '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.6l7 6-2.3 2.3L12 6.7 7.3 10.9 5 8.6z"/><path d="M12 12.2l7 6-2.3 2.3-4.7-4.2-4.7 4.2L5 18.2z"/></svg>',
  '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 19h18l-1.5-10-4.6 3.3L12 4.5 9.1 12.3 4.5 9z"/></svg>',
  '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.4l8.2 3.5v6.9c0 5.3-3.4 8.4-8.2 9.6-4.8-1.2-8.2-4.3-8.2-9.6V5.9z"/><path d="M12 6.6l4.6 2v4.4c0 3.1-1.9 5.1-4.6 5.9-2.7-.8-4.6-2.8-4.6-5.9V8.6z" fill="#0a0d12"/></svg>',
  '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.6l8.6 9.4-8.6 9.4L3.4 12z"/></svg>',
  '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.4l2.7 6.1 6.6.7-4.9 4.5 1.4 6.5-5.8-3.3-5.8 3.3 1.4-6.5L2.7 9.2l6.6-.7z"/></svg>',
  '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M2.6 19.4l1.6-11 5 3.4L12 5l2.8 6.8 5-3.4 1.6 11z"/><circle cx="12" cy="16.4" r="1.5" fill="#0a0d12"/></svg>',
  '<svg viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd"><path d="M12 1.8c3.4 3.2 6.8 5.6 6.8 10.1a6.8 6.8 0 01-13.6 0c0-4.5 3.4-6.9 6.8-10.1zm0 5.4c-1.8 1.9-3.3 3.3-3.3 5.4a3.3 3.3 0 006.6 0c0-2.1-1.5-3.5-3.3-5.4z"/></svg>',
];

function paintCrest(node, info) {
  if (!node) return;
  node.innerHTML = RANK_ICONS[info.tier] || RANK_ICONS[0];
  const col = RANKS[info.tier].color;
  node.style.background = 'linear-gradient(160deg,' + col + ',' + col + 'b8)';
  node.style.color = '#0a0d12';
}

function rankInfo(rp) {
  rp = Math.max(0, rp || 0);
  let tier = 0, rem = rp;
  while (tier < RANK_STEPS.length - 1 && rem >= RANK_STEPS[tier]) {
    rem -= RANK_STEPS[tier];
    tier += 1;
  }
  const need = RANK_STEPS[tier];
  const within = Math.min(rem, need);
  return {
    tier,
    name: RANKS[tier].name + ' ' + ROMAN[Math.min(2, Math.floor(within / (need / 3)))],
    color: RANKS[tier].color,
    within,
    need,
    div: 1 + Math.min(2, Math.floor(within / (need / 3))),
    progress: clamp(within / need, 0, 1),
  };
}

/* Bronze and Silver never lose RP; the penalty climbs with the ladder. */
function rankLossFor(tier, reload) {
  if (tier <= 1) return 0;
  if (tier === 2) return reload ? -4 : -6;
  if (tier === 3) return reload ? -6 : -10;
  if (tier === 4) return reload ? -8 : -14;
  return reload ? -12 : -18;
}
/* Ranked Reload runs its own ladder; the BR pool is only touched by BR queues. */
function rankedRp() { return isRankedReload() ? (profile.reloadRp || 0) : (profile.rankRp || 0); }
function setRankedRp(v) {
  const n = Math.max(0, Math.round(v || 0));
  if (isRankedReload()) profile.reloadRp = n;
  else profile.rankRp = n;
}
function rankBotTier() { return clamp((rankedRp() || 0) / RANK_TOTAL, 0, 1); }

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

function terrainHeight(x, z) {
  const detail = fbm(x * 0.0105 + 3.1, z * 0.0105 - 7.4, 3);
  const ripple = fbm(x * 0.030 - 1.7, z * 0.030 + 2.9, 2);
  let h = -9;                                  // the sea floor between islands
  for (let i = 0; i < DROWNED_ISLES.length; i++) {
    const isle = DROWNED_ISLES[i];
    const d = Math.hypot(x - isle.x, z - isle.z) / isle.r;
    if (d > 1.45) continue;
    // a rounded shelf: the crown is a plateau, the rim falls away into water
    const t = clamp((1.35 - d) / 0.9, 0, 1);
    const shelf = t * t * (3 - 2 * t);
    let v = -9 + (isle.peak + 9) * shelf;
    // hills and grit only where there is actually land to shape
    if (shelf > 0.2) {
      v += (detail - 0.5) * 11 * shelf;
      v += (ripple - 0.5) * 3.2 * shelf;
    }
    if (v > h) h = v;
  }
  // the causeways: sandbars that bridge the gaps between the islands
  for (let i = 0; i < DROWNED_LINKS.length; i++) {
    const L = DROWNED_LINKS[i];
    const span = L.w * 2.2;
    const d = distToLink(x, z, L);
    if (d > span) continue;
    const t = clamp(1 - d / span, 0, 1);
    const ridge = t * t * (3 - 2 * t);
    const v = -9 + ridge * 13 + (detail - 0.5) * 2.4 * ridge;
    if (v > h) h = v;
  }
  // nothing to stand on far past the ring
  const edge = Math.max(0, (Math.hypot(x, z) - 300) / 70);
  return h - edge * edge * 26;
}

/* Water is a surface you swim on, not a floor you walk on. */
function waterDepthAt(x, z) { return WATER_Y - terrainHeight(x, z); }

/* =========================================================================
   RENDERER / SCENE / CAMERA / LIGHTS
   ========================================================================= */
const canvas = document.getElementById('game');
const COARSE = window.matchMedia('(pointer: coarse)').matches;

/* The world is always drawn at the performance profile: no shadow map and a
   0.8x render target. Performance mode only takes the interface further. */
const PERF_PIXEL_RATIO = 0.75;
/* Adaptive resolution: this multiplies the base ratio when frames get long. */
let pixelScale = 1;
let qualityAcc = 0;
let qualityFrames = 0;
let qualityDrops = 0;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: !COARSE, powerPreference: 'high-performance' });
renderer.setPixelRatio(PERF_PIXEL_RATIO);
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = false;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x1b3c42, 260, 800);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.15, 3000);
camera.position.set(0, 70, 190);

const hemi = new THREE.HemisphereLight(0x9ff2ff, 0x14312e, 1.05);
scene.add(hemi);

const SUN_OFFSET = new THREE.Vector3(70, 130, 50);
const sun = new THREE.DirectionalLight(0xd6f7ff, 1.7);
sun.position.copy(SUN_OFFSET);
sun.castShadow = false;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -85;
sun.shadow.camera.right = 85;
sun.shadow.camera.top = 85;
sun.shadow.camera.bottom = -85;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 420;
sun.shadow.bias = -0.0018;
scene.add(sun);
scene.add(sun.target);

let skyMesh = null;
let skyMat = null;
function buildSky() {
  const geo = new THREE.SphereGeometry(1700, 32, 16);
  skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(0x050e1f) },
      uHor: { value: new THREE.Color(0x175c61) },
      uLow: { value: new THREE.Color(0x0d262f) },
    },
    vertexShader: `
      varying vec3 vp;
      void main() { vp = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      varying vec3 vp;
      uniform vec3 uTop;
      uniform vec3 uHor;
      uniform vec3 uLow;
      void main() {
        float h = normalize(vp).y;
        vec3 col = mix(uHor, uTop, smoothstep(-0.02, 0.55, h));
        col = mix(uLow, col, smoothstep(-0.45, 0.02, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  skyMesh = new THREE.Mesh(geo, skyMat);
  skyMesh.frustumCulled = false;
  scene.add(skyMesh);
}
buildSky();

/* =========================================================================
   GROUPS
   ========================================================================= */
const terrainGroup = new THREE.Group();  // static terrain + water (built once)
const propsGroup = new THREE.Group();    // static-ish world props (rebuilt per match)
const buildGroup = new THREE.Group();    // player / bot structures
const dynGroup = new THREE.Group();      // loot, bots
const fxGroup = new THREE.Group();       // tracers, effects
const renderNodes = [];                  // props used for distance culling
scene.add(terrainGroup, propsGroup, buildGroup, dynGroup, fxGroup);

const _matCache = {};
function mat(color, flat) {
  const k = color + '|' + (flat ? 1 : 0);
  if (!_matCache[k]) _matCache[k] = new THREE.MeshLambertMaterial({ color, flatShading: !!flat, side: THREE.DoubleSide });
  return _matCache[k];
}

/* =========================================================================
   TERRAIN + WATER
   ========================================================================= */
const COLOR = {
  sandWet: new THREE.Color(0x2c4a4c),
  sand: new THREE.Color(0x52706b),
  grassA: new THREE.Color(0x1f4b45),
  grassB: new THREE.Color(0x2d6b57),
  grassC: new THREE.Color(0x17393a),
  rock: new THREE.Color(0x39454f),
  snow: new THREE.Color(0xa8dcd6),
};

/* The old island's palette: sand, living grass and grey stone. */
const CLASSIC_COLOR = {
  sandWet: new THREE.Color(0x9aa887),
  sand: new THREE.Color(0xe0d2a6),
  grassA: new THREE.Color(0x5b9e43),
  grassB: new THREE.Color(0x7cc457),
  grassC: new THREE.Color(0x3d7833),
  rock: new THREE.Color(0x8a877c),
  snow: new THREE.Color(0xf1f7f8),
};

/* Season 7's island: bleached sand over turquoise shallows, jungle greens and
   warm grey stone. It replaces the charged basin outright. */
const PIRATE_COLOR = {
  sandWet: new THREE.Color(0xc6b98d),
  sand: new THREE.Color(0xefe4bb),
  grassA: new THREE.Color(0x4f9243),
  grassB: new THREE.Color(0x76bc58),
  grassC: new THREE.Color(0x2e6b35),
  rock: new THREE.Color(0x8f8a76),
  snow: new THREE.Color(0xf2ecd8),
};

/* Which island a mode gets: the season ships the pirate coast, Reload keeps the
   old overgrown island, and Blitz drops into a mix of both. */
function mapTheme() {
  if (isBlitz()) return 'mix';
  if (isOG()) return 'classic';
  if (isReload() || isReloadDuos() || isRankedReload()) return 'classic';
  return 'pirate';
}

let siteThemeMode = 'future';
function isClassicSite() { return siteThemeMode === 'classic'; }
function isPirateSite() { return siteThemeMode === 'pirate'; }

/* Season 7 has no emitters left: every gun loads cartridges and draws on the
   reserve ammo, so this set stays empty. */
const HEAT_WEAPONS = new Set();

function weaponUsesAmmo(it) {
  return !!(it && it.kind === 'weapon' && !HEAT_WEAPONS.has(it.type));
}

/* Ammo is back in every mode. The energy guns run on heat, but a power-hour
   release can put a cartridge gun in the pools at any time, so the boxes always
   exist — just at a lower share in an all-heat lobby, where they would otherwise
   crowd out the guns you actually fire. */
function modeHasAmmoWeapons() {
  return true;
}

function ammoDropChance() {
  if (mapTheme() !== 'future') return 0.18;
  const ammoGunInPlay = WEAPON_FLAGS.extra.some((t) => !HEAT_WEAPONS.has(t)) ||
    WEAPON_FLAGS.starting.some((t) => !HEAT_WEAPONS.has(t));
  return ammoGunInPlay ? 0.18 : 0.08;
}

let waterMesh = null;
let terrainMesh = null;

function buildTerrain() {
  const segs = COARSE ? 140 : 200;
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colorsFuture = new Float32Array(pos.count * 3);
  const colorsClassic = new Float32Array(pos.count * 3);
  const colorsPirate = new Float32Array(pos.count * 3);
  const colorsMix = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const cc = new THREE.Color();
  const cp = new THREE.Color();

  const samplePalette = (pal, h, slope, n, out) => {
    if (h < 0.6) out.copy(pal.sandWet).lerp(pal.sand, clamp(h / 0.6 + 0.35, 0, 1));
    else if (h < 2.2) out.copy(pal.sand).lerp(pal.grassA, clamp((h - 0.6) / 1.6, 0, 1));
    else if (h > 34) out.copy(pal.rock).lerp(pal.snow, clamp((h - 34) / 14, 0, 1));
    else out.copy(pal.grassA).lerp(pal.grassB, n).lerp(pal.grassC, clamp((slope - 0.5) * 0.8, 0, 0.5));
    if (slope > 0.9 && h > 1.4) out.lerp(pal.rock, clamp((slope - 0.9) * 0.9, 0, 0.8));
  };

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = terrainHeight(x, z);
    pos.setY(i, h);

    const slope = Math.hypot(terrainHeight(x + 2.4, z) - h, terrainHeight(x, z + 2.4) - h) / 2.4;
    const n = fbm(x * 0.02 + 5, z * 0.02 - 2, 2);

    samplePalette(COLOR, h, slope, n, c);
    samplePalette(CLASSIC_COLOR, h, slope, n, cc);
    samplePalette(PIRATE_COLOR, h, slope, n, cp);

    colorsFuture[i * 3] = c.r; colorsFuture[i * 3 + 1] = c.g; colorsFuture[i * 3 + 2] = c.b;
    colorsClassic[i * 3] = cc.r; colorsClassic[i * 3 + 1] = cc.g; colorsClassic[i * 3 + 2] = cc.b;
    colorsPirate[i * 3] = cp.r; colorsPirate[i * 3 + 1] = cp.g; colorsPirate[i * 3 + 2] = cp.b;

    // A patchwork blend: the west side keeps the old island's colours, the
    // east side runs tropical, with a wavy border between them.
    const futureSide = Math.sin(x * 0.021) + Math.cos(z * 0.017) > 0;
    const mc = futureSide ? cp : cc;
    colorsMix[i * 3] = mc.r; colorsMix[i * 3 + 1] = mc.g; colorsMix[i * 3 + 2] = mc.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colorsFuture, 3));
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.receiveShadow = true;
  mesh.userData.terrainColors = { future: colorsFuture, classic: colorsClassic, pirate: colorsPirate, mix: colorsMix };
  terrainMesh = mesh;
  terrainGroup.add(mesh);

  const seabed = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_SIZE * 3, WORLD_SIZE * 3),
    mat(0x0a242c)
  );
  seabed.rotation.x = -Math.PI / 2;
  seabed.position.y = -36;
  terrainGroup.add(seabed);

  waterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_SIZE * 3, WORLD_SIZE * 3, 1, 1),
    new THREE.MeshLambertMaterial({ color: 0x11606e, transparent: true, opacity: 0.88 })
  );
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = WATER_Y;
  terrainGroup.add(waterMesh);
}
buildTerrain();

/* Swap the island's palette without rebuilding the geometry. */
function paintTerrain(theme) {
  if (!terrainMesh) return;
  const palettes = terrainMesh.geometry.userData.terrainColors;
  if (!palettes) return;
  const arr = palettes[theme] || palettes.future;
  const attr = terrainMesh.geometry.getAttribute('color');
  attr.array.set(arr);
  attr.needsUpdate = true;

  if (theme === 'classic') {
    scene.fog.color.setHex(0xcfe3f2);
    if (waterMesh) waterMesh.material.color.setHex(0x2f7fa3);
    if (hemi) { hemi.color.setHex(0xffffff); hemi.groundColor.setHex(0x5b7a45); }
    if (sun) sun.color.setHex(0xfff4d8);
    if (skyMat) {
      skyMat.uniforms.uTop.value.setHex(0x5d9bd6);
      skyMat.uniforms.uHor.value.setHex(0xcfe3f2);
      skyMat.uniforms.uLow.value.setHex(0x9fb9c8);
    }
  } else if (theme === 'mix') {
    scene.fog.color.setHex(0x8fc9c9);
    if (waterMesh) waterMesh.material.color.setHex(0x1c6f80);
    if (hemi) { hemi.color.setHex(0xd9f5f0); hemi.groundColor.setHex(0x3d6156); }
    if (sun) sun.color.setHex(0xeaf7ff);
    if (skyMat) {
      skyMat.uniforms.uTop.value.setHex(0x2b6b8f);
      skyMat.uniforms.uHor.value.setHex(0x8fc9c9);
      skyMat.uniforms.uLow.value.setHex(0x4f7f84);
    }
  } else if (theme === 'pirate') {
    scene.fog.color.setHex(0xd2e8ef);
    if (waterMesh) waterMesh.material.color.setHex(0x2ba7b8);
    if (hemi) { hemi.color.setHex(0xffffff); hemi.groundColor.setHex(0x4c7a3a); }
    if (sun) sun.color.setHex(0xfff3d6);
    if (skyMat) {
      skyMat.uniforms.uTop.value.setHex(0x2f8ad0);
      skyMat.uniforms.uHor.value.setHex(0xd2e8ef);
      skyMat.uniforms.uLow.value.setHex(0x9dc6cf);
    }
  } else {
    scene.fog.color.setHex(0x1b3c42);
    if (waterMesh) waterMesh.material.color.setHex(0x11606e);
    if (hemi) { hemi.color.setHex(0x9ff2ff); hemi.groundColor.setHex(0x14312e); }
    if (sun) sun.color.setHex(0xd6f7ff);
    if (skyMat) {
      skyMat.uniforms.uTop.value.setHex(0x050e1f);
      skyMat.uniforms.uHor.value.setHex(0x175c61);
      skyMat.uniforms.uLow.value.setHex(0x0d263f);
    }
  }
}

/* =========================================================================
   COLLISION WORLD
   ========================================================================= */
const colliders = [];
const ramps = [];
const chests = [];
const builds = [];
const GRID = 10;
const grid = new Map();

function addBox(cx, cy, cz, hx, hy, hz, mesh, opts) {
  opts = opts || {};
  const c = {
    x0: cx - hx, x1: cx + hx,
    y0: cy - hy, y1: cy + hy,
    z0: cz - hz, z1: cz + hz,
    mesh: mesh || null,
    hp: opts.hp || 0,
    kind: opts.kind || 'static',
    stand: opts.noStand ? false : true,
    dead: false,
    ramp: null,
  };
  colliders.push(c);
  if (mesh) mesh.userData.col = c;
  return c;
}

function gridInsert(c) {
  const x0 = Math.floor(c.x0 / GRID), x1 = Math.floor(c.x1 / GRID);
  const z0 = Math.floor(c.z0 / GRID), z1 = Math.floor(c.z1 / GRID);
  for (let i = x0; i <= x1; i++) {
    for (let j = z0; j <= z1; j++) {
      const k = i + ',' + j;
      let a = grid.get(k);
      if (!a) { a = []; grid.set(k, a); }
      a.push(c);
    }
  }
}

function rebuildGrid() {
  grid.clear();
  for (let i = 0; i < colliders.length; i++) gridInsert(colliders[i]);
}

function removeCollider(c) {
  if (!c || c.dead) return;
  c.dead = true;
  const i = colliders.indexOf(c);
  if (i >= 0) colliders.splice(i, 1);
  if (c.ramp) {
    const ri = ramps.indexOf(c.ramp);
    if (ri >= 0) ramps.splice(ri, 1);
    if (c.ramp.mesh && c.ramp.mesh.parent) c.ramp.mesh.parent.remove(c.ramp.mesh);
  }
  if (c.mesh && c.mesh.parent) c.mesh.parent.remove(c.mesh);
  const bi = builds.indexOf(c);
  if (bi >= 0) builds.splice(bi, 1);
}

function damageCollider(c, dmg) {
  if (!c || !c.hp) return;
  c.hp -= dmg;
  if (c.hp <= 0) removeCollider(c);
}

const _qb1 = [];
const _qb2 = [];
const _qb3 = [];

/* Is there room for a body at (x,z) at feet height y? Used for bot side-stepping. */
function sideClear(x, z, y) {
  const list = queryNear(x, z, 2.0, _qb3);
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c.dead) continue;
    if (c.y1 < y + 0.25 || c.y0 > y + 1.6) continue;
    if (x > c.x0 - 0.45 && x < c.x1 + 0.45 && z > c.z0 - 0.45 && z < c.z1 + 0.45) return false;
  }
  return true;
}
function queryNear(x, z, r, out) {
  out = out || [];
  out.length = 0;
  const x0 = Math.floor((x - r) / GRID), x1 = Math.floor((x + r) / GRID);
  const z0 = Math.floor((z - r) / GRID), z1 = Math.floor((z + r) / GRID);
  for (let i = x0; i <= x1; i++) {
    for (let j = z0; j <= z1; j++) {
      const a = grid.get(i + ',' + j);
      if (!a) continue;
      for (let k = 0; k < a.length; k++) {
        const c = a[k];
        if (c.dead) continue;
        if (out.indexOf(c) < 0) out.push(c);
      }
    }
  }
  return out;
}

/* Highest walkable surface under (x,z), no higher than feetY + tolerance. */
function groundHeightAt(x, z, feetY, tol) {
  const T = tol === undefined ? STEP_UP : tol;
  let best = Math.max(terrainHeight(x, z), TERRAIN_FLOOR);
  const list = queryNear(x, z, 2.6, _qb1);
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (!c.stand) continue;
    if (c.y1 > feetY + T) continue;
    if (c.y1 <= best) continue;
    if (x > c.x0 - 0.12 && x < c.x1 + 0.12 && z > c.z0 - 0.12 && z < c.z1 + 0.12) best = c.y1;
  }
  for (let i = 0; i < ramps.length; i++) {
    const r = ramps[i];
    if (r.dead) continue;
    let t;
    if (r.axis === 'x') {
      if (Math.abs(z - r.cz) > 2.05) continue;
      t = ((x - (r.cx - r.sx * 2)) * r.sx) / 4;
    } else {
      if (Math.abs(x - r.cx) > 2.05) continue;
      t = ((z - (r.cz - r.sz * 2)) * r.sz) / 4;
    }
    if (t < -0.02 || t > 1.02) continue;
    const h = r.yLow + (r.yHigh - r.yLow) * clamp(t, 0, 1);
    if (h > feetY + T) continue;
    if (h > best) best = h;
  }
  return best;
}

/* Push a capsule out of solid boxes. */
function resolveCollisions(pos, feetY, radius, height) {
  for (let pass = 0; pass < 2; pass++) {
    const list = queryNear(pos.x, pos.z, radius + 1.4, _qb2);
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (c.y1 <= feetY + 0.18 || c.y0 >= feetY + height - 0.05) continue;
      const cx = clamp(pos.x, c.x0, c.x1);
      const cz = clamp(pos.z, c.z0, c.z1);
      const dx = pos.x - cx, dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= radius * radius) continue;
      if (d2 > 1e-7) {
        const d = Math.sqrt(d2);
        const push = radius - d;
        pos.x += (dx / d) * push;
        pos.z += (dz / d) * push;
      } else {
        const dl = pos.x - c.x0, dr = c.x1 - pos.x;
        const db = pos.z - c.z0, df = c.z1 - pos.z;
        const m = Math.min(dl, dr, db, df);
        if (m === dl) pos.x = c.x0 - radius;
        else if (m === dr) pos.x = c.x1 + radius;
        else if (m === db) pos.z = c.z0 - radius;
        else pos.z = c.z1 + radius;
      }
    }
  }
}

/* =========================================================================
   RAY HELPERS
   ========================================================================= */
function rayBox(o, d, c) {
  let tmin = 0, tmax = 1e9;
  if (Math.abs(d.x) < 1e-7) {
    if (o.x < c.x0 || o.x > c.x1) return -1;
  } else {
    let t1 = (c.x0 - o.x) / d.x, t2 = (c.x1 - o.x) / d.x;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }
  if (Math.abs(d.y) < 1e-7) {
    if (o.y < c.y0 || o.y > c.y1) return -1;
  } else {
    let t1 = (c.y0 - o.y) / d.y, t2 = (c.y1 - o.y) / d.y;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }
  if (Math.abs(d.z) < 1e-7) {
    if (o.z < c.z0 || o.z > c.z1) return -1;
  } else {
    let t1 = (c.z0 - o.z) / d.z, t2 = (c.z1 - o.z) / d.z;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }
  return tmin;
}

function raySphere(o, d, cx, cy, cz, r) {
  const ox = o.x - cx, oy = o.y - cy, oz = o.z - cz;
  const b = ox * d.x + oy * d.y + oz * d.z;
  const c2 = ox * ox + oy * oy + oz * oz - r * r;
  const disc = b * b - c2;
  if (disc < 0) return -1;
  const s = Math.sqrt(disc);
  let t = -b - s;
  if (t < 0) t = -b + s;
  return t < 0 ? -1 : t;
}

/* Capsule (stacked spheres) so a body hitbox covers the whole torso and legs. */
function rayCapsule(o, d, cx, y0, y1, cz, r) {
  let best = -1;
  for (let i = 0; i <= 3; i++) {
    const t = raySphere(o, d, cx, y0 + (y1 - y0) * i / 3, cz, r);
    if (t >= 0 && (best < 0 || t < best)) best = t;
  }
  return best;
}

function rayTerrain(o, d, maxT) {
  let t = 0.6;
  while (t < maxT) {
    const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
    if (y <= terrainHeight(x, z)) return t;
    t += 3.0;
  }
  return maxT;
}

/* =========================================================================
   WORLD PROPS
   ========================================================================= */
/* ---- Season 6 palette -------------------------------------------------
   The island was resurfaced over the off-season: brushed alloy instead of
   timber and plaster, and a standing charge in everything that used to be
   painted. These are the only three lights on the map besides the sun. */
const HOUSE_COLORS = [
  { wall: 0x22303a, roof: 0x2f4750 },
  { wall: 0x2b303c, roof: 0x3a4a5e },
  { wall: 0x1f3a3c, roof: 0x2c5450 },
  { wall: 0x33303e, roof: 0x4a3f5e },
  { wall: 0x2a3a44, roof: 0x354f5c },
];
const CONTAINER_COLORS = [0x2a6f7a, 0x3a5a8e, 0x2f7a5e, 0x7a5f2f, 0x5e4a8e];
const GLOW = {
  teal: new THREE.MeshBasicMaterial({ color: 0x4ff0d0 }),
  lime: new THREE.MeshBasicMaterial({ color: 0xc6ff4a }),
  pink: new THREE.MeshBasicMaterial({ color: 0xff5ea8 }),
  amber: new THREE.MeshBasicMaterial({ color: 0xffb04a }),
  ice: new THREE.MeshBasicMaterial({ color: 0x9fe8ff }),
};
const GLOW_LIST = [GLOW.teal, GLOW.ice, GLOW.pink, GLOW.lime];

/* A visual-only block hung off a building, rotated into its local frame.
   localBox also registers a collider; trim, seams and signage never need one. */
function localDeco(g, x, z, rot, lx, ly, lz, geo, material) {
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const wx = x + lx * cs + lz * sn;
  const wz = z - lx * sn + lz * cs;
  const m = new THREE.Mesh(geo, material);
  m.position.set(wx - x, ly, wz - z);
  m.rotation.y = rot;
  g.add(m);
  return m;
}

/* Rift spire: what replaced the pines. A dark crystal column with a charged
   core and shards floating around it, so the skyline glows at night. */
function makeTree(x, z, rng) {
  const y = terrainHeight(x, z);
  const s = 0.85 + rng() * 0.5;
  const g = new THREE.Group();
  const th = 5.4 * s;

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3 * s, 0.62 * s, th, 6), mat(0x1d2b34, true));
  trunk.position.y = th / 2;
  trunk.castShadow = true;
  g.add(trunk);

  const coreMat = rng() < 0.22 ? GLOW.pink : GLOW.teal;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.075 * s, 0.11 * s, th * 0.86, 5), coreMat);
  core.position.y = th * 0.56;
  g.add(core);

  const shardMat = mat(rng() < 0.5 ? 0x24444c : 0x2b3a4c, true);
  for (let i = 0; i < 3; i++) {
    const rr = (1.45 - i * 0.32) * s;
    const shard = new THREE.Mesh(new THREE.ConeGeometry(rr * 0.5, 1.7 * s, 4), shardMat);
    shard.position.set(Math.cos(i * 2.3) * 0.45 * s, th * 0.62 + i * 1.3 * s, Math.sin(i * 2.3) * 0.45 * s);
    shard.rotation.y = i * 0.7;
    shard.rotation.z = 0.08 * (i - 1);
    shard.castShadow = true;
    g.add(shard);
  }

  const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.3 * s, 0), rng() < 0.3 ? GLOW.lime : GLOW.ice);
  crown.position.y = th + 1.2 * s;
  g.add(crown);

  g.position.set(x, y, z);
  g.rotation.y = rng() * TAU;
  propsGroup.add(g);
  addBox(x, y + th * 0.5, z, 0.38 * s, th * 0.5, 0.38 * s, g, { hp: 130, kind: 'tree' });
}

/* Shard outcrop: the old boulders, grown through with the same charge. */
function makeRock(x, z, rng) {
  const y = terrainHeight(x, z);
  const s = 0.9 + rng() * 1.6;
  const geo = new THREE.IcosahedronGeometry(s, 0);
  const m = new THREE.Mesh(geo, mat(pick([0x2c3a44, 0x33424e, 0x24303a]), true));
  m.position.set(x, y + s * 0.45, z);
  m.rotation.set(rng() * 3, rng() * 3, rng() * 3);
  m.scale.set(1, 0.75 + rng() * 0.3, 1);
  m.castShadow = true;
  m.receiveShadow = true;
  propsGroup.add(m);

  const veinCount = 2 + Math.floor(rng() * 2);
  for (let i = 0; i < veinCount; i++) {
    const a = rng() * TAU;
    const shard = new THREE.Mesh(new THREE.ConeGeometry(0.12 + rng() * 0.14, s * (0.7 + rng() * 0.7), 4), rng() < 0.3 ? GLOW.lime : GLOW.teal);
    shard.position.set(
      x + Math.cos(a) * s * 0.45,
      y + s * (0.55 + rng() * 0.4),
      z + Math.sin(a) * s * 0.45
    );
    shard.rotation.z = (rng() - 0.5) * 0.5;
    propsGroup.add(shard);
  }

  addBox(x, y + s * 0.4, z, s * 0.85, s * 0.4, s * 0.85, m, { hp: 220, kind: 'rock' });
}

function localBox(g, x, z, baseY, rot, lx, ly, lz, hx, hy, hz, material, opts) {
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const wx = x + lx * cs + lz * sn;
  const wz = z - lx * sn + lz * cs;
  const m = new THREE.Mesh(new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2), material);
  // the group sits unrotated at (x, 0, z), so the offset has to be rotated here
  m.position.set(wx - x, ly, wz - z);
  m.rotation.y = rot;
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  const sw = Math.abs(sn) > 0.5;
  addBox(wx, baseY + ly, wz, sw ? hz : hx, hy, sw ? hx : hz, opts && opts.noMesh ? null : m, opts);
  return m;
}

function makeHouse(x, z, rot, rng, dims) {
  const w = (dims && dims.w) || (9 + Math.floor(rng() * 4) * 2);
  const d = (dims && dims.d) || (8 + Math.floor(rng() * 3) * 2);
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const hw = w / 2, hd = d / 2;

  // Sample the footprint so the building always sits in the ground.
  let lowY = Infinity, highY = -Infinity;
  const corners = [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, 0]];
  for (let i = 0; i < corners.length; i++) {
    const wx = x + corners[i][0] * cs + corners[i][1] * sn;
    const wz = z - corners[i][0] * sn + corners[i][1] * cs;
    const h = terrainHeight(wx, wz);
    if (h < lowY) lowY = h;
    if (h > highY) highY = h;
  }

  const wallH = 4.6;
  const bottom = lowY - 1.5;
  const top = highY + wallH;
  const hy = (top - bottom) / 2;
  const cy = (top + bottom) / 2;

  const pal = pick(HOUSE_COLORS);
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  propsGroup.add(g);

  const wallMat = mat(pal.wall, true);
  const roofMat = mat(pal.roof, true);
  const t = 0.16;
  const opt = { hp: 340, kind: 'wall' };

  // walls (extend below ground so no gaps on slopes)
  localBox(g, x, z, 0, rot, -hw, cy, 0, t, hy, hd, wallMat, opt);
  localBox(g, x, z, 0, rot, hw, cy, 0, t, hy, hd, wallMat, opt);

  // front and back walls, each with a wide doorway so every house is enterable
  const segW = Math.max(0.8, (hw - 2.0) / 2);
  const segCx = 2.0 + segW;
  const doorTopY = highY + 3.0;
  const headerHy = Math.max(0, (top - doorTopY) / 2);
  const headerCy = (top + doorTopY) / 2;
  for (let s = 0; s < 2; s++) {
    const zz = s === 0 ? hd : -hd;
    localBox(g, x, z, 0, rot, -segCx, cy, zz, segW, hy, t, wallMat, opt);
    localBox(g, x, z, 0, rot, segCx, cy, zz, segW, hy, t, wallMat, opt);
    if (headerHy > 0.1) {
      localBox(g, x, z, 0, rot, 0, headerCy, zz, 2.0, headerHy, t, wallMat, opt);
    }
  }

  // roof slab (walkable)
  localBox(g, x, z, 0, rot, 0, top + 0.22, 0, hw + 0.4, 0.22, hd + 0.4, roofMat, { hp: 400, kind: 'wall' });

  // flat roof with a charged seam, a window band and a comms mast
  const trim = rng() < 0.35 ? GLOW.pink : GLOW.teal;
  localDeco(g, x, z, rot, 0, top + 0.5, hd + 0.06, new THREE.BoxGeometry(w + 0.2, 0.12, 0.07), trim);
  localDeco(g, x, z, rot, 0, top + 0.5, -hd - 0.06, new THREE.BoxGeometry(w + 0.2, 0.12, 0.07), trim);
  localDeco(g, x, z, rot, hw + 0.06, top + 0.5, 0, new THREE.BoxGeometry(0.07, 0.12, d + 0.2), trim);
  localDeco(g, x, z, rot, -hw - 0.06, top + 0.5, 0, new THREE.BoxGeometry(0.07, 0.12, d + 0.2), trim);

  for (let c = 0; c < 2; c++) {
    const cxs = c === 0 ? -hw : hw;
    localDeco(g, x, z, rot, cxs, highY + 1.7, hd + 0.09, new THREE.BoxGeometry(0.07, 2.8, 0.07), GLOW.ice);
    localDeco(g, x, z, rot, cxs, highY + 1.7, -hd - 0.09, new THREE.BoxGeometry(0.07, 2.8, 0.07), GLOW.ice);
  }
  for (let s2 = 0; s2 < 2; s2++) {
    const wxs = s2 === 0 ? -hw - 0.1 : hw + 0.1;
    localDeco(g, x, z, rot, wxs, highY + 2.2, 0, new THREE.BoxGeometry(0.06, 0.7, Math.max(2, d * 0.5)), GLOW.ice);
  }

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 4.2, 6), mat(0x1a252c, true));
  mast.position.set(0, top + 0.44 + 2.1, 0);
  g.add(mast);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), GLOW.amber);
  beacon.position.set(0, top + 0.44 + 4.3, 0);
  g.add(beacon);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.05, 6, 18), trim);
  ring.position.set(0, top + 0.44 + 3.4, 0);
  ring.rotation.x = Math.PI / 2;
  g.add(ring);

  // interior loot
  for (let i = 0; i < (rng() < 0.55 ? 2 : 1); i++) {
    const lx = (rng() - 0.5) * (w - 5);
    const lz = (rng() - 0.5) * (d - 5);
    const wx = x + lx * cs + lz * sn;
    const wz = z - lx * sn + lz * cs;
    addChest(wx, wz, terrainHeight(wx, wz));
  }
}

/* ---- classic island props: pine, boulder, crate and timber house ---- */
function makeClassicTree(x, z, rng) {
  const y = terrainHeight(x, z);
  const s = 0.85 + rng() * 0.55;
  const th = 5.6 * s;
  const g = new THREE.Group();

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26 * s, 0.62 * s, th, 7), mat(0x6b4a2f, true));
  trunk.position.y = th / 2;
  trunk.castShadow = true;
  g.add(trunk);

  const leaf = mat(pick([0x2f633f, 0x3b7a4a, 0x2a5c38, 0x4a8a55]), true);
  for (let i = 0; i < 3; i++) {
    const r = (2.4 - i * 0.55) * s;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, 3.4 * s, 7), leaf);
    cone.position.y = th * (0.72 + i * 0.17);
    cone.rotation.y = rng() * TAU;
    cone.castShadow = true;
    g.add(cone);
  }

  g.position.set(x, y, z);
  g.rotation.y = rng() * TAU;
  propsGroup.add(g);
  addBox(x, y + th * 0.5, z, 0.36 * s, th * 0.5, 0.36 * s, g, { hp: 140, kind: 'tree' });
}

function makeClassicRock(x, z, rng) {
  const y = terrainHeight(x, z);
  const s = 0.9 + rng() * 1.6;
  const stone = mat(pick([0x7a7a72, 0x6e6e66, 0x828278, 0x8d8b80]), true);
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), stone);
  m.position.set(x, y + s * 0.45, z);
  m.rotation.set(rng() * 3, rng() * 3, rng() * 3);
  m.scale.set(1, 0.72 + rng() * 0.3, 1);
  m.castShadow = true;
  m.receiveShadow = true;
  propsGroup.add(m);
  addBox(x, y + s * 0.4, z, s * 0.85, s * 0.4, s * 0.85, m, { hp: 220, kind: 'rock' });

  for (let i = 0; i < 2; i++) {
    const r2 = s * (0.28 + rng() * 0.22);
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r2, 0), stone);
    const a = rng() * TAU;
    b.position.set(x + Math.cos(a) * s * 0.9, y + r2 * 0.6, z + Math.sin(a) * s * 0.9);
    b.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    b.castShadow = true;
    propsGroup.add(b);
  }
}

function makeClassicCrate(x, z, rng) {
  const y = terrainHeight(x, z);
  const w = 2.6, h = 2.2, d = 2.6;
  const rot = Math.floor(rng() * 4) * (Math.PI / 2);
  const sw = Math.abs(Math.sin(rot)) > 0.5;
  const g = new THREE.Group();
  const wood = mat(pick([0x8a613d, 0x976b45, 0x7b5636]), true);
  const dark = mat(0x5f4229, true);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  for (let i = 0; i < 3; i++) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.09, d + 0.04), dark);
    strip.position.y = h * (0.2 + i * 0.3);
    g.add(strip);
  }

  g.position.set(x, y, z);
  g.rotation.y = rot;
  propsGroup.add(g);
  addBox(x, y + h / 2, z, sw ? d / 2 : w / 2, h / 2, sw ? w / 2 : d / 2, body, { hp: 500, kind: 'wall' });

  if (rng() < 0.55) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood);
    c.position.y = h * 1.5 + 0.06;
    c.castShadow = true;
    g.add(c);
    addBox(x, y + h * 1.5, z, sw ? d / 2 : w / 2, h / 2, sw ? w / 2 : d / 2, c, { hp: 500, kind: 'wall' });
  }
}

function makeClassicHouse(x, z, rot, rng, dims) {
  const w = (dims && dims.w) || (9 + Math.floor(rng() * 4) * 2);
  const d = (dims && dims.d) || (8 + Math.floor(rng() * 3) * 2);
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const hw = w / 2, hd = d / 2;

  let lowY = Infinity, highY = -Infinity;
  const corners = [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, 0]];
  for (let i = 0; i < corners.length; i++) {
    const wx = x + corners[i][0] * cs + corners[i][1] * sn;
    const wz = z - corners[i][0] * sn + corners[i][1] * cs;
    const h = terrainHeight(wx, wz);
    if (h < lowY) lowY = h;
    if (h > highY) highY = h;
  }

  const wallH = 4.2;
  const bottom = lowY - 1.5;
  const top = highY + wallH;
  const hy = (top - bottom) / 2;
  const cy = (top + bottom) / 2;

  const g = new THREE.Group();
  g.position.set(x, 0, z);
  propsGroup.add(g);

  const wallMat = mat(pick([0x9c7b55, 0x8a6b4a, 0xa88760, 0x7d6042]), true);
  const roofMat = mat(pick([0x6b3f2a, 0x5a3a28, 0x7a4a30]), true);
  const beamMat = mat(0x4a3524, true);
  const t = 0.18;
  const opt = { hp: 320, kind: 'wall' };

  localBox(g, x, z, 0, rot, -hw, cy, 0, t, hy, hd, wallMat, opt);
  localBox(g, x, z, 0, rot, hw, cy, 0, t, hy, hd, wallMat, opt);

  const segW = Math.max(0.8, (hw - 2.0) / 2);
  const segCx = 2.0 + segW;
  const doorTopY = highY + 2.9;
  const headerHy = Math.max(0, (top - doorTopY) / 2);
  const headerCy = (top + doorTopY) / 2;
  for (let s = 0; s < 2; s++) {
    const zz = s === 0 ? hd : -hd;
    localBox(g, x, z, 0, rot, -segCx, cy, zz, segW, hy, t, wallMat, opt);
    localBox(g, x, z, 0, rot, segCx, cy, zz, segW, hy, t, wallMat, opt);
    if (headerHy > 0.1) localBox(g, x, z, 0, rot, 0, headerCy, zz, 2.0, headerHy, t, wallMat, opt);
  }

  // timber roof slab with a ridge beam and a chimney
  localBox(g, x, z, 0, rot, 0, top + 0.2, 0, hw + 0.5, 0.2, hd + 0.5, roofMat, { hp: 380, kind: 'wall' });
  localBox(g, x, z, 0, rot, 0, top + 0.62, 0, hw + 0.6, 0.16, 0.32, beamMat, {});
  localBox(g, x, z, 0, rot, hw - 0.9, top + 1.5, hd - 0.9, 0.32, 1.3, 0.32, mat(0x7a5a48, true), {});

  // window frames on the side walls
  for (let s2 = 0; s2 < 2; s2++) {
    const wxs = s2 === 0 ? -hw - 0.1 : hw + 0.1;
    localDeco(g, x, z, rot, wxs, highY + 1.9, 0, new THREE.BoxGeometry(0.08, 1.0, Math.max(1.8, d * 0.4)), mat(0x3d2e22, true));
  }

  for (let i = 0; i < (rng() < 0.55 ? 2 : 1); i++) {
    const lx = (rng() - 0.5) * (w - 5);
    const lz = (rng() - 0.5) * (d - 5);
    const wx = x + lx * cs + lz * sn;
    const wz = z - lx * sn + lz * cs;
    addChest(wx, wz, terrainHeight(wx, wz));
  }
}

/* -------------------------------------------------------------------------
   SEASON 7 — THE PIRATE COAST
   The basin gave way to salt water: palms, jungle stone, tarred timber and the
   hulls that put it there. Same primitives, warmer materials.
   ------------------------------------------------------------------------- */
/* A rotated, positioned child so local geometry (masts, yards, cannons) can be
   built in the building's own frame instead of world space. */
function localHolder(g, x, z, rot, lx, ly, lz) {
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const h = new THREE.Group();
  h.position.set(lx * cs + lz * sn, ly, -lx * sn + lz * cs);
  h.rotation.y = rot;
  g.add(h);
  return h;
}

function makePalm(x, z, rng) {
  const y = terrainHeight(x, z);
  const s = 0.85 + rng() * 0.55;
  const th = 7.4 * s;
  const lean = (rng() - 0.5) * 0.3;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rng() * TAU;

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * s, 0.44 * s, th, 7), mat(pick([0x8a6b45, 0x9c7d55, 0x75583a]), true));
  trunk.position.y = th / 2;
  trunk.rotation.z = lean;
  trunk.castShadow = true;
  g.add(trunk);

  const cx = -Math.sin(lean) * th * 0.5;
  const cy = Math.cos(lean) * th;
  const frondMat = mat(pick([0x2f7a3a, 0x3c8f42, 0x276b34]), true);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + rng() * 0.34;
    const droop = 0.45 + rng() * 0.42;
    const holder = new THREE.Group();
    holder.position.set(cx, cy, 0);
    holder.rotation.y = Math.PI / 2 - a;
    const frond = new THREE.Mesh(new THREE.BoxGeometry(0.62 * s, 0.08, 3.1 * s), frondMat);
    frond.position.set(0, -Math.sin(droop) * 1.5 * s + 0.16, 1.5 * s * Math.cos(droop));
    frond.rotation.x = droop;
    frond.castShadow = true;
    holder.add(frond);
    g.add(holder);
  }
  for (let i = 0; i < 2; i++) {
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.22 * s, 6, 5), mat(0x5a4a2a, true));
    const a = rng() * TAU;
    nut.position.set(cx + Math.cos(a) * 0.42 * s, cy - 0.34 * s, Math.sin(a) * 0.42 * s);
    g.add(nut);
  }

  propsGroup.add(g);
  addBox(x, y + th * 0.5, z, 0.44 * s, th * 0.5, 0.44 * s, g, { hp: 130, kind: 'tree' });
}

function makeJungleRock(x, z, rng) {
  const y = terrainHeight(x, z);
  const s = 0.9 + rng() * 1.5;
  const stone = mat(pick([0x8d8a7c, 0x7d7a6c, 0x9a9788]), true);
  const moss = mat(pick([0x3f7a3a, 0x4b8a42]), true);
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), stone);
  m.position.set(x, y + s * 0.42, z);
  m.rotation.set(rng() * 3, rng() * 3, rng() * 3);
  m.scale.set(1, 0.68 + rng() * 0.3, 1);
  m.castShadow = true;
  m.receiveShadow = true;
  propsGroup.add(m);
  const cap = new THREE.Mesh(new THREE.IcosahedronGeometry(s * 0.72, 0), moss);
  cap.position.set(x, y + s * 0.74, z);
  cap.rotation.set(rng() * 3, rng() * 3, rng() * 3);
  cap.scale.set(1, 0.4, 1);
  propsGroup.add(cap);
  addBox(x, y + s * 0.4, z, s * 0.8, s * 0.4, s * 0.8, m, { hp: 220, kind: 'rock' });
}

function makePirateCrate(x, z, rng) {
  const y = terrainHeight(x, z);
  const w = 2.5, h = 2.1, d = 2.5;
  const rot = Math.floor(rng() * 4) * (Math.PI / 2);
  const sw = Math.abs(Math.sin(rot)) > 0.5;
  const g = new THREE.Group();
  const plank = mat(pick([0xa8794a, 0x9a6b3f, 0xb3855a]), true);
  const rope = mat(0x6d5433, true);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), plank);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  for (let i = 0; i < 2; i++) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.13, d + 0.05), rope);
    band.position.y = h * (0.28 + i * 0.42);
    g.add(band);
  }
  for (let i = 0; i < 2; i++) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, h + 0.06, 0.16), rope);
    post.position.set((i ? 1 : -1) * (w / 2 - 0.05), h / 2, d / 2);
    g.add(post);
  }

  g.position.set(x, y, z);
  g.rotation.y = rot;
  propsGroup.add(g);
  addBox(x, y + h / 2, z, sw ? d / 2 : w / 2, h / 2, sw ? w / 2 : d / 2, body, { hp: 500, kind: 'wall' });

  if (rng() < 0.45) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, h * 0.7, d * 0.8), plank);
    c.position.set((rng() - 0.5) * 0.5, h + h * 0.35 + 0.04, (rng() - 0.5) * 0.5);
    c.rotation.y = (rng() - 0.5) * 0.5;
    c.castShadow = true;
    g.add(c);
    addBox(x, y + h * 1.35, z, sw ? d * 0.4 : w * 0.4, h * 0.35, sw ? w * 0.4 : d * 0.4, c, { hp: 400, kind: 'wall' });
  }
}

/* A planked shack with a thatched pyramid roof — the island's housing stock. */
function makePirateHut(x, z, rot, rng, dims) {
  const w = (dims && dims.w) || (9 + Math.floor(rng() * 4) * 2);
  const d = (dims && dims.d) || (8 + Math.floor(rng() * 3) * 2);
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const hw = w / 2, hd = d / 2;

  let lowY = Infinity, highY = -Infinity;
  const corners = [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, 0]];
  for (let i = 0; i < corners.length; i++) {
    const wx = x + corners[i][0] * cs + corners[i][1] * sn;
    const wz = z - corners[i][0] * sn + corners[i][1] * cs;
    const h = terrainHeight(wx, wz);
    if (h < lowY) lowY = h;
    if (h > highY) highY = h;
  }

  const wallH = 4.0;
  const bottom = lowY - 1.5;
  const top = highY + wallH;
  const hy = (top - bottom) / 2;
  const cy = (top + bottom) / 2;

  const g = new THREE.Group();
  g.position.set(x, 0, z);
  propsGroup.add(g);

  const plankMat = mat(pick([0x9a7048, 0x8a6038, 0xa87c52]), true);
  const trimMat = mat(0x5f3f24, true);
  const t = 0.2;
  const opt = { hp: 300, kind: 'wall' };

  localBox(g, x, z, 0, rot, -hw, cy, 0, t, hy, hd, plankMat, opt);
  localBox(g, x, z, 0, rot, hw, cy, 0, t, hy, hd, plankMat, opt);

  const segW = Math.max(0.8, (hw - 1.9) / 2);
  const segCx = 1.9 + segW;
  const doorTopY = highY + 2.8;
  const headerHy = Math.max(0, (top - doorTopY) / 2);
  const headerCy = (top + doorTopY) / 2;
  for (let s = 0; s < 2; s++) {
    const zz = s === 0 ? hd : -hd;
    localBox(g, x, z, 0, rot, -segCx, cy, zz, segW, hy, t, plankMat, opt);
    localBox(g, x, z, 0, rot, segCx, cy, zz, segW, hy, t, plankMat, opt);
    if (headerHy > 0.1) localBox(g, x, z, 0, rot, 0, headerCy, zz, 1.9, headerHy, t, plankMat, opt);
  }

  // corner posts, so it reads as built rather than extruded
  const cornersL = [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]];
  for (let i = 0; i < cornersL.length; i++) {
    localDeco(g, x, z, rot, cornersL[i][0], cy, cornersL[i][1], new THREE.BoxGeometry(t * 1.5, hy * 2, t * 1.5), trimMat);
  }

  // thatch: a low four-sided pyramid, overhanging the walls
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(Math.hypot(hw, hd) + 1.1, 2.8, 4),
    mat(pick([0x8a6a3a, 0x97753f, 0x7d5f33]), true)
  );
  roof.position.set(0, top + 1.4, 0);
  roof.rotation.y = rot + Math.PI / 4;
  roof.castShadow = true;
  g.add(roof);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.0, 5), trimMat);
  pole.position.set(0, top + 2.8 + 1.5, 0);
  g.add(pole);
  const flag = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.7, 0.05), mat(pick([0x2b2b30, 0x8a2f2f, 0x2f4a6b]), true));
  flag.position.set(0.8, top + 2.8 + 2.6, 0);
  flag.rotation.y = rot;
  g.add(flag);

  for (let i = 0; i < (rng() < 0.6 ? 2 : 1); i++) {
    const lx = (rng() - 0.5) * (w - 5);
    const lz = (rng() - 0.5) * (d - 5);
    const wx = x + lx * cs + lz * sn;
    const wz = z - lx * sn + lz * cs;
    addChest(wx, wz, terrainHeight(wx, wz));
  }
}

/* A pier out into the shallows: planks on posts, and a chest at the end. */
function makeDock(x, z, rot, rng) {
  const y = Math.max(terrainHeight(x, z), WATER_Y);
  const len = 16 + rng() * 8;
  const deckY = y + 0.4;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  propsGroup.add(g);

  const plankMat = mat(pick([0x9a7048, 0x8a6038, 0xa87c52]), true);
  const postMat = mat(0x5f4229, true);
  const cs = Math.cos(rot), sn = Math.sin(rot);

  localBox(g, x, z, 0, rot, len / 2 - 2, deckY, 0, len / 2 + 1, 0.16, 1.6, plankMat, { hp: 400, kind: 'walk' });

  for (let i = 0; i < 4; i++) {
    const lx = -2 + (i / 3) * len;
    localDeco(g, x, z, rot, lx, (deckY - 3.2) / 2, 1.4, new THREE.BoxGeometry(0.22, deckY + 3.2, 0.22), postMat);
    localDeco(g, x, z, rot, lx, (deckY - 3.2) / 2, -1.4, new THREE.BoxGeometry(0.22, deckY + 3.2, 0.22), postMat);
  }

  const ex = x + (len - 1) * cs;
  const ez = z - (len - 1) * sn;
  addChest(ex, ez, deckY + 0.18);

  // a lantern on the last post
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.34), GLOW.amber);
  lamp.position.set(ex - x, deckY + 2.4, 0);
  g.add(lamp);
}

/* Coastal furniture: one galleon run aground, two wrecks and a few piers. */
function coastalSpot(rng, lo, hi) {
  const rMax = isBlitz() ? 268 : 322;
  for (let t = 0; t < 120; t++) {
    const ang = rng() * TAU;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    for (let r = rMax; r > 140; r -= 3) {
      const h = terrainHeight(ca * r, sa * r);
      if (h >= lo && h <= hi) return { x: ca * r, z: sa * r, ang };
    }
  }
  return null;
}

/* Pick the cardinal heading that puts the bow out to sea and the stern — and so
   the boarding stairs — on dry sand. A hull only turns in quarter circles, so
   the coast is sampled at both ends of each candidate axis. */
function seawardRot(x, z) {
  let best = 0, bestScore = -1e9;
  for (let i = 0; i < 4; i++) {
    const rot = i * Math.PI / 2;
    const dx = Math.cos(rot), dz = -Math.sin(rot);
    const bowH = terrainHeight(x + dx * 15, z + dz * 15);
    const sternH = terrainHeight(x - dx * 17, z - dz * 17);
    const score = (sternH > 0.4 ? 60 : 0) + (bowH < sternH ? 25 : 0) - Math.abs(sternH - 0.9) * 4 + Math.min(bowH, 0.2) * 20;
    if (score > bestScore) { bestScore = score; best = rot; }
  }
  return best;
}

/* The galleon itself. Walkable: hull walls, a standable deck, a stern castle,
   masts and sails, cannon along both sides, and boarding stairs off the stern
   that step down to the sand. With `wreck` set it is a broken hulk instead. */
function makeGalleon(x, z, rot, rng, wreck) {
  const base = Math.max(terrainHeight(x, z), WATER_Y) - (wreck ? 1.4 : 0.5);
  const hw = 11, hb = 4;
  const deckY = base + (wreck ? 3.4 : 4.0);
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  propsGroup.add(g);

  const hullMat = mat(wreck ? 0x5d5246 : 0x6b4a2e, true);
  const hullDark = mat(wreck ? 0x453c33 : 0x4e3520, true);
  const deckMat = mat(wreck ? 0x6e6558 : 0x9a7048, true);
  const sailMat = new THREE.MeshLambertMaterial({ color: wreck ? 0xa8a094 : 0xe8e2cf, side: THREE.DoubleSide });
  const opt = { hp: 600, kind: 'wall' };

  // ---- hull
  const hullBottom = base - 1.8;
  const hy = (deckY - 0.5 - hullBottom) / 2;
  const cy = (deckY - 0.5 + hullBottom) / 2;
  localBox(g, x, z, 0, rot, -hw, cy, 0, 0.5, hy, hb, hullMat, opt);
  localBox(g, x, z, 0, rot, 0, cy, hb, hw, hy, 0.45, hullMat, opt);
  localBox(g, x, z, 0, rot, 0, cy, -hb, hw, hy, 0.45, hullMat, opt);
  localBox(g, x, z, 0, rot, hw + 0.7, cy + 0.5, 0, 1.3, hy * 0.8, hb * 0.55, hullMat, opt);

  // tarred bands along the waterline
  for (let i = 0; i < 2; i++) {
    localDeco(g, x, z, rot, 0, base + 0.4 + i * 0.9, hb + 0.06, new THREE.BoxGeometry(22, 0.14, 0.06), hullDark);
    localDeco(g, x, z, rot, 0, base + 0.4 + i * 0.9, -hb - 0.06, new THREE.BoxGeometry(22, 0.14, 0.06), hullDark);
  }

  // ---- deck (the floor you fight on) and rails
  localBox(g, x, z, 0, rot, 0, deckY - 0.3, 0, hw - 0.4, 0.3, hb - 0.4, deckMat, { hp: 500, kind: 'walk' });
  for (let s = 0; s < 2; s++) {
    const zz = (s ? 1 : -1) * (hb - 0.3);
    localBox(g, x, z, 0, rot, 0, deckY + 0.55, zz, hw - 0.6, 0.55, 0.14, hullDark, { hp: 200, kind: 'wall', noStand: true });
  }
  // stern rail, split for the boarding stairs (the gap in the middle is the way off)
  for (let s = 0; s < 2; s++) {
    const xx = -(hw - 0.5);
    const zz = (s ? 1 : -1) * 2.0;
    localBox(g, x, z, 0, rot, xx, deckY + 0.55, zz, 0.14, 0.55, 1.4, hullDark, { hp: 200, kind: 'wall', noStand: true });
  }

  // ---- stern castle
  const castleTop = deckY + 2.6;
  localBox(g, x, z, 0, rot, -(hw - 3.2), castleTop - 0.22, 0, 3.0, 0.22, hb - 0.35, deckMat, { hp: 420, kind: 'walk' });
  // steps up to it, five rises of 0.52 from the main deck
  for (let i = 0; i < 5; i++) {
    const topY = castleTop - 0.52 * i;
    const lx = -(hw - 3.2) + 3.0 + 0.4 + i * 0.8;
    const baseY = deckY - 0.2;
    localBox(g, x, z, 0, rot, lx, (topY + baseY) / 2, 0, 0.4, (topY - baseY) / 2, 1.7, deckMat, { hp: 320, kind: 'walk' });
  }

  // the wheel
  const wheelHolder = localHolder(g, x, z, rot, -(hw - 4.4), castleTop + 1.0, 0);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.09, 6, 16), hullDark);
  wheel.rotation.y = Math.PI / 2;
  wheelHolder.add(wheel);
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.3, 0.07), hullDark);
    spoke.rotation.x = (i / 4) * Math.PI;
    wheelHolder.add(spoke);
  }
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.0, 6), hullDark);
  stand.position.y = -0.6;
  wheelHolder.add(stand);

  // ---- masts, yards and sails
  const masts = wreck ? 1 : 3;
  for (let i = 0; i < masts; i++) {
    const mx = wreck ? 1.5 : hw * (0.55 - i * 0.55);
    const mh = wreck ? 6.5 : 15 - i * 2.5;
    localBox(g, x, z, 0, rot, mx, deckY + mh / 2, 0, 0.28, mh / 2, 0.28, hullDark, { hp: 260, kind: 'wall' });
    const holder = localHolder(g, x, z, rot, mx, deckY, 0);
    if (!wreck) {
      for (let s = 0; s < 2; s++) {
        const yardLen = 8.4 - i * 1.4 - s * 1.2;
        const yAt = mh * (s ? 0.46 : 0.8);
        const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, yardLen, 6), hullDark);
        yard.rotation.x = Math.PI / 2;
        yard.position.y = yAt;
        holder.add(yard);
        const sailH = mh * (s ? 0.3 : 0.34);
        const sail = new THREE.Mesh(new THREE.BoxGeometry(0.14, sailH, yardLen * 0.92), sailMat);
        sail.position.set(0, yAt - sailH / 2 - 0.1, 0);
        sail.castShadow = true;
        holder.add(sail);
      }
      const pennant = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 1.6), mat(0x2b2b30, true));
      pennant.position.set(0, mh + 0.2, 0.8);
      holder.add(pennant);
    } else {
      // a snapped stump
      const stump = new THREE.Mesh(new THREE.ConeGeometry(0.34, 2.4, 5), hullDark);
      stump.position.set(0, mh + 0.9, 0);
      stump.rotation.z = 0.4;
      holder.add(stump);
    }
  }

  // ---- cannon along both sides
  for (let i = 0; i < 4; i++) {
    for (let s = 0; s < 2; s++) {
      const lx = -hw * 0.55 + i * (hw * 0.36);
      const holder = localHolder(g, x, z, rot, lx, deckY + 0.3, (s ? 1 : -1) * (hb - 0.2));
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 1.7, 8), hullDark);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.z = (s ? 1 : -1) * 0.45;
      holder.add(barrel);
      const breech = new THREE.Mesh(new THREE.SphereGeometry(0.28, 7, 6), hullDark);
      breech.position.z = (s ? -1 : 1) * 0.35;
      holder.add(breech);
    }
  }

  // ---- boarding stairs off the stern, stepping down to the sand
  const steps = 9;
  for (let i = 0; i < steps; i++) {
    const lx = -(hw - 0.5 + i * 0.95);
    const topY = deckY - 0.05 - i * 0.5;
    const lo = topY - 1.8;
    localBox(g, x, z, 0, rot, lx, (topY + lo) / 2, 0, 0.48, (topY - lo) / 2, 1.9, deckMat, { hp: 320, kind: 'walk' });
  }

  // ---- chests on the deck
  const chestsOnDeck = wreck ? 1 : 3;
  for (let i = 0; i < chestsOnDeck; i++) {
    const lx = (rng() - 0.5) * (hw * 1.5);
    const lz = (rng() - 0.5) * (hb - 1.6);
    const wx = x + lx * cs + lz * sn;
    const wz = z - lx * sn + lz * cs;
    addChest(wx, wz, deckY + 0.02);
  }

  // a cargo crate at the bow, and gold trim at the prow
  const bowWx = x + (hw - 1.4) * cs;
  const bowWz = z - (hw - 1.4) * sn;
  addBox(bowWx, deckY + 0.7, bowWz, 0.9, 0.7, 0.9, null, { hp: 400, kind: 'wall' });
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 1.8), deckMat);
  crate.position.set(bowWx - x, deckY + 0.7, bowWz - z);
  crate.rotation.y = rot;
  crate.castShadow = true;
  g.add(crate);
  if (!wreck) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), GLOW.amber);
    trim.position.set(bowWx - x, deckY + 1.6, bowWz - z);
    g.add(trim);
  }
}

function placeCoastalProps(rng, theme) {
  // the old island stays as it was; the fleet only beached on this season's coast
  if (theme === 'classic') return;

  // one galleon, run aground on a beach
  for (let t = 0; t < 40; t++) {
    const spot = coastalSpot(rng, 0.5, 2.2);
    if (!spot) break;
    if (!siteFreeAt(spot.x, spot.z, 16)) continue;
    const rot = seawardRot(spot.x, spot.z);
    makeGalleon(spot.x, spot.z, rot, rng, false);
    claimSite(spot.x, spot.z, 16);
    break;
  }

  // two wrecks elsewhere on the coast
  for (let i = 0; i < 2; i++) {
    for (let t = 0; t < 30; t++) {
      const spot = coastalSpot(rng, 0.2, 2.4);
      if (!spot) break;
      if (!siteFreeAt(spot.x, spot.z, 12)) continue;
      const rot = seawardRot(spot.x, spot.z);
      makeGalleon(spot.x, spot.z, rot, rng, true);
      claimSite(spot.x, spot.z, 12);
      break;
    }
  }

  // piers
  for (let i = 0; i < 3; i++) {
    for (let t = 0; t < 30; t++) {
      const spot = coastalSpot(rng, 0.4, 1.8);
      if (!spot) break;
      if (!siteFreeAt(spot.x, spot.z, 8)) continue;
      const rot = seawardRot(spot.x, spot.z);
      makeDock(spot.x, spot.z, rot, rng);
      claimSite(spot.x, spot.z, 8);
      break;
    }
  }
}

/* Two- to four-storey tower with an interior stair well in one corner. */
function makeApartment(x, z, rot, rng, floors) {
  floors = clamp(floors || 3, 2, 4);
  const w = 13, d = 12, floorH = 3.4, t = 0.16;
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const hw = w / 2, hd = d / 2;

  let lowY = Infinity, highY = -Infinity;
  const corners = [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, 0]];
  for (let i = 0; i < corners.length; i++) {
    const wx = x + corners[i][0] * cs + corners[i][1] * sn;
    const wz = z - corners[i][0] * sn + corners[i][1] * cs;
    const h = terrainHeight(wx, wz);
    if (h < lowY) lowY = h;
    if (h > highY) highY = h;
  }

  const bottom = lowY - 1.5;
  const base = highY + 0.12;
  const shellTop = base + floorH * floors;

  const pal = pick(HOUSE_COLORS);
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  propsGroup.add(g);

  const wallMat = mat(pal.wall, true);
  const slabMat = mat(0x5d564a, true);
  const roofMat = mat(pal.roof, true);
  const opt = { hp: 380, kind: 'wall' };

  const hy = (shellTop - bottom) / 2;
  const cy = (shellTop + bottom) / 2;

  // outer walls (extend below ground so there are no gaps on slopes)
  localBox(g, x, z, 0, rot, -hw, cy, 0, t, hy, hd, wallMat, opt);
  localBox(g, x, z, 0, rot, hw, cy, 0, t, hy, hd, wallMat, opt);

  const segW = Math.max(0.8, (hw - 2.0) / 2);
  const segCx = 2.0 + segW;
  const headerBot = base + 2.9;
  const headerHy = Math.max(0.1, (shellTop - headerBot) / 2);
  const headerCy = (shellTop + headerBot) / 2;
  for (let s = 0; s < 2; s++) {
    const zz = s === 0 ? hd : -hd;
    localBox(g, x, z, 0, rot, -segCx, cy, zz, segW, hy, t, wallMat, opt);
    localBox(g, x, z, 0, rot, segCx, cy, zz, segW, hy, t, wallMat, opt);
    localBox(g, x, z, 0, rot, 0, headerCy, zz, 2.0, headerHy, t, wallMat, opt);
  }

  // interior floors with a stair-well corner cut out
  const hole = 6.0;
  const mainLx = hole / 2;
  const mainHx = hw - hole / 2;
  const stripLx = -hw + hole / 2;
  const stripHx = hole / 2;
  const stripLz = hole / 2;
  const stripHz = hd - hole / 2;
  for (let f = 1; f < floors; f++) {
    const y = base + floorH * f;
    localBox(g, x, z, 0, rot, mainLx, y, 0, mainHx, 0.12, hd, slabMat, opt);
    localBox(g, x, z, 0, rot, stripLx, y, stripLz, stripHx, 0.12, stripHz, slabMat, opt);
  }

  // stairs: a sloped slab per floor, registered as a walkable ramp
  const dirX = Math.cos(rot), dirZ = -Math.sin(rot);
  const alongX = Math.abs(dirX) > 0.5;
  const stSx = alongX ? Math.sign(dirX) : 0;
  const stSz = alongX ? 0 : Math.sign(dirZ);
  const stLx = -hw + hole / 2, stLz = -hd + hole / 2;
  const stWx = x + stLx * cs + stLz * sn;
  const stWz = z - stLx * sn + stLz * cs;
  const run = 4;
  const slope = Math.atan2(floorH, run);
  const slopeLen = Math.hypot(run, floorH);
  for (let f = 0; f < floors - 1; f++) {
    const yLow = base + floorH * f;
    const holder = new THREE.Group();
    holder.position.set(stWx, yLow + floorH / 2, stWz);
    holder.rotation.y = rot;
    propsGroup.add(holder);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.22, 4), slabMat);
    mesh.rotation.z = slope;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    holder.add(mesh);
    ramps.push({ cx: stWx, cz: stWz, axis: alongX ? 'x' : 'z', sx: stSx, sz: stSz, yLow, yHigh: yLow + floorH, mesh, dead: false });
  }

  // roof slab and a low parapet
  localBox(g, x, z, 0, rot, 0, shellTop + 0.22, 0, hw + 0.4, 0.22, hd + 0.4, roofMat, { hp: 420, kind: 'wall' });
  localBox(g, x, z, 0, rot, 0, shellTop + 0.8, hd + 0.28, hw + 0.4, 0.44, 0.12, wallMat, { hp: 200, kind: 'wall', noStand: true });
  localBox(g, x, z, 0, rot, 0, shellTop + 0.8, -hd - 0.28, hw + 0.4, 0.44, 0.12, wallMat, { hp: 200, kind: 'wall', noStand: true });

  // comms array on the roof — the tallest thing on the skyline
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 6.4, 6), mat(0x18242c, true));
  mast.position.set(0, shellTop + 0.44 + 3.2, 0);
  g.add(mast);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), GLOW.amber);
  beacon.position.set(0, shellTop + 0.44 + 6.5, 0);
  g.add(beacon);
  for (let r = 0; r < 2; r++) {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.05 - r * 0.35, 0.05, 6, 20), r ? GLOW.pink : GLOW.ice);
    halo.position.set(0, shellTop + 0.44 + 4.4 + r * 1.1, 0);
    halo.rotation.x = Math.PI / 2;
    g.add(halo);
  }

  // charged bands around every storey and a light column on each corner
  for (let f = 0; f < floors; f++) {
    const by = base + floorH * f + 0.22;
    const bandMat = f % 2 ? GLOW.ice : GLOW.teal;
    localDeco(g, x, z, rot, 0, by, hd + 0.08, new THREE.BoxGeometry(w + 0.16, 0.1, 0.06), bandMat);
    localDeco(g, x, z, rot, 0, by, -hd - 0.08, new THREE.BoxGeometry(w + 0.16, 0.1, 0.06), bandMat);
    localDeco(g, x, z, rot, hw + 0.08, by, 0, new THREE.BoxGeometry(0.06, 0.1, d + 0.16), bandMat);
    localDeco(g, x, z, rot, -hw - 0.08, by, 0, new THREE.BoxGeometry(0.06, 0.1, d + 0.16), bandMat);
  }
  localDeco(g, x, z, rot, -hw - 0.1, base + floorH * floors * 0.5, -hd - 0.1, new THREE.BoxGeometry(0.08, floorH * floors * 0.9, 0.08), GLOW.pink);
  localDeco(g, x, z, rot, hw + 0.1, base + floorH * floors * 0.5, hd + 0.1, new THREE.BoxGeometry(0.08, floorH * floors * 0.9, 0.08), GLOW.pink);

  // one chest per floor, kept out of the stair well
  for (let f = 0; f < floors; f++) {
    let lx = 0, lz = 0;
    for (let t2 = 0; t2 < 8; t2++) {
      lx = (rng() - 0.5) * (w - 5);
      lz = (rng() - 0.5) * (d - 5);
      if (lx > -hw + hole + 0.6 || lz > -hd + hole + 0.6) break;
    }
    const wx = x + lx * cs + lz * sn;
    const wz = z - lx * sn + lz * cs;
    addChest(wx, wz, f === 0 ? terrainHeight(wx, wz) : base + floorH * f + 0.12);
  }
}

function makeContainer(x, z, rng) {
  const y = terrainHeight(x, z);
  const w = 6.2, h = 2.6, d = 2.7;
  const rot = rng() < 0.5 ? 0 : Math.PI / 2;
  const sw = Math.abs(Math.sin(rot)) > 0.5;
  const g = new THREE.Group();
  const col = pick(CONTAINER_COLORS);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(col, true));
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.18, d + 0.12), mat(0x18232a, true));
  trim.position.y = h;
  g.add(trim);

  const edge = rng() < 0.5 ? GLOW.teal : GLOW.ice;
  for (let i = 0; i < 2; i++) {
    const zs = i === 0 ? d / 2 + 0.04 : -d / 2 - 0.04;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.09, 0.05), edge);
    strip.position.set(0, h * 0.7, zs);
    g.add(strip);
  }
  const hatch = new THREE.Mesh(new THREE.BoxGeometry(0.07, h * 0.5, 0.07), edge);
  hatch.position.set(w / 2 - 0.5, h * 0.5, d / 2 + 0.05);
  g.add(hatch);

  g.position.set(x, y, z);
  g.rotation.y = rot;
  propsGroup.add(g);
  addBox(x, y + h / 2, z, sw ? d / 2 : w / 2, h / 2, sw ? w / 2 : d / 2, body, { hp: 500, kind: 'wall' });

  if (rng() < 0.6) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(pick(CONTAINER_COLORS), true));
    c.position.y = h * 1.5 + 0.06;
    c.castShadow = true;
    g.add(c);
    addBox(x, y + h * 1.5, z, sw ? d / 2 : w / 2, h / 2, sw ? w / 2 : d / 2, c, { hp: 500, kind: 'wall' });
  }
}

/* Relay beacon: the new landmarks. A charged mast with three halo rings and a
   column of light, tall enough to orient by from across the island. */
function makeBeacon(x, z, rng) {
  const y = terrainHeight(x, z);
  const h = 16 + rng() * 10;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  claimSite(x, z, 3.4);

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.6, 0.6, 8), mat(0x1b2730, true));
  plinth.position.y = 0.3;
  plinth.receiveShadow = true;
  g.add(plinth);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.75, h, 6), mat(0x24323c, true));
  mast.position.y = h / 2;
  mast.castShadow = true;
  g.add(mast);

  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, h * 0.92, 5), GLOW.teal);
  core.position.y = h * 0.5;
  g.add(core);

  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1 - i * 0.5, 0.07, 6, 22), i === 1 ? GLOW.pink : GLOW.ice);
    ring.position.y = h * (0.42 + i * 0.2);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  }

  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 0), GLOW.lime);
  orb.position.y = h + 0.6;
  g.add(orb);

  const column = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 1.4, h * 2.4, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x6dffd8, transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide })
  );
  column.position.y = h * 1.2;
  g.add(column);

  propsGroup.add(g);
  addBox(x, y + h * 0.5, z, 0.7, h * 0.5, 0.7, mast, { hp: 500, kind: 'wall' });
}

/* ---- Vending machines: the only place gold buys a gun. Twelve of them, each
   stocked with one weapon at a fixed price, all marked on the minimap. ---- */
const VEND_PRICE = 250;
const vendingMachines = [];
const VEND_TYPES = ['tidepistol', 'riptide', 'coralgun', 'saltburst', 'driftwood', 'saltwind', 'undertow', 'brine', 'tideshot', 'whirlpool', 'floodlance'];
const VEND_TYPES_CLASSIC = ['tidepistol', 'riptide', 'coralgun', 'saltburst', 'driftwood', 'saltwind', 'undertow', 'brine', 'tideshot', 'whirlpool', 'floodlance'];

function vendTypesForMode() {
  const t = mapTheme();
  const base = t === 'classic' ? VEND_TYPES_CLASSIC : t === 'mix' ? VEND_TYPES.concat(VEND_TYPES_CLASSIC) : VEND_TYPES;
  const pool = allowedOnly(base);
  for (const id of weaponExtras()) {
    if (id.indexOf('mythic_') === 0 || id.indexOf('exotic_') === 0) continue;
    if (pool.indexOf(id) < 0) pool.push(id);
  }
  return pool;
}

function makeVendingMachine(x, z, rng) {
  const y = terrainHeight(x, z);
  claimSite(x, z, 2.4);
  // three different guns per machine, each with its own rarity and price slot
  const pool = vendTypesForMode().slice();
  const stock = [];
  for (let i = 0; i < 3; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    stock.push({ type: pool.splice(idx, 1)[0], rarity: pick([3, 3, 4, 4, 5]), bought: false });
  }
  const rot = Math.floor(rng() * 4) * (Math.PI / 2);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rot;

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.3, 0.9), mat(0x1d2a33, true));
  body.position.y = 1.15;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const goldMat = new THREE.MeshBasicMaterial({ color: 0xffc844 });
  const screenMat = new THREE.MeshBasicMaterial({ color: 0x2a1f06 });
  const screen = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.02, 0.06), screenMat);
  screen.position.set(0, 1.62, 0.47);
  g.add(screen);

  const disp = new THREE.Group();
  disp.position.set(0, 1.55, 0.56);
  g.add(disp);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.12, 1.0), goldMat);
  trim.position.y = 2.32;
  g.add(trim);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.3, 0.06), goldMat);
  sign.position.set(0, 2.55, 0.3);
  g.add(sign);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.12, 1.0), goldMat);
  foot.position.y = 0.06;
  g.add(foot);

  propsGroup.add(g);
  addBox(x, y + 1.15, z, 0.85, 1.15, 0.55, body, { hp: 600, kind: 'wall' });
  const vm = { x, y, z, stock, bought: false, mesh: g, screen, disp };
  vendingMachines.push(vm);
  refreshVendingDisplay(vm);
}

/* Show the first gun still on the shelf; once they are all gone, dark it out. */
function refreshVendingDisplay(vm) {
  if (!vm || !vm.disp) return;
  while (vm.disp.children.length) {
    const c = vm.disp.children.pop();
    disposeTree(c);
  }
  const next = vm.stock.find((s) => !s.bought);
  vm.bought = !next;
  if (!next) {
    if (vm.screen) vm.screen.material.color.set(0x0d0f10);
    return;
  }
  const built = buildWeaponModel(next.type);
  built.group.scale.setScalar(1.05);
  built.group.rotation.y = -Math.PI / 2;
  vm.disp.add(built.group);
}

function buildVendingMachines(rng) {
  vendingMachines.length = 0;
  if (isGunGame() || isOG()) return;
  const spread = isBlitz() ? 0.62 : 1;
  let tries = 0;
  while (vendingMachines.length < 12 && tries < 500) {
    tries++;
    const ang = rng() * TAU;
    const rad = (45 + Math.sqrt(rng()) * 245) * spread;
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    if (terrainHeight(x, z) < 2.4) continue;
    if (!siteFreeAt(x, z, 3.0)) continue;
    makeVendingMachine(x, z, rng);
  }
}

function nearestVending(pos, range) {
  let best = null, bd = range;
  for (let i = 0; i < vendingMachines.length; i++) {
    const vm = vendingMachines[i];
    const d = Math.hypot(vm.x - pos.x, vm.z - pos.z);
    if (d < bd && Math.abs(vm.y - pos.y) < 3) { bd = d; best = vm; }
  }
  return best;
}

let vendOpen = null;

function openVending(vm) {
  if (!vm) return;
  vendOpen = vm;
  input.fire = false;
  input.fireJust = false;
  aimDown = false;
  if (document.pointerLockElement) document.exitPointerLock();
  renderVending();
  const el = document.getElementById('vend');
  if (el) el.classList.remove('hide');
}

function hideVending() {
  vendOpen = null;
  const el = document.getElementById('vend');
  if (el) el.classList.add('hide');
}

function closeVending() {
  if (!vendOpen) return;
  hideVending();
  if (!COARSE && (state.phase === 'play' || state.phase === 'drop')) lockPointer();
}

function renderVending() {
  const el = document.getElementById('vend');
  if (!el) return;
  const list = document.getElementById('vendList');
  const goldEl = document.getElementById('vendGold');
  if (goldEl) goldEl.textContent = (player.gold || 0) + ' G';
  if (!vendOpen || !list) return;
  list.innerHTML = '';
  vendOpen.stock.forEach((slot, i) => {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'vendRow' + (slot.bought ? ' sold' : '');
    row.dataset.i = String(i);
    row.disabled = !!slot.bought;
    const w = WEAPONS[slot.type];
    row.innerHTML =
      '<span class="vIc">' + (GUN_ICONS[slot.type] || GUN_ICONS.pulse) + '</span>' +
      '<span class="vendName">' +
        '<span class="vendRarity" style="color:' + RARITY[slot.rarity].color + '">' + RARITY[slot.rarity].name.toUpperCase() + '</span>' +
        '<span class="vendWeapon">' + w.name + '</span>' +
      '</span>' +
      '<span class="vendPrice">' + (slot.bought ? 'SOLD' : VEND_PRICE + ' G') + '</span>';
    list.appendChild(row);
  });
}

function buyVending(vm, index) {
  if (!vm || !vm.stock) return;
  const slot = vm.stock[index];
  if (!slot || slot.bought) return;
  if ((player.gold || 0) < VEND_PRICE) {
    toast('NEED ' + VEND_PRICE + ' GOLD', 'sub');
    sfx('reload');
    return;
  }
  player.gold -= VEND_PRICE;
  slot.bought = true;
  giveItem(makeWeapon(slot.type, slot.rarity));
  refreshHotbar();
  updateHudGold();
  refreshVendingDisplay(vm);
  renderVending();
  sfx('purchase');
  toast('BOUGHT ' + (RARITY[slot.rarity].name + ' ' + WEAPONS[slot.type].name).toUpperCase(), 'sub');
}

function addChest(x, z, y) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.7, 0.95), mat(0x17242b, true));
  body.position.y = 0.35;
  body.castShadow = true;
  g.add(body);

  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.28, 1.0), mat(0x24444c, true));
  lid.position.set(0, 0.76, 0);
  lid.castShadow = true;
  g.add(lid);

  const glow = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.04, 0.8),
    new THREE.MeshBasicMaterial({ color: 0x6dffd8, transparent: true, opacity: 0.9 })
  );
  glow.position.y = 0.74;
  g.add(glow);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.55, 6, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x4ff0d0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })
  );
  beam.position.y = 3.2;
  g.add(beam);

  g.position.set(x, y, z);
  propsGroup.add(g);
  chests.push({ x, z, y, opened: false, mesh: g, lid, glow, beam });
}

/* ---- world placement: buildings claim their real footprint so nothing
   can spawn inside anything else (overlapping colliders read as invisible
   walls once you're inside someone else's room). ---- */
const worldSites = [];
const SITE_GAP = 2.5;

/* The three towns. Each one is a tight group of buildings with a name that is
   printed across the minimap, Fortnite-style, so a drop has a destination. */
const worldPOIs = [];
const POI_NAMES = {
  pirate: ['DROWNED DOCKS', 'KELP HOLLOW', 'THE SHALLOWS', 'WRECK STREET', 'LOW TIDE'],
  classic: ['OLD TOWN', 'HARBOR ROW', 'BLUE BARN'],
  future: ['NEON STRIP', 'RELAY NINE', 'HELIX DOCK'],
  mix: ['DROWNED DOCKS', 'OLD TOWN', 'THE SHALLOWS'],
};

function poiNamesForTheme(theme) {
  return POI_NAMES[theme] || POI_NAMES.pirate;
}

function siteFreeAt(x, z, r) {
  for (let i = 0; i < worldSites.length; i++) {
    const s = worldSites[i];
    if (Math.hypot(x - s.x, z - s.z) < r + s.r + SITE_GAP) return false;
  }
  return true;
}
function claimSite(x, z, r, hx, hz) { worldSites.push({ x, z, r, hx: hx || r, hz: hz || r }); }

function rollHouseDims(rng) {
  return { w: 9 + Math.floor(rng() * 4) * 2, d: 8 + Math.floor(rng() * 3) * 2 };
}
function houseRadius(dims) { return Math.hypot(dims.w / 2, dims.d / 2) + 0.6; }
const APARTMENT_R = Math.hypot(13 / 2, 12 / 2) + 0.7;
const CONTAINER_R = Math.hypot(6.2 / 2, 2.7 / 2) + 0.4;

function populateWorld() {
  const theme = mapTheme();
  const shrink = isBlitz() ? 0.62 : 1;
  const rng = mulberry32(theme === 'classic' ? 20220914 : theme === 'mix' ? 20231105 : theme === 'pirate' ? 20270107 : 20240607);
  worldSites.length = 0;
  worldPOIs.length = 0;

  // ---- the drowned archipelago: five named places, one per island, each laid
  // out differently so a drop reads the moment the skyline comes up.
  const townNames = poiNamesForTheme(theme);
  const POIS = [
    { x: 0, z: 0, ring: 7, spread: 26, crates: 5 },
    { x: 96, z: -176, ring: 6, spread: 24, crates: 4 },
    { x: 168, z: 74, ring: 5, spread: 22, crates: 3 },
    { x: -172, z: 58, ring: 4, spread: 20, crates: 2 },
    { x: -140, z: -166, ring: 3, spread: 16, crates: 2 },
  ];
  for (let p = 0; p < POIS.length; p++) {
    const poi = POIS[p];
    const px = poi.x, pz = poi.z;
    if (terrainHeight(px, pz) < 4) continue;   // that island sank; leave the water to it
    const n = poi.ring + Math.floor(rng() * 2);
    for (let j = 0; j < n; j++) {
      let ox = px, oz = pz, rad2 = 0, placed = false, dims = null;
      for (let t = 0; t < 50; t++) {
        const a = (j / n) * TAU + rng() * 0.6;
        const dist = poi.spread * (0.45 + rng() * 0.55);
        ox = px + Math.cos(a) * dist;
        oz = pz + Math.sin(a) * dist;
        dims = rollHouseDims(rng);
        rad2 = houseRadius(dims);
        if (terrainHeight(ox, oz) > 2.0 && siteFreeAt(ox, oz, rad2)) { placed = true; break; }
      }
      if (!placed) continue;
      const rot = Math.floor(rng() * 4) * (Math.PI / 2);
      const swap = Math.abs(Math.sin(rot)) > 0.5;
      siteThemeMode = theme === 'classic' ? 'classic' : theme === 'future' ? 'future' : 'pirate';
      if (theme === 'classic') makeClassicHouse(ox, oz, rot, rng, dims);
      else if (theme === 'future') makeHouse(ox, oz, rot, rng, dims);
      else makePirateHut(ox, oz, rot, rng, dims);
      claimSite(ox, oz, rad2, swap ? dims.d / 2 : dims.w / 2, swap ? dims.w / 2 : dims.d / 2);
    }
    // crates, cargo and cover scattered through the square
    for (let j = 0; j < poi.crates; j++) {
      let ox = px, oz = pz, placed = false;
      for (let t = 0; t < 30; t++) {
        const a = rng() * TAU;
        const dist = rng() * poi.spread * 1.2;
        ox = px + Math.cos(a) * dist;
        oz = pz + Math.sin(a) * dist;
        if (terrainHeight(ox, oz) > 2.0 && siteFreeAt(ox, oz, CONTAINER_R)) { placed = true; break; }
      }
      if (!placed) continue;
      siteThemeMode = theme === 'classic' ? 'classic' : theme === 'future' ? 'future' : 'pirate';
      if (theme === 'classic') makeClassicCrate(ox, oz, rng);
      else if (theme === 'future') makeContainer(ox, oz, rng);
      else makePirateCrate(ox, oz, rng);
      claimSite(ox, oz, CONTAINER_R);
    }
    worldPOIs.push({ x: px, z: pz, name: townNames[p] || ('ISLE ' + (p + 1)), r: 40 });
  }

  // ---- a few lone huts out on the smaller cays and sandbars
  for (let i = 0; i < 4; i++) {
    let x = 0, z = 0, rad2 = 0, ok = false, dims = null;
    for (let t = 0; t < 90; t++) {
      const ang = rng() * TAU;
      const dist = 40 + rng() * 240;
      x = Math.cos(ang) * dist; z = Math.sin(ang) * dist;
      dims = rollHouseDims(rng);
      rad2 = houseRadius(dims);
      if (terrainHeight(x, z) > 2.4 && siteFreeAt(x, z, rad2)) { ok = true; break; }
    }
    if (!ok) continue;
    const rot = Math.floor(rng() * 4) * (Math.PI / 2);
    const swap = Math.abs(Math.sin(rot)) > 0.5;
    siteThemeMode = theme === 'classic' ? 'classic' : theme === 'future' ? 'future' : 'pirate';
    if (theme === 'classic') makeClassicHouse(x, z, rot, rng, dims);
    else if (theme === 'future') makeHouse(x, z, rot, rng, dims);
    else makePirateHut(x, z, rot, rng, dims);
    claimSite(x, z, rad2, swap ? dims.d / 2 : dims.w / 2, swap ? dims.w / 2 : dims.d / 2);
  }

  // trees (kept out of buildings)
  for (let i = 0; i < 200; i++) {
    const ang = rng() * TAU;
    const rad = Math.sqrt(rng()) * 255 * shrink;
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    if (terrainHeight(x, z) < 1.6) continue;
    if (!siteFreeAt(x, z, 2.4)) continue;
    siteThemeMode = theme === 'classic' ? 'classic' : theme === 'mix' ? (rng() < 0.5 ? 'classic' : 'pirate') : theme === 'future' ? 'future' : 'pirate';
    if (isClassicSite()) makeClassicTree(x, z, rng);
    else if (isPirateSite()) makePalm(x, z, rng);
    else makeTree(x, z, rng);
  }

  // rocks
  for (let i = 0; i < 80; i++) {
    const ang = rng() * TAU;
    const rad = Math.sqrt(rng()) * 265 * shrink;
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    if (terrainHeight(x, z) < 1.0) continue;
    if (!siteFreeAt(x, z, 1.6)) continue;
    siteThemeMode = theme === 'classic' ? 'classic' : theme === 'mix' ? (rng() < 0.5 ? 'classic' : 'pirate') : theme === 'future' ? 'future' : 'pirate';
    if (isClassicSite()) makeClassicRock(x, z, rng);
    else if (isPirateSite()) makeJungleRock(x, z, rng);
    else makeRock(x, z, rng);
  }

  // relay beacons — charged landmarks, only on a charged island
  if (theme === 'future' || theme === 'mix') {
    for (let i = 0; i < 11; i++) {
      if (theme === 'mix' && i % 2 === 1) continue;
      const ang = rng() * TAU;
      const rad = 45 + Math.sqrt(rng()) * 225 * shrink;
      const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
      if (terrainHeight(x, z) < 2.2) continue;
      if (!siteFreeAt(x, z, 5.4)) continue;
      siteThemeMode = 'future';
      makeBeacon(x, z, rng);
    }
  }

  placeCoastalProps(rng, theme);

  buildVendingMachines(rng);

  // a few open-field chests
  for (let i = 0; i < 10; i++) {
    const ang = rng() * TAU;
    const rad = 40 + rng() * 190 * shrink;
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    const y = terrainHeight(x, z);
    if (y < 2) continue;
    addChest(x, z, y);
  }

  if (isKnockMode()) buildRebootVans();
  buildExtractSites();

  rebuildGrid();
  buildRenderNodes();
}

/* Collect every static prop once so the renderer only draws nearby ones. */
function buildRenderNodes() {
  renderNodes.length = 0;
  const box = new THREE.Box3();
  for (let i = 0; i < propsGroup.children.length; i++) {
    const child = propsGroup.children[i];
    box.setFromObject(child);
    const cx = (box.min.x + box.max.x) * 0.5;
    const cz = (box.min.z + box.max.z) * 0.5;
    const r = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * 0.5 + 2;
    renderNodes.push({ obj: child, cx, cz, r });
  }
}

function disposeTree(obj) {
  obj.traverse((o) => {
    if (o.isMesh && o.geometry) o.geometry.dispose();
  });
}

/* Extraction sites: carry a Sprite onto one and channel to bank it for good. */
const extractSites = [];
const EXTRACT_RANGE = 3.6;
const EXTRACT_TIME = 4.5;

function buildExtractSites() {
  const spots = [[126, 34], [-138, 96], [52, -132], [-72, -78], [148, 150], [-170, -150]];
  const platformMat = mat(0x28384d, true);
  const ringMat = mat(0x7fe3ff, true);
  for (let i = 0; i < spots.length; i++) {
    const x = spots[i][0], z = spots[i][1];
    const y = terrainHeight(x, z);
    if (y < 2) continue;
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.2, 0.35, 16), platformMat);
    pad.position.y = 0.18;
    g.add(pad);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.09, 6, 28), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.4;
    g.add(ring);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 1.5, 9, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x7fe3ff, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide })
    );
    beam.position.y = 4.6;
    g.add(beam);
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 0), mat(0xd6f4ff, true));
    core.position.y = 1.5;
    g.add(core);
    propsGroup.add(g);
    extractSites.push({ x, z, y, mesh: g, ring, beam, core });
  }
}

function updateExtractSites(dt) {
  for (let i = 0; i < extractSites.length; i++) {
    const s = extractSites[i];
    if (s.ring) s.ring.rotation.z += dt * 0.7;
    if (s.core) {
      s.core.rotation.y += dt * 1.2;
      s.core.position.y = 1.5 + Math.sin(state.time * 2 + i) * 0.18;
    }
    if (s.beam) s.beam.material.opacity = 0.1 + Math.sin(state.time * 2 + i) * 0.04;
  }
}

function nearestExtractSite(pos, range) {
  let best = null, bd = range || 999;
  for (let i = 0; i < extractSites.length; i++) {
    const s = extractSites[i];
    const d = Math.hypot(s.x - pos.x, s.z - pos.z);
    if (d < bd && Math.abs(s.y - pos.y) < 6) { bd = d; best = s; }
  }
  return best;
}

/* Reboot vans — duos only. */
function buildRebootVans() {
  const spots = [[80, 118], [-150, -30], [60, -160], [-96, 26], [158, -60], [-30, 190]];
  const bodyMat = mat(0x2f6f9e, true);
  const cabMat = mat(0xd8dde4, true);
  const darkMat = mat(0x1b2430, true);
  for (let s = 0; s < spots.length; s++) {
    let x = spots[s][0], z = spots[s][1];
    if (terrainHeight(x, z) < 3) { x *= 0.72; z *= 0.72; }
    // nudge vans out of any building they would clip into
    if (!siteFreeAt(x, z, 3.6)) {
      let moved = false;
      for (let k = 0; k < 14; k++) {
        const a = Math.random() * TAU;
        const dist = 6 + Math.random() * 20;
        const nx = x + Math.cos(a) * dist;
        const nz = z + Math.sin(a) * dist;
        if (terrainHeight(nx, nz) > 3 && siteFreeAt(nx, nz, 3.6)) { x = nx; z = nz; moved = true; break; }
      }
      if (!moved) continue;
    }
    claimSite(x, z, 2.8);
    const y = terrainHeight(x, z);

    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.2, 2.2), bodyMat);
    body.position.y = 1.1;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.5, 2.1), cabMat);
    cab.position.set(-1.35, 1.85, 0);
    cab.castShadow = true;
    g.add(cab);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.22, 2.4), darkMat);
    roof.position.y = 2.3;
    g.add(roof);

    for (let w = 0; w < 4; w++) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 10), darkMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(w < 2 ? -1.2 : 1.2, 0.42, w % 2 === 0 ? 1.1 : -1.1);
      g.add(wheel);
    }

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 1.6, 26, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x7fe3ff, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide })
    );
    beam.position.y = 14;
    g.add(beam);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.4, 32),
      new THREE.MeshBasicMaterial({ color: 0x7fe3ff, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.09;
    g.add(ring);

    g.position.set(x, y, z);
    propsGroup.add(g);
    addBox(x, y + 1.2, z, 1.9, 1.1, 1.2, body, { hp: 240, kind: 'wall' });
    rebootVans.push({ x, y, z, mesh: g });
  }
}

/* =========================================================================
   BOATS — flat, blocky hulls moored out on the water. E to get in, W/S for
   throttle, A/D to steer, sprint for the top end, E to get out. Anyone the
   bow catches takes damage read straight off how fast it was going.
   ========================================================================= */
const vehicles = [];
const VEHICLE_TOP = 25;        // m/s, about 90 km/h before the boost
const VEHICLE_BOOST = 31;
const VEHICLE_REVERSE = 9;
const VEHICLE_RAM_MIN = 6.5;   // under this the nose only bumps
const VEHICLE_HP = 900;        // roughly thirty rifle rounds, or a stack of crashes
const VEHICLE_SEATS = 6;       // how many are parked for a match

function buildVehicle() {
  const g = new THREE.Group();
  const body = mat(0x33403a, true);
  const dark = mat(0x141a18, true);
  const accent = mat(0xc2ff3d, true);
  const glass = new THREE.MeshBasicMaterial({ color: 0x8fe8ff, transparent: true, opacity: 0.7 });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xe8ffd0 });

  const add = (geo, material, x, y, z, rx, ry, rz) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.rotation.set(rx || 0, ry || 0, rz || 0);
    g.add(m);
    return m;
  };

  // hull, bow and a flat deck
  add(new THREE.BoxGeometry(2.3, 0.9, 5.4), body, 0, 0.0, 0);
  add(new THREE.BoxGeometry(1.7, 0.75, 1.3), body, 0, 0.08, 2.9);
  add(new THREE.BoxGeometry(2.0, 0.12, 4.6), dark, 0, 0.42, -0.2);
  // gunwales down each side, and a stripe at the waterline
  add(new THREE.BoxGeometry(0.16, 0.42, 5.2), body, -1.12, 0.42, 0);
  add(new THREE.BoxGeometry(0.16, 0.42, 5.2), body, 1.12, 0.42, 0);
  add(new THREE.BoxGeometry(2.36, 0.12, 5.2), accent, 0, 0.24, 0);

  // console with a screen, a bench behind it
  add(new THREE.BoxGeometry(1.2, 0.5, 0.9), dark, 0, 0.72, 0.5);
  add(new THREE.BoxGeometry(1.1, 0.42, 0.1), glass, 0, 1.08, 0.9, -0.2, 0, 0);
  add(new THREE.BoxGeometry(1.7, 0.28, 0.6), body, 0, 0.58, -1.5);
  // bow lamp
  add(new THREE.BoxGeometry(0.34, 0.18, 0.1), lamp, 0, 0.5, 3.5);

  // outboard motor on the stern, with the propeller under it
  add(new THREE.BoxGeometry(0.52, 0.72, 0.5), dark, 0, 0.5, -2.95);
  const prop = new THREE.Group();
  prop.position.set(0, 0.02, -3.2);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.58, 0.06), dark);
    blade.rotation.z = (i / 3) * Math.PI * 2;
    prop.add(blade);
  }
  g.add(prop);

  g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  g.userData.wheels = [];
  g.userData.fronts = [];
  g.userData.props = [prop];
  return g;
}

function addVehicle(x, y, z, yaw) {
  const g = buildVehicle();
  dynGroup.add(g);
  g.position.set(x, y, z);
  g.rotation.set(0, yaw, 0, 'YXZ');

  // the hull bar: the same billboarded plate the gunship carried, so a car's
  // health reads from any angle and through the fight
  const bar = new THREE.Group();
  const barBack = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 0.42),
    new THREE.MeshBasicMaterial({ color: 0x0b1214, transparent: true, opacity: 0.7, depthWrite: false })
  );
  const barFill = new THREE.Mesh(
    new THREE.PlaneGeometry(3.1, 0.24),
    new THREE.MeshBasicMaterial({ color: 0xc2ff3d, transparent: true, opacity: 0.95, depthWrite: false })
  );
  barFill.position.z = 0.02;
  bar.add(barBack, barFill);
  bar.visible = false;
  bar.renderOrder = 12;
  dynGroup.add(bar);

  const v = {
    group: g,
    yaw,
    speed: 0,
    dir: new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)),
    hp: VEHICLE_HP,
    maxHp: VEHICLE_HP,
    driver: null,
    wheels: g.userData.wheels,
    fronts: g.userData.fronts,
    props: g.userData.props,
    bar,
    fill: barFill,
  };
  vehicles.push(v);
  return v;
}

/* The bar sits above the hull while the boat is occupied or hurt, and reads the
   health: lime while it holds, amber, then coral just before it goes up. */
function updateVehicleBar(v) {
  const bar = v.bar;
  if (!bar) return;
  bar.visible = !!v.driver || v.hp < v.maxHp;
  if (!bar.visible) return;
  const p = v.group.position;
  bar.position.set(p.x, p.y + 2.9, p.z);
  bar.quaternion.copy(camera.quaternion);
  const frac = clamp(v.hp / v.maxHp, 0, 1);
  v.fill.scale.x = Math.max(0.001, frac);
  v.fill.position.x = -(1 - frac) * 3.1 / 2;
  v.fill.material.color.setHex(frac > 0.55 ? 0xc2ff3d : frac > 0.25 ? 0xffc844 : 0xff6a4d);
}

/* Rounds stop at the body, so the hull takes them instead of whoever is behind
   it — and instead of the driver, until the boat is wrecked. */
function damageVehicle(v, amount, source, point) {
  if (!v || v.hp <= 0) return;
  v.hp -= amount;
  if (point) impactFX(point);
  else impactFX(new THREE.Vector3(v.group.position.x, v.group.position.y + 1.1, v.group.position.z));
  if (v.driver === 'player') shake(0.05);
  if (source === 'You') {
    player.damage += amount;
    if (point) damageNumber(point.clone(), Math.round(amount), { shield: true, dx: -0.2 });
    hitmarker(false, true);
    sfx('shieldHit');
  }
  if (v.hp <= 0) destroyVehicle(v, source);
}

/* Open water, well clear of the shore, and not on top of another boat. */
function vehicleSpotFree(x, z) {
  if (waterDepthAt(x, z) < 2.4) return false;
  if (terrainHeight(x, z) > -0.6) return false;
  for (let i = 0; i < vehicles.length; i++) {
    const o = vehicles[i].group.position;
    if (Math.hypot(o.x - x, o.z - z) < 26) return false;
  }
  return true;
}

function spawnVehicles() {
  vehicles.length = 0;
  // the day-one build has no boats, and a gun ladder has no room for them
  if (isOG() || isGunGame()) return;
  for (let i = 0; i < 400 && vehicles.length < VEHICLE_SEATS; i++) {
    const ang = Math.random() * TAU;
    const rad = 35 + Math.random() * 210;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    if (Math.hypot(x, z) > 305) continue;
    if (!vehicleSpotFree(x, z)) continue;
    addVehicle(x, WATER_Y - 0.12, z, Math.random() * TAU);
  }
}

function nearestVehicle(pos, range) {
  let best = null, bd = range || 4.5;
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    if (v.driver) continue;
    const p = v.group.position;
    const d = Math.hypot(pos.x - p.x, pos.z - p.z);
    if (d < bd && Math.abs(pos.y - p.y) < 3.2) { bd = d; best = v; }
  }
  return best;
}

function boardVehicle(v) {
  if (!v || v.driver) return;
  v.driver = 'player';
  player.driving = v;
  player.dropping = false;
  player.knocked = false;
  player.onGround = false;
  player.vel.set(0, 0, 0);
  player.reloading = false;
  player.using = null;
  player.channel = null;
  player.yaw = v.yaw;
  player.pitch = clamp(player.pitch * 0.4, -0.45, 0.45);
  aimDown = false;
  buildState.active = false;
  if (player.rig) player.rig.group.visible = false;
  camRig.ready = false;
  sfx('engine');
  toast('BOAT · W/S THROTTLE · A/D TO TURN · E TO GET OUT', 'sub');
}

function exitVehicle() {
  const v = player.driving;
  player.driving = null;
  if (!v) return;
  v.driver = null;
  v.speed *= 0.25;
  // step out on the right-hand side, and let the world push you clear
  const rx = -Math.cos(v.yaw), rz = Math.sin(v.yaw);
  player.pos.set(
    v.group.position.x + rx * 2.4,
    v.group.position.y + 0.3,
    v.group.position.z + rz * 2.4
  );
  resolveCollisions(player.pos, player.pos.y, PLAYER_R, 1.7);
  if (waterDepthAt(player.pos.x, player.pos.z) > 1.15) {
    // stepping off a boat leaves you swimming, not standing on the sea floor
    player.pos.y = WATER_Y - 0.35;
    player.swimming = true;
    player.onGround = false;
  } else {
    player.pos.y = groundHeightAt(player.pos.x, player.pos.z, player.pos.y + 0.5);
    player.swimming = false;
    player.onGround = true;
  }
  player.vel.set(0, 0, 0);
  player.dropping = false;
  if (player.rig) player.rig.group.visible = true;
  camRig.ready = false;
  sfx('switch');
  toast('BOAT LEFT', 'sub');
}

/* Hull physics, shared by the player at the wheel and any bot driving one. */
function stepBoat(v, dt, throttle, steer, top) {
  const pos = v.group.position;

  if (throttle > 0) v.speed += 17 * dt;
  else if (throttle < 0) v.speed -= (v.speed > 0 ? 24 : 13) * dt;
  else v.speed = lerp(v.speed, 0, 1 - Math.exp(-1.5 * dt));
  v.speed -= v.speed * 0.32 * dt;
  v.speed = clamp(v.speed, -VEHICLE_REVERSE, top);

  // the rudder only bites once the boat is moving
  const grip = clamp(Math.abs(v.speed) / 7, 0, 1);
  v.yaw += steer * 1.8 * grip * (v.speed < 0 ? -1 : 1) * dt;
  v.dir.set(Math.sin(v.yaw), 0, Math.cos(v.yaw));

  const prevX = pos.x, prevY = pos.y, prevZ = pos.z;
  const step = v.speed * dt;
  pos.x = prevX + v.dir.x * step;
  pos.z = prevZ + v.dir.z * step;

  const r = Math.hypot(pos.x, pos.z);
  if (r > WORLD_EDGE - 6) {
    const k = (WORLD_EDGE - 6) / r;
    pos.x *= k;
    pos.z *= k;
    v.speed *= 0.4;
  }
  // a boat stays off the land: the shallows are a wall
  if (terrainHeight(pos.x, pos.z) > -0.7) {
    pos.x = prevX;
    pos.z = prevZ;
    v.speed *= 0.5;
  }

  resolveCollisions(pos, prevY + 0.2, 1.5, 1.6);
  const struck = Math.hypot(pos.x - (prevX + v.dir.x * step), pos.z - (prevZ + v.dir.z * step)) > 0.06;

  const impact = Math.abs(v.speed);
  if (struck && impact > 6 && state.time >= (v.crashAt || 0)) {
    // one bill per crash: held against a wall the throttle would otherwise
    // grind the hull down frame by frame
    v.crashAt = state.time + 0.45;
    v.hp -= impact * 1.7;
    v.speed = -v.speed * 0.16;
    shake(clamp(impact / 90, 0.05, 0.3));
    sfx('crash');
    impactFX(new THREE.Vector3(pos.x + v.dir.x * 1.6, prevY + 0.8, pos.z + v.dir.z * 1.6));
  } else if (struck) {
    v.speed *= 0.2;
  }
  // it floats: the hull rides the water line, with a slow swell under it
  pos.y = WATER_Y - 0.12 + Math.sin(state.time * 1.4 + v.yaw * 2) * 0.07;
  v.group.rotation.set(0, v.yaw, 0, 'YXZ');

  for (let i = 0; i < v.props.length; i++) v.props[i].rotation.z += v.speed * dt * 5;

  vehicleRam(v);
  updateVehicleBar(v);
  if (v.hp <= 0) destroyVehicle(v);
}

function driveVehicle(v, dt) {
  // input.fwd / input.right carry the keyboard and the touch stick alike
  const throttle = clamp(input.fwd, -1, 1);
  const steer = -clamp(input.right, -1, 1);
  const top = (input.sprint || keyHeld('sprint')) ? VEHICLE_BOOST : VEHICLE_TOP;
  stepBoat(v, dt, throttle, steer, top);
  if (!player.driving) return;              // wrecked under us this frame
  const pos = v.group.position;
  player.yaw = v.yaw;
  player.pos.set(pos.x, pos.y + 0.9, pos.z);
  player.vel.set(0, 0, 0);
  player.onGround = true;
  player.pitch = clamp(player.pitch, -0.55, 0.45);
}

/* A bot at the wheel: point the nose at its goal and hold the throttle. */
function driveBotBoat(v, dt) {
  const b = v.driver;
  if (!b || b === 'player' || !b.alive || b.out) {
    if (b && b !== 'player') b.boat = null;
    v.driver = null;
    return;
  }
  const goal = b.goal || b.attackerPos || null;
  const dx = (goal ? goal.x : 0) - v.group.position.x;
  const dz = (goal ? goal.z : 0) - v.group.position.z;
  const want = Math.atan2(dx, dz);
  const diff = ((want - v.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
  const steer = clamp(diff * 1.6, -1, 1);
  const throttle = Math.abs(diff) < 0.9 ? 1 : 0.3;
  stepBoat(v, dt, throttle, steer, VEHICLE_TOP * 0.85);
  if (!v.group.parent) { b.boat = null; return; }
  b.pos.set(v.group.position.x, v.group.position.y, v.group.position.z);
  b.vel.set(0, 0, 0);
  b.yaw = v.yaw;
  if (b.rig) b.rig.group.visible = false;
  if (goal && Math.hypot(dx, dz) < 12) botLeaveBoat(b);
}

/* Bots swim to a free hull and take it. */
function botTryBoat(b) {
  if (!b || b.boss || b.boat || !b.alive || b.dropping || b.knocked) return;
  if (waterDepthAt(b.pos.x, b.pos.z) < 1.15) return;
  const v = nearestVehicle(b.pos, 9);
  if (!v || v.driver) return;
  v.driver = b;
  b.boat = v;
  b.pos.copy(v.group.position);
  b.vel.set(0, 0, 0);
  if (b.rig) b.rig.group.visible = false;
}

function botLeaveBoat(b) {
  const v = b.boat;
  b.boat = null;
  if (!v) return;
  if (v.driver === b) v.driver = null;
  v.speed *= 0.4;
  b.pos.set(v.group.position.x, v.group.position.y + 0.4, v.group.position.z);
  b.vel.set(0, 0, 0);
  if (b.rig) {
    b.rig.group.visible = true;
    b.rig.group.position.copy(b.pos);
  }
}

/* The speed is the weapon: a click over walking pace is a shove, a full run
   down the beach is most of a health bar. One hit per target per 0.7 s, so a
   long contact does not tick a bot to death frame by frame. */
function vehicleRam(v) {
  const speed = Math.abs(v.speed);
  if (speed < VEHICLE_RAM_MIN) return;
  const pos = v.group.position;
  const who = v.driver === 'player' ? 'You' : (v.driver && v.driver.name ? v.driver.name : 'BOAT');
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || b.out || b.dropping) continue;
    const dx = b.pos.x - pos.x, dz = b.pos.z - pos.z;
    const d = Math.hypot(dx, dz);
    if (d > 2.6) continue;
    if (Math.abs(b.pos.y - pos.y) > 2.8) continue;
    if (state.time < (b.ramAt || 0)) continue;
    b.ramAt = state.time + 0.7;
    const dmg = clamp((speed - 4) * 3.6, 8, 96) * anomalyDamageMul();
    damageBot(b, dmg, who, false, b.pos.clone().setY(b.pos.y + 1.0), null);
    const len = Math.max(0.7, d);
    if (!b.knock) b.knock = new THREE.Vector3();
    b.knock.x += (dx / len) * speed * 0.5;
    b.knock.z += (dz / len) * speed * 0.5;
    b.hop = Math.max(b.hop || 0, 2.4);
    impactFX(b.pos.clone().setY(b.pos.y + 0.9));
    shake(clamp(speed / 120, 0.06, 0.22));
    sfx('hit');
    v.hp -= dmg * 0.3;   // the hull eats a share of every hit
  }
}

function destroyVehicle(v, source) {
  const idx = vehicles.indexOf(v);
  if (idx < 0) return;
  vehicles.splice(idx, 1);
  const pos = v.group.position.clone();
  const mine = v.driver === 'player';
  if (v.driver && v.driver !== 'player') {
    v.driver.boat = null;
    if (v.driver.rig) v.driver.rig.group.visible = true;
  }
  if (mine) player.driving = null;
  if (v.group.parent) v.group.parent.remove(v.group);
  disposeTree(v.group);
  if (v.bar) {
    if (v.bar.parent) v.bar.parent.remove(v.bar);
    disposeTree(v.bar);
  }
  shockwaveFX(pos, 9);
  impactFX(pos);
  shake(0.45);
  sfx('death');
  const who = source || (mine ? 'You' : 'Vehicle');
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || b.out || b.dropping) continue;
    const d = Math.hypot(b.pos.x - pos.x, b.pos.z - pos.z);
    if (d > 6.5) continue;
    damageBot(b, 55 * (1 - d / 6.5) * anomalyDamageMul(), who, false, b.pos.clone(), null);
  }
  if (!mine) return;
  player.pos.set(pos.x, pos.y + 0.4, pos.z);
  player.vel.set(0, 0, 0);
  player.onGround = false;
  if (player.rig) player.rig.group.visible = true;
  camRig.ready = false;
  toast('BOAT WRECKED', 'sub');
  hurtPlayer(34, 'Explosion', false, pos);
}

function updateVehicles(dt) {
  for (let i = vehicles.length - 1; i >= 0; i--) {
    const v = vehicles[i];
    if (!v) continue;
    if (v.driver === 'player') {
      driveVehicle(v, dt);   // may wreck the boat and drop it from the list
      continue;
    }
    if (v.driver) {          // a bot at the wheel
      driveBotBoat(v, dt);
      continue;
    }
    v.speed = lerp(v.speed, 0, 1 - Math.exp(-2.4 * dt));
    for (let w = 0; w < v.props.length; w++) v.props[w].rotation.z += v.speed * dt * 5;
    vehicleRam(v);
    updateVehicleBar(v);
  }
}

/* Chase camera: straight behind the tailgate, so the nose points where you aim
   and the lens widens with the throttle. */
function updateVehicleCamera(dt) {
  const v = player.driving;
  if (!v) return;
  const pitch = clamp(player.pitch * 0.6, -0.5, 0.4);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const fwd = new THREE.Vector3(Math.sin(v.yaw) * cp, sp, Math.cos(v.yaw) * cp);
  const base = v.group.position.clone();
  base.y += 2.0;
  const want = base.clone().addScaledVector(fwd, -9.5);
  const floorY = Math.max(terrainHeight(want.x, want.z), TERRAIN_FLOOR) + 2.2;
  if (want.y < floorY) want.y = floorY;
  if (!camRig.ready) { camRig.pos.copy(want); camRig.ready = true; }
  else camRig.pos.lerp(want, 1 - Math.exp(-9 * dt));
  camera.position.copy(camRig.pos);
  camera.lookAt(base.addScaledVector(fwd, 24));
  camFov = lerp(camFov, 74 + clamp(Math.abs(v.speed) / VEHICLE_BOOST, 0, 1) * 8, 1 - Math.exp(-5 * dt));
  if (Math.abs(camera.fov - camFov) > 0.01) {
    camera.fov = camFov;
    camera.updateProjectionMatrix();
  }
  scopeAmount = 0;
}

/* =========================================================================
   BATTLE BUS — every drop match opens in a pre-game lobby while the rest of
   the board loads, then a bus floats in from one edge of the island and
   crosses to the other. The doors stay shut for the first few seconds, then
   Space gets you out wherever you like; the end of the line throws everyone
   off. The bus is scenery you ride: it is not a target and has no health, so
   nothing can bring it down.
   ========================================================================= */
const STAGE_TIME = 12;      // seconds in the pre-game lobby
const BUS_LOCK = 3;         // doors stay shut this long after the ride starts
const BUS_SPEED = 32;       // m/s along the line
const BUS_ALT = 118;
let bus = null;

function buildBus() {
  const g = new THREE.Group();
  const body = mat(0x2a6f9e, true);
  const dark = mat(0x14202c, true);
  const accent = mat(0xc2ff3d, true);
  const glass = new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.72 });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xe8ffd0 });

  const add = (geo, material, x, y, z, rx, ry, rz) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.rotation.set(rx || 0, ry || 0, rz || 0);
    g.add(m);
    return m;
  };

  // the bus: chassis, roof, a window band down each side, glass at the front
  add(new THREE.BoxGeometry(3.2, 2.0, 8.6), body, 0, 0.4, 0);
  add(new THREE.BoxGeometry(3.0, 0.34, 8.2), body, 0, 1.55, 0);
  add(new THREE.BoxGeometry(3.06, 0.62, 7.0), glass, 0, 0.85, -0.2);
  add(new THREE.BoxGeometry(2.8, 0.9, 0.14), glass, 0, 0.95, 4.28);
  add(new THREE.BoxGeometry(3.4, 0.3, 0.4), accent, 0, 0.06, 4.4);
  add(new THREE.BoxGeometry(0.4, 0.24, 0.1), lamp, -1.0, 0.34, 4.32);
  add(new THREE.BoxGeometry(0.4, 0.24, 0.1), lamp, 1.0, 0.34, 4.32);

  // wheels, tucked under the chassis
  for (const sx of [-1, 1]) {
    for (const sz of [1.9, -2.6]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.42, 12), dark);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx * 1.55, -0.5, sz);
      g.add(wheel);
    }
  }

  // the balloon it hangs from, and the ropes that hold it
  const balloon = new THREE.Mesh(new THREE.SphereGeometry(4.4, 14, 10), accent);
  balloon.position.set(0, 11.5, 0);
  balloon.scale.set(1, 0.82, 1);
  g.add(balloon);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 1.4), dark);
  cap.position.set(0, 7.2, 0);
  g.add(cap);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      add(new THREE.BoxGeometry(0.1, 5.8, 0.1), dark, sx * 1.3, 4.4, sz * 3.4);
    }
  }

  g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return g;
}

/* The lobby: everybody stands on the island and waits for the board to fill.
   Bots hover out of sight until the bus opens. */
function beginStaging() {
  state.phase = 'staging';
  state.stageEnd = state.time + STAGE_TIME;
  const ang = Math.random() * TAU;
  const rad = Math.random() * 18;
  player.pos.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
  player.pos.y = Math.max(terrainHeight(player.pos.x, player.pos.z), TERRAIN_FLOOR) + 0.12;
  player.dropping = false;
  player.onGround = true;
  player.knocked = false;
  player.vel.set(0, 0, 0);
  player.yaw = Math.random() * TAU;
  player.pitch = -0.05;
  if (player.rig) {
    player.rig.group.position.copy(player.pos);
    player.rig.group.visible = true;
  }
  // The lobby is a yard, not a queue: everyone stands about on the ground in
  // front of you, alive and shootable, with the bots' brains switched off until
  // the bus opens.
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (b.boss) continue;                   // a boss holds its own ground
    const a = (i / Math.max(1, bots.length)) * TAU + rand(-0.25, 0.25);
    const d = rand(7, 24);
    b.pos.set(player.pos.x + Math.cos(a) * d, 0, player.pos.z + Math.sin(a) * d);
    b.pos.y = Math.max(terrainHeight(b.pos.x, b.pos.z), TERRAIN_FLOOR) + 0.12;
    b.vel.set(0, 0, 0);
    b.dropping = false;
    b.alive = true;
    b.out = false;
    b.knocked = false;
    b.bleed = 0;
    b.reviveT = 0;
    b.lobbyHp = b.hp;                       // put back when the bus opens
    b.yaw = Math.atan2(player.pos.x - b.pos.x, player.pos.z - b.pos.z);
    if (b.rig) {
      b.rig.group.position.copy(b.pos);
      b.rig.group.rotation.y = b.yaw;
      b.rig.group.visible = true;
    }
  }
  camRig.ready = false;
  toast('PRE-GAME LOBBY', 'WAITING FOR THE LOBBY TO FILL');
  sfx('unlock');
}

/* The bus picks a line at random: it enters from one edge of the island, is
   offset a little either way so the crossing differs every match, and leaves
   out of the far side. Bots ride it too and peel off at their own point. */
function startBus() {
  const ang = Math.random() * TAU;
  const off = rand(-110, 110);
  const nx = -Math.sin(ang), nz = Math.cos(ang);
  const R = 360;
  const sx = -Math.cos(ang) * R + nx * off;
  const sz = -Math.sin(ang) * R + nz * off;
  const ex = Math.cos(ang) * R + nx * off;
  const ez = Math.sin(ang) * R + nz * off;

  const g = buildBus();
  dynGroup.add(g);
  g.position.set(sx, BUS_ALT, sz);
  const dir = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang));
  g.rotation.set(0, Math.atan2(dir.x, dir.z), 0, 'YXZ');

  bus = {
    group: g,
    dir,
    start: new THREE.Vector3(sx, BUS_ALT, sz),
    speed: BUS_SPEED,
    len: Math.hypot(ex - sx, ez - sz),
    travelled: 0,
    lockEnd: state.time + BUS_LOCK,
    t: 0,
  };

  state.phase = 'bus';
  player.inBus = true;
  player.dropping = false;
  player.onGround = false;
  player.knocked = false;
  player.vel.set(0, 0, 0);
  player.pos.copy(g.position);
  player.pitch = clamp(player.pitch, -0.7, 0.45);
  aimDown = false;
  buildState.active = false;
  if (player.rig) player.rig.group.visible = false;
  camRig.ready = false;

  // practice in the lobby does not cost you the match's ammo
  const held = currentItem();
  if (held && held.kind === 'weapon') {
    held.mag = WEAPONS[held.type].mag;
    const ammoType = WEAPONS[held.type].ammo;
    player.ammo[ammoType] = Math.max(player.ammo[ammoType] || 0, 90);
    refreshHotbar();
  }

  const ride = bus.len / bus.speed;
  const n = Math.max(1, bots.length);
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (b.boss) continue;                   // bosses stay out on the islands
    // One at a time, laddered down the run: nobody rides next to anybody else,
    // and nobody is seen in the bus — they drop out of the back when it is
    // their turn.
    const slot = (i + 0.5) / n;
    b.releaseAt = state.time + BUS_LOCK + (0.16 + slot * 0.8) * ride + rand(-0.3, 0.3);
    // a lobby's worth of practice shots does not follow them into the match
    if (b.lobbyHp) b.hp = b.lobbyHp;
    b.lobbyHp = 0;
    b.shield = 0;
    b.dropping = true;
    b.vel.set(0, 0, 0);
    b.pos.copy(g.position);
    if (b.rig) b.rig.group.visible = false;
  }

  sfx('engine');
  toast('BATTLE BUS', 'SPACE TO JUMP · EVERYONE OFF AT THE END OF THE LINE');
}

function leaveBus(auto) {
  if (!bus || !player.inBus) return;
  const p = bus.group.position;
  player.inBus = false;
  player.pos.set(p.x, p.y - 0.6, p.z);
  player.dropping = true;
  player.onGround = false;
  player.vel.set(bus.dir.x * 8, -4, bus.dir.z * 8);
  if (player.rig) {
    player.rig.group.visible = true;
    player.rig.group.position.copy(player.pos);
  }
  camRig.ready = false;
  aimDown = false;
  input.jump = false;
  state.phase = 'drop';
  toast(auto ? 'END OF THE LINE · EVERYONE OFF' : 'JUMPED', 'sub');
  sfx('land');
}

/* A bot's turn comes: it drops out of the back of the bus already falling.
   Riders are not drawn while they wait, so the bus never shows a crowd. */
function dropBotFromBus(b) {
  if (!bus) {
    b.releaseAt = undefined;
    b.dropping = true;
    if (b.rig) b.rig.group.visible = true;
    return;
  }
  const p = bus.group.position;
  const d = bus.dir;
  b.pos.set(p.x - d.x * 5.6, p.y - 1.4, p.z - d.z * 5.6);
  b.vel.set(d.x * 6, -2, d.z * 6);
  b.dropping = true;
  b.releaseAt = undefined;
  if (b.rig) {
    b.rig.group.visible = true;
    b.rig.group.position.copy(b.pos);
  }
}

function endBus() {
  if (!bus) return;
  // anyone whose stop never came falls out where the bus ended up
  for (let i = 0; i < bots.length; i++) {
    if (bots[i].releaseAt !== undefined) dropBotFromBus(bots[i]);
  }
  if (bus.group.parent) bus.group.parent.remove(bus.group);
  disposeTree(bus.group);
  bus = null;
  for (let i = 0; i < bots.length; i++) bots[i].releaseAt = undefined;
}

function updateBus(dt) {
  if (!bus) return;
  bus.t += dt;
  bus.travelled = Math.min(bus.len, bus.travelled + bus.speed * dt);
  const p = bus.group.position;
  p.copy(bus.start).addScaledVector(bus.dir, bus.travelled);
  p.y = bus.start.y + Math.sin(bus.t * 0.8) * 1.2;
  bus.group.rotation.z = Math.sin(bus.t * 0.5) * 0.02;

  if (player.inBus) {
    player.pos.set(p.x, p.y - 0.4, p.z);
    player.vel.set(0, 0, 0);
  }
  // the riders are not drawn: each one is dropped out of the back when their
  // turn comes, one at a time down the length of the run
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (b.releaseAt === undefined) continue;
    if (state.time < b.releaseAt) {
      if (b.rig) b.rig.group.visible = false;
      continue;
    }
    dropBotFromBus(b);
  }

  if (player.inBus) {
    if (state.time >= bus.lockEnd && input.jump) leaveBus(false);
    else if (bus.travelled >= bus.len) leaveBus(true);
  }
  if (bus && bus.travelled >= bus.len && !player.inBus) endBus();
}

function updateBusCamera(dt) {
  if (!bus) return;
  const yaw = player.yaw;
  const pitch = clamp(player.pitch, -0.9, 0.45);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const look = new THREE.Vector3(Math.sin(yaw) * cp, sp, Math.cos(yaw) * cp);
  const p = bus.group.position;
  const want = new THREE.Vector3(p.x, p.y + 3.2, p.z).addScaledVector(look, -16);
  if (!camRig.ready) { camRig.pos.copy(want); camRig.ready = true; }
  else camRig.pos.lerp(want, 1 - Math.exp(-10 * dt));
  camera.position.copy(camRig.pos);
  camera.lookAt(p.x + look.x * 40, p.y + 3.2 + look.y * 40, p.z + look.z * 40);
  camFov = lerp(camFov, 80, 1 - Math.exp(-5 * dt));
  if (Math.abs(camera.fov - camFov) > 0.01) {
    camera.fov = camFov;
    camera.updateProjectionMatrix();
  }
  scopeAmount = 0;
}

function clearGroup(g) {
  while (g.children.length) {
    const c = g.children.pop();
    disposeTree(c);
  }
}

function clearWorld() {
  clearGroup(propsGroup);
  clearGroup(buildGroup);
  clearGroup(dynGroup);
  clearGroup(fxGroup);
  colliders.length = 0;
  ramps.length = 0;
  chests.length = 0;
  builds.length = 0;
  grid.clear();
  fx.length = 0;
  corpses.length = 0;
  renderNodes.length = 0;
  bubbles.length = 0;
  mists.length = 0;
  rebootVans.length = 0;
  extractSites.length = 0;
  vehicles.length = 0;
  player.driving = null;
  player.inBus = false;
  endBus();
  state.stageEnd = 0;
  endAnomaly();
  clearLoot();
  clearDamageNumbers();
}

/* =========================================================================
   MINIMAP BASE IMAGE
   ========================================================================= */
let mapBaseCanvas = null;
function buildMinimapBase() {
  const size = 192;
  const cv = document.createElement('canvas');
  cv.width = size; cv.height = size;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const x = (px / size - 0.5) * WORLD_SIZE * 0.82;
      const z = (py / size - 0.5) * WORLD_SIZE * 0.82;
      const h = terrainHeight(x, z);
      let r, g, b;
      if (h < 0.4) { r = 16; g = 62; b = 74; }
      else if (h < 2.2) { r = 78; g = 110; b = 104; }
      else {
        const t = clamp((h - 2) / 40, 0, 1);
        r = 34 + t * 96; g = 82 + t * 106; b = 76 + t * 104;
      }
      const i = (py * size + px) * 4;
      img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  mapBaseCanvas = cv;
}
buildMinimapBase();

/* =========================================================================
   ITEMS / RARITY / WEAPONS
   ========================================================================= */
const RARITY = [
  { name: 'Common', color: '#a8b2bd', mult: 1.00 },
  { name: 'Uncommon', color: '#5ad63a', mult: 1.05 },
  { name: 'Rare', color: '#3fa9f5', mult: 1.10 },
  { name: 'Epic', color: '#b45cf0', mult: 1.17 },
  { name: 'Legendary', color: '#f2a72b', mult: 1.25 },
  { name: 'Ascendant', color: '#e879f9', mult: 1.30 },
  { name: 'Mythic', color: '#ffd23f', mult: 1.36 },
  { name: 'Exotic', color: '#3ff5ff', mult: 1.24 },
];
const R_LEGENDARY = 4;
const R_ASCENDANT = 5;
const R_MYTHIC = 6;
const R_EXOTIC = 7;

/* Season 7 vaulted the old arsenal. This table is kept only as data history —
   every id in it is deleted at boot, and the live table is built below. */
const VAULTED_WEAPONS = {
  pistol: { name: 'Pistol', ammo: 'light', dmg: 25, rpm: 380, mag: 16, reload: 1.6, spread: 0.016, ads: 0.006, pellets: 1, hs: 1.9, range: 160, auto: true, sfx: 'pistol' },
  smg: { name: 'SMG', ammo: 'light', dmg: 19, rpm: 750, mag: 30, reload: 2.0, spread: 0.015, ads: 0.008, pellets: 1, hs: 1.5, range: 155, auto: true, sfx: 'smg' },
  drum: { name: 'Drum Gun', ammo: 'light', dmg: 19, rpm: 780, mag: 50, reload: 3.4, spread: 0.020, ads: 0.013, pellets: 1, hs: 1.4, range: 145, auto: true, sfx: 'smg' },
  tacsmg: { name: 'Tactical SMG', ammo: 'light', dmg: 17, rpm: 800, mag: 30, reload: 1.9, spread: 0.013, ads: 0.007, pellets: 1, hs: 1.6, range: 155, auto: true, sfx: 'smg' },
  silenced: { name: 'Suppressed Pistol', ammo: 'light', dmg: 24, rpm: 400, mag: 16, reload: 1.5, spread: 0.012, ads: 0.006, pellets: 1, hs: 2.1, range: 175, auto: true, sfx: 'pistol' },
  lmg: { name: 'Light Machine Gun', ammo: 'medium', dmg: 28, rpm: 470, mag: 60, reload: 3.4, spread: 0.024, ads: 0.013, pellets: 1, hs: 1.6, range: 210, auto: true, sfx: 'ar' },
  lever: { name: 'Lever Action Rifle', ammo: 'medium', dmg: 88, rpm: 60, mag: 6, reload: 3.0, spread: 0.015, ads: 0.0001, pellets: 1, hs: 2.2, range: 340, auto: false, sfx: 'sniper', scoped: true, zoom: '3X', scopedFov: 36, scope: 'marksman', bulletSpeed: 380 },
  tacshot: { name: 'Tactical Shotgun', ammo: 'shells', dmg: 14, rpm: 120, mag: 6, reload: 2.8, spread: 0.038, ads: 0.026, pellets: 8, hs: 1.75, range: 80, auto: false, sfx: 'shotgun' },
  minigun: { name: 'Minigun', ammo: 'light', dmg: 17, rpm: 1000, mag: 80, reload: 4.0, spread: 0.038, ads: 0.026, pellets: 1, hs: 1.4, range: 150, auto: true, sfx: 'smg' },
  shotgun: { name: 'Pump Shotgun', ammo: 'shells', dmg: 15, rpm: 80, mag: 5, reload: 3.1, spread: 0.044, ads: 0.030, pellets: 12, hs: 1.75, range: 90, auto: false, sfx: 'shotgun' },
  doublebarrel: { name: 'Double Barrel', ammo: 'shells', dmg: 15, rpm: 150, mag: 2, reload: 2.6, spread: 0.050, ads: 0.036, pellets: 10, hs: 1.7, range: 64, auto: false, sfx: 'shotgun' },
  combat: { name: 'Combat Shotgun', ammo: 'shells', dmg: 13, rpm: 170, mag: 8, reload: 2.9, spread: 0.050, ads: 0.032, pellets: 10, hs: 1.7, range: 80, auto: true, sfx: 'shotgun' },
  ar: { name: 'Assault Rifle', ammo: 'medium', dmg: 31, rpm: 360, mag: 30, reload: 2.4, spread: 0.042, ads: 0.015, pellets: 1, hs: 1.6, range: 240, auto: true, sfx: 'ar' },
  heavyar: { name: 'Heavy Assault Rifle', ammo: 'medium', dmg: 38, rpm: 260, mag: 25, reload: 2.9, spread: 0.050, ads: 0.018, pellets: 1, hs: 1.7, range: 270, auto: true, sfx: 'ar' },
  burst: { name: 'Burst Rifle', ammo: 'medium', dmg: 30, rpm: 200, mag: 27, reload: 2.6, spread: 0.026, ads: 0.012, pellets: 1, burst: 3, hs: 1.75, range: 250, auto: false, sfx: 'ar' },
  holo: { name: 'Holo Rifle', ammo: 'medium', dmg: 33, rpm: 320, mag: 24, reload: 2.5, spread: 0.034, ads: 0.0001, pellets: 1, hs: 1.75, range: 250, auto: true, sfx: 'ar', scoped: true, zoom: '2X', scopedFov: 42, scope: 'reddot', bulletSpeed: 620 },
  hunting: { name: 'Hunting Rifle', ammo: 'medium', dmg: 78, rpm: 55, mag: 5, reload: 2.9, spread: 0.020, ads: 0.0001, pellets: 1, hs: 2.1, range: 340, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman', bulletSpeed: 420 },
  sniper: { name: 'Bolt Sniper', ammo: 'heavy', dmg: 105, rpm: 40, mag: 1, reload: 2.8, spread: 0.052, ads: 0.0001, pellets: 1, hs: 2.5, range: 400, auto: false, sfx: 'sniper', scoped: true, zoom: '8X', scopedFov: 22, scope: 'sniper', bulletSpeed: 470 },
  thermal: { name: 'Thermal Sniper', ammo: 'heavy', dmg: 118, rpm: 34, mag: 1, reload: 3.2, spread: 0.045, ads: 0.0001, pellets: 1, hs: 2.6, range: 430, auto: false, sfx: 'sniper', scoped: true, zoom: '8X', scopedFov: 20, scope: 'sniper', bulletSpeed: 490 },
  // Mythic — stronger versions of guns already in the pool.
  mythic_ar: { name: 'Assault Rifle', ammo: 'medium', dmg: 46, rpm: 400, mag: 35, reload: 2.0, spread: 0.030, ads: 0.010, pellets: 1, hs: 1.8, range: 280, auto: true, sfx: 'ar' },
  mythic_shotgun: { name: 'Pump Shotgun', ammo: 'shells', dmg: 20, rpm: 95, mag: 6, reload: 2.5, spread: 0.040, ads: 0.028, pellets: 12, hs: 1.9, range: 100, auto: false, sfx: 'shotgun' },
  mythic_smg: { name: 'SMG', ammo: 'light', dmg: 24, rpm: 820, mag: 36, reload: 1.8, spread: 0.016, ads: 0.008, pellets: 1, hs: 1.6, range: 160, auto: true, sfx: 'smg' },
  mythic_tacsmg: { name: 'Tactical SMG', ammo: 'light', dmg: 21, rpm: 860, mag: 36, reload: 1.7, spread: 0.014, ads: 0.007, pellets: 1, hs: 1.7, range: 160, auto: true, sfx: 'smg' },
  mythic_sniper: { name: 'Bolt Sniper', ammo: 'heavy', dmg: 145, rpm: 46, mag: 1, reload: 2.4, spread: 0.040, ads: 0.0001, pellets: 1, hs: 2.8, range: 460, auto: false, sfx: 'sniper', scoped: true, zoom: '8X', scopedFov: 21, scope: 'sniper', bulletSpeed: 500 },
  mythic_pistol: { name: 'Pistol', ammo: 'light', dmg: 34, rpm: 420, mag: 20, reload: 1.3, spread: 0.012, ads: 0.005, pellets: 1, hs: 2.0, range: 180, auto: true, sfx: 'pistol' },
  mythic_doublebarrel: { name: 'Double Barrel', ammo: 'shells', dmg: 19, rpm: 170, mag: 3, reload: 2.2, spread: 0.046, ads: 0.034, pellets: 12, hs: 1.8, range: 70, auto: false, sfx: 'shotgun' },
  mythic_heavyar: { name: 'Heavy Assault Rifle', ammo: 'medium', dmg: 46, rpm: 280, mag: 30, reload: 2.6, spread: 0.042, ads: 0.014, pellets: 1, hs: 1.8, range: 300, auto: true, sfx: 'ar' },
  mythic_lmg: { name: 'Light Machine Gun', ammo: 'medium', dmg: 34, rpm: 500, mag: 70, reload: 3.0, spread: 0.021, ads: 0.011, pellets: 1, hs: 1.7, range: 230, auto: true, sfx: 'ar' },
  mythic_lever: { name: 'Lever Action Rifle', ammo: 'medium', dmg: 104, rpm: 66, mag: 7, reload: 2.7, spread: 0.012, ads: 0.0001, pellets: 1, hs: 2.3, range: 360, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 34, scope: 'marksman', bulletSpeed: 400 },
  mythic_hunting: { name: 'Hunting Rifle', ammo: 'medium', dmg: 96, rpm: 60, mag: 6, reload: 2.5, spread: 0.016, ads: 0.0001, pellets: 1, hs: 2.3, range: 370, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman', bulletSpeed: 450 },
  // Exotic — ordinary guns with a twist.
  exotic_holo: { name: 'Leeching Holo Rifle', ammo: 'medium', dmg: 33, rpm: 330, mag: 26, reload: 2.2, spread: 0.032, ads: 0.0001, pellets: 1, hs: 1.75, range: 260, auto: true, sfx: 'ar', scoped: true, zoom: '2X', scopedFov: 42, scope: 'reddot', onHit: 'siphon', siphon: 6, bulletSpeed: 620 },
  exotic_tacshot: { name: 'Shoving Tactical Shotgun', ammo: 'shells', dmg: 14, rpm: 130, mag: 7, reload: 2.7, spread: 0.036, ads: 0.026, pellets: 10, hs: 1.75, range: 80, auto: false, sfx: 'shotgun', onHit: 'knock', knockForce: 16 },
  exotic_hunting: { name: 'Explosive Hunting Rifle', ammo: 'medium', dmg: 70, rpm: 60, mag: 5, reload: 2.7, spread: 0.020, ads: 0.0001, pellets: 1, hs: 2.0, range: 340, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman', onHit: 'explode', blastR: 3.4, blastDmg: 38, bulletSpeed: 420 },
  exotic_pistol: { name: 'Endless Pistol', ammo: 'light', dmg: 24, rpm: 320, mag: 18, reload: 1.2, spread: 0.014, ads: 0.006, pellets: 1, burst: 2, hs: 2.0, range: 170, auto: true, sfx: 'pistol', noAmmo: true },
  exotic_burst: { name: 'Ricochet Burst Rifle', ammo: 'medium', dmg: 28, rpm: 210, mag: 27, reload: 2.4, spread: 0.024, ads: 0.010, pellets: 1, burst: 3, hs: 1.8, range: 260, auto: false, sfx: 'ar', ricochet: true, ricochetR: 4.2, ricochetMul: 0.25 },
  exotic_minigun: { name: 'Shredding Minigun', ammo: 'light', dmg: 17, rpm: 1050, mag: 90, reload: 3.8, spread: 0.036, ads: 0.024, pellets: 1, hs: 1.5, range: 160, auto: true, sfx: 'smg', onHit: 'knock', knockForce: 4 },
  exotic_sniper: { name: 'Freezing Bolt Sniper', ammo: 'heavy', dmg: 100, rpm: 42, mag: 1, reload: 2.8, spread: 0.050, ads: 0.0001, pellets: 1, hs: 2.5, range: 400, auto: false, sfx: 'sniper', scoped: true, zoom: '8X', scopedFov: 22, scope: 'sniper', onHit: 'freeze', freezeTime: 2.6, bulletSpeed: 470 },
  exotic_chain: { name: 'Chaining Holo Rifle', ammo: 'medium', dmg: 30, rpm: 330, mag: 26, reload: 2.3, spread: 0.032, ads: 0.0001, pellets: 1, hs: 1.7, range: 250, auto: true, sfx: 'ar', scoped: true, zoom: '2X', scopedFov: 42, scope: 'reddot', onHit: 'chain', chainR: 9, chainMul: 0.5, bulletSpeed: 620 },
  exotic_siphonhunt: { name: 'Siphoning Hunting Rifle', ammo: 'medium', dmg: 70, rpm: 55, mag: 5, reload: 2.7, spread: 0.020, ads: 0.0001, pellets: 1, hs: 2.2, range: 340, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman', onHit: 'siphon', siphon: 12, bulletSpeed: 420 },
  exotic_lever: { name: 'Ricochet Lever Rifle', ammo: 'medium', dmg: 92, rpm: 66, mag: 6, reload: 2.8, spread: 0.011, ads: 0.0001, pellets: 1, hs: 2.3, range: 360, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 32, scope: 'marksman', ricochet: true, ricochetR: 4.6, ricochetMul: 0.25, bulletSpeed: 400 },
  // Futuristic — energy, coil and rail hardware.
  pulse: { name: 'Pulse Carbine', ammo: 'medium', dmg: 23, rpm: 620, mag: 30, reload: 2.1, spread: 0.026, ads: 0.012, pellets: 1, hs: 1.7, range: 230, auto: true, sfx: 'ar' },
  ion: { name: 'Ion Repeater', ammo: 'light', dmg: 15, rpm: 900, mag: 40, reload: 1.8, spread: 0.018, ads: 0.010, pellets: 1, hs: 1.6, range: 165, auto: true, sfx: 'smg' },
  tesla: { name: 'Tesla Arc', ammo: 'medium', dmg: 22, rpm: 300, mag: 24, reload: 2.3, spread: 0.030, ads: 0.014, pellets: 1, hs: 1.7, range: 190, auto: true, sfx: 'ar', onHit: 'chain', chainR: 8, chainMul: 0.45 },
  nova: { name: 'Nova Burster', ammo: 'medium', dmg: 26, rpm: 180, mag: 21, reload: 2.4, spread: 0.028, ads: 0.012, pellets: 1, burst: 3, hs: 1.8, range: 210, auto: false, sfx: 'ar' },
  cryo: { name: 'Cryo Projector', ammo: 'light', dmg: 20, rpm: 260, mag: 20, reload: 2.2, spread: 0.024, ads: 0.012, pellets: 1, hs: 1.6, range: 175, auto: true, sfx: 'smg', onHit: 'freeze', freezeTime: 2.2 },
  gauss: { name: 'Gauss Rifle', ammo: 'medium', dmg: 78, rpm: 70, mag: 8, reload: 2.7, spread: 0.014, ads: 0.0001, pellets: 1, hs: 2.2, range: 360, auto: false, sfx: 'sniper', scoped: true, zoom: '3X', scopedFov: 34, scope: 'marksman', pierce: true, bulletSpeed: 660 },
  rail: { name: 'Rail Lance', ammo: 'heavy', dmg: 95, rpm: 48, mag: 3, reload: 3.0, spread: 0.010, ads: 0.0001, pellets: 1, hs: 2.4, range: 420, auto: false, sfx: 'sniper', scoped: true, zoom: '6X', scopedFov: 28, scope: 'sniper', pierce: true, bulletSpeed: 460 },
  reaper: { name: 'Reaper Sniper', ammo: 'heavy', dmg: 150, rpm: 30, mag: 3, reload: 3.6, spread: 0.030, ads: 0.0001, pellets: 1, hs: 2.6, range: 480, auto: false, sfx: 'sniper', scoped: true, zoom: '8X', scopedFov: 20, scope: 'sniper', pierce: true, bulletSpeed: 430 },
  /* Season 6 — the vault is shut. Every role has an energy or coil answer,
     and the rounds tell you what range a gun is for: snipers lob slowly,
     marksman and scoped rifles get there fast, everything hip-fired is
     still instant. */
  pulsepistol: { name: 'Pulse Sidearm', ammo: 'light', dmg: 26, rpm: 420, mag: 18, reload: 1.4, spread: 0.012, ads: 0.005, pellets: 1, hs: 2.0, range: 175, auto: true, sfx: 'pistol' },
  scatter: { name: 'Shard Scattergun', ammo: 'shells', dmg: 15, rpm: 85, mag: 5, reload: 2.9, spread: 0.042, ads: 0.030, pellets: 11, hs: 1.75, range: 88, auto: false, sfx: 'shotgun' },
  prism: { name: 'Prism Shotgun', ammo: 'shells', dmg: 13, rpm: 165, mag: 8, reload: 2.7, spread: 0.048, ads: 0.032, pellets: 9, hs: 1.7, range: 82, auto: true, sfx: 'tacshot' },
  cycler: { name: 'Cycler LMG', ammo: 'medium', dmg: 26, rpm: 500, mag: 60, reload: 3.2, spread: 0.022, ads: 0.012, pellets: 1, hs: 1.55, range: 215, auto: true, sfx: 'lmg' },
  beam: { name: 'Helix Beam Rifle', ammo: 'medium', dmg: 30, rpm: 330, mag: 24, reload: 2.4, spread: 0.028, ads: 0.0001, pellets: 1, hs: 1.75, range: 280, auto: true, sfx: 'ar', scoped: true, zoom: '2X', scopedFov: 42, scope: 'reddot', bulletSpeed: 700 },
  specter: { name: 'Specter Marksman', ammo: 'medium', dmg: 60, rpm: 100, mag: 8, reload: 2.6, spread: 0.026, ads: 0.0001, pellets: 1, hs: 2.1, range: 340, auto: false, sfx: 'hunting', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman', bulletSpeed: 680 },
  mythic_pulse: { name: 'Pulse Carbine', ammo: 'medium', dmg: 32, rpm: 700, mag: 36, reload: 1.9, spread: 0.021, ads: 0.010, pellets: 1, hs: 1.8, range: 250, auto: true, sfx: 'ar' },
  mythic_rail: { name: 'Rail Lance', ammo: 'heavy', dmg: 130, rpm: 52, mag: 4, reload: 2.6, spread: 0.008, ads: 0.0001, pellets: 1, hs: 2.5, range: 460, auto: false, sfx: 'sniper', scoped: true, zoom: '6X', scopedFov: 27, scope: 'sniper', pierce: true, bulletSpeed: 480 },
  mythic_tesla: { name: 'Tesla Arc', ammo: 'medium', dmg: 30, rpm: 340, mag: 30, reload: 2.0, spread: 0.024, ads: 0.012, pellets: 1, hs: 1.8, range: 210, auto: true, sfx: 'ar', onHit: 'chain', chainR: 10, chainMul: 0.55 },
  mythic_pulsepistol: { name: 'Pulse Sidearm', ammo: 'light', dmg: 34, rpm: 460, mag: 22, reload: 1.2, spread: 0.010, ads: 0.004, pellets: 1, hs: 2.1, range: 190, auto: true, sfx: 'pistol' },
  mythic_scatter: { name: 'Shard Scattergun', ammo: 'shells', dmg: 19, rpm: 105, mag: 6, reload: 2.5, spread: 0.040, ads: 0.028, pellets: 13, hs: 1.9, range: 96, auto: false, sfx: 'shotgun' },
  mythic_cycler: { name: 'Cycler LMG', ammo: 'medium', dmg: 32, rpm: 540, mag: 70, reload: 2.9, spread: 0.019, ads: 0.010, pellets: 1, hs: 1.7, range: 230, auto: true, sfx: 'lmg' },
  mythic_beam: { name: 'Helix Beam Rifle', ammo: 'medium', dmg: 38, rpm: 360, mag: 28, reload: 2.1, spread: 0.024, ads: 0.0001, pellets: 1, hs: 1.8, range: 300, auto: true, sfx: 'ar', scoped: true, zoom: '2X', scopedFov: 40, scope: 'reddot', bulletSpeed: 740 },
  mythic_gauss: { name: 'Gauss Rifle', ammo: 'medium', dmg: 96, rpm: 78, mag: 10, reload: 2.4, spread: 0.011, ads: 0.0001, pellets: 1, hs: 2.3, range: 390, auto: false, sfx: 'sniper', scoped: true, zoom: '3X', scopedFov: 32, scope: 'marksman', pierce: true, bulletSpeed: 700 },
  mythic_specter: { name: 'Specter Marksman', ammo: 'medium', dmg: 78, rpm: 108, mag: 10, reload: 2.3, spread: 0.022, ads: 0.0001, pellets: 1, hs: 2.2, range: 370, auto: false, sfx: 'hunting', scoped: true, zoom: '4X', scopedFov: 28, scope: 'marksman', bulletSpeed: 720 },
  exotic_nova: { name: 'Detonating Nova Burster', ammo: 'medium', dmg: 30, rpm: 190, mag: 24, reload: 2.2, spread: 0.026, ads: 0.012, pellets: 1, burst: 3, hs: 1.8, range: 220, auto: false, sfx: 'ar', onHit: 'explode', blastR: 2.6, blastDmg: 22 },
  exotic_cryo: { name: 'Deep Freeze Projector', ammo: 'light', dmg: 24, rpm: 280, mag: 24, reload: 2.0, spread: 0.020, ads: 0.010, pellets: 1, hs: 1.7, range: 185, auto: true, sfx: 'smg', onHit: 'freeze', freezeTime: 3.0 },
  exotic_ion: { name: 'Siphoning Ion Repeater', ammo: 'light', dmg: 18, rpm: 1000, mag: 50, reload: 1.6, spread: 0.016, ads: 0.009, pellets: 1, hs: 1.7, range: 175, auto: true, sfx: 'smg', onHit: 'siphon', siphon: 4 },
  exotic_scatter: { name: 'Shoving Shard Scattergun', ammo: 'shells', dmg: 15, rpm: 95, mag: 6, reload: 2.6, spread: 0.040, ads: 0.028, pellets: 11, hs: 1.8, range: 90, auto: false, sfx: 'shotgun', onHit: 'knock', knockForce: 11 },
  exotic_prism: { name: 'Detonating Prism Shotgun', ammo: 'shells', dmg: 13, rpm: 175, mag: 9, reload: 2.4, spread: 0.044, ads: 0.030, pellets: 9, hs: 1.75, range: 84, auto: true, sfx: 'tacshot', onHit: 'explode', blastR: 1.8, blastDmg: 11 },
  exotic_cycler: { name: 'Ricochet Cycler LMG', ammo: 'medium', dmg: 30, rpm: 520, mag: 64, reload: 3.0, spread: 0.020, ads: 0.011, pellets: 1, hs: 1.6, range: 225, auto: true, sfx: 'lmg', ricochet: true, ricochetR: 4.2, ricochetMul: 0.25 },
  exotic_beam: { name: 'Siphoning Helix Rifle', ammo: 'medium', dmg: 32, rpm: 340, mag: 26, reload: 2.2, spread: 0.026, ads: 0.0001, pellets: 1, hs: 1.8, range: 290, auto: true, sfx: 'ar', scoped: true, zoom: '2X', scopedFov: 42, scope: 'reddot', onHit: 'siphon', siphon: 5, bulletSpeed: 720 },
  exotic_specter: { name: 'Explosive Specter Marksman', ammo: 'medium', dmg: 62, rpm: 100, mag: 8, reload: 2.6, spread: 0.024, ads: 0.0001, pellets: 1, hs: 2.1, range: 340, auto: false, sfx: 'hunting', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman', onHit: 'explode', blastR: 2.4, blastDmg: 26, bulletSpeed: 700 },
  /* Held back for power hours: not in any pool, so it can only be switched on
     from weapons.json with "disabled": false. */
  exotic_zero: { name: 'Zero Hour', ammo: 'medium', dmg: 52, rpm: 400, mag: 40, reload: 1.2, spread: 0.008, ads: 0.003, pellets: 1, hs: 3.0, range: 460, auto: true, sfx: 'ar', scoped: true, zoom: '2X', scopedFov: 44, scope: 'reddot', bulletSpeed: 950, onHit: 'annihilate', blastR: 8, blastDmg: 110, freezeTime: 2.6, knockForce: 26, siphon: 12, pierce: true, ricochet: true, ricochetR: 7, ricochetMul: 0.5 },
};

/* =========================================================================
   SEASON 9 ARSENAL — the drowned coast's own hardware. Everything here fires
   from water: pressure lances, salt charges, reef scatterguns and the long
   rifles that read a target across open sea. The black-powder set is vaulted.
   ========================================================================= */
const WEAPONS = {
  // sidearms
  tidepistol: { name: 'Tide Pistol', ammo: 'light', dmg: 34, rpm: 300, mag: 14, reload: 1.6, spread: 0.016, ads: 0.006, pellets: 1, hs: 2.0, range: 170, auto: false, sfx: 'pistol' },
  whirlpool: { name: 'Whirlpool Revolver', ammo: 'light', dmg: 62, rpm: 110, mag: 6, reload: 2.4, spread: 0.016, ads: 0.0001, pellets: 1, hs: 1.9, range: 220, auto: true, sfx: 'pistol', scoped: true, zoom: '2X', scopedFov: 40, scope: 'reddot' },
  // close range
  riptide: { name: 'Riptide SMG', ammo: 'light', dmg: 17, rpm: 720, mag: 30, reload: 1.9, spread: 0.058, ads: 0.030, pellets: 1, hs: 1.5, range: 120, auto: true, sfx: 'smg' },
  driftwood: { name: 'Driftwood Double', ammo: 'shells', dmg: 12, rpm: 150, mag: 2, reload: 2.4, spread: 0.070, ads: 0.055, pellets: 8, hs: 1.7, range: 48, auto: false, sfx: 'doublebarrel' },
  saltburst: { name: 'Saltburst Pump', ammo: 'shells', dmg: 13, rpm: 80, mag: 5, reload: 2.9, spread: 0.062, ads: 0.048, pellets: 10, hs: 1.75, range: 62, auto: false, sfx: 'shotgun' },
  coralgun: { name: 'Coral Scatter', ammo: 'shells', dmg: 18, rpm: 170, mag: 12, reload: 2.6, spread: 0.045, ads: 0.030, pellets: 9, hs: 1.7, range: 84, auto: true, sfx: 'tacshot' },
  // mid range
  saltwind: { name: 'Saltwind Flak', ammo: 'medium', dmg: 21, rpm: 150, mag: 10, reload: 2.8, spread: 0.064, ads: 0.044, pellets: 10, hs: 1.55, range: 108, auto: true, sfx: 'tacshot' },
  undertow: { name: 'Undertow Rifle', ammo: 'medium', dmg: 31, rpm: 360, mag: 30, reload: 2.3, spread: 0.046, ads: 0.016, pellets: 1, hs: 1.6, range: 240, auto: true, sfx: 'ar' },
  brine: { name: 'Brine Repeater', ammo: 'medium', dmg: 38, rpm: 450, mag: 60, reload: 3.3, spread: 0.028, ads: 0.014, pellets: 1, hs: 1.7, range: 225, auto: true, sfx: 'lmg' },
  tideshot: { name: 'Tideshot', ammo: 'medium', dmg: 58, rpm: 165, mag: 12, reload: 2.5, spread: 0.026, ads: 0.011, pellets: 1, hs: 1.8, range: 275, auto: false, sfx: 'lever', ricochet: true, ricochetR: 5, ricochetMul: 0.4 },
  geyser: { name: 'Geyser Launcher', ammo: 'medium', dmg: 80, rpm: 55, mag: 4, reload: 3.0, spread: 0.030, ads: 0.014, pellets: 1, hs: 1.5, range: 255, auto: false, sfx: 'ar', onHit: 'explode', blastR: 4.2, blastDmg: 58, bulletSpeed: 260 },
  // long range
  floodlance: { name: 'Flood Lance', ammo: 'medium', dmg: 105, rpm: 62, mag: 5, reload: 2.6, spread: 0.016, ads: 0.0001, pellets: 1, hs: 2.0, range: 320, auto: false, sfx: 'hunting', pierce: true, bulletSpeed: 340 },
  squall: { name: 'Squall Marksman', ammo: 'medium', dmg: 46, rpm: 150, mag: 12, reload: 3.0, spread: 0.030, ads: 0.0001, pellets: 1, hs: 2.0, range: 380, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman', bulletSpeed: 520 },
  deepwater: { name: 'Deepwater Rifle', ammo: 'heavy', dmg: 135, rpm: 48, mag: 3, reload: 2.6, spread: 0.030, ads: 0.0001, pellets: 1, hs: 2.6, range: 440, auto: false, sfx: 'sniper', scoped: true, zoom: '6X', scopedFov: 26, scope: 'sniper', bulletSpeed: 560 },
  // Mythic — pressure-forged versions of the coast's own guns.
  mythic_tidepistol: { name: 'Tide Pistol', ammo: 'light', dmg: 46, rpm: 320, mag: 16, reload: 1.2, spread: 0.013, ads: 0.005, pellets: 1, hs: 2.2, range: 190, auto: false, sfx: 'pistol' },
  mythic_saltburst: { name: 'Saltburst Pump', ammo: 'shells', dmg: 16, rpm: 86, mag: 8, reload: 2.2, spread: 0.058, ads: 0.044, pellets: 12, hs: 1.8, range: 70, auto: false, sfx: 'shotgun' },
  mythic_brine: { name: 'Brine Repeater', ammo: 'medium', dmg: 46, rpm: 480, mag: 70, reload: 3.1, spread: 0.024, ads: 0.012, pellets: 1, hs: 1.75, range: 245, auto: true, sfx: 'lmg' },
  mythic_deepwater: { name: 'Deepwater Rifle', ammo: 'heavy', dmg: 180, rpm: 52, mag: 4, reload: 2.3, spread: 0.026, ads: 0.0001, pellets: 1, hs: 2.7, range: 470, auto: false, sfx: 'sniper', scoped: true, zoom: '6X', scopedFov: 24, scope: 'sniper', bulletSpeed: 580 },
  // Exotic — the current's own tricks, mostly.
  exotic_undertow: { name: 'Siphoning Undertow', ammo: 'medium', dmg: 33, rpm: 380, mag: 32, reload: 2.1, spread: 0.042, ads: 0.014, pellets: 1, hs: 1.7, range: 250, auto: true, sfx: 'ar', onHit: 'siphon', siphon: 9 },
  exotic_coralgun: { name: 'Chaining Coral', ammo: 'shells', dmg: 23, rpm: 165, mag: 12, reload: 2.6, spread: 0.060, ads: 0.041, pellets: 12, hs: 1.6, range: 116, auto: true, sfx: 'tacshot', onHit: 'chain', chainR: 8, chainMul: 0.5 },
  exotic_geyser: { name: 'Overflowing Geyser', ammo: 'medium', dmg: 86, rpm: 60, mag: 5, reload: 2.9, spread: 0.028, ads: 0.014, pellets: 1, hs: 1.6, range: 265, auto: false, sfx: 'ar', onHit: 'explode', blastR: 5.0, blastDmg: 72, bulletSpeed: 280 },
  exotic_squall: { name: 'Freezing Squall', ammo: 'medium', dmg: 48, rpm: 155, mag: 12, reload: 2.8, spread: 0.028, ads: 0.0001, pellets: 1, hs: 2.1, range: 390, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 28, scope: 'marksman', onHit: 'freeze', freezeTime: 2.8, bulletSpeed: 520 },
  /* OG ARSENAL — the original thirteen, exactly as the first build shipped them.
     Only the OG mode loots them (unless a power hour releases one). */
  pistol: { name: 'Pistol', ammo: 'light', dmg: 25, rpm: 380, mag: 16, reload: 1.6, spread: 0.016, ads: 0.006, pellets: 1, hs: 1.9, range: 160, auto: true, sfx: 'pistol' },
  ar: { name: 'Assault Rifle', ammo: 'medium', dmg: 31, rpm: 360, mag: 30, reload: 2.4, spread: 0.046, ads: 0.016, pellets: 1, hs: 1.6, range: 240, auto: true, sfx: 'ar' },
  scopedar: { name: 'Scoped Assault Rifle', ammo: 'medium', dmg: 29, rpm: 300, mag: 20, reload: 2.6, spread: 0.030, ads: 0.0001, pellets: 1, hs: 1.7, range: 320, auto: true, sfx: 'ar', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman' },
  redeye: { name: 'Red-Eye Rifle', ammo: 'medium', dmg: 34, rpm: 420, mag: 25, reload: 2.5, spread: 0.040, ads: 0.0001, pellets: 1, hs: 1.7, range: 260, auto: true, sfx: 'ar', scoped: true, zoom: '2X', scopedFov: 42, scope: 'reddot' },
  tactical: { name: 'Tactical Scoped Rifle', ammo: 'medium', dmg: 30, rpm: 220, mag: 20, reload: 2.8, spread: 0.026, ads: 0.0001, pellets: 1, hs: 1.8, range: 330, auto: false, sfx: 'ar', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman' },
  marksman: { name: 'Marksman Rifle', ammo: 'medium', dmg: 46, rpm: 150, mag: 12, reload: 3.0, spread: 0.030, ads: 0.0001, pellets: 1, hs: 2.0, range: 380, auto: false, sfx: 'sniper', scoped: true, zoom: '6X', scopedFov: 26, scope: 'marksman' },
  revolver: { name: 'Scoped Revolver', ammo: 'light', dmg: 62, rpm: 110, mag: 6, reload: 2.6, spread: 0.016, ads: 0.0001, pellets: 1, hs: 1.9, range: 220, auto: true, sfx: 'pistol', scoped: true, zoom: '2X', scopedFov: 40, scope: 'reddot' },
  smg: { name: 'SMG', ammo: 'light', dmg: 17, rpm: 750, mag: 30, reload: 2.0, spread: 0.058, ads: 0.030, pellets: 1, hs: 1.5, range: 120, auto: true, sfx: 'smg' },
  shotgun: { name: 'Pump Shotgun', ammo: 'shells', dmg: 13, rpm: 80, mag: 5, reload: 3.1, spread: 0.062, ads: 0.048, pellets: 10, hs: 1.75, range: 62, auto: false, sfx: 'shotgun' },
  sniper: { name: 'Bolt Sniper', ammo: 'heavy', dmg: 105, rpm: 40, mag: 1, reload: 2.8, spread: 0.052, ads: 0.0001, pellets: 1, hs: 2.5, range: 400, auto: false, sfx: 'sniper', scoped: true, zoom: '8X', scopedFov: 22, scope: 'sniper' },
  heavyar: { name: 'Heavy Assault Rifle', ammo: 'medium', dmg: 38, rpm: 260, mag: 25, reload: 2.9, spread: 0.050, ads: 0.018, pellets: 1, hs: 1.7, range: 270, auto: true, sfx: 'ar' },
  doublebarrel: { name: 'Double Barrel', ammo: 'shells', dmg: 12, rpm: 150, mag: 2, reload: 2.6, spread: 0.070, ads: 0.055, pellets: 8, hs: 1.7, range: 48, auto: false, sfx: 'shotgun' },
  railgun: { name: 'Railgun', ammo: 'heavy', dmg: 150, rpm: 22, mag: 1, reload: 3.6, spread: 0.030, ads: 0.0001, pellets: 1, hs: 1.5, range: 520, auto: false, sfx: 'rail', scoped: true, zoom: '8X', scopedFov: 20, scope: 'sniper' },
  /* Rift vault re-issues — the super broken hardware from earlier seasons.
     They belong to no pool, so the only way to hold one is to stabilise a
     rift vault... unless a power hour releases them through weapons.json. */
  mythic_reaper: { name: 'Reaper Sniper', ammo: 'heavy', dmg: 150, rpm: 30, mag: 3, reload: 3.6, spread: 0.030, ads: 0.0001, pellets: 1, hs: 2.6, range: 480, auto: false, sfx: 'sniper', scoped: true, zoom: '8X', scopedFov: 20, scope: 'sniper', pierce: true, bulletSpeed: 430 },
  mythic_heavyar: { name: 'Heavy Assault Rifle', ammo: 'medium', dmg: 46, rpm: 400, mag: 30, reload: 2.2, spread: 0.038, ads: 0.012, pellets: 1, hs: 1.8, range: 300, auto: true, sfx: 'ar' },
  exotic_zero: { name: 'Zero Hour', ammo: 'medium', dmg: 52, rpm: 400, mag: 40, reload: 1.2, spread: 0.008, ads: 0.003, pellets: 1, hs: 3.0, range: 460, auto: true, sfx: 'ar', scoped: true, zoom: '2X', scopedFov: 44, scope: 'reddot', bulletSpeed: 950, onHit: 'annihilate', blastR: 8, blastDmg: 110, freezeTime: 2.6, knockForce: 26, siphon: 12, pierce: true, ricochet: true, ricochetR: 7, ricochetMul: 0.5 },
};

/* No emitters survived the vault: every gun uses cartridges again. */
const MYTHIC_WEAPONS = ['mythic_tidepistol', 'mythic_saltburst', 'mythic_brine', 'mythic_deepwater'];
const EXOTIC_WEAPONS = ['exotic_undertow', 'exotic_coralgun', 'exotic_geyser', 'exotic_squall'];

/* Which blocky gun body each water weapon wears. */
const SPECIAL_BASE = {
  tidepistol: 'pistol',
  whirlpool: 'revolver',
  riptide: 'smg',
  driftwood: 'doublebarrel',
  saltburst: 'shotgun',
  coralgun: 'combat',
  saltwind: 'tacshot',
  undertow: 'ar',
  brine: 'lmg',
  tideshot: 'lever',
  geyser: 'nova',
  floodlance: 'rail',
  squall: 'hunting',
  deepwater: 'sniper',
  /* the vault relics ride the Season 6 bodies they came in on */
  mythic_reaper: 'reaper',
  mythic_heavyar: 'heavyar',
  exotic_zero: 'pulse',
  /* the OG scoped guns reuse the day-one bodies their scopes sat on */
  scopedar: 'ar',
  redeye: 'ar',
  tactical: 'ar',
  marksman: 'sniper',
  railgun: 'rail',
  mythic_tidepistol: 'pistol',
  mythic_saltburst: 'shotgun',
  mythic_brine: 'lmg',
  mythic_deepwater: 'sniper',
  exotic_undertow: 'ar',
  exotic_coralgun: 'combat',
  exotic_geyser: 'nova',
  exotic_squall: 'hunting',
};

/* Anything still sitting in the vaulted table is gone for good. */
for (const id of Object.keys(VAULTED_WEAPONS)) delete VAULTED_WEAPONS[id];

/* Season 9 loot table: sidearms and salt charges up close, repeaters and flak
   through the middle, lances and long rifles for the horizon. */
const WATER_WEAPON_POOL = [
  // sidearms and close range
  'tidepistol', 'tidepistol',
  'whirlpool',
  'riptide', 'riptide', 'riptide',
  'coralgun', 'coralgun',
  'saltburst', 'saltburst', 'saltburst',
  'driftwood', 'driftwood',
  // mid range
  'saltwind', 'saltwind',
  'undertow', 'undertow', 'undertow',
  'brine', 'brine',
  'tideshot', 'tideshot',
  'geyser',
  // long range
  'squall', 'squall',
  'floodlance',
  'deepwater', 'deepwater',
];

const LOOT_WEAPON_POOL = WATER_WEAPON_POOL;

/* Reload and Blitz both run the mixed pool: the whole arsenal blended
   together, plus anything released through weapons.json. */
const CLASSIC_WEAPON_POOL = WATER_WEAPON_POOL.slice();

const BLITZ_WEAPON_POOL = LOOT_WEAPON_POOL.concat(CLASSIC_WEAPON_POOL);

const CLASSIC_MYTHIC_WEAPONS = MYTHIC_WEAPONS.slice();
const CLASSIC_EXOTIC_WEAPONS = EXOTIC_WEAPONS.slice();

/* OG mode: the original thirteen guns from day one. Hitscan, scoped rifles
   weighted up in the loot, and nothing above Legendary rarity. */
const OG_SCOPED = ['scopedar', 'redeye', 'tactical', 'marksman', 'revolver', 'sniper', 'railgun'];
const OG_FLAT = ['pistol', 'ar', 'smg', 'shotgun', 'heavyar', 'doublebarrel'];

/* Remote switches from weapons.json: disable any gun everywhere, add an
   unreleased one to the pools, or change the spawn loadout. */
const WEAPON_FLAGS = {
  disabled: new Set(),
  extra: [],
  starting: [],
};

function weaponAllowed(type) {
  return !!(type && WEAPONS[type] && !WEAPON_FLAGS.disabled.has(type));
}

/* Keep a pool usable: if every entry is switched off, fall back to whatever
   guns are still allowed so loot never becomes a crash. */
function allowedOnly(list) {
  const out = list.filter((t) => weaponAllowed(t));
  if (out.length) return out;
  const any = Object.keys(WEAPONS).filter((t) => weaponAllowed(t) && knownWeaponIds().has(t));
  return any.length ? any : list.slice();
}

function weaponExtras() {
  return WEAPON_FLAGS.extra.filter((t) => weaponAllowed(t));
}

/* Every weapon that belongs to a mode pool or a fixed list. A weapon with
   "disabled": false that is not in here is treated as a new release and is
   added to the loot pools, which is how a power-hour gun is switched on. */
let KNOWN_WEAPON_IDS = null;
function knownWeaponIds() {
  if (KNOWN_WEAPON_IDS) return KNOWN_WEAPON_IDS;
  const set = new Set();
  const add = (arr) => { for (const id of arr) set.add(id); };
  add(LOOT_WEAPON_POOL); add(CLASSIC_WEAPON_POOL);
  add(MYTHIC_WEAPONS); add(EXOTIC_WEAPONS);
  add(CLASSIC_MYTHIC_WEAPONS); add(CLASSIC_EXOTIC_WEAPONS);
  add(VEND_TYPES); add(VEND_TYPES_CLASSIC); add(GUN_ORDER);
  KNOWN_WEAPON_IDS = set;
  return set;
}

function lootPoolForMode() {
  // OG mode loots the original thirteen: scoped rifles weighted up.
  if (isOG()) return allowedOnly(OG_FLAT.concat(OG_SCOPED, OG_SCOPED));
  const t = mapTheme();
  // Reload runs the mixed pool, same as Blitz: the whole arsenal blended
  // together, plus anything released through weapons.json.
  const base = t === 'mix' || t === 'classic' ? BLITZ_WEAPON_POOL : LOOT_WEAPON_POOL;
  const pool = allowedOnly(base);
  for (const id of weaponExtras()) {
    if (id.indexOf('mythic_') === 0 || id.indexOf('exotic_') === 0) continue;
    if (pool.indexOf(id) < 0) pool.push(id);
  }
  return pool;
}
function mythicPoolForMode() {
  if (isOG()) return [];   // Season 1 had no mythics
  const t = mapTheme();
  const base = t === 'classic' ? CLASSIC_MYTHIC_WEAPONS : t === 'mix' ? MYTHIC_WEAPONS.concat(CLASSIC_MYTHIC_WEAPONS) : MYTHIC_WEAPONS;
  const pool = allowedOnly(base);
  for (const id of weaponExtras()) if (id.indexOf('mythic_') === 0 && pool.indexOf(id) < 0) pool.push(id);
  return pool;
}
function exoticPoolForMode() {
  if (isOG()) return [];   // Season 1 had no exotics
  const t = mapTheme();
  const base = t === 'classic' ? CLASSIC_EXOTIC_WEAPONS : t === 'mix' ? EXOTIC_WEAPONS.concat(CLASSIC_EXOTIC_WEAPONS) : EXOTIC_WEAPONS;
  const pool = allowedOnly(base);
  for (const id of weaponExtras()) if (id.indexOf('exotic_') === 0 && pool.indexOf(id) < 0) pool.push(id);
  return pool;
}

const GUN_ICONS = {
  ar: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="4" y="26" width="38" height="7" rx="1"/><rect x="40" y="23" width="20" height="4" rx="1"/><rect x="19" y="33" width="9" height="14" rx="1"/><rect x="7" y="19" width="13" height="7" rx="1"/><rect x="9" y="33" width="8" height="8" rx="1"/></svg>',
  smg: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="10" y="27" width="30" height="8" rx="1"/><rect x="38" y="25" width="14" height="4" rx="1"/><rect x="22" y="34" width="9" height="16" rx="1"/><rect x="8" y="22" width="10" height="6" rx="1"/></svg>',
  shotgun: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="6" y="27" width="46" height="7" rx="1"/><rect x="50" y="27" width="10" height="7" rx="1"/><rect x="20" y="33" width="12" height="6" rx="1"/><rect x="6" y="21" width="16" height="7" rx="1"/><rect x="26" y="36" width="10" height="10" rx="1"/></svg>',
  sniper: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="2" y="30" width="52" height="5" rx="1"/><rect x="52" y="30" width="10" height="5" rx="1"/><rect x="20" y="22" width="18" height="5" rx="1"/><rect x="24" y="26" width="4" height="4"/><rect x="34" y="26" width="4" height="4"/><rect x="25" y="35" width="7" height="10" rx="1"/></svg>',
  pistol: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="18" y="24" width="28" height="7" rx="1"/><rect x="14" y="30" width="12" height="18" rx="1"/><rect x="26" y="31" width="8" height="6" rx="1"/></svg>',
  scopedar: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="4" y="28" width="36" height="6" rx="1"/><rect x="38" y="25" width="22" height="4" rx="1"/><rect x="19" y="28" width="6" height="4"/><rect x="30" y="28" width="6" height="4"/><rect x="22" y="18" width="14" height="5" rx="2"/><rect x="19" y="34" width="9" height="13" rx="1"/><rect x="7" y="21" width="12" height="7" rx="1"/></svg>',
  redeye: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="4" y="28" width="38" height="6" rx="1"/><rect x="40" y="25" width="18" height="5" rx="1"/><rect x="2" y="34" width="12" height="8" rx="2" opacity=".75"/><rect x="17" y="19" width="18" height="7" rx="2"/><circle cx="26" cy="22.5" r="2" fill="#0b0f14"/><rect x="24" y="26" width="6" height="4"/><rect x="31" y="34" width="7" height="10" rx="1"/></svg>',
  tactical: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="6" y="28" width="44" height="6" rx="1"/><rect x="48" y="27" width="12" height="4" rx="1"/><rect x="17" y="19" width="20" height="7" rx="2"/><circle cx="27" cy="22.5" r="2.2" fill="#0b0f14"/><rect x="24" y="26" width="6" height="4"/><rect x="12" y="34" width="9" height="12" rx="1"/><rect x="34" y="34" width="10" height="5" rx="1"/></svg>',
  marksman: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="2" y="29" width="52" height="5" rx="1"/><rect x="50" y="29" width="12" height="4" rx="1"/><rect x="14" y="18" width="24" height="7" rx="2"/><circle cx="26" cy="21.5" r="2.4" fill="#0b0f14"/><rect x="22" y="25" width="8" height="4"/><rect x="18" y="34" width="8" height="12" rx="1"/><rect x="6" y="34" width="12" height="5" rx="1"/></svg>',
  revolver: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="20" y="26" width="28" height="6" rx="1"/><rect x="14" y="32" width="11" height="16" rx="2"/><circle cx="33" cy="36" r="6"/><rect x="22" y="18" width="14" height="6" rx="2"/><circle cx="29" cy="21" r="1.8" fill="#0b0f14"/></svg>',
  shield: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="26" y="8" width="12" height="7" rx="2"/><path d="M22 15h20l4 20-14 22-14-22z"/><rect x="24" y="30" width="16" height="4" opacity=".45"/></svg>',
  medkit: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="10" y="18" width="44" height="34" rx="3"/><rect x="28" y="24" width="8" height="22" fill="#0b1a2b"/><rect x="21" y="31" width="22" height="8" fill="#0b1a2b"/><rect x="24" y="12" width="16" height="7" rx="2"/></svg>',
  bandage: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="8" y="24" width="48" height="16" rx="8" transform="rotate(-24 32 32)"/><rect x="26" y="24" width="12" height="16" fill="#0b1a2b" transform="rotate(-24 32 32)"/></svg>',
  minishield: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="27" y="12" width="10" height="6" rx="2"/><path d="M24 18h16l3 14-11 20-11-20z"/><rect x="26" y="28" width="12" height="3" opacity=".5"/></svg>',
  chugjug: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="26" y="8" width="12" height="6" rx="2"/><rect x="22" y="14" width="20" height="8" rx="2"/><path d="M20 22h24l3 30H17z"/><rect x="24" y="34" width="16" height="4" fill="#0b1a2b"/><rect x="30" y="28" width="4" height="16" fill="#0b1a2b"/></svg>',
  impulse: '<svg viewBox="0 0 64 64" fill="currentColor"><circle cx="32" cy="38" r="14"/><rect x="27" y="14" width="10" height="8" rx="2"/><rect x="30" y="9" width="4" height="6" rx="2"/><path d="M32 20l-6-8h12z" transform="translate(0 4)"/><circle cx="26" cy="36" r="3" fill="#0b1a2b"/><circle cx="38" cy="36" r="3" fill="#0b1a2b"/></svg>',
  ammo: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="14" y="20" width="12" height="26" rx="3"/><rect x="30" y="20" width="12" height="26" rx="3"/><rect x="46" y="20" width="6" height="26" rx="2"/></svg>',
  shockwave: '<svg viewBox="0 0 64 64" fill="currentColor"><circle cx="32" cy="39" r="15"/><rect x="27" y="14" width="10" height="8" rx="2"/><rect x="30" y="9" width="4" height="6" rx="2"/><path d="M16 24l5 4M48 24l-5 4" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" fill="none"/><circle cx="26" cy="36" r="3" fill="#0b1a2b"/><circle cx="38" cy="36" r="3" fill="#0b1a2b"/></svg>',
  bubble: '<svg viewBox="0 0 64 64" fill="currentColor"><path d="M32 8c13 0 22 10 22 22 0 14-10 26-22 26S10 44 10 30C10 18 19 8 32 8z" opacity=".85"/><path d="M22 26c2-6 7-9 13-9" stroke="#08121e" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
  mist: '<svg viewBox="0 0 64 64" fill="currentColor"><circle cx="24" cy="34" r="11" opacity=".8"/><circle cx="39" cy="30" r="13" opacity=".7"/><circle cx="45" cy="40" r="9" opacity=".6"/><rect x="28" y="10" width="8" height="10" rx="2"/><circle cx="42" cy="16" r="3" opacity=".7"/></svg>',
};
GUN_ICONS.pulse = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="6" y="26" width="34" height="8" rx="1"/><rect x="40" y="28" width="18" height="4" rx="1"/><rect x="18" y="18" width="16" height="5" rx="1"/><rect x="20" y="34" width="9" height="14" rx="1"/><path d="M48 22h6l4 4-4 4h-6z" opacity=".8"/></svg>';
GUN_ICONS.ion = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="10" y="27" width="26" height="8" rx="1"/><rect x="36" y="25" width="8" height="4" rx="1"/><rect x="36" y="33" width="8" height="4" rx="1"/><rect x="20" y="35" width="8" height="15" rx="1"/><rect x="12" y="20" width="10" height="6" rx="1"/><rect x="48" y="28" width="8" height="6" rx="2" opacity=".7"/></svg>';
GUN_ICONS.tesla = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="8" y="27" width="30" height="9" rx="1"/><circle cx="22" cy="31" r="5" fill="#0b0f14"/><circle cx="34" cy="31" r="5" fill="#0b0f14"/><path d="M44 22l10 6-10 6 10 6" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"/><rect x="16" y="36" width="8" height="14" rx="1"/></svg>';
GUN_ICONS.nova = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="6" y="26" width="32" height="11" rx="1"/><circle cx="44" cy="31" r="8"/><circle cx="44" cy="31" r="3" fill="#0b0f14"/><rect x="18" y="37" width="9" height="13" rx="1"/><path d="M28 20l6 5-6 5z" opacity=".8"/></svg>';
GUN_ICONS.cryo = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="8" y="26" width="30" height="9" rx="1"/><rect x="38" y="28" width="14" height="5" rx="2"/><rect x="18" y="35" width="8" height="15" rx="1"/><path d="M50 22l6 9h-9z" opacity=".8"/><rect x="12" y="20" width="8" height="5" rx="1" opacity=".7"/></svg>';
GUN_ICONS.gauss = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="2" y="29" width="46" height="6" rx="1"/><rect x="48" y="30" width="14" height="4" rx="1"/><rect x="14" y="22" width="20" height="6" rx="1"/><rect x="20" y="36" width="8" height="12" rx="1"/><rect x="34" y="27" width="3" height="10" opacity=".6"/><rect x="40" y="27" width="3" height="10" opacity=".6"/></svg>';
GUN_ICONS.rail = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="2" y="28" width="56" height="3" rx="1"/><rect x="2" y="35" width="56" height="3" rx="1"/><rect x="10" y="31" width="18" height="3"/><rect x="16" y="40" width="8" height="10" rx="1"/><rect x="30" y="22" width="16" height="5" rx="1"/></svg>';
GUN_ICONS.reaper = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="2" y="30" width="54" height="4" rx="1"/><rect x="50" y="28" width="12" height="8" rx="1"/><rect x="18" y="20" width="26" height="8" rx="2"/><circle cx="26" cy="24" r="2.6" fill="#0b0f14"/><circle cx="36" cy="24" r="2.6" fill="#0b0f14"/><rect x="22" y="34" width="8" height="14" rx="1"/><rect x="34" y="34" width="12" height="4" rx="1"/><rect x="6" y="34" width="12" height="6" rx="1" opacity=".7"/></svg>';
GUN_ICONS.pulsepistol = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="16" y="24" width="30" height="8" rx="1"/><rect x="14" y="31" width="12" height="18" rx="1"/><rect x="24" y="16" width="14" height="5" rx="1" opacity=".8"/><rect x="46" y="26" width="6" height="4" rx="1"/><rect x="20" y="34" width="6" height="3" rx="1" opacity=".5"/></svg>';
GUN_ICONS.scatter = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="4" y="26" width="44" height="9" rx="1"/><rect x="46" y="24" width="14" height="13" rx="2"/><rect x="18" y="35" width="12" height="7" rx="1"/><rect x="8" y="20" width="18" height="6" rx="1"/><path d="M52 20l4-6 2 7z" opacity=".7"/></svg>';
GUN_ICONS.prism = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="6" y="27" width="38" height="10" rx="1"/><rect x="42" y="24" width="8" height="16" rx="2"/><rect x="50" y="24" width="8" height="16" rx="2"/><rect x="4" y="22" width="12" height="5" rx="1" opacity=".7"/><rect x="18" y="37" width="10" height="12" rx="1"/></svg>';
GUN_ICONS.cycler = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="4" y="24" width="38" height="12" rx="1"/><rect x="42" y="27" width="18" height="5" rx="1"/><circle cx="21" cy="30" r="6" fill="#0b0f14"/><circle cx="21" cy="30" r="2.4"/><rect x="18" y="36" width="10" height="14" rx="1"/><rect x="8" y="18" width="14" height="6" rx="1"/><rect x="34" y="18" width="8" height="6" rx="1" opacity=".7"/></svg>';
GUN_ICONS.beam = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="4" y="28" width="38" height="7" rx="1"/><rect x="40" y="30" width="20" height="3" rx="1"/><rect x="13" y="18" width="22" height="7" rx="2"/><circle cx="24" cy="21.5" r="2.4" fill="#0b0f14"/><rect x="20" y="25" width="7" height="4"/><rect x="16" y="35" width="9" height="13" rx="1"/><rect x="8" y="20" width="4" height="8" rx="1" opacity=".6"/></svg>';
GUN_ICONS.specter = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="2" y="29" width="50" height="5" rx="1"/><rect x="50" y="28" width="12" height="7" rx="1"/><rect x="12" y="17" width="26" height="7" rx="2"/><rect x="18" y="24" width="4" height="5"/><rect x="30" y="24" width="4" height="5"/><rect x="20" y="34" width="8" height="13" rx="1"/><rect x="34" y="34" width="12" height="4" rx="1"/><path d="M52 20l6 0 0 6" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>';
GUN_ICONS.mythic_pulsepistol = GUN_ICONS.pulsepistol;
GUN_ICONS.mythic_scatter = GUN_ICONS.scatter;
GUN_ICONS.mythic_cycler = GUN_ICONS.cycler;
GUN_ICONS.mythic_beam = GUN_ICONS.beam;
GUN_ICONS.mythic_gauss = GUN_ICONS.gauss;
GUN_ICONS.mythic_specter = GUN_ICONS.specter;
GUN_ICONS.exotic_scatter = GUN_ICONS.scatter;
GUN_ICONS.exotic_prism = GUN_ICONS.prism;
GUN_ICONS.exotic_cycler = GUN_ICONS.cycler;
GUN_ICONS.exotic_beam = GUN_ICONS.beam;
GUN_ICONS.exotic_specter = GUN_ICONS.specter;
GUN_ICONS.mythic_pulse = GUN_ICONS.pulse;
GUN_ICONS.mythic_rail = GUN_ICONS.rail;
GUN_ICONS.mythic_tesla = GUN_ICONS.tesla;
GUN_ICONS.exotic_nova = GUN_ICONS.nova;
GUN_ICONS.exotic_cryo = GUN_ICONS.cryo;
GUN_ICONS.exotic_ion = GUN_ICONS.ion;
GUN_ICONS.token = '<svg viewBox="0 0 64 64" fill="currentColor"><circle cx="32" cy="32" r="25"/><circle cx="32" cy="32" r="18" fill="#0b1a2b"/><circle cx="32" cy="27" r="8.5"/><rect x="28.4" y="34" width="7.2" height="6" rx="2"/><circle cx="28.6" cy="26.4" r="2.4" fill="#0b1a2b"/><circle cx="35.4" cy="26.4" r="2.4" fill="#0b1a2b"/><rect x="30.6" y="45" width="2.8" height="4.4"/></svg>';

GUN_ICONS.heavyar = GUN_ICONS.ar;
GUN_ICONS.burst = GUN_ICONS.ar;
GUN_ICONS.lmg = GUN_ICONS.ar;
GUN_ICONS.minigun = GUN_ICONS.ar;
GUN_ICONS.drum = GUN_ICONS.smg;
GUN_ICONS.tacsmg = GUN_ICONS.smg;
GUN_ICONS.silenced = GUN_ICONS.pistol;
GUN_ICONS.doublebarrel = GUN_ICONS.shotgun;
GUN_ICONS.combat = GUN_ICONS.shotgun;
GUN_ICONS.tacshot = GUN_ICONS.shotgun;
GUN_ICONS.holo = GUN_ICONS.tactical;
GUN_ICONS.thermal = GUN_ICONS.sniper;
GUN_ICONS.hunting = GUN_ICONS.sniper;
GUN_ICONS.lever = GUN_ICONS.marksman;
GUN_ICONS.mythic_ar = GUN_ICONS.ar;
GUN_ICONS.mythic_shotgun = GUN_ICONS.shotgun;
GUN_ICONS.mythic_smg = GUN_ICONS.smg;
GUN_ICONS.mythic_tacsmg = GUN_ICONS.smg;
GUN_ICONS.mythic_sniper = GUN_ICONS.sniper;
GUN_ICONS.mythic_pistol = GUN_ICONS.pistol;
GUN_ICONS.mythic_doublebarrel = GUN_ICONS.shotgun;
GUN_ICONS.mythic_heavyar = GUN_ICONS.ar;
GUN_ICONS.mythic_lmg = GUN_ICONS.ar;
GUN_ICONS.mythic_lever = GUN_ICONS.marksman;
GUN_ICONS.mythic_hunting = GUN_ICONS.sniper;
GUN_ICONS.exotic_holo = GUN_ICONS.tactical;
GUN_ICONS.exotic_tacshot = GUN_ICONS.shotgun;
GUN_ICONS.exotic_hunting = GUN_ICONS.sniper;
GUN_ICONS.exotic_pistol = GUN_ICONS.pistol;
GUN_ICONS.exotic_burst = GUN_ICONS.ar;
GUN_ICONS.exotic_sniper = GUN_ICONS.sniper;
GUN_ICONS.exotic_chain = GUN_ICONS.tactical;
GUN_ICONS.exotic_siphonhunt = GUN_ICONS.sniper;
GUN_ICONS.exotic_minigun = GUN_ICONS.ar;
GUN_ICONS.exotic_lever = GUN_ICONS.marksman;

/* Season 7 pirate hardware — every gun gets a drawn silhouette instead of a
   stand-in: curved stock, hammer, muzzle flare, drum or tube, and the small
   details that make it read as the weapon it is. Mythic and Exotic versions
   share the base art further down. */
GUN_ICONS.flintlock = '<svg viewBox="0 0 64 64" fill="currentColor"><g transform="translate(0 -4)"><rect x="22" y="26.5" width="33" height="5" rx="2.5"/><rect x="52" y="24.5" width="8" height="8" rx="3.5"/><path d="M24 24.5h-4.5c-2.5 9-8 16.5-14 22-1.3 1.2-1.1 3 .5 3.9l2.8 1.5c1.4.8 3.1.4 4.1-.8C18.5 44.6 23 35.6 25.8 27.2c.6-1.9-.3-2.7-1.8-2.7z"/><circle cx="28" cy="21" r="3.2"/><rect x="32.5" y="18.5" width="6" height="6" rx="2"/><path d="M27.5 32.5c5 .6 7.5 3.6 7.5 8.2" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></g></svg>';
GUN_ICONS.blunderbuss = '<svg viewBox="0 0 64 64" fill="currentColor"><g transform="translate(0 -4)"><rect x="10" y="26.5" width="33" height="6" rx="3"/><path d="M42 22.5c6 1.2 12.5 3 17.5 5.5v8c-5 2.5-11.5 4.3-17.5 5.5z"/><path d="M15 25.5h-4c-1.8 7.5-6 13.8-10.5 18.3-.9 1-.7 2.4.5 3.1l2.6 1.4c1.2.7 2.6.4 3.5-.6C12 41.5 15.5 33.6 17 26.8c.3-1-.6-1.3-2-1.3z"/><circle cx="20" cy="21" r="3"/><path d="M19.5 33c4.6.6 7 3.4 7 7.8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="46" cy="32.5" r="2.2" fill="#0b1a2b"/></g></svg>';
GUN_ICONS.handcannon = '<svg viewBox="0 0 64 64" fill="currentColor"><g transform="translate(0 -4)"><rect x="17" y="23" width="37" height="9" rx="4"/><rect x="52" y="20.5" width="7" height="14" rx="3.5"/><path d="M19 23h-6.5c-2 9-6.5 15.8-11 20.5-.9 1-.7 2.5.5 3.2l2.8 1.5c1.3.7 2.9.3 3.8-.8C14 41.5 18 33 20 25c.4-1.4-.2-2-1-2z"/><circle cx="25" cy="18.5" r="3.2"/><path d="M21.5 32.5c5 .6 7.5 3.6 7.5 8.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="27.5" r="2.4" fill="#0b1a2b"/></g></svg>';
GUN_ICONS.repeater = '<svg viewBox="0 0 64 64" fill="currentColor"><g transform="translate(0 -4)"><rect x="7" y="26" width="41" height="6" rx="3"/><rect x="47" y="27" width="13" height="4" rx="2"/><rect x="11" y="31.5" width="31" height="3.5" rx="1.75"/><path d="M11 24.5H6c-.6 7-2.4 12-4.8 15.8-.8 1.2-.5 2.7.8 3.4l2.6 1.4c1.3.7 2.9.2 3.7-1C10.8 39.3 12.6 32.5 13 26.5c.1-1.2-.8-2-2-2z"/><path d="M31 34.5c6.5 1.2 9.5 5.6 9.5 12" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/><rect x="17" y="33.5" width="7.5" height="13" rx="3.5"/></g></svg>';
GUN_ICONS.grapeshot = '<svg viewBox="0 0 64 64" fill="currentColor"><g transform="translate(0 -4)"><rect x="12" y="26" width="32" height="8" rx="4"/><path d="M44 24.5c4.7 1.3 9.3 3 13.5 5v5c-4.2 2-8.8 3.7-13.5 5z"/><rect x="19" y="17" width="15" height="7" rx="3"/><rect x="24" y="24" width="4.5" height="3" rx="1.5"/><path d="M17 34h15l-2 5.5H19z"/><rect x="22" y="39.5" width="7" height="12" rx="3"/><rect x="10" y="51.5" width="40" height="4.5" rx="2.25" opacity=".7"/></g></svg>';
GUN_ICONS.musketoon = '<svg viewBox="0 0 64 64" fill="currentColor"><g transform="translate(0 -4)"><rect x="9" y="26.5" width="43" height="5" rx="2.5"/><rect x="51" y="25" width="9" height="8" rx="3.5"/><rect x="21" y="23" width="4.5" height="12" rx="2"/><rect x="35" y="23" width="4.5" height="12" rx="2"/><path d="M14 25h-4.5c-1.5 7-4.8 12.8-8.5 17-.9 1-.7 2.4.5 3.1l2.7 1.5c1.2.7 2.8.4 3.7-.7C12 40.5 15.5 33 17 26.5c.3-1.2-.5-1.5-3-1.5z"/><rect x="16" y="31" width="21" height="5" rx="2.5"/><rect x="39" y="31" width="8" height="12" rx="3.5"/><path d="M46 33.5c4.2 1 6.3 3.8 6.3 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></g></svg>';
GUN_ICONS.swivelgun = '<svg viewBox="0 0 64 64" fill="currentColor"><g transform="translate(0 -4)"><rect x="10" y="24.5" width="42" height="7" rx="3.5"/><path d="M51 23.5c3 .8 5.8 1.8 8.5 3v7c-2.7 1.2-5.5 2.2-8.5 3z"/><circle cx="9" cy="28" r="4.5"/><circle cx="29" cy="28" r="2.2" fill="#0b1a2b"/><circle cx="41" cy="17" r="5.5"/><circle cx="41" cy="17" r="2.2" fill="#0b1a2b"/><path d="M21 31.5h20l-2.2 5.5H23.2z"/><rect x="27.5" y="37" width="7" height="13" rx="3"/><rect x="15" y="50" width="30" height="4.5" rx="2.25" opacity=".75"/></g></svg>';
GUN_ICONS.chainshot = '<svg viewBox="0 0 64 64" fill="currentColor"><g transform="translate(0 -4)"><rect x="9" y="22.5" width="35" height="5" rx="2.5"/><rect x="9" y="30.5" width="35" height="5" rx="2.5"/><circle cx="50" cy="25" r="4.5"/><circle cx="56.5" cy="34" r="4.5"/><path d="M48.5 29.5c1.8 1.3 3.6 2.3 5.8 3" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path d="M14 35.5h-4.5c-1.5 7-4.8 12.8-8.5 17-.9 1-.7 2.4.5 3.1l2.7 1.5c1.2.7 2.8.4 3.7-.7C12 50.5 15 43 16.5 37c.3-1.2-.5-1.5-3-1.5z"/><rect x="26" y="35.5" width="8" height="3.5" rx="1.75"/><rect x="18" y="35.5" width="7.5" height="12.5" rx="3.5"/></g></svg>';
GUN_ICONS.mortar = '<svg viewBox="0 0 64 64" fill="currentColor"><g transform="translate(0 -4)"><g transform="rotate(-34 26 40)"><rect x="14" y="35" width="30" height="9" rx="4.5"/><rect x="6" y="33" width="10" height="13" rx="4"/><circle cx="49" cy="39.5" r="6"/><path d="M52.5 34l4.5-4.5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></g><rect x="34" y="54" width="18" height="4.5" rx="2.25" opacity=".7"/></g></svg>';
GUN_ICONS.longrifle = '<svg viewBox="0 0 64 64" fill="currentColor"><g transform="translate(0 -4)"><rect x="3" y="27" width="49" height="4.5" rx="2.25"/><rect x="49" y="25.5" width="9" height="7.5" rx="3"/><rect x="12" y="22.5" width="4" height="4" rx="1.5"/><path d="M10 31H5.5c-.6 6.5-2.3 11-4.4 14.6-.7 1.2-.3 2.7 1 3.3l2.7 1.3c1.3.6 2.8.2 3.6-1C11 43.6 12.8 37 13.5 32.5c.2-1.2-.6-1.5-3.5-1.5z"/><rect x="13" y="31" width="23" height="5" rx="2.5"/><rect x="37" y="31" width="8" height="12" rx="3.5"/><path d="M44 33.5c4.2 1 6.3 3.8 6.3 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></g></svg>';
GUN_ICONS.harpoon = '<svg viewBox="0 0 64 64" fill="currentColor"><g transform="translate(0 -4)"><rect x="7" y="26.5" width="37" height="6" rx="3"/><path d="M44 25.5c4.5 1 9 2.3 13.5 4-1.8.8-3.6 1.5-5.5 2.2 1.9.7 3.7 1.4 5.5 2.2-4.5 1.7-9 3-13.5 4z"/><path d="M13 26.5H8.5c-1.5 7-4.8 12.8-8.5 17-.9 1-.7 2.4.5 3.1l2.7 1.5c1.2.7 2.8.4 3.7-.7C11.5 41.5 15 34 16.5 27.5c.3-1.2-.5-1-3.5-1z"/><rect x="17" y="32.5" width="8" height="12.5" rx="3.5"/><path d="M28 33c7.5 2.2 11.5 6.4 11.5 13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><circle cx="39.5" cy="47.5" r="3.5"/><circle cx="39.5" cy="47.5" r="1.4" fill="#0b1a2b"/></g></svg>';
GUN_ICONS.musket = '<svg viewBox="0 0 64 64" fill="currentColor"><g transform="translate(0 -4)"><rect x="2" y="28" width="55" height="4.5" rx="2.25"/><rect x="53" y="26.5" width="8" height="7.5" rx="3"/><rect x="14" y="19.5" width="21" height="5" rx="2.5"/><circle cx="18" cy="22" r="2" fill="#0b1a2b"/><rect x="20" y="24" width="4.5" height="4.5" rx="1.5"/><rect x="30" y="24" width="4.5" height="4.5" rx="1.5"/><path d="M10 32H5.5c-.6 6.5-2.3 11-4.4 14.6-.7 1.2-.3 2.7 1 3.3l2.7 1.3c1.3.6 2.8.2 3.6-1C11 44.6 12.8 38 13.5 33.5c.2-1.2-.6-1.5-3.5-1.5z"/><rect x="13" y="32" width="21" height="5" rx="2.5"/><rect x="36" y="32" width="8" height="12" rx="3.5"/></g></svg>';
GUN_ICONS.mythic_flintlock = GUN_ICONS.flintlock;
GUN_ICONS.mythic_blunderbuss = GUN_ICONS.blunderbuss;
GUN_ICONS.mythic_swivelgun = GUN_ICONS.swivelgun;
GUN_ICONS.mythic_longrifle = GUN_ICONS.longrifle;
GUN_ICONS.mythic_musket = GUN_ICONS.musket;
/* the vault relics keep their old art */
GUN_ICONS.mythic_reaper = GUN_ICONS.reaper;
GUN_ICONS.exotic_zero = GUN_ICONS.pulse;
GUN_ICONS.exotic_flintlock = GUN_ICONS.flintlock;
GUN_ICONS.exotic_blunderbuss = GUN_ICONS.blunderbuss;
GUN_ICONS.exotic_mortar = GUN_ICONS.mortar;
GUN_ICONS.exotic_musket = GUN_ICONS.musket;
GUN_ICONS.exotic_swivelgun = GUN_ICONS.swivelgun;
GUN_ICONS.exotic_longrifle = GUN_ICONS.longrifle;

/* =========================================================================
   WEAPON ICON IMAGES
   Every gun is drawn once, at boot, onto a canvas and handed to the UI as a
   PNG data URL — so the hotbar, inventory, vending and the rare-find card show
   a picture of the weapon rather than a flat vector silhouette. Each gun has
   its own illustration; Mythics are gilded and Exotics carry a cold tint.
   Drawing happens in a 64-unit square, scaled up to the bitmap.
   ========================================================================= */
const GUN_ICON_PX = 160;
const GUN_ICON_URL = Object.create(null);

/* Rounded-rect path in 64-unit space. */
function icPath(c, x, y, w, h, r) {
  const rr = Math.min(r === undefined ? 2 : r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rr, y);
  c.lineTo(x + w - rr, y);
  c.quadraticCurveTo(x + w, y, x + w, y + rr);
  c.lineTo(x + w, y + h - rr);
  c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  c.lineTo(x + rr, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - rr);
  c.lineTo(x, y + rr);
  c.quadraticCurveTo(x, y, x + rr, y);
  c.closePath();
}

function icBox(c, x, y, w, h, r, fill) {
  icPath(c, x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
}

function icWoodGrad(c, x0, y0, x1, y1) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#c08c4e');
  g.addColorStop(0.42, '#8d5c2c');
  g.addColorStop(1, '#4a2a12');
  return g;
}

function icSteelGrad(c, x0, y0, x1, y1) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#eaf1f8');
  g.addColorStop(0.3, '#a3aeba');
  g.addColorStop(0.58, '#5e6a76');
  g.addColorStop(1, '#272f37');
  return g;
}

function icBrassGrad(c, x0, y0, x1, y1) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#ffedb4');
  g.addColorStop(0.38, '#dcb355');
  g.addColorStop(0.72, '#a37c22');
  g.addColorStop(1, '#6b4d0f');
  return g;
}

/* A wooden shape from a path callback, filled with a warm grain gradient. */
function icWoodShape(c, build, x0, y0, x1, y1) {
  c.beginPath();
  build(c);
  c.fillStyle = icWoodGrad(c, x0, y0, x1, y1);
  c.fill();
  c.save();
  c.clip();
  c.strokeStyle = 'rgba(58,30,12,.32)';
  c.lineWidth = 0.5;
  for (let i = 1; i <= 4; i++) {
    const t = i / 5;
    c.beginPath();
    c.moveTo(x0 - 4, y0 + (y1 - y0) * t);
    c.quadraticCurveTo((x0 + x1) / 2, y0 + (y1 - y0) * t - 1.6, x1 + 4, y0 + (y1 - y0) * t + 0.8);
    c.stroke();
  }
  c.restore();
}

/* A barrel: steel body with a specular band and a dark underside. */
function icBarrel(c, x, y, w, h, r) {
  icBox(c, x, y, w, h, r, icSteelGrad(c, 0, y, 0, y + h));
  c.save();
  icPath(c, x, y, w, h, r);
  c.clip();
  c.fillStyle = 'rgba(255,255,255,.42)';
  c.fillRect(x, y + h * 0.16, w, Math.max(0.7, h * 0.13));
  c.fillStyle = 'rgba(0,0,0,.30)';
  c.fillRect(x, y + h * 0.78, w, h * 0.22);
  c.restore();
}

/* A brass band clamped round a barrel. */
function icBand(c, x, y, w, h) {
  icBox(c, x, y, w, h, Math.min(1.4, w / 2), icBrassGrad(c, 0, y, 0, y + h));
}

const GUN_ICON_DRAW = {
  /* ---------- flintlock pistol: short barrel, curved grip, flint lock ------ */
  flintlock: function (c) {
    icWoodShape(c, function (p) {
      p.moveTo(30, 27);
      p.lineTo(22, 30);
      p.quadraticCurveTo(19, 43, 12, 51);
      p.quadraticCurveTo(9, 55, 14, 55);
      p.quadraticCurveTo(24, 50, 29, 38);
      p.closePath();
    }, 10, 27, 30, 55);
    icBarrel(c, 28, 23.5, 30, 6, 3);
    icBand(c, 25, 22, 5, 9);
    icBox(c, 56, 22.5, 6, 8, 3, icBrassGrad(c, 0, 22.5, 0, 30.5));
    /* lock plate and hammer */
    icBox(c, 22, 29, 11, 5, 2, icBrassGrad(c, 0, 29, 0, 34));
    c.beginPath();
    c.moveTo(26, 23);
    c.lineTo(29, 16);
    c.lineTo(32, 18);
    c.lineTo(29, 24);
    c.closePath();
    c.fillStyle = icBrassGrad(c, 26, 16, 32, 24);
    c.fill();
    c.beginPath();
    c.arc(29.5, 16.4, 2.1, 0, TAU);
    c.fillStyle = '#3a2a12';
    c.fill();
    /* trigger guard */
    c.beginPath();
    c.arc(31, 36, 5.4, 0.25, Math.PI - 0.25);
    c.strokeStyle = icBrassGrad(c, 26, 34, 36, 41);
    c.lineWidth = 1.7;
    c.stroke();
  },

  /* ---------- hand cannon: fat ringed barrel, heavy grip ------------------ */
  handcannon: function (c) {
    icWoodShape(c, function (p) {
      p.moveTo(30, 30);
      p.lineTo(20, 33);
      p.quadraticCurveTo(16, 46, 10, 53);
      p.quadraticCurveTo(7, 57, 13, 57);
      p.quadraticCurveTo(24, 52, 29, 41);
      p.closePath();
    }, 8, 30, 30, 57);
    icBarrel(c, 26, 20, 32, 11, 5);
    icBand(c, 24, 18.5, 6, 14);
    icBand(c, 42, 18.5, 5, 14);
    icBox(c, 54, 17.5, 7, 16, 4, icBrassGrad(c, 0, 17.5, 0, 33.5));
    c.beginPath();
    c.ellipse(58, 25.5, 1.7, 4.4, 0, 0, TAU);
    c.fillStyle = '#161d24';
    c.fill();
    c.beginPath();
    c.arc(30, 34, 5.2, 0.3, Math.PI - 0.3);
    c.strokeStyle = icBrassGrad(c, 25, 32, 35, 39);
    c.lineWidth = 1.6;
    c.stroke();
  },

  /* ---------- blunderbuss: flared trumpet muzzle ------------------------- */
  blunderbuss: function (c) {
    icWoodShape(c, function (p) {
      p.moveTo(28, 28);
      p.lineTo(18, 31);
      p.quadraticCurveTo(13, 42, 6, 48);
      p.quadraticCurveTo(3, 51, 9, 51);
      p.quadraticCurveTo(20, 47, 27, 38);
      p.closePath();
    }, 4, 28, 28, 51);
    icBarrel(c, 24, 24, 22, 7.5, 3.5);
    icBand(c, 21, 22.5, 5, 10.5);
    /* the bell */
    c.beginPath();
    c.moveTo(43, 25);
    c.quadraticCurveTo(52, 22, 60, 13);
    c.quadraticCurveTo(62, 25, 60, 37);
    c.quadraticCurveTo(52, 33, 43, 30.5);
    c.closePath();
    c.fillStyle = icBrassGrad(c, 43, 13, 60, 37);
    c.fill();
    c.beginPath();
    c.ellipse(58.6, 25, 2.6, 8.4, 0.06, 0, TAU);
    c.fillStyle = '#1a222a';
    c.fill();
    c.beginPath();
    c.arc(29, 36, 5, 0.3, Math.PI - 0.3);
    c.strokeStyle = icBrassGrad(c, 24, 34, 34, 41);
    c.lineWidth = 1.5;
    c.stroke();
  },

  /* ---------- grapeshot swivel: hopper on a yoke ------------------------- */
  grapeshot: function (c) {
    icBarrel(c, 20, 22, 26, 10, 5);
    icBox(c, 46, 20.5, 8, 13, 4, icBrassGrad(c, 0, 20.5, 0, 33.5));
    /* hopper */
    c.beginPath();
    c.moveTo(26, 12);
    c.lineTo(42, 12);
    c.lineTo(38, 22);
    c.lineTo(30, 22);
    c.closePath();
    c.fillStyle = icBrassGrad(c, 26, 12, 42, 22);
    c.fill();
    c.strokeStyle = 'rgba(20,26,32,.7)';
    c.lineWidth = 0.7;
    c.stroke();
    /* pivot and yoke legs */
    c.beginPath();
    c.arc(32, 33, 4.4, 0, TAU);
    c.fillStyle = icSteelGrad(c, 28, 29, 36, 37);
    c.fill();
    c.beginPath();
    c.moveTo(29, 36);
    c.lineTo(22, 52);
    c.moveTo(35, 36);
    c.lineTo(42, 52);
    c.strokeStyle = icSteelGrad(c, 22, 36, 42, 52);
    c.lineWidth = 2.6;
    c.stroke();
    icBox(c, 16, 51, 32, 4.5, 2, icSteelGrad(c, 0, 51, 0, 55.5));
  },

  /* ---------- repeater carbine: lever loop and tube magazine ------------- */
  repeater: function (c) {
    icWoodShape(c, function (p) {
      p.moveTo(26, 24);
      p.lineTo(12, 27);
      p.quadraticCurveTo(4, 30, 2, 38);
      p.quadraticCurveTo(1, 44, 6, 42);
      p.lineTo(20, 33);
      p.lineTo(26, 33);
      p.closePath();
    }, 0, 24, 26, 44);
    icBarrel(c, 24, 25, 36, 5, 2.5);
    icBarrel(c, 26, 31, 26, 3.6, 1.8);
    icBox(c, 52, 23.5, 7, 8, 2.5, icSteelGrad(c, 0, 23.5, 0, 31.5));
    icBand(c, 20, 23.5, 5, 8.5);
    /* lever loop */
    c.beginPath();
    c.arc(33, 40, 6.4, 0.15, Math.PI - 0.2);
    c.strokeStyle = icSteelGrad(c, 27, 34, 39, 46);
    c.lineWidth = 2.2;
    c.stroke();
    c.beginPath();
    c.moveTo(30, 33);
    c.lineTo(30, 37);
    c.strokeStyle = '#39424c';
    c.lineWidth = 1.4;
    c.stroke();
  },

  /* ---------- musketoon: banded barrel, plain stock ---------------------- */
  musketoon: function (c) {
    icWoodShape(c, function (p) {
      p.moveTo(30, 27);
      p.lineTo(14, 30);
      p.quadraticCurveTo(4, 34, 2, 44);
      p.quadraticCurveTo(1, 49, 6, 47);
      p.lineTo(22, 37);
      p.lineTo(30, 36);
      p.closePath();
    }, 0, 27, 30, 49);
    icBarrel(c, 26, 24, 34, 5.5, 2.5);
    icBand(c, 30, 22.5, 4, 8.5);
    icBand(c, 44, 22.5, 4, 8.5);
    icBox(c, 56, 22.5, 6, 8, 2.5, icSteelGrad(c, 0, 22.5, 0, 30.5));
    c.beginPath();
    c.arc(33, 39, 5.2, 0.25, Math.PI - 0.25);
    c.strokeStyle = icBrassGrad(c, 28, 36, 38, 44);
    c.lineWidth = 1.6;
    c.stroke();
  },

  /* ---------- swivel gun: heavy barrel and drum feed --------------------- */
  swivelgun: function (c) {
    icBarrel(c, 14, 21, 38, 9, 4.5);
    icBand(c, 12, 19.5, 6, 12);
    icBox(c, 50, 18.5, 9, 14, 4, icBrassGrad(c, 0, 18.5, 0, 32.5));
    /* drum magazine */
    c.beginPath();
    c.arc(31, 38, 8.4, 0, TAU);
    c.fillStyle = icSteelGrad(c, 23, 30, 39, 46);
    c.fill();
    c.beginPath();
    c.arc(31, 38, 4.2, 0, TAU);
    c.fillStyle = icBrassGrad(c, 27, 34, 35, 42);
    c.fill();
    /* post and base */
    icBox(c, 28.5, 45, 5, 8, 2, icSteelGrad(c, 0, 45, 0, 53));
    icBox(c, 14, 51.5, 34, 4.5, 2, icSteelGrad(c, 0, 51.5, 0, 56));
  },

  /* ---------- chain shot: twin barrels, chained balls -------------------- */
  chainshot: function (c) {
    icWoodShape(c, function (p) {
      p.moveTo(26, 24);
      p.lineTo(12, 27);
      p.quadraticCurveTo(3, 31, 1, 40);
      p.quadraticCurveTo(0, 45, 5, 43);
      p.lineTo(20, 34);
      p.lineTo(26, 34);
      p.closePath();
    }, 0, 24, 26, 45);
    icBarrel(c, 22, 20.5, 30, 4.6, 2.3);
    icBarrel(c, 22, 27.5, 30, 4.6, 2.3);
    icBand(c, 19, 19, 5, 8);
    icBand(c, 19, 27, 5, 6);
    /* chain and shot */
    c.beginPath();
    c.moveTo(51, 22.5);
    c.quadraticCurveTo(58, 24, 56, 33);
    c.strokeStyle = '#7d8894';
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = '#8d98a4';
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.arc(52 + i * 1.6, 26 + i * 2.2, 1.5, 0, TAU);
      c.fill();
    }
    c.beginPath();
    c.arc(52, 20, 4.6, 0, TAU);
    c.fillStyle = icSteelGrad(c, 47, 15, 57, 25);
    c.fill();
    c.beginPath();
    c.arc(56.5, 34, 4.6, 0, TAU);
    c.fillStyle = icSteelGrad(c, 52, 29, 61, 39);
    c.fill();
  },

  /* ---------- hand mortar: stubby angled tube and a bomb ------------------ */
  mortar: function (c) {
    c.save();
    c.translate(30, 38);
    c.rotate(-0.58);
    icBarrel(c, -22, -7.5, 34, 15, 6);
    icBox(c, 8, -10, 8, 20, 3, icBrassGrad(c, 0, -10, 0, 10));
    icBand(c, -4, -9, 5, 18);
    c.restore();
    icBox(c, 22, 48, 26, 5, 2.4, icSteelGrad(c, 0, 48, 0, 53));
    /* bomb with a lit fuse */
    c.beginPath();
    c.arc(50, 22, 7.4, 0, TAU);
    c.fillStyle = icSteelGrad(c, 43, 15, 57, 29);
    c.fill();
    c.beginPath();
    c.arc(47.4, 19.6, 2.3, 0, TAU);
    c.fillStyle = 'rgba(255,255,255,.5)';
    c.fill();
    c.beginPath();
    c.moveTo(55, 16);
    c.quadraticCurveTo(60, 11, 57, 7);
    c.strokeStyle = '#c9b48a';
    c.lineWidth = 1.3;
    c.stroke();
    c.beginPath();
    c.arc(56.6, 6.2, 1.9, 0, TAU);
    c.fillStyle = '#ffb84a';
    c.fill();
  },

  /* ---------- pepperbox: revolving cluster of short barrels --------------- */
  pepperbox: function (c) {
    icWoodShape(c, function (p) {
      p.moveTo(30, 27);
      p.lineTo(23, 30);
      p.quadraticCurveTo(19, 41, 13, 49);
      p.quadraticCurveTo(11, 53, 17, 53);
      p.quadraticCurveTo(26, 48, 30, 37);
      p.closePath();
    }, 10, 27, 30, 53);
    /* four barrels in a row, so it reads as a pepperbox */
    for (let i = 0; i < 4; i++) {
      icBarrel(c, 28, 20 + i * 3.2, 22, 2.6, 1.3);
    }
    icBand(c, 25, 18.5, 5, 14);
    icBox(c, 49, 18.5, 5.5, 14, 2, icBrassGrad(c, 0, 18.5, 0, 32.5));
    icBox(c, 23, 32, 10, 4.4, 2, icBrassGrad(c, 0, 32, 0, 36.4));
    c.beginPath();
    c.arc(30, 39, 4.6, 0.3, Math.PI - 0.3);
    c.strokeStyle = icBrassGrad(c, 26, 37, 35, 44);
    c.lineWidth = 1.5;
    c.stroke();
  },

  /* ---------- sawed-off: stubby twin barrels, cropped stock --------------- */
  sawedoff: function (c) {
    icWoodShape(c, function (p) {
      p.moveTo(28, 28);
      p.lineTo(20, 31);
      p.quadraticCurveTo(17, 40, 12, 46);
      p.quadraticCurveTo(10, 50, 16, 50);
      p.quadraticCurveTo(24, 46, 28, 38);
      p.closePath();
    }, 9, 28, 28, 50);
    /* two fat tubes, cut square at the muzzle */
    icBarrel(c, 26, 21, 30, 6.6, 3.2);
    icBarrel(c, 26, 27.4, 30, 6.6, 3.2);
    icBand(c, 23, 19.5, 6, 16);
    icBox(c, 54, 19.5, 4.5, 16, 1.8, icBrassGrad(c, 0, 19.5, 0, 35.5));
    c.beginPath();
    c.arc(55.6, 24.3, 2.1, 0, TAU);
    c.fillStyle = '#161d24';
    c.fill();
    c.beginPath();
    c.arc(55.6, 30.7, 2.1, 0, TAU);
    c.fillStyle = '#161d24';
    c.fill();
    c.beginPath();
    c.arc(31, 40, 4.8, 0.3, Math.PI - 0.3);
    c.strokeStyle = icBrassGrad(c, 27, 38, 36, 45);
    c.lineWidth = 1.5;
    c.stroke();
  },

  /* ---------- flak cannon: wide hopper-fed blaster ----------------------- */
  flakgun: function (c) {
    icWoodShape(c, function (p) {
      p.moveTo(28, 29);
      p.lineTo(16, 32);
      p.quadraticCurveTo(6, 36, 4, 45);
      p.quadraticCurveTo(3, 50, 8, 48);
      p.lineTo(22, 38);
      p.lineTo(28, 37);
      p.closePath();
    }, 2, 29, 28, 50);
    icBarrel(c, 22, 23, 32, 10, 5);
    icBand(c, 20, 21, 5.5, 14);
    icBox(c, 52, 21, 7, 14, 3.5, icBrassGrad(c, 0, 21, 0, 35));
    /* flared flak mouth */
    c.beginPath();
    c.moveTo(58, 22.5);
    c.lineTo(63, 17);
    c.lineTo(63, 39);
    c.lineTo(58, 33.5);
    c.closePath();
    c.fillStyle = icBrassGrad(c, 58, 17, 63, 39);
    c.fill();
    /* ammo drum on top */
    c.beginPath();
    c.arc(38, 20, 7.6, 0, TAU);
    c.fillStyle = icSteelGrad(c, 30, 12, 46, 28);
    c.fill();
    c.beginPath();
    c.arc(38, 20, 3.4, 0, TAU);
    c.fillStyle = icBrassGrad(c, 34, 16, 42, 24);
    c.fill();
    c.beginPath();
    c.arc(30, 40, 4.8, 0.3, Math.PI - 0.3);
    c.strokeStyle = icBrassGrad(c, 25, 37, 35, 45);
    c.lineWidth = 1.5;
    c.stroke();
  },

  /* ---------- long rifle: long barrel and a scope ------------------------ */
  longrifle: function (c) {
    icWoodShape(c, function (p) {
      p.moveTo(28, 28);
      p.lineTo(12, 31);
      p.quadraticCurveTo(3, 35, 1, 45);
      p.quadraticCurveTo(0, 50, 5, 48);
      p.lineTo(22, 38);
      p.lineTo(28, 37);
      p.closePath();
    }, 0, 28, 28, 50);
    icBarrel(c, 4, 27, 54, 4.6, 2.3);
    icBand(c, 26, 25.5, 4, 7.6);
    icBox(c, 56, 25.5, 6, 7.6, 2.4, icSteelGrad(c, 0, 25.5, 0, 33.1));
    /* scope */
    icBarrel(c, 18, 17, 20, 6.4, 3.2);
    icBox(c, 17, 15.8, 4, 9, 2, '#222a32');
    icBox(c, 35, 15.8, 4, 9, 2, '#222a32');
    icBox(c, 25, 23, 3, 4, 1.2, '#39424c');
    icBox(c, 37.4, 23, 3, 4, 1.2, '#39424c');
    c.beginPath();
    c.arc(19.4, 20.2, 2.1, 0, TAU);
    c.fillStyle = 'rgba(150,225,255,.85)';
    c.fill();
    c.beginPath();
    c.arc(33, 40, 5, 0.25, Math.PI - 0.25);
    c.strokeStyle = icBrassGrad(c, 28, 37, 38, 45);
    c.lineWidth = 1.5;
    c.stroke();
  },

  /* ---------- harpoon gun: barbed spear and line reel -------------------- */
  harpoon: function (c) {
    icWoodShape(c, function (p) {
      p.moveTo(28, 27);
      p.lineTo(14, 30);
      p.quadraticCurveTo(5, 34, 3, 43);
      p.quadraticCurveTo(2, 48, 7, 46);
      p.lineTo(22, 36);
      p.lineTo(28, 36);
      p.closePath();
    }, 0, 27, 28, 48);
    icBarrel(c, 10, 25, 32, 5.4, 2.6);
    icBand(c, 12, 23.5, 4.5, 8.4);
    /* spear head */
    c.beginPath();
    c.moveTo(42, 27.7);
    c.lineTo(58, 24);
    c.lineTo(54, 27.7);
    c.lineTo(60, 27.7);
    c.lineTo(54, 31.4);
    c.lineTo(58, 31.4);
    c.lineTo(42, 27.7);
    c.closePath();
    c.fillStyle = icSteelGrad(c, 42, 24, 60, 32);
    c.fill();
    /* line reel */
    c.beginPath();
    c.arc(26, 43, 7.4, 0, TAU);
    c.fillStyle = icBrassGrad(c, 19, 36, 33, 50);
    c.fill();
    c.beginPath();
    c.arc(26, 43, 3.4, 0, TAU);
    c.fillStyle = '#3b2a10';
    c.fill();
    c.beginPath();
    c.moveTo(33, 43);
    c.quadraticCurveTo(44, 40, 50, 30);
    c.strokeStyle = 'rgba(240,232,200,.8)';
    c.lineWidth = 0.9;
    c.stroke();
  },

  /* ---------- sea musket: full length, big scope ------------------------- */
  musket: function (c) {
    icWoodShape(c, function (p) {
      p.moveTo(26, 29);
      p.lineTo(10, 32);
      p.quadraticCurveTo(2, 36, 0, 46);
      p.quadraticCurveTo(-1, 51, 4, 49);
      p.lineTo(20, 39);
      p.lineTo(26, 38);
      p.closePath();
    }, 0, 29, 26, 51);
    icBarrel(c, 2, 28, 56, 4.4, 2.2);
    icBand(c, 24, 26.5, 4, 7.6);
    icBand(c, 44, 26.5, 4, 7.6);
    icBox(c, 56, 26.5, 6, 7.4, 2.2, icSteelGrad(c, 0, 26.5, 0, 33.9));
    /* large optic */
    icBarrel(c, 14, 16.5, 24, 7.2, 3.6);
    icBox(c, 13, 15, 4.4, 10, 2.2, '#20282f');
    icBox(c, 35, 15, 4.4, 10, 2.2, '#20282f');
    icBox(c, 22, 23.4, 3.2, 4.6, 1.2, '#39424c');
    icBox(c, 34, 23.4, 3.2, 4.6, 1.2, '#39424c');
    c.beginPath();
    c.arc(15.4, 20.1, 2.4, 0, TAU);
    c.fillStyle = 'rgba(150,225,255,.85)';
    c.fill();
    c.beginPath();
    c.arc(32, 42, 5.2, 0.25, Math.PI - 0.25);
    c.strokeStyle = icBrassGrad(c, 27, 39, 37, 47);
    c.lineWidth = 1.5;
    c.stroke();
  },
};

/* Render one gun to a PNG data URL. `variant` gilds a Mythic and chills an
   Exotic, so those read differently from the base gun they are built on. */
function gunIconImage(base, variant) {
  const draw = GUN_ICON_DRAW[base];
  if (!draw) return '';
  const cv = document.createElement('canvas');
  cv.width = GUN_ICON_PX;
  cv.height = GUN_ICON_PX;
  const c = cv.getContext('2d');
  if (!c) return '';
  c.scale(GUN_ICON_PX / 64, GUN_ICON_PX / 64);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  try {
    draw(c);
  } catch (e) {
    return '';
  }
  if (variant === 'mythic' || variant === 'exotic') {
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = variant === 'mythic' ? 'rgba(255,198,72,.30)' : 'rgba(90,210,255,.28)';
    c.fillRect(0, 0, 64, 64);
    c.globalCompositeOperation = 'source-over';
  }
  try {
    return cv.toDataURL('image/png');
  } catch (e) {
    return '';
  }
}

/* Point every weapon at its picture. Guns keep the SVG only as a fallback. */
(function buildGunIconImages() {
  for (const type in WEAPONS) {
    const base = String(type).replace(/^(mythic_|exotic_)/, '');
    const variant = /^mythic_/.test(type) ? 'mythic' : /^exotic_/.test(type) ? 'exotic' : 'base';
    if (!GUN_ICON_DRAW[base]) continue;
    const key = base + '|' + variant;
    let url = GUN_ICON_URL[key];
    if (url === undefined) {
      url = gunIconImage(base, variant);
      GUN_ICON_URL[key] = url;
    }
    if (url) GUN_ICONS[type] = '<img class="gunIc" alt="" draggable="false" src="' + url + '">';
  }
})();

/* The water arsenal wears the drawn art of the body it is built on, so every
   new gun has a picture without a second art pass. */
const WATER_ICON = {
  tidepistol: 'flintlock', whirlpool: 'pepperbox', riptide: 'repeater',
  driftwood: 'sawedoff', saltburst: 'blunderbuss', coralgun: 'grapeshot',
  saltwind: 'flakgun', undertow: 'musketoon', brine: 'swivelgun',
  tideshot: 'chainshot', geyser: 'mortar', floodlance: 'harpoon',
  squall: 'longrifle', deepwater: 'musket',
};
(function buildWaterIcons() {
  const put = (id, base, variant) => {
    const url = gunIconImage(base, variant || 'base');
    if (url) GUN_ICONS[id] = '<img class="gunIc" alt="" draggable="false" src="' + url + '">';
  };
  for (const id in WATER_ICON) put(id, WATER_ICON[id], 'base');
  for (const id of MYTHIC_WEAPONS) {
    const base = String(id).replace(/^mythic_/, '');
    if (WATER_ICON[base]) put(id, WATER_ICON[base], 'mythic');
  }
  for (const id of EXOTIC_WEAPONS) {
    const base = String(id).replace(/^exotic_/, '');
    if (WATER_ICON[base]) put(id, WATER_ICON[base], 'exotic');
  }
})();
GUN_ICONS.radar = '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor"><circle cx="32" cy="34" r="21" stroke-width="4"/><circle cx="32" cy="34" r="11" stroke-width="2.5" opacity=".55"/><path d="M32 34L47 21" stroke-width="3.5" stroke-linecap="round"/><circle cx="32" cy="34" r="4" fill="currentColor" stroke="none"/><circle cx="45" cy="27" r="2.4" fill="currentColor" stroke="none"/></svg>';
/* Medallions: a ring and a ribbon, one glyph each so a boon slot reads at a
   glance. Drawn flat, no gradients. */
const MEDAL_ART = {
  med_tide: '<path d="M20 38c4-6 8-6 12 0s8 6 12 0" stroke-width="4" fill="none" stroke-linecap="round"/>',
  med_storm: '<path d="M34 12L20 36h9l-3 16 14-24h-9z" stroke-width="3" fill="currentColor" stroke="none"/>',
  med_hunt: '<circle cx="32" cy="34" r="9" stroke-width="3.5" fill="none"/><path d="M32 18v7M32 43v7M16 34h7M41 34h7" stroke-width="3.5" stroke-linecap="round"/>',
  med_shell: '<path d="M32 18l12 5v9c0 8-6 13-12 16-6-3-12-8-12-16v-9z" stroke-width="3.5" fill="none"/>',
};
for (const key in MEDAL_ART) {
  GUN_ICONS[key] = '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-linejoin="round">' +
    '<circle cx="32" cy="34" r="24" stroke-width="4"/>' +
    '<circle cx="32" cy="34" r="19" stroke-width="1.5" opacity=".45"/>' +
    '<path d="M22 6h20l-10 12z" fill="currentColor" stroke="none"/>' +
    MEDAL_ART[key] + '</svg>';
}
GUN_ICONS.regen = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="16" y="16" width="32" height="40" rx="7"/><rect x="25" y="9" width="14" height="8" rx="3"/><rect x="29" y="26" width="6" height="22" fill="#0b1a2b"/><rect x="21" y="34" width="22" height="6" fill="#0b1a2b"/><rect x="20" y="22" width="24" height="3" opacity=".35"/></svg>';
GUN_ICONS.boots = '<svg viewBox="0 0 64 64" fill="currentColor"><path d="M22 8h14v24h9c8 0 13 6 13 14v10H22z"/><rect x="16" y="50" width="40" height="6" rx="3" opacity=".6"/><rect x="26" y="14" width="6" height="3" rx="1.5" fill="#0b1a2b" opacity=".5"/></svg>';
GUN_ICONS.plate = '<svg viewBox="0 0 64 64" fill="currentColor"><path d="M32 6l21 9v17c0 12-9 21-21 26-12-5-21-14-21-26V15z"/><rect x="28" y="21" width="8" height="24" fill="#0b1a2b"/><rect x="20" y="29" width="24" height="8" fill="#0b1a2b"/></svg>';
GUN_ICONS.scav = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="8" y="16" width="48" height="38" rx="4"/><rect x="8" y="27" width="48" height="6" fill="#0b1a2b"/><rect x="28" y="16" width="8" height="38" fill="#0b1a2b"/><rect x="24" y="11" width="16" height="5" rx="2" opacity=".7"/></svg>';
GUN_ICONS.synth = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="8" y="24" width="10" height="20" rx="3"/><rect x="22" y="24" width="10" height="20" rx="3"/><rect x="36" y="24" width="10" height="20" rx="3"/><path d="M52 14l8 16h-9l7 16" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
GUN_ICONS.frag = '<svg viewBox="0 0 64 64" fill="currentColor"><circle cx="32" cy="38" r="13"/><rect x="27" y="16" width="10" height="8" rx="2"/><rect x="30" y="10" width="4" height="7" rx="2"/><rect x="26" y="26" width="12" height="3" opacity=".35"/><circle cx="26" cy="36" r="2.4" fill="#0b1a2b"/><circle cx="38" cy="36" r="2.4" fill="#0b1a2b"/></svg>';
GUN_ICONS.grappler = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="8" y="26" width="26" height="10" rx="2"/><rect x="30" y="29" width="12" height="4" rx="1"/><path d="M42 31h8l4-8h6l-6 10 6 10h-6l-4-8h-8z" opacity=".9"/><rect x="14" y="36" width="10" height="14" rx="2"/><rect x="10" y="20" width="14" height="6" rx="2"/></svg>';

const HEALS = {
  bandage: { name: 'Bandage', icon: 'bandage', time: 0.9, hp: 15, color: '#e8e0d0' },
  mini: { name: 'Shield Mini', icon: 'minishield', time: 1.4, shield: 25, color: '#7fd8ff' },
  shield: { name: 'Shield Potion', icon: 'shield', time: 2.6, shield: 50, color: '#3fa9f5' },
  slurp: { name: 'Slurp Juice', icon: 'chugjug', time: 2.0, hp: 25, shield: 25, color: '#b06bff' },
  chug: { name: 'Chug Jug', icon: 'chugjug', time: 4.2, hp: 100, shield: 100, color: '#7d5bff' },
};

const GRENADES = {
  shockwave: { name: 'Shockwave Grenade', icon: 'shockwave', color: '#7fd6ff', radius: 12, force: 54 },
  impulse: { name: 'Impulse Grenade', icon: 'impulse', color: '#5eead4', radius: 9, force: 68, selfOnly: true },
  frag: { name: 'Frag Grenade', icon: 'frag', color: '#ff8c42', radius: 7.5, force: 26, dmg: 72 },
};

/* Pocket abilities — pick one before each match. */
const POCKETS = {
  shock: { name: 'Pocket Shockwave', short: 'SHOCK', icon: 'shockwave', cd: 15, color: '#7fd6ff', desc: 'Launches you and everyone near it.' },
  bubble: { name: 'Shield Bubble Jr', short: 'BUBBLE', icon: 'bubble', cd: 22, color: '#6bd0ff', desc: 'A dome you can walk through, but bullets cannot.' },
  mist: { name: 'Med Mist', short: 'MIST', icon: 'mist', cd: 24, color: '#7dffb0', desc: 'Healing smoke — restores health and shield.' },
};

const bubbles = [];
const mists = [];

function rarityRoll(bonus) {
  const r = Math.random() + (bonus || 0);
  if (r > 0.97) return 4;
  if (r > 0.85) return 3;
  if (r > 0.62) return 2;
  if (r > 0.34) return 1;
  return 0;
}

function makeWeapon(type, rarity) {
  const w = WEAPONS[type];
  return { kind: 'weapon', type, rarity, mag: w.mag, name: RARITY[rarity].name + ' ' + w.name };
}function makeHeal(type, count) {
  return { kind: 'heal', type, count: count || 1, name: HEALS[type].name };
}
function makeAmmo(ammoType, count) {
  return { kind: 'ammo', ammoType, count };
}
function makeGold(n) {
  return { kind: 'gold', amount: n || 50, name: 'Gold Bars' };
}
function makeGrenade(type, count) {
  return { kind: 'grenade', type, count: count || 1, name: GRENADES[type].name };
}
const GRAPPLER_USES = 15;
const GRAPPLER_RANGE = 70;
function makeGrappler() {
  return { kind: 'grappler', type: 'grappler', count: GRAPPLER_USES, name: 'Grappler' };
}

/* A chest in twenty holds the deep pearl. Picking it up puts it in your boon
   slots — it only pays out if you go on to win that match with it. */
const DEEP_PEARL_CHANCE = 0.05;
function makeToken() {
  return { kind: 'token', name: 'Deep Pearl' };
}

/* -------------------------------------------------------------------------
   BOONS
   Passives that live outside your five slots. Nothing to fire, nothing to
   use up: pick one up and it is yours for the match, drop nothing, lose
   nothing. Each one shows as an icon beside the hotbar, and the inventory
   screen spells out what it does.
   ------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------
   SPRITES
   Collectible companions. One is equipped in the menu and gives a passive
   Sprite Power for the whole match; the rest are found as pods in a match and
   can be equipped from the Sprites tab. They level from 1 to 5 (Mastered).
   ------------------------------------------------------------------------- */
const SPRITES = {
  ember: { name: 'Ember', rarity: 2, color: '#ff8a3d', power: 'dmg', desc: '+12% WEAPON DAMAGE' },
  brisk: { name: 'Brisk', rarity: 2, color: '#7fe3ff', desc: 'RELOAD 20% FASTER', power: 'reload' },
  glimmer: { name: 'Glimmer', rarity: 3, color: '#ff9ad5', desc: 'START EVERY MATCH WITH 25 SHIELD', power: 'shield' },
  nix: { name: 'Nix', rarity: 3, color: '#b18cff', desc: 'ELIMINATIONS RESTORE 30 SHIELD', power: 'siphon' },
  pulse: { name: 'Pulse', rarity: 4, color: '#ffd451', desc: '+15% FIRE RATE', power: 'rpm' },
  tide: { name: 'Tide', rarity: 4, color: '#5fd0ff', desc: '+25 MAX HEALTH', power: 'hp' },
  grim: { name: 'Grim', rarity: 5, color: '#c8a2ff', desc: 'ELIMINATIONS GRANT 50 SHIELD', power: 'grim' },
  lumen: { name: 'Lumen', rarity: 6, color: '#fff1a8', desc: 'FIRST SHOT AFTER A RELOAD HITS DOUBLE', power: 'lumen' },
};
const SPRITE_IDS = Object.keys(SPRITES);
const SPRITE_XP_STEPS = [0, 100, 250, 500, 1000];
const SPRITE_STARTERS = ['ember', 'brisk', 'nix'];

function spriteXP(id) {
  const rec = profile && profile.sprites ? profile.sprites[id] : null;
  return rec && rec.xp ? rec.xp : 0;
}

function spriteLevel(id) {
  const xp = spriteXP(id);
  let lv = 1;
  for (let i = 1; i < SPRITE_XP_STEPS.length; i++) if (xp >= SPRITE_XP_STEPS[i]) lv = i + 1;
  return lv;
}

function ownsSprite(id) {
  return !!(profile && profile.sprites && profile.sprites[id]);
}

function spriteGainXP(id, amount) {
  if (!id || !amount) return;
  profile.sprites = profile.sprites || {};
  const rec = profile.sprites[id] || (profile.sprites[id] = { xp: 0 });
  const before = spriteLevel(id);
  rec.xp = Math.max(0, (rec.xp || 0) + amount);
  const after = spriteLevel(id);
  saveProfile();
  if (after > before && after === 5) toast(SPRITES[id].name.toUpperCase() + ' MASTERED', 'sub');
}

/* Keeps max health honest when a Sprite with the health power comes or goes. */
function refreshSpriteHealth() {
  const baseHp = mod('glass') ? 55 : 100;
  const max = baseHp + (hasSpritePower('hp') ? 25 : 0);
  if (max !== player.maxHp) {
    player.maxHp = max;
    player.hp = Math.min(player.hp, max);
  }
}

function dropBackSprite() {
  if (!player.spriteId) return;
  const old = player.spriteId;
  player.spriteId = '';
  player.spriteExtracted = false;
  refreshSpriteHealth();
  spawnLoot(player.pos.x + rand(-1, 1), player.pos.y + 0.4, player.pos.z + rand(-1, 1), makeSpritePod(old));
  renderBoonList();
}

function equipBackSprite() {
  const it = currentItem();
  if (!it || it.kind !== 'sprite') return;
  const id = it.spriteId;
  if (!SPRITES[id]) return;
  if (player.spriteId) dropBackSprite();
  player.inv[player.slot] = null;
  player.spriteId = id;
  player.spriteExtracted = false;
  refreshSpriteHealth();
  if (hasSpritePower('shield')) player.shield = Math.min(player.maxShield, player.shield + 25);
  player.lumenReady = hasSpritePower('lumen');
  refreshHotbar();
  renderBoonList();
  sfx('unlock');
  toast('SPRITE ON YOUR BACK · ' + SPRITES[id].name.toUpperCase(), 'sub');
}

const ACTIVE_SPRITE_POWER = {};
function activeSpritePower() {
  const id = player.spriteId;
  if (!id || !SPRITES[id]) return '';
  return SPRITES[id].power;
}
function hasSpritePower(power) { return activeSpritePower() === power; }

/* One small blob of a creature, drawn two ways: filled when owned, outline
   only when it is still missing from the collection. */
function spriteArt(id, outline) {
  const s = SPRITES[id] || SPRITES.ember;
  const body = outline ? 'none' : s.color;
  const stroke = outline ? 'rgba(255,255,255,.3)' : s.color;
  const eye = outline ? 'rgba(255,255,255,.22)' : '#0b1a2b';
  return '<svg viewBox="0 0 64 64" fill="none">' +
    '<ellipse cx="32" cy="39" rx="18" ry="16" fill="' + body + '" stroke="' + stroke + '" stroke-width="2"/>' +
    '<path d="M18 27l-2-11 12 6z" fill="' + body + '" stroke="' + stroke + '" stroke-width="2" stroke-linejoin="round"/>' +
    '<path d="M46 27l2-11-12 6z" fill="' + body + '" stroke="' + stroke + '" stroke-width="2" stroke-linejoin="round"/>' +
    '<ellipse cx="25" cy="37" rx="3.4" ry="4" fill="' + eye + '"/>' +
    '<ellipse cx="39" cy="37" rx="3.4" ry="4" fill="' + eye + '"/>' +
    '<path d="M27 46q5 4 10 0" stroke="' + eye + '" stroke-width="2" stroke-linecap="round"/>' +
    '</svg>';
}

const BOONS = {
  radar: { name: 'Rift Radar', color: '#7dffb0', icon: 'radar', desc: 'EVERY ENEMY ON THE MINIMAP' },
  regen: { name: 'Regen Cell', color: '#9be7ff', icon: 'regen', desc: 'SHIELD REGENERATES OUT OF COMBAT' },
  boots: { name: 'Swift Boots', color: '#ffd451', icon: 'boots', desc: '+12% MOVE SPEED' },
  plate: { name: 'Guardian Plate', color: '#c8a2ff', icon: 'plate', desc: '-15% DAMAGE TAKEN' },
  scav: { name: 'Scavenger', color: '#d8a86a', icon: 'scav', desc: '+50% WOOD FROM CHESTS' },
  synth: { name: 'Ammo Synth', color: '#8fd6ff', icon: 'synth', desc: 'RESERVE AMMO REFILLS' },
  token: { name: 'Deep Pearl', color: '#ffd451', icon: 'token', desc: 'WIN THE MATCH TO CLAIM THE WHOLE SHOP' },
  // ---- medallions: boss loot, one ability each, worn in a boon slot ----
  med_tide: { name: 'Tideheart Medallion', color: '#5ce1ff', icon: 'medal_tide', medal: true, desc: 'HEALS 2 HP A SECOND WHILE YOU SWIM' },
  med_storm: { name: 'Storm Eye Medallion', color: '#b48cff', icon: 'medal_storm', medal: true, desc: 'HALVES STORM DAMAGE' },
  med_hunt: { name: 'Hunter Medallion', color: '#ffd27a', icon: 'medal_hunt', medal: true, desc: 'EVERY ENEMY ON THE MINIMAP' },
  med_shell: { name: 'Ironshell Medallion', color: '#ff9f6a', icon: 'medal_shell', medal: true, desc: '-25% DAMAGE TAKEN, ON TOP OF A PLATE' },
};
/* The token never rolls as a random boon — it only comes out of a chest. */
const BOON_TYPES = ['radar', 'regen', 'boots', 'plate', 'scav', 'synth'];
/* Medallions never roll either: a boss leaves one behind when it falls. */
const MEDALLIONS = ['med_tide', 'med_storm', 'med_hunt', 'med_shell'];

function makeBoon(type) {
  const key = BOONS[type] ? type : 'radar';
  return { kind: 'boon', type: key, name: BOONS[key].name };
}

function makeSpritePod(id) {
  const key = SPRITES[id] ? id : 'ember';
  return { kind: 'sprite', spriteId: key, name: SPRITES[key].name + ' Sprite' };
}

/* Once picked up a boon cannot be dropped or taken away. */
function addBoon(type) {
  const key = BOONS[type] ? type : 'radar';
  if (!player.boons) player.boons = [];
  if (player.boons.indexOf(key) >= 0) return false;
  player.boons.push(key);
  renderBoons();
  renderBoonList();
  return true;
}

function hasBoon(type) {
  return !!(player.boons && player.boons.indexOf(type) >= 0);
}

/* The icons that sit beside the hotbar. */
function renderBoons() {
  const el = document.getElementById('boons');
  if (!el) return;
  el.innerHTML = '';
  const list = player.boons || [];
  for (let i = 0; i < list.length; i++) {
    const b = BOONS[list[i]];
    if (!b) continue;
    const d = document.createElement('div');
    d.className = 'boon';
    d.style.color = b.color;
    d.title = b.name;
    d.innerHTML = GUN_ICONS[b.icon] || '';
    el.appendChild(d);
  }
}

/* The list inside the inventory panel, where each one explains itself. */
function renderBoonList() {
  const el = document.getElementById('boonList');
  if (!el) return;
  el.innerHTML = '';
  let any = false;
  if (player.spriteId && SPRITES[player.spriteId]) {
    const sp = SPRITES[player.spriteId];
    const lv = spriteLevel(player.spriteId);
    const d = document.createElement('div');
    d.className = 'boonRow';
    d.innerHTML = '<div class="bi" style="color:' + sp.color + '">' + spriteArt(player.spriteId, false) + '</div>' +
      '<div class="bt"><div class="bn">' + sp.name + ' · SPRITE · ' + (lv >= 5 ? 'MASTERED' : 'LV ' + lv) + '</div>' +
      '<div class="bd">' + sp.desc + '</div></div>';
    el.appendChild(d);
    any = true;
  }
  const list = player.boons || [];
  for (let i = 0; i < list.length; i++) {
    const b = BOONS[list[i]];
    if (!b) continue;
    const d = document.createElement('div');
    d.className = 'boonRow';
    d.innerHTML = '<div class="bi" style="color:' + b.color + '">' + (GUN_ICONS[b.icon] || '') + '</div>' +
      '<div class="bt"><div class="bn">' + b.name + '</div><div class="bd">' + b.desc + '</div></div>';
    el.appendChild(d);
    any = true;
  }
  if (!any) {
    el.innerHTML = '<div class="boonEmpty">No boons yet — they drop on the floor and in chests.</div>';
  }
}

function itemIconHTML(item) {
  if (!item) return GUN_ICONS.pistol;
  if (item.kind === 'weapon') return GUN_ICONS[item.type] || GUN_ICONS.pistol;
  if (item.kind === 'heal') return GUN_ICONS[HEALS[item.type].icon];
  if (item.kind === 'grenade') return GUN_ICONS[GRENADES[item.type].icon];
  if (item.kind === 'grappler') return GUN_ICONS.grappler;
  if (item.kind === 'boon') return GUN_ICONS[BOONS[item.type].icon] || GUN_ICONS.ammo;
  if (item.kind === 'sprite') return spriteArt(item.spriteId, false);
  if (item.kind === 'token') return GUN_ICONS.token;
  return GUN_ICONS.ammo;
}
function itemColor(item) {
  if (!item) return '#8a97a5';
  if (item.kind === 'weapon') return RARITY[item.rarity].color;
  if (item.kind === 'heal') return HEALS[item.type].color;
  if (item.kind === 'grenade') return GRENADES[item.type].color;
  if (item.kind === 'grappler') return '#7dffb0';
  if (item.kind === 'gold') return '#ffc844';
  if (item.kind === 'boon') return BOONS[item.type].color;
  if (item.kind === 'sprite') return SPRITES[item.spriteId].color;
  if (item.kind === 'token') return '#ffd451';
  return '#c9c9c9';
}
function itemLabel(item) {
  if (!item) return '';
  if (item.kind === 'weapon') return item.name;
  if (item.kind === 'heal') return HEALS[item.type].name;
  if (item.kind === 'grenade') return GRENADES[item.type].name;
  if (item.kind === 'grappler') return 'Grappler';
  if (item.kind === 'ammo') return item.ammoType ? String(item.ammoType).toUpperCase() + ' Ammo' : 'Ammo';
  if (item.kind === 'gold') return 'Gold Bars';
  if (item.kind === 'boon') return BOONS[item.type].name;
  if (item.kind === 'sprite') return SPRITES[item.spriteId].name + ' Sprite';
  if (item.kind === 'token') return 'Deep Pearl';
  return 'Item';
}
function itemMeta(item) {
  if (!item) return '';
  if (item.kind === 'weapon') return WEAPONS[item.type].name + (weaponUsesAmmo(item) ? ' · ' + (item.mag || 0) + ' rds' : ' · ∞ cells');
  if (item.kind === 'gold') return item.amount + ' gold bars';
  if (item.kind === 'heal' || item.kind === 'grenade' || item.kind === 'grappler') return 'x' + item.count;
  if (item.kind === 'boon') return 'BOON · ' + BOONS[item.type].desc;
  if (item.kind === 'sprite') return 'SPRITE · ' + SPRITES[item.spriteId].desc;
  if (item.kind === 'token') return 'WIN THE MATCH TO CLAIM IT';
  return '';
}
function itemColorHex(item) {
  return parseInt(itemColor(item).slice(1), 16);
}

/* =========================================================================
   PLAYER
   ========================================================================= */
const player = {
  pos: new THREE.Vector3(0, 40, 0),
  vel: new THREE.Vector3(),
  yaw: 0,
  pitch: -0.1,
  hp: 100, maxHp: 100,
  shield: 0, maxShield: 100,
  overshield: 50, maxOvershield: 50,
  lastDamage: -99,
  pocketCd: 0,
  alive: true,
  onGround: false,
  dropping: false,
  team: 0,
  knocked: false,
  bleed: 0,
  reviveT: 0,
  out: false,
  channel: null,
  gunLevel: 0,
  driving: null,
  inBus: false,
  swimming: false,
  inv: [null, null, null, null, null],
  boons: [],
  slot: 0,
  ammo: { light: 0, medium: 0, heavy: 0, shells: 0 },
  wood: 400,
  gold: 0,
  kills: 0, damage: 0,
  nextFire: 0,
  heat: 0, ventEnd: 0, overheated: false, overheatWarnAt: -99,
  reloading: false, reloadEnd: 0,
  using: null, useEnd: 0, useStart: 0,
  lastHitBy: '',
  rig: null,
};

let aimDown = false;
let rigYaw = 0;
const LOOK_SENS = 0.0026;

const input = {
  fwd: 0, right: 0,
  jump: false, fire: false, fireJust: false,
  sprint: false, lookDX: 0, lookDY: 0,
};

/* ---------------------------------------------------------------------------
   CHARACTER RIG
   Arms are two-segment chains (shoulder, elbow, hand) so they bend instead of
   swinging like planks, and the weapon hangs off the gun hand so it is held
   rather than floating in front of the chest. The camera sits over the rig's
   right shoulder, so local -x is the side facing the player: that hand carries
   the gun and the animation is actually in view.
   --------------------------------------------------------------------------- */
const ARM_UPPER = 0.34;
const ARM_LOWER = 0.30;
const GUN_LEVEL = 1.58;   // mount pitch that cancels the rest arm bend
const GUN_LIFT = 0.16;    // bore line above the palm
const GUN_FWD = 0.16;     // keeps the wrist clear of the stock

/* Rest and aim poses. Both keep the same net arm bend, so the weapon stays
   level while the shoulder opens out. */
const POSE = {
  gunRest: { sh: -0.62, el: -0.96 },
  gunAim: { sh: -1.34, el: -0.24 },
  offRest: { sh: -0.50, el: -1.30 },
  offAim: { sh: -1.30, el: -0.36 },
};

function buildArm(sleeve, skin, accent, side) {
  const root = new THREE.Group();
  root.position.set(side * 0.42, 1.40, 0.0);

  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.17, ARM_UPPER, 0.19), mat(sleeve, true));
  upper.position.y = -ARM_UPPER * 0.5;
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.1, 0.21), mat(accent, true));
  pad.position.y = -ARM_UPPER + 0.03;
  root.add(upper, pad);

  const elbow = new THREE.Group();
  elbow.position.y = -ARM_UPPER;
  const lower = new THREE.Mesh(new THREE.BoxGeometry(0.15, ARM_LOWER, 0.17), mat(sleeve, true));
  lower.position.y = -ARM_LOWER * 0.5;
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.15, 0.18), mat(skin, true));
  hand.position.y = -ARM_LOWER - 0.06;
  elbow.add(lower, hand);
  root.add(elbow);

  return { root, elbow, hand };
}

function makeRig(shirt, pants, skin, accent) {
  if (accent === undefined) accent = 0x1b2430;
  const g = new THREE.Group();
  const body = new THREE.Group();   // torso, head and arms bob as one
  g.add(body);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.84, 0.44), mat(shirt, true));
  torso.position.y = 1.08;
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.42, 0.46), mat(accent, true));
  chest.position.y = 1.18;
  const hip = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.2, 0.4), mat(accent, true));
  hip.position.y = 0.72;

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44), mat(skin, true));
  head.position.y = 1.76;
  const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.18, 0.48), mat(accent, true));
  helmet.position.y = 1.94;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.04), mat(0x0a0f16, true));
  visor.position.set(0, 1.78, 0.23);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.6, 0.26), mat(0x2f3a4a, true));
  pack.position.set(0, 1.12, -0.36);

  const gunArm = buildArm(shirt, skin, accent, -1);
  const offArm = buildArm(shirt, skin, accent, 1);
  gunArm.root.rotation.x = POSE.gunRest.sh;
  gunArm.root.rotation.z = 0.14;       // held a little across the chest
  gunArm.elbow.rotation.x = POSE.gunRest.el;
  offArm.root.rotation.x = POSE.offRest.sh;
  offArm.root.rotation.z = -0.18;      // support hand reaches for the gun
  offArm.elbow.rotation.x = POSE.offRest.el;
  body.add(gunArm.root, offArm.root);

  const shL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.36), mat(accent, true));
  shL.position.set(-0.5, 1.42, 0.02);
  const shR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.36), mat(accent, true));
  shR.position.set(0.5, 1.42, 0.02);

  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.74, 0.28), mat(pants, true));
  legL.position.set(-0.2, 0.4, 0);
  const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.36), mat(accent, true));
  bootL.position.set(0, -0.36, 0.03);
  legL.add(bootL);

  const legR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.74, 0.28), mat(pants, true));
  legR.position.set(0.2, 0.4, 0);
  const bootR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.36), mat(accent, true));
  bootR.position.set(0, -0.36, 0.03);
  legR.add(bootR);

  // The mount is parented to the gun hand, so the weapon travels with the arm.
  const mount = new THREE.Group();
  mount.rotation.x = GUN_LEVEL;
  gunArm.hand.add(mount);

  const flash = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 6, 4),
    new THREE.MeshBasicMaterial({ color: 0xffd97a, map: TEX.glow || null, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  mount.add(flash);

  body.add(torso, chest, hip, head, helmet, visor, pack, shL, shR);
  g.add(body, legL, legR);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  flash.castShadow = false;

  return {
    group: g, body, legL, legR,
    armGun: gunArm.root, elbowGun: gunArm.elbow, handGun: gunArm.hand,
    armOff: offArm.root, elbowOff: offArm.elbow,
    mount, flash, weaponType: null, muzzleZ: 0.6,
    flashT: 0, kickT: 0, aimBlend: 0, switchT: 0,
  };
}

/* --- one blocky 3D model per gun, built from primitives. Everything is
   modelled around the bore line (y = 0, z = 0 sits in the grip) and the
   returned tip is the muzzle, which is where the flash and tracer start. --- */
function buildWeaponModel(type) {
  const raw = type;
  if (SPECIAL_BASE[type]) type = SPECIAL_BASE[type];
  const gold = raw.indexOf('mythic') === 0;
  const neon = raw.indexOf('exotic') === 0;

  const g = new THREE.Group();
  const metal = mat(0x2b3038, true);
  const dark = mat(0x161c22, true);
  const poly = mat(0x3d4450, true);
  const steel = mat(0x4d5665, true);
  const wood = mat(0x8b5a2f, true);
  const accent = gold ? mat(0xf2c14e, true) : neon ? mat(0x3ff5ff, true) : mat(0x6d7787, true);
  const glass = new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.85 });
  const glowRed = new THREE.MeshBasicMaterial({ color: 0xff4d5e });
  const glowTeal = new THREE.MeshBasicMaterial({ color: 0x5eead4 });

  function box(w, h, d, m, x, y, z, rx, ry, rz) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx || 0, ry || 0, rz || 0);
    mesh.castShadow = true;
    g.add(mesh);
    return mesh;
  }
  function cyl(r1, r2, h, m, x, y, z, axis) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 8), m);
    c.position.set(x, y, z);
    if (axis === 'z') c.rotation.x = Math.PI / 2;
    else if (axis === 'x') c.rotation.z = Math.PI / 2;
    c.castShadow = true;
    g.add(c);
    return c;
  }
  // a few rail notches, so rifles read as rifles even from behind
  function rail(x, z, len) {
    for (let i = 0; i < 4; i++) box(0.05, 0.022, len * 0.16, dark, x, 0.1, z - len / 2 + (i + 0.5) * (len / 4));
  }

  let tip = 0.6;

  if (type === 'pistol') {
    box(0.075, 0.1, 0.32, metal, 0, 0.01, 0.02);          // slide
    box(0.07, 0.06, 0.22, dark, 0, -0.07, 0.0);           // frame
    cyl(0.026, 0.026, 0.08, steel, 0, 0.02, 0.22, 'z');   // barrel crown
    box(0.08, 0.26, 0.11, poly, 0, -0.2, -0.08, 0.2);     // grip
    box(0.03, 0.05, 0.1, dark, 0, -0.09, 0.1);            // trigger guard
    box(0.02, 0.03, 0.025, accent, 0, 0.075, 0.16);       // front sight
    box(0.04, 0.03, 0.025, accent, 0, 0.075, -0.1);       // rear sight
    tip = 0.26;
  } else if (type === 'silenced') {
    box(0.075, 0.1, 0.28, metal, 0, 0.01, 0.0);
    box(0.07, 0.06, 0.22, dark, 0, -0.07, -0.02);
    box(0.08, 0.26, 0.11, poly, 0, -0.2, -0.1, 0.2);
    box(0.02, 0.04, 0.09, dark, 0, -0.09, 0.08);
    cyl(0.05, 0.05, 0.34, dark, 0, 0.02, 0.3, 'z');       // suppressor body
    cyl(0.054, 0.054, 0.03, accent, 0, 0.02, 0.46, 'z');  // end cap
    box(0.045, 0.03, 0.025, accent, 0, 0.075, -0.08);     // tall rear sight
    tip = 0.48;
  } else if (type === 'smg') {
    box(0.1, 0.16, 0.4, metal, 0, 0.0, 0.0);              // receiver
    box(0.09, 0.09, 0.2, poly, 0, -0.02, 0.26);           // handguard
    cyl(0.025, 0.025, 0.16, dark, 0, 0.02, 0.44, 'z');    // barrel
    box(0.05, 0.05, 0.05, accent, 0, 0.02, 0.5);          // muzzle
    box(0.08, 0.24, 0.1, poly, 0, -0.2, 0.0, 0.12);       // magazine
    box(0.06, 0.17, 0.08, dark, 0, -0.15, -0.08, 0.1);    // grip
    box(0.03, 0.03, 0.18, accent, 0, 0.095, 0.06);        // top rail
    box(0.09, 0.07, 0.12, dark, 0, 0.0, -0.26);           // stock hinge
    box(0.05, 0.13, 0.05, dark, 0, -0.03, -0.34);         // folded stock
    tip = 0.52;
  } else if (type === 'tacsmg') {
    box(0.1, 0.16, 0.38, metal, 0, 0.0, 0.0);
    box(0.09, 0.09, 0.22, poly, 0, -0.02, 0.28);
    cyl(0.023, 0.023, 0.24, dark, 0, 0.02, 0.46, 'z');
    box(0.07, 0.06, 0.08, accent, 0, 0.02, 0.58);         // muzzle brake
    box(0.08, 0.28, 0.1, poly, 0, -0.21, 0.02, 0.1);      // long magazine
    box(0.05, 0.12, 0.05, dark, 0, -0.14, 0.16, -0.4);    // angled foregrip
    box(0.06, 0.16, 0.08, dark, 0, -0.14, -0.12);
    box(0.06, 0.07, 0.1, dark, 0, 0.13, 0.02);            // reflex housing
    box(0.05, 0.05, 0.015, glass, 0, 0.14, 0.07);         // lens
    box(0.05, 0.2, 0.06, dark, 0, -0.02, -0.28);
    tip = 0.64;
  } else if (type === 'drum') {
    box(0.11, 0.15, 0.44, metal, 0, 0.0, 0.0);            // receiver
    box(0.1, 0.1, 0.3, wood, 0, -0.01, -0.32);            // buttstock
    box(0.09, 0.12, 0.28, wood, 0, -0.02, 0.24);          // foregrip
    cyl(0.028, 0.028, 0.36, dark, 0, 0.03, 0.52, 'z');    // barrel
    cyl(0.034, 0.034, 0.08, steel, 0, 0.03, 0.68, 'z');   // compensator
    cyl(0.17, 0.17, 0.1, dark, 0, -0.18, -0.02, 'x');     // drum magazine
    cyl(0.06, 0.06, 0.12, accent, 0, -0.18, -0.02, 'x');  // drum hub
    box(0.06, 0.15, 0.08, wood, 0, -0.14, -0.16, 0.1);    // grip
    box(0.05, 0.06, 0.08, accent, 0, 0.1, -0.1);          // rear sight
    tip = 0.74;
  } else if (type === 'ar') {
    box(0.09, 0.13, 0.5, metal, 0, 0.01, 0.0);            // upper receiver
    box(0.08, 0.1, 0.26, poly, 0, -0.01, -0.16);          // lower
    box(0.075, 0.07, 0.28, poly, 0, 0.0, 0.34);           // handguard
    rail(0, 0.34, 0.26);
    cyl(0.022, 0.022, 0.3, dark, 0, 0.02, 0.54, 'z');     // barrel
    box(0.03, 0.09, 0.03, dark, 0, 0.1, 0.42);            // front post
    box(0.05, 0.05, 0.05, dark, 0, 0.095, -0.1);          // rear sight
    box(0.07, 0.22, 0.095, dark, 0, -0.17, 0.04, 0.22);   // magazine
    box(0.065, 0.14, 0.085, dark, 0, -0.26, 0.0, 0.42);
    box(0.06, 0.17, 0.08, poly, 0, -0.13, -0.14, 0.14);   // grip
    cyl(0.032, 0.035, 0.14, dark, 0, 0.01, -0.32, 'z');   // buffer tube
    box(0.07, 0.13, 0.18, poly, 0, -0.01, -0.44);         // stock
    tip = 0.7;
  } else if (type === 'heavyar') {
    box(0.11, 0.16, 0.54, metal, 0, 0.01, 0.0);
    box(0.1, 0.12, 0.28, poly, 0, -0.01, -0.2);
    box(0.12, 0.1, 0.3, poly, 0, 0.0, 0.34);              // bulky handguard
    rail(0, 0.34, 0.28);
    cyl(0.032, 0.03, 0.36, dark, 0, 0.02, 0.56, 'z');
    box(0.1, 0.09, 0.1, accent, 0, 0.02, 0.76);           // muzzle brake
    box(0.09, 0.3, 0.12, dark, 0, -0.2, 0.06, 0.16);      // heavy magazine
    box(0.07, 0.18, 0.09, poly, 0, -0.14, -0.16, 0.14);
    box(0.09, 0.15, 0.24, poly, 0, -0.01, -0.46);
    box(0.03, 0.1, 0.03, accent, 0, 0.105, 0.44);
    tip = 0.82;
  } else if (type === 'burst') {
    box(0.09, 0.14, 0.5, metal, 0, 0.01, 0.0);
    cyl(0.022, 0.022, 0.4, dark, 0, 0.02, 0.5, 'z');
    box(0.06, 0.06, 0.06, accent, 0, 0.02, 0.72);         // flash hider
    box(0.05, 0.05, 0.3, dark, 0, 0.14, 0.08);            // carry handle
    box(0.04, 0.08, 0.04, dark, 0, 0.09, -0.06);
    box(0.04, 0.08, 0.04, dark, 0, 0.09, 0.22);
    box(0.07, 0.22, 0.09, dark, 0, -0.17, 0.04, 0.1);
    box(0.06, 0.16, 0.08, poly, 0, -0.13, -0.16, 0.12);
    box(0.08, 0.12, 0.22, poly, 0, 0.0, -0.4);
    box(0.075, 0.09, 0.24, poly, 0, -0.02, 0.3);
    tip = 0.76;
  } else if (type === 'lmg') {
    box(0.13, 0.17, 0.5, metal, 0, 0.01, 0.0);
    box(0.13, 0.16, 0.22, poly, 0, 0.0, -0.3);            // rear housing
    cyl(0.03, 0.03, 0.46, dark, 0, 0.02, 0.48, 'z');
    cyl(0.042, 0.042, 0.1, accent, 0, 0.02, 0.7, 'z');    // muzzle
    box(0.1, 0.26, 0.22, dark, 0.13, -0.1, 0.02);         // side ammo box
    box(0.07, 0.18, 0.08, poly, 0, -0.15, -0.14, 0.12);
    box(0.03, 0.26, 0.03, dark, -0.07, -0.16, 0.42, 0, 0, 0.34);  // bipod
    box(0.03, 0.26, 0.03, dark, 0.07, -0.16, 0.42, 0, 0, -0.34);
    rail(0, 0.12, 0.3);
    box(0.04, 0.1, 0.06, dark, 0, 0.11, -0.18);
    tip = 0.78;
  } else if (type === 'holo') {
    box(0.09, 0.14, 0.54, metal, 0, 0.01, 0.0);
    box(0.09, 0.1, 0.36, poly, 0, 0.0, 0.34);             // long handguard
    rail(0, 0.34, 0.32);
    cyl(0.023, 0.023, 0.26, dark, 0, 0.02, 0.56, 'z');
    box(0.08, 0.1, 0.12, dark, 0, 0.14, 0.04);            // holo housing
    box(0.06, 0.06, 0.015, glass, 0, 0.15, 0.1);          // reticle glass
    box(0.07, 0.24, 0.1, dark, 0, -0.18, 0.06, 0.18);
    box(0.06, 0.17, 0.08, poly, 0, -0.15, -0.16, 0.12);
    box(0.08, 0.13, 0.22, poly, 0, 0.0, -0.42);
    tip = 0.72;
  } else if (type === 'hunting') {
    box(0.09, 0.12, 0.34, metal, 0, 0.0, -0.06);          // receiver
    cyl(0.024, 0.024, 0.72, dark, 0, 0.02, 0.32, 'z');    // barrel
    box(0.1, 0.16, 0.34, wood, 0, -0.02, -0.34);          // buttstock
    box(0.09, 0.1, 0.32, wood, 0, -0.02, 0.2);            // forend
    box(0.06, 0.1, 0.08, wood, 0, -0.12, -0.16, 0.12);    // wrist
    cyl(0.028, 0.028, 0.16, dark, 0, 0.1, -0.04, 'z');    // scope body
    cyl(0.036, 0.036, 0.03, steel, 0, 0.1, 0.04, 'z');
    cyl(0.036, 0.036, 0.03, steel, 0, 0.1, -0.12, 'z');
    box(0.04, 0.05, 0.02, glass, 0, 0.1, 0.055);
    cyl(0.012, 0.012, 0.12, accent, 0.075, 0.0, -0.1, 'x'); // bolt handle
    box(0.02, 0.03, 0.03, dark, 0.13, 0.0, -0.12);
    tip = 0.7;
  } else if (type === 'sniper') {
    box(0.09, 0.13, 0.36, metal, 0, 0.0, -0.02);
    cyl(0.024, 0.022, 0.94, dark, 0, 0.02, 0.42, 'z');    // long barrel
    cyl(0.032, 0.032, 0.08, accent, 0, 0.02, 0.86, 'z');  // muzzle
    box(0.11, 0.16, 0.34, poly, 0, -0.02, -0.4);          // skeleton stock
    box(0.06, 0.12, 0.08, dark, 0, -0.12, -0.16, 0.1);
    cyl(0.055, 0.05, 0.4, dark, 0, 0.14, 0.04, 'z');      // big scope
    cyl(0.062, 0.062, 0.04, steel, 0, 0.14, 0.24, 'z');   // objective
    box(0.045, 0.045, 0.02, glass, 0, 0.14, 0.26);
    cyl(0.03, 0.03, 0.06, accent, 0, 0.1, -0.1, 'y');     // elevation turret
    cyl(0.02, 0.02, 0.06, dark, 0.065, 0.14, -0.04, 'x'); // windage turret
    box(0.02, 0.03, 0.12, accent, 0.07, 0.02, -0.06);     // bolt handle
    box(0.03, 0.3, 0.03, dark, -0.06, -0.18, 0.56, 0, 0, 0.3);   // bipod
    box(0.03, 0.3, 0.03, dark, 0.06, -0.18, 0.56, 0, 0, -0.3);
    tip = 0.9;
  } else if (type === 'thermal') {
    box(0.1, 0.15, 0.42, metal, 0, 0.0, -0.02);
    cyl(0.026, 0.024, 0.88, dark, 0, 0.02, 0.4, 'z');
    cyl(0.036, 0.036, 0.1, steel, 0, 0.02, 0.8, 'z');
    box(0.11, 0.17, 0.34, poly, 0, -0.02, -0.42);
    box(0.06, 0.12, 0.08, dark, 0, -0.12, -0.18, 0.1);
    box(0.115, 0.14, 0.32, dark, 0, 0.15, 0.04);          // thermal block
    box(0.095, 0.095, 0.02, glowTeal, 0, 0.15, 0.21);     // lens
    box(0.055, 0.05, 0.03, glowRed, 0, 0.15, -0.13);      // status lamp
    box(0.03, 0.05, 0.1, accent, 0.075, 0.15, 0.0);       // side dial
    box(0.045, 0.07, 0.1, accent, 0, 0.06, -0.16);
    box(0.03, 0.14, 0.03, dark, -0.06, -0.14, 0.5, 0, 0, 0.26);
    box(0.03, 0.14, 0.03, dark, 0.06, -0.14, 0.5, 0, 0, -0.26);
    tip = 0.86;
  } else if (type === 'lever') {
    box(0.09, 0.13, 0.3, metal, 0, 0.0, -0.08);
    cyl(0.022, 0.022, 0.76, dark, 0, 0.03, 0.3, 'z');     // barrel
    cyl(0.02, 0.02, 0.5, accent, 0, -0.05, 0.2, 'z');     // tube magazine
    box(0.1, 0.15, 0.4, wood, 0, -0.01, -0.36);           // stock
    box(0.09, 0.09, 0.34, wood, 0, -0.02, 0.26);          // forend
    box(0.05, 0.16, 0.07, wood, 0, -0.13, -0.14, 0.2);    // wrist
    box(0.03, 0.06, 0.03, accent, 0, 0.1, -0.18);         // hammer
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 6, 12, Math.PI * 1.2), steel);
    loop.position.set(0, -0.12, -0.04);
    loop.rotation.y = Math.PI / 2;
    loop.castShadow = true;
    g.add(loop);
    tip = 0.68;
  } else if (type === 'shotgun') {
    cyl(0.034, 0.034, 0.74, dark, 0, 0.04, 0.34, 'z');    // barrel
    cyl(0.026, 0.026, 0.54, accent, 0, -0.07, 0.22, 'z'); // magazine tube
    box(0.1, 0.15, 0.3, metal, 0, 0.0, -0.06);            // receiver
    box(0.1, 0.1, 0.24, poly, 0, -0.04, 0.22);            // pump slide
    box(0.11, 0.11, 0.12, poly, 0, -0.04, 0.2);           // pump grip
    box(0.1, 0.2, 0.4, wood, 0, -0.03, -0.38);            // stock
    box(0.06, 0.14, 0.09, wood, 0, -0.13, -0.14, 0.16);   // wrist
    box(0.02, 0.03, 0.02, accent, 0, 0.11, 0.68);         // bead sight
    tip = 0.72;
  } else if (type === 'tacshot') {
    cyl(0.032, 0.032, 0.6, dark, 0, 0.04, 0.32, 'z');
    box(0.11, 0.16, 0.4, metal, 0, 0.0, -0.06);
    box(0.1, 0.1, 0.22, poly, 0, -0.01, 0.22);            // handguard
    box(0.09, 0.24, 0.11, dark, 0, -0.2, 0.04, 0.14);     // box magazine
    box(0.06, 0.16, 0.09, poly, 0, -0.14, -0.18, 0.12);
    box(0.06, 0.08, 0.1, dark, 0, 0.13, 0.0);             // red dot housing
    box(0.04, 0.04, 0.015, glowRed, 0, 0.14, 0.06);
    box(0.09, 0.14, 0.26, poly, 0, -0.01, -0.38);         // tactical stock
    box(0.07, 0.06, 0.1, accent, 0, 0.04, 0.56);          // muzzle
    tip = 0.62;
  } else if (type === 'combat') {
    cyl(0.03, 0.03, 0.5, dark, 0, 0.04, 0.32, 'z');
    cyl(0.044, 0.044, 0.08, accent, 0, 0.04, 0.54, 'z');  // choke
    box(0.11, 0.15, 0.36, metal, 0, 0.0, -0.04);
    box(0.09, 0.23, 0.1, dark, 0, -0.19, 0.06, 0.12);     // box magazine
    box(0.06, 0.16, 0.09, poly, 0, -0.14, -0.16, 0.12);
    box(0.09, 0.13, 0.24, poly, 0, -0.01, -0.34);
    box(0.05, 0.05, 0.06, dark, 0, 0.1, 0.26);            // front sight
    box(0.03, 0.05, 0.03, accent, 0, 0.09, 0.42);
    tip = 0.58;
  } else if (type === 'doublebarrel') {
    cyl(0.032, 0.032, 0.72, dark, -0.045, 0.035, 0.32, 'z');
    cyl(0.032, 0.032, 0.72, dark, 0.045, 0.035, 0.32, 'z');
    box(0.11, 0.12, 0.28, metal, 0, 0.0, -0.08);          // action
    box(0.11, 0.07, 0.18, wood, 0, -0.06, 0.16);          // forend
    box(0.1, 0.17, 0.42, wood, 0, -0.02, -0.4);           // stock
    box(0.06, 0.14, 0.09, wood, 0, -0.13, -0.14, 0.16);   // wrist
    cyl(0.016, 0.016, 0.13, accent, 0.05, -0.05, -0.02, 'z'); // break hinge
    box(0.02, 0.03, 0.02, accent, 0, 0.09, 0.64);         // bead
    tip = 0.68;
  } else if (type === 'minigun') {
    box(0.16, 0.18, 0.36, metal, 0, 0.0, -0.1);           // motor housing
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      cyl(0.02, 0.02, 0.72, dark, Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0.5, 'z');
    }
    cyl(0.085, 0.085, 0.1, accent, 0, 0.0, 0.2, 'z');     // barrel clamp
    cyl(0.075, 0.075, 0.08, steel, 0, 0.0, 0.84, 'z');    // muzzle plate
    box(0.15, 0.16, 0.2, dark, 0.02, -0.17, -0.26);       // ammo box
    box(0.06, 0.16, 0.09, poly, 0, -0.14, -0.02, 0.12);   // grip
    box(0.05, 0.16, 0.09, poly, 0.16, -0.14, -0.02, 0.12);
    box(0.04, 0.06, 0.28, accent, 0, 0.12, -0.08);
    tip = 0.86;
  } else if (type === 'heal') {
    cyl(0.062, 0.062, 0.22, mat(0x3fa9f5, true), 0, -0.03, 0, 'y');  // bottle
    cyl(0.03, 0.03, 0.07, mat(0x3fa9f5, true), 0, 0.11, 0, 'y');      // neck
    cyl(0.035, 0.035, 0.04, mat(0xd8e6f2, true), 0, 0.16, 0, 'y');    // cap
    box(0.13, 0.07, 0.13, mat(0xeaf3ff, true), 0, -0.03, 0);          // label
    box(0.14, 0.02, 0.14, glass, 0, 0.05, 0);
    tip = 0.2;
  } else if (type === 'grenade') {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.092, 8, 6), mat(0x3f4d3a, true));
    s.castShadow = true;
    g.add(s);
    box(0.13, 0.02, 0.02, dark, 0, 0.02, 0.075);
    box(0.02, 0.02, 0.13, dark, 0.075, 0.02, 0);
    cyl(0.032, 0.032, 0.06, steel, 0, 0.11, 0, 'y');      // fuse cap
    box(0.02, 0.07, 0.02, accent, 0.045, 0.09, 0);
    box(0.06, 0.025, 0.02, accent, 0.05, 0.13, 0);
    tip = 0.02;
  } else if (type === 'grappler') {
    box(0.14, 0.1, 0.34, metal, 0, 0, 0.05);
    box(0.06, 0.16, 0.1, dark, 0, -0.12, -0.02, 0.15, 0, 0);
    cyl(0.05, 0.05, 0.2, accent, 0, 0.02, 0.3, 'z');
    box(0.03, 0.03, 0.16, new THREE.MeshBasicMaterial({ color: 0x7dffb0 }), 0, 0.02, 0.34);
    tip = 0.4;
  } else if (type === 'revolver') {
    box(0.08, 0.12, 0.34, metal, 0, 0.01, 0.04);          // frame
    cyl(0.06, 0.06, 0.13, accent, 0, -0.01, 0.0, 'x');    // cylinder
    cyl(0.028, 0.026, 0.26, dark, 0, 0.02, 0.28, 'z');    // barrel
    box(0.02, 0.03, 0.22, steel, 0, 0.09, 0.06);          // top strap
    box(0.06, 0.2, 0.09, dark, 0, -0.15, -0.1, 0.22);     // grip
    box(0.03, 0.05, 0.03, accent, 0, 0.1, -0.08);         // hammer
    box(0.02, 0.03, 0.02, accent, 0, 0.075, 0.2);         // front sight
    tip = 0.42;
  } else if (type === 'reaper') {
    box(0.1, 0.14, 0.56, metal, 0, 0.0, -0.02);
    cyl(0.03, 0.026, 1.0, dark, 0, 0.03, 0.5, 'z');
    cyl(0.05, 0.05, 0.06, accent, 0, 0.03, 0.94, 'z');
    box(0.14, 0.16, 0.34, poly, 0, -0.01, -0.44);
    box(0.08, 0.13, 0.1, dark, 0, -0.14, -0.12, 0.12);
    box(0.1, 0.22, 0.11, dark, 0, -0.17, 0.06, 0.14);
    cyl(0.06, 0.055, 0.42, dark, 0, 0.16, 0.06, 'z');
    cyl(0.068, 0.068, 0.04, steel, 0, 0.16, 0.27, 'z');
    box(0.05, 0.05, 0.02, glass, 0, 0.16, 0.29);
    box(0.03, 0.03, 0.14, accent, 0.08, 0.03, -0.06);
    box(0.02, 0.06, 0.02, glowRed, 0, 0.1, -0.2);
    box(0.03, 0.32, 0.03, dark, -0.07, -0.2, 0.6, 0, 0, 0.34);
    box(0.03, 0.32, 0.03, dark, 0.07, -0.2, 0.6, 0, 0, -0.34);
    tip = 1.0;
  } else if (type === 'pulse') {
    box(0.1, 0.13, 0.46, metal, 0, 0.0, 0.0);
    cyl(0.022, 0.022, 0.44, dark, 0, 0.02, 0.46, 'z');
    box(0.06, 0.03, 0.3, glowTeal, 0, 0.09, 0.24);        // energy cell
    box(0.07, 0.18, 0.09, dark, 0, -0.16, 0.02, 0.14);     // magazine
    box(0.06, 0.15, 0.08, poly, 0, -0.13, -0.16, 0.12);
    box(0.08, 0.12, 0.2, poly, 0, 0.0, -0.4);
    box(0.03, 0.06, 0.12, accent, 0, 0.1, -0.02);
    cyl(0.032, 0.032, 0.06, glowTeal, 0, 0.02, 0.68, 'z');
    tip = 0.72;
  } else if (type === 'ion') {
    box(0.09, 0.12, 0.34, metal, 0, 0.0, 0.0);
    cyl(0.018, 0.018, 0.2, dark, -0.025, 0.02, 0.3, 'z');
    cyl(0.018, 0.018, 0.2, dark, 0.025, 0.02, 0.3, 'z');
    box(0.03, 0.03, 0.2, glowTeal, 0, 0.08, 0.16);
    box(0.07, 0.24, 0.09, dark, 0, -0.19, 0.02, 0.1);
    box(0.06, 0.15, 0.08, poly, 0, -0.13, -0.14, 0.1);
    box(0.07, 0.1, 0.14, poly, 0, 0.0, -0.28);
    cyl(0.03, 0.03, 0.05, accent, 0, 0.02, 0.42, 'z');
    tip = 0.46;
  } else if (type === 'tesla') {
    box(0.1, 0.14, 0.4, metal, 0, 0.0, 0.0);
    cyl(0.075, 0.075, 0.025, accent, 0, 0.02, 0.2, 'z');
    cyl(0.075, 0.075, 0.025, accent, 0, 0.02, 0.3, 'z');
    cyl(0.075, 0.075, 0.025, accent, 0, 0.02, 0.4, 'z');
    cyl(0.03, 0.03, 0.42, glowTeal, 0, 0.02, 0.3, 'z');
    box(0.02, 0.12, 0.02, dark, -0.05, 0.02, 0.5);
    box(0.02, 0.12, 0.02, dark, 0.05, 0.02, 0.5);
    box(0.07, 0.18, 0.09, dark, 0, -0.16, 0.02, 0.12);
    box(0.06, 0.15, 0.08, poly, 0, -0.13, -0.16, 0.12);
    tip = 0.56;
  } else if (type === 'nova') {
    box(0.11, 0.16, 0.4, metal, 0, 0.0, 0.0);
    cyl(0.02, 0.02, 0.26, dark, -0.05, 0.02, 0.38, 'z');
    cyl(0.02, 0.02, 0.26, dark, 0, 0.02, 0.38, 'z');
    cyl(0.02, 0.02, 0.26, dark, 0.05, 0.02, 0.38, 'z');
    box(0.11, 0.02, 0.02, glowTeal, 0, 0.07, 0.5);
    box(0.08, 0.2, 0.1, dark, 0, -0.17, 0.02, 0.12);
    box(0.06, 0.15, 0.08, poly, 0, -0.13, -0.16, 0.12);
    box(0.08, 0.12, 0.18, poly, 0, 0.0, -0.34);
    tip = 0.52;
  } else if (type === 'cryo') {
    box(0.1, 0.12, 0.34, metal, 0, 0.0, 0.0);
    cyl(0.062, 0.062, 0.3, glowTeal, 0, -0.01, -0.06, 'z');
    cyl(0.04, 0.024, 0.22, dark, 0, 0.02, 0.32, 'z');
    cyl(0.045, 0.045, 0.03, accent, 0, 0.02, 0.22, 'z');
    box(0.075, 0.18, 0.09, dark, 0, -0.15, -0.04, 0.12);
    box(0.06, 0.15, 0.08, poly, 0, -0.13, -0.18, 0.12);
    box(0.07, 0.1, 0.16, poly, 0, 0.0, -0.3);
    tip = 0.44;
  } else if (type === 'gauss') {
    box(0.09, 0.13, 0.5, metal, 0, 0.0, 0.0);
    cyl(0.026, 0.026, 0.74, dark, 0, 0.02, 0.44, 'z');
    cyl(0.052, 0.052, 0.03, accent, 0, 0.02, 0.24, 'z');
    cyl(0.052, 0.052, 0.03, accent, 0, 0.02, 0.38, 'z');
    cyl(0.052, 0.052, 0.03, accent, 0, 0.02, 0.52, 'z');
    box(0.06, 0.05, 0.16, glowTeal, 0, 0.09, 0.18);
    cyl(0.04, 0.04, 0.22, dark, 0, 0.14, 0.02, 'z');
    box(0.08, 0.16, 0.24, poly, 0, -0.02, -0.4);
    box(0.06, 0.14, 0.08, poly, 0, -0.12, -0.18, 0.1);
    box(0.07, 0.2, 0.1, dark, 0, -0.16, 0.02, 0.1);
    tip = 0.82;
  } else if (type === 'rail') {
    box(0.08, 0.1, 0.62, metal, 0, 0.0, 0.0);
    box(0.022, 0.03, 0.64, dark, -0.05, 0.02, 0.14);
    box(0.022, 0.03, 0.64, dark, 0.05, 0.02, 0.14);
    box(0.012, 0.012, 0.52, glowTeal, 0, 0.02, 0.3);
    box(0.1, 0.12, 0.14, poly, 0, 0.0, -0.22);
    box(0.1, 0.14, 0.26, poly, 0, 0.0, -0.42);
    box(0.05, 0.05, 0.18, accent, 0, 0.08, 0.02);
    box(0.06, 0.14, 0.08, poly, 0, -0.12, -0.1, 0.1);
    cyl(0.02, 0.02, 0.16, dark, 0, -0.03, 0.44, 'z');
    tip = 0.52;
  } else if (type === 'pulsepistol') {
    box(0.08, 0.09, 0.26, metal, 0, 0.01, 0.02);          // slide
    box(0.07, 0.05, 0.18, dark, 0, -0.06, 0.0);           // frame
    cyl(0.024, 0.024, 0.1, glowTeal, 0, 0.02, 0.22, 'z'); // emitter
    box(0.08, 0.26, 0.11, poly, 0, -0.2, -0.08, 0.2);     // grip
    box(0.05, 0.035, 0.14, glowTeal, 0, 0.075, 0.0);      // energy rail
    box(0.03, 0.05, 0.1, dark, 0, -0.09, 0.1);            // trigger guard
    box(0.02, 0.03, 0.025, accent, 0, 0.062, 0.16);       // front sight
    box(0.04, 0.03, 0.025, accent, 0, 0.062, -0.1);       // rear sight
    tip = 0.26;
  } else if (type === 'scatter') {
    box(0.15, 0.16, 0.44, metal, 0, 0.0, -0.02);          // shard housing
    cyl(0.05, 0.038, 0.62, dark, -0.055, 0.03, 0.36, 'z');
    cyl(0.05, 0.038, 0.62, dark, 0.055, 0.03, 0.36, 'z');
    cyl(0.062, 0.062, 0.05, glowTeal, -0.055, 0.03, 0.68, 'z');
    cyl(0.062, 0.062, 0.05, glowTeal, 0.055, 0.03, 0.68, 'z');
    box(0.16, 0.07, 0.2, poly, 0, -0.08, 0.2);            // rack
    box(0.06, 0.06, 0.16, glowTeal, 0, 0.1, 0.1);         // cell
    box(0.13, 0.2, 0.34, poly, 0, -0.05, -0.4);           // stock
    box(0.07, 0.15, 0.09, poly, 0, -0.14, -0.14, 0.16);   // wrist
    box(0.02, 0.03, 0.02, accent, 0, 0.12, 0.62);         // bead
    tip = 0.72;
  } else if (type === 'prism') {
    box(0.13, 0.15, 0.4, metal, 0, 0.0, -0.04);           // receiver
    cyl(0.042, 0.042, 0.46, dark, -0.045, 0.03, 0.32, 'z');
    cyl(0.042, 0.042, 0.46, dark, 0.045, 0.03, 0.32, 'z');
    cyl(0.055, 0.055, 0.04, glowTeal, -0.045, 0.03, 0.55, 'z');
    cyl(0.055, 0.055, 0.04, glowTeal, 0.045, 0.03, 0.55, 'z');
    box(0.05, 0.03, 0.34, glowTeal, 0, 0.1, 0.18);        // top prism rail
    box(0.16, 0.12, 0.14, accent, 0, 0.02, 0.06);         // prism block
    box(0.09, 0.22, 0.1, dark, 0, -0.18, 0.04, 0.12);     // magazine
    box(0.06, 0.16, 0.09, poly, 0, -0.14, -0.18, 0.12);
    box(0.1, 0.13, 0.28, poly, 0, -0.01, -0.36);
    tip = 0.58;
  } else if (type === 'cycler') {
    box(0.15, 0.18, 0.52, metal, 0, 0.01, 0.0);           // body
    cyl(0.032, 0.032, 0.5, dark, 0, 0.02, 0.5, 'z');
    for (let i = 0; i < 4; i++) cyl(0.07, 0.07, 0.03, accent, 0, 0.02, 0.3 + i * 0.09, 'z');
    cyl(0.042, 0.042, 0.08, glowTeal, 0, 0.02, 0.76, 'z');
    cyl(0.16, 0.16, 0.1, dark, 0.14, -0.02, 0.02, 'x');   // coil drum
    cyl(0.06, 0.06, 0.12, glowTeal, 0.14, -0.02, 0.02, 'x');
    box(0.07, 0.18, 0.09, poly, 0, -0.16, -0.16, 0.12);
    box(0.11, 0.15, 0.24, poly, 0, -0.01, -0.42);
    box(0.03, 0.26, 0.03, dark, -0.07, -0.18, 0.42, 0, 0, 0.34);
    box(0.03, 0.26, 0.03, dark, 0.07, -0.18, 0.42, 0, 0, -0.34);
    tip = 0.8;
  } else if (type === 'beam') {
    box(0.09, 0.13, 0.5, metal, 0, 0.01, 0.0);            // receiver
    box(0.09, 0.09, 0.34, poly, 0, 0.0, 0.36);            // shroud
    cyl(0.022, 0.022, 0.36, dark, 0, 0.02, 0.6, 'z');
    box(0.035, 0.035, 0.3, glowTeal, 0, -0.055, 0.42);    // beam channel
    box(0.095, 0.12, 0.2, dark, 0, 0.14, 0.02);           // optic housing
    box(0.07, 0.07, 0.02, glass, 0, 0.15, 0.13);          // lens
    cyl(0.03, 0.03, 0.06, accent, 0.06, 0.14, -0.04, 'x');
    box(0.07, 0.24, 0.1, dark, 0, -0.18, 0.06, 0.18);     // magazine
    box(0.06, 0.17, 0.08, poly, 0, -0.15, -0.16, 0.12);
    box(0.08, 0.13, 0.22, poly, 0, 0.0, -0.42);
    tip = 0.78;
  } else if (type === 'specter') {
    box(0.1, 0.13, 0.4, metal, 0, 0.0, -0.06);            // receiver
    cyl(0.026, 0.024, 0.86, dark, 0, 0.02, 0.38, 'z');    // long barrel
    cyl(0.036, 0.036, 0.07, glowTeal, 0, 0.02, 0.82, 'z');// emitter
    box(0.05, 0.04, 0.42, glowTeal, 0, -0.055, 0.34);     // rail light
    box(0.11, 0.15, 0.34, poly, 0, -0.02, -0.38);         // stock
    box(0.06, 0.12, 0.08, dark, 0, -0.13, -0.16, 0.12);
    cyl(0.056, 0.05, 0.44, dark, 0, 0.15, 0.06, 'z');     // long scope
    cyl(0.064, 0.064, 0.04, steel, 0, 0.15, 0.28, 'z');
    box(0.045, 0.045, 0.02, glass, 0, 0.15, 0.3);
    cyl(0.03, 0.03, 0.06, accent, 0, 0.11, -0.1, 'y');
    box(0.08, 0.2, 0.1, dark, 0, -0.17, 0.06, 0.14);      // magazine
    box(0.03, 0.26, 0.03, dark, -0.06, -0.17, 0.54, 0, 0, 0.3);
    box(0.03, 0.26, 0.03, dark, 0.06, -0.17, 0.54, 0, 0, -0.3);
    tip = 0.86;
  } else if (type === 'flintlock') {
    // long wooden barrel, brass lock, hooked grip
    box(0.075, 0.09, 0.5, wood, 0, -0.01, 0.12);
    cyl(0.028, 0.026, 0.5, dark, 0, 0.02, 0.34, 'z');
    box(0.06, 0.2, 0.1, wood, 0, -0.18, -0.12, 0.25);
    box(0.03, 0.06, 0.08, metal, 0, -0.05, 0.02);
    box(0.02, 0.05, 0.03, accent, 0, 0.07, -0.16);
    box(0.02, 0.03, 0.02, accent, 0, 0.06, 0.42);
    tip = 0.6;
  } else if (type === 'blunderbuss') {
    box(0.09, 0.11, 0.42, wood, 0, -0.01, -0.02);
    cyl(0.045, 0.045, 0.5, dark, 0, 0.02, 0.3, 'z');
    cyl(0.085, 0.045, 0.22, dark, 0, 0.02, 0.6, 'z');
    cyl(0.09, 0.09, 0.05, accent, 0, 0.02, 0.7, 'z');
    box(0.07, 0.16, 0.24, wood, 0, -0.06, -0.36);
    box(0.03, 0.05, 0.06, metal, 0, -0.05, 0.06);
    box(0.02, 0.05, 0.03, accent, 0, 0.08, -0.06);
    tip = 0.78;
  } else {
    box(0.08, 0.11, 0.34, metal, 0, 0, 0.02);
    box(0.07, 0.22, 0.09, dark, 0, -0.15, -0.08, 0.16, 0, 0);
    box(0.05, 0.05, 0.12, accent, 0, 0.07, 0.12);
    tip = 0.3;
  }
  return { group: g, tip };
}

function setRigWeapon(rig, type) {
  if (!rig || rig.weaponType === type) return;
  const firstEquip = !rig.weaponType;
  rig.weaponType = type;
  for (let i = rig.mount.children.length - 1; i >= 0; i--) {
    const c = rig.mount.children[i];
    if (c === rig.flash) continue;
    rig.mount.remove(c);
    disposeTree(c);
  }
  if (!firstEquip && type !== null) rig.switchT = 0.45;
  if (!type) return;
  const built = buildWeaponModel(type);
  built.group.position.set(0, GUN_LIFT, GUN_FWD);
  rig.mount.add(built.group);
  rig.muzzleZ = built.tip;
  rig.flash.position.set(0, GUN_LIFT + 0.02, GUN_FWD + built.tip);
}

function flashMuzzle(rig) {
  if (!rig || !rig.flash) return;
  rig.flash.material.opacity = 0.95;
  rig.flash.scale.setScalar(0.7 + Math.random() * 0.9);
  rig.flashT = 0.055;
  rig.kickT = 0.12;
}

function createPlayerRig() {
  const sk = equippedSkin();
  player.rig = makeRig(sk.shirt, sk.pants, sk.skin, sk.accent);
  player.rig.group.position.copy(player.pos);
  dynGroup.add(player.rig.group);
  setRigWeapon(player.rig, 'tidepistol');
}

function animateRig(rig, speed, t) {
  if (!rig) return;
  const s = clamp(speed / 8, 0, 1);
  const sw = Math.sin(t * 11) * 0.7 * s;
  rig.legL.rotation.x = sw;
  rig.legR.rotation.x = -sw;

  // ---- stance: hip fire keeps the elbows bent, aiming opens them out -----
  const mine = rig === player.rig;
  const wantAim = (mine && aimDown && !player.using) ? 1 : 0;
  rig.aimBlend += (wantAim - rig.aimBlend) * 0.22;
  const a = rig.aimBlend;

  let shGun = lerp(POSE.gunRest.sh, POSE.gunAim.sh, a);
  let elGun = lerp(POSE.gunRest.el, POSE.gunAim.el, a);
  let shOff = lerp(POSE.offRest.sh, POSE.offAim.sh, a);
  let elOff = lerp(POSE.offRest.el, POSE.offAim.el, a);

  // muzzle pitch and roll, layered on top of the level mount
  let mx = Math.sin(t * 1.6) * 0.02;
  let mz = 0;

  // ---- body: bob, sway and a little roll out of the walk -----------------
  rig.body.position.y = Math.sin(t * 11) * 0.03 * s;
  rig.body.position.x = Math.sin(t * 5.5) * 0.02 * s;
  rig.body.rotation.z = sw * 0.03;
  rig.body.rotation.y = sw * 0.06;

  // ---- sprint: the gun is carried across the chest, muzzle down ----------
  const sprint = clamp((speed - 6.4) / 2.2, 0, 1);
  if (sprint > 0) {
    shGun += sprint * 0.34;
    shOff += sprint * 0.22;
    mx += sprint * 0.62;
    mz -= sprint * 0.34;
  }

  // ---- draw on a slot change: drop away, roll, come back up -------------
  if (rig.switchT > 0) {
    rig.switchT = Math.max(0, rig.switchT - 0.016);
    const p = clamp(rig.switchT / 0.45, 0, 1);
    const dip = Math.sin(p * Math.PI);
    shGun += dip * 0.9;
    elGun += dip * 0.4;
    mz += dip * 0.75;
    shOff += dip * 0.45;
  }

  // ---- recoil ------------------------------------------------------------
  if (rig.kickT > 0) {
    rig.kickT = Math.max(0, rig.kickT - 0.016);
    const k = rig.kickT / 0.12;
    shGun -= k * 0.14;
    mx -= k * 0.26;
    rig.body.position.y -= k * 0.015;
  }

  // ---- reload and heal, local player only ------------------------------
  if (mine && player.reloading) {
    const total = Math.max(0.15, player.reloadEnd - (player.reloadStart || 0));
    const tt = clamp(1 - (player.reloadEnd - state.time) / total, 0, 1);
    const arc = Math.sin(clamp(tt / 0.72, 0, 1) * Math.PI);
    shGun += arc * 0.1;
    mx += arc * 0.2;
    mz += arc * 0.8;                       // gun cants, so the mag well shows
    shOff -= arc * 0.34;
    elOff += arc * 0.55 + Math.sin(tt * Math.PI * 2.2) * 0.22;
  }

  if (mine && player.using) {
    const bob = Math.sin(t * 7) * 0.03;
    shGun -= 0.5 + bob;
    elGun += 0.42;
    mx -= 1.05;                            // bottle tips up to the face
    mz += 0.22;
  }

  rig.armGun.rotation.x = shGun;
  rig.elbowGun.rotation.x = elGun;
  rig.armOff.rotation.x = shOff;
  rig.elbowOff.rotation.x = elOff;
  rig.mount.rotation.x = GUN_LEVEL + mx;
  rig.mount.rotation.z = mz;

  if (rig.flashT > 0) {
    rig.flashT -= 0.016;
    rig.flash.material.opacity = Math.max(0, rig.flashT / 0.055) * 0.95;
    if (rig.flashT <= 0) rig.flash.material.opacity = 0;
  }
}

/* =========================================================================
   LOOT
   ========================================================================= */
const loot = [];
const LOOT_LIFE = 60;      // seconds a floor item sits before it despawns
const LOOT_MAX = 150;      // hard cap so a long match can never pile up models

/* Real 3D models for floor loot instead of plain cubes. */
function buildLootModel(item) {
  const g = new THREE.Group();

  if (item.kind === 'weapon') {
    const built = buildWeaponModel(item.type);
    built.group.scale.setScalar(1.45);
    g.add(built.group);
  } else if (item.kind === 'grenade') {
    const built = buildWeaponModel('grenade');
    built.group.scale.setScalar(2.1);
    g.add(built.group);
  } else if (item.kind === 'grappler') {
    const built = buildWeaponModel('grappler');
    built.group.scale.setScalar(2.0);
    g.add(built.group);
  } else if (item.kind === 'boon') {
    const shell = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.32, 0.4), mat(itemColorHex(item), true));
    g.add(shell);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.035, 8, 22), mat(0xeaf3ff, true));
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.2;
    g.add(band);
  } else if (item.kind === 'sprite') {
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 0), mat(itemColorHex(item), true));
    g.add(orb);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.025, 6, 22), mat(0xeaf3ff, true));
    halo.rotation.x = Math.PI / 2;
    g.add(halo);
  } else if (item.kind === 'heal') {
    if (item.type === 'medkit') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.34, 0.36), mat(0xd8dde4, true));
      g.add(body);
      const cv = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, 0.05), mat(0xe8432f, true));
      cv.position.set(0, 0, 0.19);
      g.add(cv);
      const ch = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.05), mat(0xe8432f, true));
      ch.position.set(0, 0, 0.19);
      g.add(ch);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.1), mat(0x9aa4b0, true));
      lid.position.set(0, 0.19, 0);
      g.add(lid);
    } else if (item.type === 'bandage') {
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.3, 10), mat(0xe8dfc8, true));
      roll.rotation.z = Math.PI / 2;
      g.add(roll);
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.08, 10), mat(0xb9ad90, true));
      stripe.rotation.z = Math.PI / 2;
      g.add(stripe);
    } else {
      const built = buildWeaponModel('heal');
      built.group.scale.setScalar(1.9);
      g.add(built.group);
    }
  } else if (item.kind === 'gold') {
    for (let i = 0; i < 3; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.13, 0.2), mat(0xffc844, true));
      bar.position.set((i - 1) * 0.05, i * 0.13, 0);
      bar.rotation.y = i * 0.22;
      g.add(bar);
    }
    const shine = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.02, 0.26),
      new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0.7 })
    );
    shine.position.y = 0.4;
    g.add(shine);
  } else if (item.kind === 'token') {
    // a doubloon standing on edge, skull-side out
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.08, 20), mat(0xffd451, true));
    coin.rotation.x = Math.PI / 2;
    coin.rotation.z = 0.3;
    g.add(coin);
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.1, 20), mat(0xd8a828, true));
    face.rotation.x = Math.PI / 2;
    face.rotation.z = 0.3;
    g.add(face);
    for (let i = 0; i < 2; i++) {
      const bone = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.07, 0.1), mat(0x3a2a10, true));
      bone.position.z = 0.07;
      bone.rotation.z = 0.3 + (i ? -0.75 : 0.75);
      g.add(bone);
    }
  } else {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.24, 0.3), mat(0x4a5568, true));
    g.add(box);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.32), mat(0x8f9aa8, true));
    band.position.y = 0.06;
    g.add(band);
  }

  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

function spawnLoot(x, y, z, item) {
  const g = new THREE.Group();
  const col = itemColorHex(item);

  const model = buildLootModel(item);
  model.position.y = 0.45;
  g.add(model);

  const special = item.kind === 'token' ||
    (item.kind === 'boon' && BOONS[item.type] && BOONS[item.type].medal) ||
    (item.kind === 'weapon' && item.rarity >= R_ASCENDANT);
  let halo = null;

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(special ? 0.45 : 0.3, special ? 0.72 : 0.46, special ? 28 : 20),
    new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: special ? 0.75 : 0.5, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  g.add(ring);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(special ? 0.3 : 0.16, special ? 0.5 : 0.3, special ? 6.4 : 3.4, special ? 10 : 6, 1, true),
    new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: special ? 0.4 : 0.2, depthWrite: false, side: THREE.DoubleSide })
  );
  beam.position.y = special ? 3.2 : 2.2;
  g.add(beam);

  if (special) {
    halo = new THREE.Mesh(
      new THREE.CircleGeometry(0.95, 24),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.18, depthWrite: false })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.04;
    g.add(halo);
  }

  g.position.set(x, y, z);
  dynGroup.add(g);
  loot.push({ x, y, z, item, mesh: g, box: model, ring, beam, halo, special, t: rand(0, 6), age: 0, life: (item.kind === 'token' || (item.kind === 'boon' && BOONS[item.type] && BOONS[item.type].medal)) ? 900 : LOOT_LIFE + rand(0, 8), dead: false });
  while (loot.length > LOOT_MAX) {
    const old = loot.shift();
    if (!old) break;
    old.dead = true;
    if (old.mesh.parent) old.mesh.parent.remove(old.mesh);
  }
}

function clearLoot() {
  for (const l of loot) if (l.mesh.parent) l.mesh.parent.remove(l.mesh);
  loot.length = 0;
}

function lootWeaponType() {
  if (mod('snipers')) return pick(allowedOnly(['deepwater', 'squall', 'floodlance', 'deepwater', 'squall']));
  if (mod('shotguns')) return pick(allowedOnly(['saltburst', 'coralgun', 'driftwood', 'saltwind', 'riptide', 'driftwood']));
  return pick(lootPoolForMode());
}

/* Ammo the player actually needs: types of the guns they carry, then the driest. */
function ammoTypeForPlayer() {
  const types = ['light', 'medium', 'heavy', 'shells'];
  const held = [];
  for (let i = 0; i < player.inv.length; i++) {
    const it = player.inv[i];
    if (it && it.kind === 'weapon') held.push(WEAPONS[it.type].ammo);
  }
  let best = 'medium', bestScore = -1e9;
  for (let i = 0; i < types.length; i++) {
    const k = types[i];
    const score = (held.indexOf(k) >= 0 ? 1000 : 0) - player.ammo[k];
    if (score > bestScore) { bestScore = score; best = k; }
  }
  return best;
}

function rollLootItem(rng, bonus) {
  if (isGunGame()) return makeAmmo(pick(['light', 'medium', 'shells', 'heavy']), randInt(40, 90));
  if (!isOG() && Math.random() < 0.03) return makeWeapon(pick(mythicPoolForMode()), R_MYTHIC);
  if (!isOG() && Math.random() < 0.03) return makeWeapon(pick(exoticPoolForMode()), R_EXOTIC);
  // Ascendant sits between Legendary and Mythic: a high roll on an ordinary gun.
  if (!isOG() && Math.random() < 0.05) return makeWeapon(lootWeaponType(), R_ASCENDANT);
  if (!isOG() && Math.random() < 0.06) return makeGrappler();
  if (Math.random() < ammoDropChance()) return makeAmmo(ammoTypeForPlayer(), randInt(30, 60));
  if (!isOG() && Math.random() < 0.18) return makeBoon(pick(BOON_TYPES));
  if (!isOG() && Math.random() < 0.06) return makeSpritePod(pick(SPRITE_IDS));
  const r = (rng ? rng() : Math.random()) + (bonus || 0);
  if (r < 0.40) {
    return makeWeapon(lootWeaponType(), rarityRoll(bonus));
  }
  // ammo is its own roll above; this ladder is guns, heals, grenades and gold
  if (r < 0.60) return makeHeal(pick(['bandage', 'mini', 'shield']), 1);
  if (r < 0.72) return makeGrenade(pick(['shockwave', 'shockwave', 'impulse', 'frag']), 1);
  if (r < 0.84) return makeHeal(pick(['mini', 'shield']), 2);
  if (r < 0.94) return makeHeal(pick(['slurp', 'chug']), 1);
  if (isOG()) return makeAmmo(ammoTypeForPlayer(), randInt(30, 60));   // no gold in OG
  return makeGold(25);
}

function scatterLoot(rng) {
  const n = (isBlitz() || isSandbox()) ? 92 : 60;
  const spread = isBlitz() ? 0.62 : 1;
  for (let i = 0; i < n; i++) {
    const ang = rng() * TAU;
    const rad = (25 + Math.sqrt(rng()) * 300) * spread;
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    const y = terrainHeight(x, z);
    if (y < 2) continue;
    spawnLoot(x, y, z, rollLootItem(rng, 0));
  }
}

/* Season 6 runs on long guns, so every match seeds a handful of guaranteed
   ones across the whole island — and one within a short walk of where you land,
   so a scoped rifle is never a whole-match search. */
const SEED_LONG_GUNS = ['squall', 'deepwater', 'squall', 'deepwater', 'floodlance', 'squall'];

function longGunSeeds() {
  return allowedOnly(SEED_LONG_GUNS);
}

function seedLongGunLoot() {
  const seeds = longGunSeeds();
  for (let i = 0; i < seeds.length; i++) {
    for (let t = 0; t < 50; t++) {
      const ang = Math.random() * TAU;
      const rad = 35 + Math.sqrt(Math.random()) * 290;
      const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
      const y = terrainHeight(x, z);
      if (y < 2.4) continue;
      if (!siteFreeAt(x, z, 1.2)) continue;
      spawnLoot(x, y, z, makeWeapon(seeds[i], rarityRoll(0.1)));
      break;
    }
  }
}

function seedLongGunNear(pos) {
  const type = pick(allowedOnly(['deepwater', 'squall', 'floodlance']));
  let fallback = null;
  for (let t = 0; t < 80; t++) {
    const ang = Math.random() * TAU;
    const rad = 9 + Math.random() * 10;
    const x = pos.x + Math.cos(ang) * rad;
    const z = pos.z + Math.sin(ang) * rad;
    const y = terrainHeight(x, z);
    if (y < 2.2) continue;
    if (!fallback) fallback = { x, y, z };
    if (!siteFreeAt(x, z, 1.0)) continue;
    spawnLoot(x, y, z, makeWeapon(type, rarityRoll(0.15)));
    return;
  }
  // landed inside a POI: put it down anyway rather than skip the guarantee
  if (fallback) spawnLoot(fallback.x, fallback.y, fallback.z, makeWeapon(type, rarityRoll(0.15)));
}

function giveItem(item) {
  if (!item) return -1;
  if (item.kind === 'boon') return -3;
  if (item.kind === 'gold') {
    player.gold = (player.gold || 0) + (item.amount || 50);
    return -4;
  }
  if (item.kind === 'ammo') {
    const count = item.count || 30;
    const at = item.ammoType;
    if (at) {
      player.ammo[at] = Math.min(999, (player.ammo[at] || 0) + count);
      toast('+' + count + ' ' + String(at).toUpperCase(), 'sub');
    }
    return -2;
  }
  if (item.kind === 'weapon') {
    const at = WEAPONS[item.type].ammo;
    if (player.ammo[at] < 24) player.ammo[at] = Math.min(999, player.ammo[at] + 30);
  }
  if (item.kind === 'heal' || item.kind === 'grenade') {
    for (let i = 0; i < 5; i++) {
      const s = player.inv[i];
      if (s && s.kind === item.kind && s.type === item.type) { s.count += item.count; return i; }
    }
  }
  for (let i = 0; i < 5; i++) {
    if (!player.inv[i]) { player.inv[i] = item; player.slot = i; equipHeatSync(); return i; }
  }
  const old = player.inv[player.slot];
  player.inv[player.slot] = item;
  if (old) dropItem(old);
  equipHeatSync();
  return player.slot;
}

function dropItem(item) {
  if (!item) return;
  spawnLoot(player.pos.x + rand(-1, 1), player.pos.y, player.pos.z + rand(-1, 1), item);
}

function currentItem() { return player.inv[player.slot]; }

/* Emitter heat belongs to the weapon, not the player: every gun keeps its own
   cell bank, so an overheated shotgun stays hot while a fresh SMG is cold. */
function itemHeat(it) { return (it && it.kind === 'weapon') ? clamp(it.heat || 0, 0, 1) : 0; }
function equipHeatSync() {
  const it = currentItem();
  if (it && it.kind === 'weapon') {
    player.heat = itemHeat(it);
    player.overheated = !!it.overheated;
    player.lastShotAt = (typeof it.lastShotAt === 'number') ? it.lastShotAt : -99;
  } else {
    player.heat = 0;
    player.overheated = false;
    player.lastShotAt = -99;
  }
}

function nearestLoot(radius) {
  let best = null, bd = radius;
  for (const l of loot) {
    if (l.dead) continue;
    const d = Math.hypot(l.x - player.pos.x, l.z - player.pos.z);
    if (d < bd && Math.abs(l.y - player.pos.y) < 3.5) { bd = d; best = l; }
  }
  return best;
}

function pickupLoot(l) {
  if (!l || l.dead) return;
  if (l.item.kind === 'token') {
    l.dead = true;
    if (l.mesh.parent) l.mesh.parent.remove(l.mesh);
    if (hasBoon('token')) {
      toast('TOKEN ALREADY HELD · WIN TO CLAIM IT', 'sub');
    } else {
      addBoon('token');
      toast('DEEP PEARL · WIN THE MATCH TO CLAIM IT', '');
    }
    sfx('unlock');
    return;
  }
  if (l.item.kind === 'gold') {
    l.dead = true;
    if (l.mesh.parent) l.mesh.parent.remove(l.mesh);
    player.gold = (player.gold || 0) + (l.item.amount || 50);
    sfx('purchase');
    toast('+' + (l.item.amount || 50) + ' GOLD', 'sub');
    updateHudGold();
    return;
  }
  if (l.item.kind === 'boon') {
    if (!addBoon(l.item.type)) {
      toast('ALREADY HAVE ' + BOONS[l.item.type].name.toUpperCase(), 'sub');
      sfx('reload');
      return;
    }
    l.dead = true;
    if (l.mesh.parent) l.mesh.parent.remove(l.mesh);
    sfx('unlock');
    toast('BOON · ' + BOONS[l.item.type].name.toUpperCase(), 'sub');
    return;
  }
  l.dead = true;
  if (l.mesh.parent) l.mesh.parent.remove(l.mesh);
  const res = giveItem(l.item);
  sfx('pickup');
  if (res !== -2 && l.item.kind === 'weapon') {
    toast(RARITY[l.item.rarity].name + ' ' + WEAPONS[l.item.type].name, 'sub');
  }
  refreshHotbar();
}

// A chest always holds a gun, so this rolls a weapon and never a utility item.
function rollChestWeapon() {
  if (!isOG() && Math.random() < 0.03) return makeWeapon(pick(mythicPoolForMode()), R_MYTHIC);
  if (!isOG() && Math.random() < 0.03) return makeWeapon(pick(exoticPoolForMode()), R_EXOTIC);
  if (Math.random() < 0.05) return makeWeapon(lootWeaponType(), R_ASCENDANT);
  return makeWeapon(lootWeaponType(), rarityRoll(0.18));
}

function openChest(c) {
  if (!c || c.opened) return;
  c.opened = true;
  c.lid.rotation.x = -1.1;
  c.lid.position.z = -0.42;
  c.lid.position.y = 0.86;
  c.glow.material.opacity = 0.12;
  c.beam.material.opacity = 0.03;

  // The chest table, fixed: one weapon, then a heal 50% or a boon 50% (never
  // both), a grappler 25%, and fifty gold. Nothing else is dropped.
  const gun = rollChestWeapon();
  const drops = [gun];
  if (isOG()) {
    // Season 1 chests: a gun, a heal and plenty of ammo. No boons, grapplers,
    // gold or tokens — the wood burst stays.
    drops.push(makeHeal(pick(['bandage', 'mini', 'shield']), 1));
    drops.push(makeAmmo(ammoTypeForPlayer(), randInt(45, 90)));
  } else if (Math.random() < 0.5) {
    drops.push(makeHeal(pick(['bandage', 'mini', 'shield']), 1));
  } else {
    drops.push(makeBoon(pick(BOON_TYPES)));
  }
  if (!isOG() && Math.random() < 0.25) drops.push(makeGrappler());
  if (!isOG()) drops.push(makeGold(Math.round(50 * anomalyGoldMul())));
  // One chest in twenty hides the season's deep pearl.
  if (!isOG() && Math.random() < DEEP_PEARL_CHANCE) drops.push(makeToken());

  const a0 = Math.random() * TAU;
  for (let i = 0; i < drops.length; i++) {
    const a = a0 + (i * TAU) / drops.length;
    const r = 1.0 + (i % 2) * 0.25;
    spawnLoot(c.x + Math.cos(a) * r, c.y + 0.6, c.z + Math.sin(a) * r, drops[i]);
  }
  if (gun.rarity >= R_ASCENDANT) {
    showRareFind(gun, 'RARE CHEST FIND', 'GRAB IT BEFORE IT VANISHES');
  }
  for (let i = 0; i < drops.length; i++) {
    if (drops[i].kind === 'token') {
      showRareFind(drops[i], 'DEEP PEARL', 'PICK IT UP AND WIN TO CLAIM THE SHOP');
      break;
    }
  }

  const woodMul = hasBoon('scav') ? 1.5 : 1;
  player.wood = Math.min(999, player.wood + Math.round(randInt(30, 60) * woodMul));
  sfx('chest');
  toast('CHEST OPENED', 'sub');
  refreshHotbar();
}

function nearestChest(radius) {
  let best = null, bd = radius;
  for (const c of chests) {
    if (c.opened) continue;
    const d = Math.hypot(c.x - player.pos.x, c.z - player.pos.z);
    if (d < bd && Math.abs(c.y - player.pos.y) < 4) { bd = d; best = c; }
  }
  return best;
}

/* =========================================================================
   COMBAT
   ========================================================================= */
function hitTest(o, d, maxDist, shooter, shooterTeam) {
  const best = { dist: maxDist, kind: 'none', col: null, bot: null, head: false, point: null, vehicle: null };

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.dead) continue;
    const t = rayBox(o, d, c);
    if (t > 0.1 && t < best.dist) {
      best.dist = t; best.kind = 'world'; best.col = c; best.bot = null; best.head = false;
    }
  }
  for (let i = 0; i < bubbles.length; i++) {
    const b = bubbles[i];
    const ox = o.x - b.pos.x, oy = o.y - b.pos.y, oz = o.z - b.pos.z;
    if (ox * ox + oy * oy + oz * oz <= b.r * b.r) continue;
    const bt = raySphere(o, d, b.pos.x, b.pos.y, b.pos.z, b.r);
    if (bt > 0 && bt < best.dist) {
      best.dist = bt;
      best.kind = 'bubble';
      best.col = null;
      best.bot = null;
      best.head = false;
    }
  }

  const tt = rayTerrain(o, d, best.dist);
  if (tt < best.dist) {
    best.dist = tt; best.kind = 'terrain'; best.col = null; best.bot = null; best.head = false;
  }

  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || b === shooter || b.dropping) continue;
    if (state.teamMode && shooterTeam !== undefined && shooterTeam !== null && b.team === shooterTeam) continue;
    // a boss is half again the size, so body and head scale with the rig
    const bs = b.boss ? 1.5 : 1;
    const tb = rayCapsule(o, d, b.pos.x, b.pos.y + 0.22 * bs, b.pos.y + 1.35 * bs, b.pos.z, 0.36 * bs);
    const th = raySphere(o, d, b.pos.x, b.pos.y + 1.8 * bs, b.pos.z, 0.27 * bs);
    if (th >= 0 && (tb < 0 || th <= tb + 0.18)) {
      if (th < best.dist) {
        best.dist = th; best.kind = 'bot'; best.bot = b; best.head = true; best.col = null;
      }
    } else if (tb >= 0 && tb < best.dist) {
      best.dist = tb; best.kind = 'bot'; best.bot = b; best.head = false; best.col = null;
    }
  }

  if (shooter && player.alive && !player.dropping && !player.inBus) {
    const tp = rayCapsule(o, d, player.pos.x, player.pos.y + 0.22, player.pos.y + 1.35, player.pos.z, 0.4);
    const thp = raySphere(o, d, player.pos.x, player.pos.y + 1.8, player.pos.z, 0.28);
    if (thp >= 0 && (tp < 0 || thp <= tp + 0.18)) {
      if (thp < best.dist) {
        best.dist = thp; best.kind = 'player'; best.bot = null; best.head = true; best.col = null;
      }
    } else if (tp >= 0 && tp < best.dist) {
      best.dist = tp; best.kind = 'player'; best.bot = null; best.head = false; best.col = null;
    }
  }

  // A car is a body, not scenery: two hull spheres along its length stop the
  // round. That is what makes it cover, and what covers the driver inside it.
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    const p = v.group.position;
    const ax = Math.sin(v.yaw), az = Math.cos(v.yaw);
    for (let s = -1; s <= 1; s += 2) {
      const tv = raySphere(o, d, p.x + ax * 1.25 * s, p.y + 1.05, p.z + az * 1.25 * s, 1.35);
      if (tv >= 0 && tv < best.dist) {
        best.dist = tv; best.kind = 'vehicle'; best.vehicle = v;
        best.bot = null; best.head = false; best.col = null;
      }
    }
  }

  best.point = o.clone().addScaledVector(d, best.dist);
  return best;
}

/* How far a travelling round actually has to fly.
   The obvious answer is "to whatever the line hits", but that breaks as soon
   as you lead: aiming into the space ahead of a strafing target finds open air
   or a hillside far behind them, and the round would spend the whole trip out
   there. So an enemy within a body's width of the line counts for its own
   distance, and an enemy the line merely passes close to still pulls the flight
   in to where they are. Walls and ground keep their own, nearer distance. */
function travelDistanceFor(origin, dir, maxDist, shooter, shooterTeam, rayDist) {
  let best = Math.min(rayDist, maxDist);
  let nearAlong = Infinity;
  let nearPerp = Infinity;

  function consider(px, py, pz, radius) {
    const ax = px - origin.x, ay = py - origin.y, az = pz - origin.z;
    const along = ax * dir.x + ay * dir.y + az * dir.z;
    if (along <= 1 || along >= maxDist) return;
    const perp2 = ax * ax + ay * ay + az * az - along * along;
    if (perp2 <= radius * radius) {
      if (along < best) best = along;
    } else if (perp2 <= 16) {
      const perp = Math.sqrt(perp2);
      if (perp < nearPerp) { nearPerp = perp; nearAlong = along; }
    }
  }

  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || b === shooter || b.dropping) continue;
    if (state.teamMode && shooterTeam !== undefined && shooterTeam !== null && b.team === shooterTeam) continue;
    consider(b.pos.x, b.pos.y + 1.0, b.pos.z, b.boss ? 1.7 : 1.15);
  }
  if (shooter && player.alive && !player.dropping) {
    consider(player.pos.x, player.pos.y + 1.0, player.pos.z, 1.25);
  }

  if (nearAlong < best) best = nearAlong;
  return best;
}

function applyShotDamage(hit, baseDmg, hsMult, shooterName, dist, falloff) {
  let dmg = baseDmg * anomalyDamageMul();
  if (falloff) dmg *= clamp(1 - (dist - 10) / 90, 0.62, 1);
  if (hit.kind === 'bot' && hit.bot) {
    const m = hit.head ? hsMult : 1;
    damageBot(hit.bot, dmg * m, shooterName, hit.head, hit.point);
  } else if (hit.kind === 'player') {
    hurtPlayer(dmg * (hit.head ? hsMult * 0.85 : 1), shooterName, false, hit.point);
  } else if (hit.kind === 'world' && hit.col) {
    damageCollider(hit.col, dmg * 0.7);
    impactFX(hit.point);
  } else if (hit.kind === 'terrain') {
    impactFX(hit.point);
  } else if (hit.kind === 'vehicle') {
    damageVehicle(hit.vehicle, dmg * (hit.head ? hsMult : 1), shooterName, hit.point);
  }
}

function blastDamage(pos, r, dmg, skip, sourceName) {
  dmg *= anomalyDamageMul();
  const who = sourceName || 'You';
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || b === skip) continue;
    const d = Math.hypot(b.pos.x - pos.x, b.pos.z - pos.z);
    if (d > r) continue;
    damageBot(b, dmg * (1 - d / r), who, false, b.pos.clone());
  }
  if (player.alive) {
    const d = Math.hypot(player.pos.x - pos.x, player.pos.z - pos.z);
    if (d > 0.6 && d < r) hurtPlayer(dmg * 0.3 * (1 - d / r), 'Explosion', false, pos.clone());
  }
  shockwaveFX(pos, r);
  impactFX(pos);
}

/* A ricochet round never punches through geometry: the second target has to be
   in the open from the impact point. */
function ricochetBlocked(from, to) {
  const d = to.clone().sub(from);
  const dist = d.length();
  if (dist < 0.05) return false;
  d.normalize();
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.dead) continue;
    const t = rayBox(from, d, c);
    if (t > 0.1 && t < dist) return true;
  }
  for (let i = 0; i < bubbles.length; i++) {
    const b = bubbles[i];
    const t = raySphere(from, d, b.pos.x, b.pos.y, b.pos.z, b.r);
    if (t > 0.1 && t < dist) return true;
  }
  return rayTerrain(from, d, dist) < dist;
}

/* Mythic and exotic on-hit quirks. */
function weaponSpecial(w, hit, dir, dmg) {
  if (!w || !hit) return;
  if (w.onHit === 'siphon') {
    if (hit.kind === 'bot') {
      const heal = w.siphon || 6;
      player.hp = Math.min(player.maxHp, player.hp + heal);
      player.shield = Math.min(player.maxShield, player.shield + heal * 0.5);
      sfx('heal');
    }
  } else if (w.onHit === 'knock') {
    if (hit.kind === 'bot' && hit.bot) {
      const b = hit.bot;
      if (!b.knock) b.knock = new THREE.Vector3();
      b.knock.x += dir.x * (w.knockForce || 16);
      b.knock.z += dir.z * (w.knockForce || 16);
      b.hop = Math.max(b.hop || 0, 3);
    }
  } else if (w.onHit === 'explode' && hit.point) {
    blastDamage(hit.point, w.blastR || 3.2, w.blastDmg || 34, hit.bot);
  } else if (w.onHit === 'freeze') {
    if (hit.kind === 'bot' && hit.bot) {
      hit.bot.frozenUntil = Math.max(hit.bot.frozenUntil || 0, state.time + (w.freezeTime || 2.5));
      if (hit.point) tracerFX(hit.point, hit.point.clone().setY(hit.point.y + 1.2), 0x9ff4ff);
    }
  } else if (w.onHit === 'chain') {
    if (hit.kind === 'bot' && hit.bot) {
      const src = hit.bot;
      const reach = w.chainR || 9;
      let nearest = null, nd = reach;
      for (let i = 0; i < bots.length; i++) {
        const o = bots[i];
        if (!o.alive || o === src) continue;
        const d = Math.hypot(o.pos.x - src.pos.x, o.pos.z - src.pos.z);
        if (d < nd) { nd = d; nearest = o; }
      }
      if (nearest) {
        damageBot(nearest, dmg * (w.chainMul || 0.5), 'You', false, nearest.pos.clone());
        tracerFX(hit.point, nearest.pos.clone().setY(nearest.pos.y + 1.2), 0x8ff6ff);
      }
    }
  } else if (w.onHit === 'annihilate' && hit.point) {
    // Zero Hour: the round detonates wide, freezing and throwing everyone
    // caught in it, and the shooter drinks the damage back.
    const src = hit.point;
    const r = w.blastR || 8;
    blastDamage(src, r, w.blastDmg || 110, hit.bot);
    for (let i = 0; i < bots.length; i++) {
      const o = bots[i];
      if (!o.alive || o.out || o.dropping) continue;
      if (state.teamMode && o.team === player.team) continue;
      const d = Math.hypot(o.pos.x - src.x, o.pos.z - src.z);
      if (d > r) continue;
      o.frozenUntil = Math.max(o.frozenUntil || 0, state.time + (w.freezeTime || 2.6));
      if (!o.knock) o.knock = new THREE.Vector3();
      const len = Math.max(0.6, d);
      o.knock.x += ((o.pos.x - src.x) / len) * (w.knockForce || 26);
      o.knock.z += ((o.pos.z - src.z) / len) * (w.knockForce || 26);
      o.hop = Math.max(o.hop || 0, 4.5);
      tracerFX(src, o.pos.clone().setY(o.pos.y + 1.1), 0xffe070);
    }
    const heal = w.siphon || 12;
    player.hp = Math.min(player.maxHp, player.hp + heal);
    player.shield = Math.min(player.maxShield, player.shield + heal);
    sfx('heal');
  }
  if (w.ricochet && hit.kind === 'bot' && hit.point) {
    const radius = w.ricochetR || 4.5;
    const mul = w.ricochetMul || 0.25;
    const from = hit.point.clone().addScaledVector(dir, 0.08);
    for (let i = 0; i < bots.length; i++) {
      const b = bots[i];
      if (!b.alive || b.out || b === hit.bot || b.dropping) continue;
      if (state.teamMode && b.team === player.team) continue;
      const target = b.pos.clone().setY(b.pos.y + 1.0);
      if (from.distanceTo(target) > radius) continue;
      if (ricochetBlocked(from, target)) continue;
      damageBot(b, dmg * mul, 'You', false, target);
      tracerFX(from, target, 0x8ff6ff);
    }
  }
  if (w.pierce && hit.kind === 'bot' && hit.point) {
    const start = hit.point.clone().addScaledVector(dir, 0.6);
    const h2 = hitTest(start, dir, Math.max(20, (w.range || 200) - hit.dist), hit.bot, player.team);
    if (h2.kind === 'bot' && h2.bot) {
      applyShotDamage(h2, dmg * 0.6, w.hs, 'You', h2.dist, false);
      tracerFX(start, h2.point, 0x8ff6ff);
    }
  }
}

/* The shotguns, by the body they wear (SPECIAL_BASE maps a gun to one of these).
   They share a bloom model, a recoil kick and a damage falloff, so none of them
   can quietly fall behind the others. */
const SHOTGUN_FAMILY = ['saltburst', 'coralgun', 'saltwind', 'driftwood', 'doublebarrel', 'whirlpool', 'shotgun'];

/* Season 6 runs on cells, not cartridges. Every shot pushes the emitter closer
   to a lockout, and the sink only starts after you actually stop firing: a
   sniper's heat has to survive the two seconds between its shots, and a
   scattergun heats hard enough per pull that it cannot be spammed forever. */
function heatPerShot(w) {
  const perShot = 12 / Math.max(20, w.rpm || 100);
  return Math.max(perShot, (w.pellets || 1) > 1 ? 0.20 : 0);
}

/* Seconds after a shot before the emitter begins to cool at all. Tied to the
   weapon's cadence so slow, heavy guns do not cool down between their shots. */
function heatDelayFor(w) {
  return Math.max(1.15, 51 / Math.max(20, w.rpm || 100));
}

/* One beam colour per role, so a shotgun reads pink and a sniper green. */
function laserTint(type) {
  const wt = SPECIAL_BASE[type] || type;
  if (SHOTGUN_FAMILY.indexOf(wt) >= 0) return 0xff7ae0;
  if (wt === 'sniper' || wt === 'specter' || wt === 'gauss' || wt === 'rail' || wt === 'reaper') return 0x7dff9a;
  if (wt === 'smg' || wt === 'ion' || wt === 'pulsepistol') return 0x8fe8ff;
  return 0xa8ffdc;
}

/* Spray bloom is what a held trigger looks like on the reticle. A fast
   automatic earns a much smaller window than a slow rifle, and no gun ever
   adds more than BLOOM_ADD_MAX to its cone, or the reticle stops reading as
   a gun. A shell barely blooms at all: buck already spreads on its own, and
   stacking bloom on it made the second shot of a fight miss far more than
   the first. */
const BLOOM_ADD_MAX = 0.020;
function rapidFire(w) { return !!w.auto && (w.rpm || 0) >= 450; }
function bloomGain(w) {
  if (isAimTest()) return 0;
  if (w.pellets > 1) return w.spread * 0.22;
  return w.spread * (rapidFire(w) ? 0.55 : 0.8);
}
function bloomCap(w) {
  if (w.pellets > 1) return Math.min(0.008, w.spread * 0.35);
  return Math.min(BLOOM_ADD_MAX, w.spread * (rapidFire(w) ? 1.1 : 1.6));
}

function playerFire() {
  if (player.driving) return;   // both hands on the wheel
  if (!player.alive || player.dropping || player.knocked) return;
  if (player.using || player.reloading) return;
  const it = currentItem();
  if (!it || it.kind !== 'weapon') return;
  if (state.time < player.nextFire) return;
  const w = WEAPONS[it.type];
  const wt = SPECIAL_BASE[it.type] || it.type;
  const usesAmmo = weaponUsesAmmo(it);
  if (usesAmmo) {
    if ((it.mag || 0) <= 0) { startReload(); return; }
  } else {
    // Infinite cells: the only thing that can stop the trigger is heat.
    if (player.ventEnd && state.time < player.ventEnd) return;
    if (player.overheated) return;
    if (!adminOn('infAmmo')) {
      it.heat = Math.min(1, itemHeat(it) + heatPerShot(w) * (w.burst || 1));
      player.heat = it.heat;
      if (it.heat >= 1) {
        it.overheated = true;
        player.overheated = true;
        player.overheatWarnAt = state.time;
        sfx('overheat');
        toast('OVERHEATED · R TO VENT', 'sub');
      }
    }
  }
  if (usesAmmo && !adminOn('infAmmo')) it.mag = Math.max(0, (it.mag || 0) - 1);
  player.nextFire = state.time + 60 / (w.rpm * (hasSpritePower('rpm') ? 1.15 : 1));

  const origin = camera.position.clone();
  const base = new THREE.Vector3();
  camera.getWorldDirection(base);
  // Admin aimbot: snap the shot onto the closest enemy your crosshair is near.
  const aimDir = adminOn('aimbot') ? adminAim(origin, base, w.range) : null;
  const scopedAds = aimDown && !!w.scoped;
  // The crosshair and the bullets now read from this same number.
  const spread = aimDir ? 0 : currentSpread(w);
  player.lastShotAt = state.time;
  it.lastShotAt = state.time;
  player.bloom = Math.min(bloomCap(w), (player.bloom || 0) + bloomGain(w));
  // Tracers leave the barrel in your hands, not the middle of the chest.
  const muzzle = new THREE.Vector3();
  if (player.rig && player.rig.flash) player.rig.flash.getWorldPosition(muzzle);
  else { muzzle.copy(player.pos); muzzle.y += 1.35; }
  flashMuzzle(player.rig);

  const shots = Math.max(1, w.pellets * (w.burst || 1));
  // The pellet cone is jittered on both screen axes at once, so its diagonal
  // reaches up to sqrt(2) x the nominal spread. Scale shots down a touch so the
  // worst-case bullet still lands inside the ring the crosshair draws.
  const shotSpread = spread * 0.62;
  // Buck is laid out as an even, area-weighted cone instead of independent
  // random pellets: the pattern turns a little shot to shot, but the number
  // that lands stays roughly the same, which is what makes a shotgun feel
  // reliable rather than lucky.
  const pelletCone = w.pellets > 1;
  let coneRight = null;
  let coneUp = null;
  let coneTurn = 0;
  if (pelletCone) {
    const ref = Math.abs(base.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    coneRight = new THREE.Vector3().crossVectors(ref, base).normalize();
    coneUp = new THREE.Vector3().crossVectors(base, coneRight).normalize();
    coneTurn = Math.random() * TAU;
  }
  const spriteMul = (hasSpritePower('dmg') ? 1.12 : 1) * (player.lumenReady ? 2 : 1);
  player.lumenReady = false;
  for (let p = 0; p < shots; p++) {
    const dir = (aimDir || base).clone();
    if (pelletCone) {
      const ang = coneTurn + (p / shots) * TAU;
      const ring = Math.sqrt((p + 0.55) / shots);
      const rad = shotSpread * ring * (0.94 + Math.random() * 0.12);
      dir.addScaledVector(coneRight, Math.cos(ang) * rad);
      dir.addScaledVector(coneUp, Math.sin(ang) * rad);
    } else {
      dir.x += rand(-1, 1) * shotSpread;
      dir.y += rand(-1, 1) * shotSpread;
      dir.z += rand(-1, 1) * shotSpread;
    }
    dir.normalize();
    const hit = hitTest(origin, dir, w.range, null, player.team);
    const dmg = w.dmg * RARITY[it.rarity].mult * (adminOn('oneShot') ? 100 : 1) * spriteMul;
    const land = (resolved) => {
      // A travelling round re-traces the line on arrival; a hitscan shot uses
      // the hit it already had.
      const h = resolved || hit;
      if (net.connected && !net.isHost) {
        netSend({
          t: 'shot',
          o: [origin.x, origin.y, origin.z],
          d: [dir.x, dir.y, dir.z],
          dmg: dmg,
          range: w.range,
        });
        if (h.kind === 'bot' && h.bot) hitmarker(false, true);
      } else {
        applyShotDamage(h, dmg, w.hs, 'You', h.dist, SHOTGUN_FAMILY.indexOf(wt) >= 0);
        weaponSpecial(w, h, dir, dmg);
        // Feeling Unstoppable: any hit shoves the target flying.
        if (anomalyUnstoppable() && h.kind === 'bot' && h.bot) {
          const b = h.bot;
          if (!b.knock) b.knock = new THREE.Vector3();
          b.knock.x += dir.x * 9;
          b.knock.z += dir.z * 9;
          b.hop = Math.max(b.hop || 0, 2.5);
        }
      }
    };
    const speed = w.bulletSpeed || (isAimTest() ? AIM_TEST_SPEED : 0);
    if (speed) {
      // The round flies to where the lead says it should, and only lands when
      // it gets there — re-tracing the line against everyone's position then.
      const flight = travelDistanceFor(origin, dir, w.range, null, player.team, hit.dist);
      const end = origin.clone().addScaledVector(dir, flight);
      spawnTravelBullet(
        muzzle, end, speed, land, laserTint(it.type),
        () => hitTest(origin, dir, w.range, null, player.team)
      );
    } else {
      tracerFX(muzzle, hit.point, laserTint(it.type));
      land();
    }
  }

  const kick = SHOTGUN_FAMILY.indexOf(wt) >= 0 ? 0.045
    : w.scoped ? (w.auto ? 0.032 : 0.085)
    : wt === 'smg' ? 0.013 : 0.021;
  camRig.recoil += scopedAds ? kick * 0.15 : kick;
  sfx(w.sfx);
  updateAmmoReadout();
}

/* Out of reserve ammo: say so and hop to a gun that can still shoot. */
function dryWeapon() {
  const it = currentItem();
  const need = (it && it.kind === 'weapon') ? WEAPONS[it.type].ammo : 'ammo';
  for (let i = 0; i < player.inv.length; i++) {
    if (i === player.slot) continue;
    const o = player.inv[i];
    if (!o || o.kind !== 'weapon') continue;
    if (o.mag > 0 || player.ammo[WEAPONS[o.type].ammo] > 0) {
      selectSlot(i);
      toast('OUT OF ' + String(need).toUpperCase() + ' AMMO', 'sub');
      sfx('switch');
      return;
    }
  }
  toast('OUT OF ' + String(need).toUpperCase() + ' AMMO', 'sub');
  sfx('reload');
}

function startReload() {
  const it = currentItem();
  if (!it || it.kind !== 'weapon') return;
  if (!player.alive || player.knocked) return;
  if (player.reloading) return;
  if (weaponUsesAmmo(it)) {
    const def = WEAPONS[it.type];
    if ((it.mag || 0) >= def.mag) return;
    const at = def.ammo;
    if ((player.ammo[at] || 0) <= 0) {
      toast('NO ' + at.toUpperCase() + ' AMMO', 'sub');
      dryWeapon();
      return;
    }
    player.reloading = true;
    player.ventEnd = 0;
    player.reloadStart = state.time;
    player.reloadEnd = state.time + (def.reload || 2);
    player.bloom = 0;
    sfx('reload');
    updateAmmoReadout();
    refreshHotbar();
    return;
  }
  if (itemHeat(it) < 0.02 && !it.overheated) return;
  // R is a vent now: one second of forced cooling clears the whole cell bank.
  player.reloading = true;
  player.ventEnd = state.time + 1.1;
  player.reloadStart = state.time;
  player.reloadEnd = player.ventEnd;
  player.bloom = 0;
  sfx('vent');
  refreshHotbar();
}

function finishReload() {
  player.reloading = false;
  player.ventEnd = 0;
  const it = currentItem();
  if (it && it.kind === 'weapon' && weaponUsesAmmo(it)) {
    const def = WEAPONS[it.type];
    const at = def.ammo;
    const need = Math.max(0, def.mag - (it.mag || 0));
    const take = Math.min(need, player.ammo[at] || 0);
    it.mag = (it.mag || 0) + take;
    player.ammo[at] = Math.max(0, (player.ammo[at] || 0) - take);
    player.heat = 0;
    player.overheated = false;
    refreshHotbar();
    updateAmmoReadout();
    updateAmmoDial();
    return;
  }
  if (it && it.kind === 'weapon') { it.heat = 0; it.overheated = false; }
  player.heat = 0;
  player.overheated = false;
  refreshHotbar();
  updateAmmoReadout();
  updateAmmoDial();
}

function startUse() {
  const it = currentItem();
  if (!it || it.kind !== 'heal' || player.using) return;
  if (!player.alive || player.knocked || player.dropping) return;
  const h = HEALS[it.type];
  if (!h) return;
  const wantsHp = h.hp > 0 && player.hp < player.maxHp;
  const wantsShield = h.shield > 0 && player.shield < player.maxShield;
  if (!wantsHp && !wantsShield) {
    toast(h.hp > 0 ? 'HEALTH FULL' : 'SHIELD FULL', 'sub');
    return;
  }
  player.using = it.type;
  player.useStart = state.time;
  player.useEnd = state.time + h.time;
  sfx('heal');
}

function finishUse() {
  const it = currentItem();
  player.using = null;
  if (!it || it.kind !== 'heal') return;
  const h = HEALS[it.type];
  if (!h) return;
  if (h.hp) player.hp = Math.min(player.maxHp, player.hp + h.hp);
  if (h.shield) player.shield = Math.min(player.maxShield, player.shield + h.shield);
  it.count--;
  if (it.count <= 0) player.inv[player.slot] = null;
  sfx('pickup');
  refreshHotbar();
}

/* Siphon: ranked and tournament eliminations restore 100 health, then shield. */
function applySiphon() {
  if (!player.alive) return;
  let left = SIPHON_AMOUNT;
  const hpGain = Math.min(left, Math.max(0, player.maxHp - player.hp));
  player.hp += hpGain;
  left -= hpGain;
  let shGain = 0;
  if (left > 0) {
    shGain = Math.min(left, Math.max(0, player.maxShield - player.shield));
    player.shield += shGain;
  }
  const total = hpGain + shGain;
  if (total < 0.5) return;
  const vit = document.getElementById('vitals');
  if (vit) {
    vit.classList.remove('siphon');
    void vit.offsetWidth;
    vit.classList.add('siphon');
    setTimeout(() => vit.classList.remove('siphon'), 640);
  }
  sfx('heal');
  toast('SIPHON +' + Math.round(total), 'sub');
}

function hurtPlayer(dmg, sourceName, fromStorm, fromPos) {
  if (!player.alive) return;
  if (player.inBus) return;   // on the bus you are out of the fight, and it cannot be shot down
  if (adminOn('god')) return;
  let d = dmg;
  if (!fromStorm && hasBoon('plate')) d *= 0.85;
  if (!fromStorm && hasBoon('med_shell')) d *= 0.75;
  if (fromStorm && hasBoon('med_storm')) d *= 0.5;
  let shieldPart = 0;
  let healthPart = 0;
  player.lastDamage = state.time;
  if (!fromStorm) {
    if (player.overshield > 0) {
      const o = Math.min(player.overshield, d);
      player.overshield -= o;
      d -= o;
      shieldPart += o;
    }
    if (d > 0 && player.shield > 0) {
      const s = Math.min(player.shield, d);
      player.shield -= s;
      d -= s;
      shieldPart += s;
    }
  }
  player.hp -= d;
  healthPart = Math.max(0, d);
  player.lastHitBy = sourceName;
  if (!fromStorm) hurtFeedback(shieldPart, healthPart, fromPos);
  if (player.hp <= 0) {
    player.hp = 0;
    if (!fromStorm && canKnockPlayer()) knockPlayer(sourceName || 'Storm');
    else playerDie(sourceName || 'Storm');
  }
}

/* ---------------- death animation ---------------- */
const corpses = [];

function spawnCorpse(rig) {
  if (!rig || !rig.group) return;
  const g = rig.group.clone(true);
  g.position.copy(rig.group.position);
  g.rotation.copy(rig.group.rotation);
  g.visible = true;
  dynGroup.add(g);
  corpses.push({
    g,
    t: 0,
    dir: Math.random() < 0.5 ? 1 : -1,
    twist: rand(-0.45, 0.45),
    baseY: g.position.y,
  });
}

function updateCorpses(dt) {
  for (let i = corpses.length - 1; i >= 0; i--) {
    const c = corpses[i];
    c.t += dt;
    const t = c.t;
    if (t < 0.45) {
      const p = t / 0.45;
      const e = 1 - Math.pow(1 - p, 3);
      c.g.rotation.x = c.dir * e * 1.45;
      c.g.rotation.z = c.twist * e;
      c.g.position.y = c.baseY + Math.sin(p * Math.PI) * 0.12;
    } else if (t < 1.15) {
      const p = (t - 0.45) / 0.7;
      c.g.rotation.x = c.dir * (1.45 + p * 0.12);
      c.g.position.y = c.baseY;
    } else {
      const p = clamp((t - 1.15) / 0.7, 0, 1);
      c.g.position.y = c.baseY - p * 1.6;
      c.g.rotation.x = c.dir * (1.57 + p * 0.3);
      if (p >= 1) {
        if (c.g.parent) c.g.parent.remove(c.g);
        corpses.splice(i, 1);
      }
    }
  }
}

function playerDie(killer) {
  if (!player.alive) return;
  player.alive = false;
  player.knocked = false;
  // dying at the wheel leaves the car parked and the body on the ground
  if (player.driving) {
    player.driving.driver = null;
    player.driving.speed = 0;
    player.driving = null;
    if (player.rig) player.rig.group.visible = true;
  }
  player.reviveT = 0;
  player.channel = null;
  player.using = null;
  // A Sprite you never banked falls out of your bag where you died.
  if (player.spriteId && !player.spriteExtracted) {
    spawnLoot(player.pos.x, player.pos.y + 0.6, player.pos.z, makeSpritePod(player.spriteId));
    player.spriteId = '';
    player.spriteExtracted = false;
  }
  player.reloading = false;
  if (player.rig) {
    player.rig.group.rotation.x = 0;
    spawnCorpse(player.rig);
    player.rig.group.visible = false;
  }
  addFeed(killer, 'You', false);
  sfx('death');
  hideDownOverlay();

  if (isGunGame()) {
    player.respawnAt = state.time + 3;
    player.gunLevel = Math.max(0, player.gunLevel - 1);
    const gun = GUN_ORDER[player.gunLevel];
    player.inv[0] = makeWeapon(gun, 0);
    player.ammo = ammoKit(gun);
    player.ammo[WEAPONS[gun].ammo] = 240;
    player.slot = 0;
    const badge = document.getElementById('modeBadge');
    if (badge) badge.innerHTML = 'GUN GAME · <b>' + (player.gunLevel + 1) + '/' + GUN_ORDER.length + '</b>';
    showRespawnOverlay('DEMOTED', 'RESPAWNING · ' + WEAPONS[gun].name.toUpperCase());
    refreshHotbar();
    return;
  }
  if (isReload() && player.respawnsLeft > 0) {
    player.respawnsLeft--;
    player.respawnAt = state.time + 5;
    showRespawnOverlay('ELIMINATED', 'RESPAWNING IN THE SAFE ZONE');
    refreshHotbar();
    return;
  }
  if (isRumble()) {
    player.respawnAt = state.time + 3;
    showRespawnOverlay('ELIMINATED', 'RESPAWNING');
    refreshHotbar();
    return;
  }
  if (isReloadDuos() && player.respawnsLeft > 0 && mateAlive()) {
    player.respawnsLeft--;
    player.out = true;
    player.respawnAt = state.time + SURVIVE_TIME;
    document.getElementById('respawn').classList.add('hide');
    toast('SPECTATING · MATE MUST SURVIVE ' + SURVIVE_TIME + 's', 'sub');
    refreshHotbar();
    return;
  }
  if (isDuos() && mateAlive()) {
    player.out = true;
    player.respawnAt = 0;
    document.getElementById('respawn').classList.add('hide');
    toast('SPECTATING YOUR MATE', 'sub');
    refreshHotbar();
    return;
  }
  endMatch(false, killer);
}

function killBot(b, killerName) {
  if (!b.alive) return;
  // BOUNTY MARK: the marked bot pays out wherever it falls, then a new
  // bounty is marked while the event runs.
  if (anomaly.type === 'bounty' && b === bountyBot) {
    spawnLoot(b.pos.x, b.pos.y + 0.6, b.pos.z, makeWeapon(pick(mythicPoolForMode()), R_MYTHIC));
    spawnLoot(b.pos.x + rand(-0.8, 0.8), b.pos.y + 0.5, b.pos.z + rand(-0.8, 0.8), makeGold(200));
    bountyBot = null;
    toast('BOUNTY CASHED · MYTHIC + GOLD', 'sub');
    showEventBanner('BOUNTY CASHED', 'THE VAULT-GRADE DROP IS ON THE GROUND', GUN_ICONS.token);
    pickBounty();
  }
  b.alive = false;
  b.knocked = false;
  if (b.rig) {
    b.rig.group.rotation.x = 0;
    spawnCorpse(b.rig);
    b.rig.group.visible = false;
  }
  sfxPanned('bodyfall', b.pos);

  addFeed(killerName, b.name, killerName === 'You');
  if (killerName === 'You') {
    player.kills++;
    hitmarker(true);
    // the winning kill goes straight to the victory screen: no elimination
    // card and no jackpot card coming up over the top of it
    const lastOpponent = state.teamMode
      ? !bots.some((x) => x.team !== player.team && !x.out && !x.boss)
      : !bots.some((x) => x.alive && !x.boss);
    if (!lastOpponent) showResultCard('kill', b.name.toUpperCase());
    const rareGun = b.weapon && b.weapon.kind === 'weapon' && b.weapon.rarity >= R_ASCENDANT;
    if (rareGun && !lastOpponent) {
      showRareFind(b.weapon, 'ELIMINATION JACKPOT', 'TAKE IT OFF ' + b.name.toUpperCase() + ' · DROPPED WHERE THEY FELL');
    }
    killPulse();
    sfx('elim');
    awardBpXp(100);
    awardTourPoints(3, 'ELIMINATION', b.name);
    if (hasSpritePower('siphon')) player.shield = Math.min(player.maxShield, player.shield + 30);
    if (hasSpritePower('grim')) player.shield = Math.min(player.maxShield, player.shield + 50);
    awardRankPoints(isRankedReload() ? 10 : 12, 'ELIMINATION', b.name);
    blitzAddXp(1);
    if (siphonActive()) applySiphon();
    advanceGunGame();
  }

  if (isGunGame() && killerName !== 'You' && killerName !== 'Storm') {
    const killer = bots.find((o) => o.name === killerName);
    if (killer) {
      killer.gunLevel = (killer.gunLevel || 0) + 1;
      if (killer.gunLevel >= GUN_ORDER.length) { endMatch(false, killer.name); return; }
      const gt = GUN_ORDER[killer.gunLevel];
      killer.weapon = makeWeapon(gt, 0);
      killer.mag = WEAPONS[gt].mag;
      if (killer.rig && !state.remoteJoin) setRigWeapon(killer.rig, gt);
    }
  }

  if (state.teamMode) addTeamScore(1 - b.team);
  dropBotLoot(b);

  if (isRumble()) {
    b.out = false;
    b.respawnAt = state.time + 3;
    checkMatchEnd();
    return;
  }
  if (isGunGame()) {
    b.out = false;
    b.respawnAt = state.time + 3;
    b.gunLevel = Math.max(0, (b.gunLevel || 0) - 1);
    b.weapon = makeWeapon(GUN_ORDER[Math.min(GUN_ORDER.length - 1, b.gunLevel)], 0);
    b.mag = WEAPONS[b.weapon.type].mag;
    checkMatchEnd();
    return;
  }
  if (isReloadDuos()) {
    // The player counts as a mate for the bot on their team — that partner has
    // no bot team-mate, so without this it would never be brought back.
    let mateOk;
    if (b.team === player.team) {
      mateOk = player.alive && !player.out;
    } else {
      const bm = bots.filter((o) => o.team === b.team && o !== b)[0];
      mateOk = !!(bm && bm.alive && !bm.out);
    }
    if (b.respawnsLeft > 0 && mateOk) {
      b.respawnsLeft--;
      b.respawnAt = state.time + SURVIVE_TIME;
    } else {
      b.out = true;
      if (killerName === 'You') wipeBanner(b.name);
    }
  } else if (isReload()) {
    if (b.respawnsLeft > 0) {
      b.respawnAt = state.time + 5;
    } else {
      b.out = true;
      if (killerName === 'You') wipeBanner(b.name);
    }
    b.respawnsLeft = Math.max(0, b.respawnsLeft - 1);
  } else {
    b.out = true;
  }
  checkMatchEnd();
}

function checkMatchEnd() {
  if (state.ended) return;
  if (isRumble() || isSandbox() || isGunGame()) return;
  if (isReload()) {
    const anyLeft = bots.some((x) => !x.out && !x.boss);
    if (!anyLeft && (player.alive || player.respawnAt > 0)) endMatch(true);
    return;
  }
  if (isReloadDuos()) {
    const foes = bots.filter((b) => b.team !== player.team && !b.boss);
    if (foes.length && foes.every((b) => b.out)) { endMatch(true); return; }
    if (!player.alive && player.respawnAt <= 0 && !mateAlive()) endMatch(false, player.lastHitBy || 'The Storm');
    return;
  }
  if (isDuos()) {
    const foes = bots.filter((b) => b.team !== player.team && !b.boss);
    if (foes.length && foes.every((b) => b.out)) { endMatch(true); return; }
    if (!player.alive && player.out && mateGone()) endMatch(false, player.lastHitBy || 'The Storm');
    return;
  }
  if (player.alive && bots.filter((x) => x.alive && !x.boss).length === 0) endMatch(true);
}

function addTeamScore(team) {
  if (!state.teamMode) return;
  const t = team === 0 ? 0 : 1;
  state.score[t] = (state.score[t] || 0) + 1;
  updateScoreHUD();
  if (state.score[t] >= RUMBLE_TARGET && !state.ended) endMatch(t === player.team);
}

function updateScoreHUD() {
  const blue = document.getElementById('scoreBlue');
  const red = document.getElementById('scoreRed');
  const goal = document.getElementById('scoreGoal');
  if (blue) blue.textContent = String(state.score[0] || 0);
  if (red) red.textContent = String(state.score[1] || 0);
  if (goal) goal.textContent = String(RUMBLE_TARGET);
}

function advanceGunGame() {
  if (!isGunGame()) return;
  player.gunLevel++;
  if (player.gunLevel >= GUN_ORDER.length) {
    endMatch(true);
    return;
  }
  const type = GUN_ORDER[player.gunLevel];
  const w = makeWeapon(type, 0);
  player.inv[player.slot] = w;
  player.reloading = false;
  player.ammo = ammoKit(type);
  player.ammo[WEAPONS[type].ammo] = 240;
  setRigWeapon(player.rig, type);
  refreshHotbar();
  const badge = document.getElementById('modeBadge');
  if (badge) badge.innerHTML = 'GUN GAME · <b>' + (player.gunLevel + 1) + '/' + GUN_ORDER.length + '</b>';
  toast('UPGRADED · ' + WEAPONS[type].name.toUpperCase(), 'sub');
  sfx('unlock');
}

/* ---------------- respawns (Reload · Rumble · Duos) ---------------- */
/* Reload respawns land inside the safe zone, around the middle of the new circle. */
function safeSpawnPoint() {
  let cx = storm.center.x, cz = storm.center.z;
  let R = storm.radius;
  if (storm.state === 'closing') {
    cx = storm.targetCenter.x;
    cz = storm.targetCenter.z;
    R = Math.min(storm.radius, storm.targetRadius);
  }
  R = Math.max(4, R * 0.55);
  let best = null;
  for (let i = 0; i < 16; i++) {
    const ang = Math.random() * TAU;
    const rad = Math.sqrt(Math.random()) * R;
    const x = cx + Math.cos(ang) * rad;
    const z = cz + Math.sin(ang) * rad;
    const h = terrainHeight(x, z);
    if (!best) best = { x, z };
    if (h > 2.5) return { x, z };
  }
  return best;
}

function respawnPlayer() {
  let x = 0, z = 0;
  if (isRumble()) {
    const p = teamSpawnPoint(player.team);
    x = p.x; z = p.z;
  } else if (storm.active) {
    const p = safeSpawnPoint();
    x = p.x; z = p.z;
  } else {
    const ang = Math.random() * TAU;
    const rad = Math.sqrt(Math.random()) * 170;
    x = Math.cos(ang) * rad; z = Math.sin(ang) * rad;
  }
  player.pos.set(x, Math.max(terrainHeight(x, z), TERRAIN_FLOOR) + 38, z);
  player.vel.set(0, -10, 0);
  if (groundStart()) {
    player.pos.y = Math.max(terrainHeight(x, z), TERRAIN_FLOOR) + 0.12;
    player.vel.set(0, 0, 0);
  }
  player.hp = player.maxHp;
  player.shield = 0;
  player.overshield = player.maxOvershield;
  player.lastDamage = -99;
  player.pocketCd = 0;
  player.grappleTo = null;
  player.grappleUntil = 0;
  player.nextGrapple = 0;
  player.alive = true;
  player.dropping = true;
  player.onGround = false;
  player.respawnAt = 0;
  player.heat = 0;
  player.overheated = false;
  player.ventEnd = 0;
  player.lastShotAt = -99;
  for (const gi of player.inv) {
    if (gi && gi.kind === 'weapon') { gi.heat = 0; gi.overheated = false; gi.lastShotAt = -99; }
  }
  player.using = null;
  player.reloading = false;
  player.lastHitBy = '';
  player.nextFire = 0;
  player.knocked = false;
  player.bleed = 0;
  player.reviveT = 0;
  player.out = false;
  if (player.rig) {
    player.rig.group.rotation.x = 0;
    player.rig.group.visible = true;
    dynGroup.add(player.rig.group);
    player.rig.group.position.copy(player.pos);
  }
  camRig.ready = false;
  aimDown = false;
  document.getElementById('respawn').classList.add('hide');
  hideDownOverlay();
  toast('BACK IN THE FIGHT', 'sub');
  announce({
    kind: 'good', kicker: 'RESPAWNED', title: 'BACK IN THE FIGHT',
    sub: isReloadDuos() ? 'LIVES LEFT ' + Math.max(0, player.respawnsLeft + 1) : 'GO GET THEM',
    icon: ANN_ICONS.up, dur: 1800,
  });
  sfx('respawn');
}

function respawnBot(b) {
  let x = 0, z = 0;
  if (isRumble()) {
    const p = teamSpawnPoint(b.team);
    x = p.x; z = p.z;
  } else if (storm.active) {
    const p = safeSpawnPoint();
    x = p.x; z = p.z;
  } else {
    const ang = Math.random() * TAU;
    const rad = Math.sqrt(Math.random()) * 185;
    x = Math.cos(ang) * rad; z = Math.sin(ang) * rad;
  }
  b.pos.set(x, Math.max(terrainHeight(x, z), TERRAIN_FLOOR) + 45, z);
  b.vel.set(0, -8, 0);
  b.hp = mod('glass') ? 55 : 100;
  b.shield = 0;
  b.overshield = 50;
  b.pocketCd = 0;
  b.alive = true;
  b.knocked = false;
  b.bleed = 0;
  b.reviveT = 0;
  b.dropping = true;
  b.respawnAt = 0;
  b.target = null;
  b.goal = null;
  b.rebootT = 0;
  b.mag = WEAPONS[b.weapon.type].mag;
  b.nextFire = 0;
  b.reloadEnd = 0;
  b.knock = null;
  b.hop = 0;
  b.stuckT = 0;
  b.avoidT = 0;
  if (b.rig) {
    b.rig.group.rotation.x = 0;
    b.rig.group.visible = true;
    dynGroup.add(b.rig.group);
    b.rig.group.position.copy(b.pos);
    if (!state.remoteJoin) setRigWeapon(b.rig, b.weapon.type);
  }
}

const respawnEl = document.getElementById('respawn');
const respCountEl = document.getElementById('respCount');
const respLivesEl = document.getElementById('respLives');
const respRingEl = document.getElementById('respRing');

function showRespawnOverlay(title, sub) {
  if (!respawnEl) return;
  respawnEl.classList.remove('hide');
  const t = document.getElementById('respTitle');
  if (t) t.textContent = title || 'ELIMINATED';
  const s = respawnEl.querySelector('.respSub');
  if (s) s.textContent = sub || 'GET READY';
  respLivesEl.innerHTML = '';
  if (!isReload()) {
    respLivesEl.classList.add('hide');
    if (respCountEl) respCountEl.textContent = isRumble() ? '3' : '';
    return;
  }
  respLivesEl.classList.remove('hide');
  const livesLeft = 1 + Math.max(0, player.respawnsLeft);
  for (let i = 0; i < RELOAD_LIVES; i++) {
    const pip = document.createElement('i');
    if (i >= livesLeft) pip.className = 'off';
    respLivesEl.appendChild(pip);
  }
}

function updateRespawns() {
  if (!respawnMode()) return;
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (b.alive || b.respawnAt <= 0) continue;
    if (isReloadDuos()) {
      // Same rule everywhere: the downed one only comes back if their partner
      // is still standing. For the player's team that partner is the player.
      let mateOk;
      if (b.team === player.team) {
        mateOk = player.alive && !player.out;
      } else {
        const mateB = bots.find((o) => o !== b && o.team === b.team);
        mateOk = !!(mateB && mateB.alive && !mateB.out);
      }
      if (!mateOk) { b.out = true; b.respawnAt = 0; continue; }
    }
    if (state.time >= b.respawnAt) respawnBot(b);
  }
  if (!player.alive && player.respawnAt > 0) {
    const left = Math.max(0, player.respawnAt - state.time);
    respCountEl.textContent = String(Math.ceil(left));
    if (respRingEl) {
      const total = isRumble() ? 3 : 5;
      respRingEl.style.setProperty('--p', clamp(left / total, 0, 1).toFixed(3));
    }
    if (isReloadDuos() && !mateAlive()) {
      player.respawnAt = 0;
      player.out = true;
    } else if (left <= 0) {
      respawnPlayer();
    }
  }
}

/* =========================================================================
   KNOCKOUT · REVIVE · REBOOT
   ========================================================================= */
const rebootVans = [];

function ammoKit(type) {
  // Magazines are bigger now, so the reserve that ships with a spawn is too:
  // about five magazines of your own calibre and enough of the rest to trade.
  const a = { light: 90, medium: 90, heavy: 90, shells: 90 };
  const t = (WEAPONS[type] || WEAPONS.flintlock).ammo;
  a[t] = 120;
  return a;
}

function teamSpawnPoint(team) {
  const z = team === 0 ? 118 : -118;
  return { x: rand(-85, 85), z: z + rand(-26, 26) };
}

function mateOf() {
  for (let i = 0; i < bots.length; i++) if (bots[i].mate) return bots[i];
  return null;
}
function mateAlive() {
  const m = mateOf();
  return !!(m && m.alive && !m.out && !m.knocked);
}
function mateGone() {
  const m = mateOf();
  return !m || !m.alive || m.out;
}
function mateNeedsReboot() {
  if (!isKnockMode()) return false;
  const m = mateOf();
  return !!(m && m.out);
}

function teamMatesOf(e) {
  const out = [];
  for (let i = 0; i < bots.length; i++) {
    const o = bots[i];
    if (o === e || !o.alive || o.knocked || o.dropping || o.out) continue;
    if (o.team === e.team) out.push(o);
  }
  if (e !== player && player.alive && !player.knocked && !player.out && player.team === e.team) out.push(player);
  return out;
}

function canKnockBot(b) {
  if (b.boss) return false;   // a boss goes down when it goes down
  if (!isKnockMode() || !state.teamMode || b.knocked || b.out) return false;
  return teamMatesOf(b).length > 0;
}
function canKnockPlayer() {
  if (!isKnockMode() || !state.teamMode || player.knocked) return false;
  return teamMatesOf(player).length > 0;
}

function knockBot(b, attackerName) {
  if (!b.alive) return;
  b.knocked = true;
  b.bleed = KNOCK_BLEED;
  b.reviveT = 0;
  b.hp = 0;
  b.shield = 0;
  b.overshield = 0;
  b.target = null;
  b.goal = null;
  b.knock = null;
  b.hop = 0;
  b.lastAttacker = attackerName || 'Storm';
  if (b.rig) b.rig.group.rotation.x = 1.25;
  addFeed(attackerName || 'Storm', b.name, attackerName === 'You');
  if (attackerName === 'You') {
    player.kills++;
    hitmarker(true);
    showResultCard('knock', b.name.toUpperCase());
    killPulse();
    sfx('elim');
    awardBpXp(40);
  }
  sfxPanned('bodyfall', b.pos);
}

function knockPlayer(killer) {
  if (player.knocked) return;
  player.knocked = true;
  if (player.driving) {
    player.driving.driver = null;
    player.driving.speed = 0;
    player.driving = null;
    if (player.rig) player.rig.group.visible = true;
  }
  player.bleed = KNOCK_BLEED;
  player.reviveT = 0;
  player.hp = 0;
  player.shield = 0;
  player.overshield = 0;
  player.reloading = false;
  player.using = null;
  player.channel = null;
  aimDown = false;
  input.fire = false;
  if (player.rig) player.rig.group.rotation.x = 1.25;
  showDownOverlay();
  shake(0.32);
  addFeed(killer, 'You', false);
  sfx('death');
  toast('KNOCKED DOWN', 'sub');
}

function reviverFor(e) {
  for (let i = 0; i < bots.length; i++) {
    const o = bots[i];
    if (o === e || !o.alive || o.knocked || o.dropping || o.out) continue;
    if (state.teamMode && o.team !== e.team) continue;
    if (o.pos.distanceTo(e.pos) < REVIVE_RANGE) return o;
  }
  if (e !== player && player.alive && !player.knocked && !player.out &&
      (!state.teamMode || player.team === e.team) &&
      player.pos.distanceTo(e.pos) < REVIVE_RANGE) return player;
  return null;
}

function reviveBotKnock(b) {
  b.knocked = false;
  b.bleed = 0;
  b.reviveT = 0;
  b.hp = 35;
  b.shield = 0;
  b.overshield = 25;
  b.think = 0;
  if (b.rig) b.rig.group.rotation.x = 0;
  sfxPanned('respawn', b.pos);
}

function revivePlayerKnock() {
  player.knocked = false;
  player.bleed = 0;
  player.reviveT = 0;
  player.hp = 35;
  player.shield = 0;
  player.overshield = Math.min(25, player.maxOvershield);
  if (player.rig) player.rig.group.rotation.x = 0;
  hideDownOverlay();
  toast('REVIVED', 'sub');
  announce({
    kind: 'good', kicker: 'REVIVED', title: 'BACK ON YOUR FEET',
    sub: '35 HP · GET TO COVER', icon: ANN_ICONS.up, dur: 1800,
  });
  sfx('respawn');
}

function nearestVan(pos, range) {
  let best = null, bd = range || 999;
  for (let i = 0; i < rebootVans.length; i++) {
    const v = rebootVans[i];
    const d = Math.hypot(v.x - pos.x, v.z - pos.z);
    if (d < bd && Math.abs(v.y - pos.y) < 6) { bd = d; best = v; }
  }
  return best;
}

function rebootMate() {
  const m = mateOf();
  if (!m) return;
  const van = nearestVan(player.pos, 6) || { x: player.pos.x, y: player.pos.y, z: player.pos.z };
  m.out = false;
  m.knocked = false;
  m.bleed = 0;
  m.reviveT = 0;
  m.alive = true;
  m.dropping = false;
  m.hp = mod('glass') ? 55 : 100;
  m.shield = 0;
  m.overshield = 50;
  m.weapon = makeWeapon(startWeaponType(), 0);
  m.mag = m.weapon.mag;
  m.nextFire = 0;
  m.target = null;
  m.goal = null;
  m.rebootT = 0;
  m.respawnAt = 0;
  m.pos.set(van.x + rand(-2, 2), Math.max(terrainHeight(van.x, van.z), TERRAIN_FLOOR) + 0.1, van.z + rand(-2, 2));
  if (m.rig) {
    m.rig.group.rotation.x = 0;
    m.rig.group.visible = true;
    dynGroup.add(m.rig.group);
    m.rig.group.position.copy(m.pos);
    if (!state.remoteJoin) setRigWeapon(m.rig, 'tidepistol');
  }
  toast('MATE REBOOTED', 'sub');
  sfx('respawn');
}

function rebootPlayerAtVan(van) {
  player.out = false;
  player.knocked = false;
  player.bleed = 0;
  player.reviveT = 0;
  player.alive = true;
  player.dropping = false;
  player.onGround = true;
  player.hp = player.maxHp;
  player.shield = 0;
  player.overshield = player.maxOvershield;
  player.lastDamage = -99;
  player.inv = makeStartingInventory();
  player.ammo = ammoKit(startWeaponType());
  player.slot = 0;
  player.wood = Math.max(120, player.wood);
  player.reloading = false;
  player.using = null;
  player.channel = null;
  player.respawnAt = 0;
  const gy = Math.max(terrainHeight(van.x, van.z), TERRAIN_FLOOR) + 0.1;
  player.pos.set(van.x + rand(-2, 2), gy, van.z + rand(-2, 2));
  player.vel.set(0, 0, 0);
  if (player.rig) {
    player.rig.group.rotation.x = 0;
    player.rig.group.visible = true;
    dynGroup.add(player.rig.group);
    player.rig.group.position.copy(player.pos);
  }
  camRig.ready = false;
  state.phase = 'play';
  state.ended = false;
  document.getElementById('end').classList.add('hide');
  document.getElementById('respawn').classList.add('hide');
  refreshHotbar();
  toast('REBOOTED BY YOUR MATE', 'sub');
  sfx('respawn');
}

const downLayerEl = document.getElementById('downLayer');
const downCountEl = document.getElementById('downCount');
const downHintEl = document.getElementById('downHint');

function showDownOverlay() {
  if (!downLayerEl) return;
  downLayerEl.classList.remove('hide');
  const t = document.getElementById('downTitle');
  if (t) t.textContent = 'KNOCKED DOWN';
  const s = document.getElementById('downSub');
  if (s) s.textContent = isDuos() ? 'YOUR MATE CAN PICK YOU UP' : 'CRAWL TO A TEAMMATE';
}

function updateDownOverlay() {
  if (!downLayerEl || !player.knocked) return;
  if (downCountEl) downCountEl.textContent = String(Math.max(0, Math.ceil(player.bleed)));
  if (!downHintEl) return;
  if (reviverFor(player)) {
    const pct = Math.round(clamp(player.reviveT / REVIVE_TIME, 0, 1) * 100);
    downHintEl.textContent = 'REVIVING · ' + pct + '%';
  } else {
    downHintEl.textContent = isDuos() ? 'CRAWL TO YOUR MATE' : 'CRAWL TO A TEAMMATE';
  }
}

function hideDownOverlay() {
  if (downLayerEl) downLayerEl.classList.add('hide');
}

/* Knocked in Duos and can't be saved? Bleed out on your own terms. */
function giveUpKnocked() {
  if (!player.knocked || !player.alive) return;
  player.knocked = false;
  player.bleed = 0;
  hideDownOverlay();
  playerDie(player.lastHitBy || 'The Storm');
}

const downGiveUpEl = document.getElementById('downGiveUp');
if (downGiveUpEl) downGiveUpEl.addEventListener('click', (e) => { e.preventDefault(); giveUpKnocked(); });

function updateKnock(dt) {
  if (!state.teamMode) {
    if (downLayerEl && !downLayerEl.classList.contains('hide')) downLayerEl.classList.add('hide');
    return;
  }

  if (player.alive && player.knocked) {
    player.bleed -= dt;
    if (reviverFor(player)) {
      player.reviveT += dt;
      if (player.reviveT >= REVIVE_TIME) revivePlayerKnock();
    } else {
      player.reviveT = Math.max(0, player.reviveT - dt * 0.55);
    }
    updateDownOverlay();
    if (player.knocked && player.bleed <= 0) {
      player.knocked = false;
      playerDie(player.lastHitBy || 'Storm');
    }
  } else if (!player.alive) {
    hideDownOverlay();
  }

  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || !b.knocked) continue;
    b.bleed -= dt;
    if (reviverFor(b)) {
      b.reviveT += dt;
      if (b.reviveT >= REVIVE_TIME) reviveBotKnock(b);
    } else {
      b.reviveT = Math.max(0, b.reviveT - dt * 0.55);
    }
    if (b.knocked && b.bleed <= 0) {
      b.knocked = false;
      killBot(b, b.lastAttacker || 'Storm');
    }
    if (b.rig) {
      b.rig.group.position.copy(b.pos);
      b.rig.group.rotation.y = b.yaw;
      b.rig.group.rotation.x = b.knocked ? 1.25 : 0;
    }
  }

  // a bot mate reboots an eliminated player at a van
  if (isDuos() && !player.alive && player.out) {
    const m = mateOf();
    if (m && m.alive && !m.knocked) {
      const van = nearestVan(m.pos, 4.5);
      if (van) {
        if ((m.boxCd || 0) <= state.time) {
          buildBox(m, m.attackerPos || null);
          m.boxCd = state.time + 14;
        }
        m.rebootT = (m.rebootT || 0) + dt;
        if (m.rebootT >= REBOOT_TIME) { m.rebootT = 0; rebootPlayerAtVan(van); }
      } else {
        m.rebootT = 0;
      }
    }
  }
}

function wipeBanner(name) {
  announce({
    kind: 'wipe', kicker: 'TEAM WIPED', title: String(name).toUpperCase() + ' IS OUT',
    sub: 'THAT PAIR IS FINISHED', icon: ANN_ICONS.skull, dur: 3000,
  });
  sfx('wipe');
}

const SKULL_SVG = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' +
  '<path d="M12 29a12 12 0 1 1 24 0c0 4-2 5-2 9H14c0-4-2-5-2-9z"/>' +
  '<circle cx="19" cy="27" r="2.6" fill="currentColor" stroke="none"/>' +
  '<circle cx="29" cy="27" r="2.6" fill="currentColor" stroke="none"/>' +
  '<path d="M20 40v4M24 40v5M28 40v4"/></svg>';

function damageBot(b, amount, attackerName, head, point, attacker) {
  if (!b.alive) return;
  let d = amount;
  let shieldHit = 0;
  let overHit = 0;
  if (b.overshield > 0) {
    overHit = Math.min(b.overshield, d);
    b.overshield -= overHit;
    d -= overHit;
  }
  if (d > 0 && b.shield > 0) {
    shieldHit = Math.min(b.shield, d);
    b.shield -= shieldHit;
    d -= shieldHit;
  }
  const totalShieldHit = shieldHit + overHit;
  const healthHit = d;
  b.hp -= d;
  b.lastHit = state.time;

  // Remember the shooter: a bot turns on whoever hit it before it picks a
  // fresh target, so fights between bots keep going instead of fizzling out.
  if (attackerName === 'You') {
    b.retaliate = player;
    b.retaliateAt = state.time;
  } else if (attackerName && attackerName !== 'Storm') {
    b.retaliateAt = state.time;
    if (attacker && attacker !== b) {
      b.retaliate = attacker;
    } else {
      b.retaliate = null;
      for (let i = 0; i < bots.length; i++) {
        if (bots[i] !== b && bots[i].name === attackerName) { b.retaliate = bots[i]; break; }
      }
    }
  }

  if (attackerName === 'You') {
    player.damage += amount;
    if (point) {
      if (totalShieldHit > 0) damageNumber(point, totalShieldHit, { shield: true, head, ref: b });
      if (healthHit > 0) damageNumber(point, healthHit, { head, ref: b });
    }
    hitmarker(false, totalShieldHit > 0 && healthHit <= 0);
    if (totalShieldHit > 0) {
      sfx('shieldHit');
      if (overHit > 0 && b.overshield <= 0 && b.shield <= 0) sfx('shieldBreak');
    } else {
      sfx('hit');
    }
  } else if (attackerName && attackerName !== 'Storm') {
    b.attackerName = attackerName;
  }

  if (b.hp <= 0) {
    // the pre-game lobby is a practice yard: hits land and read, but nobody
    // goes down before the bus does
    if (state.phase === 'staging') b.hp = 1;
    else if (canKnockBot(b)) knockBot(b, attackerName || 'Storm');
    else killBot(b, attackerName || 'Storm');
  } else if (state.phase !== 'staging' && b.skill > 0.45 && !mod('nobuild') && Math.random() < 0.4) botBuild(b);
}

function dropBotLoot(b) {
  const w = b.weapon;
  // A dropped gun arrives loaded: whatever the bot burned through is refilled
  // to the magazine the weapon ships with, so a pickup never lands half empty
  // and forces a reload the moment you take it.
  if (w && w.kind === 'weapon' && weaponUsesAmmo(w)) w.mag = WEAPONS[w.type].mag;
  const items = [w, makeGold(Math.round(50 * anomalyGoldMul()))];
  if (b.boss) {
    // a boss leaves exactly what it carried: one mythic, and one medallion
    const med = makeBoon(pick(MEDALLIONS));
    spawnLoot(b.pos.x + rand(-0.7, 0.7), b.pos.y + 0.6, b.pos.z + rand(-0.7, 0.7), med);
    showRareFind(med, 'MEDALLION', 'BOSS DROP · ' + BOONS[med.type].name.toUpperCase());
    items.push(makeGold(250));
    toast('BOSS DOWN · ' + b.name, 'sub');
  } else if (Math.random() < 0.6) {
    items.push(makeHeal(pick(['bandage', 'mini', 'shield', 'slurp']), 1));
  }
  for (const it of items) {
    spawnLoot(b.pos.x + rand(-1.3, 1.3), b.pos.y + 0.3, b.pos.z + rand(-1.3, 1.3), it);
  }
}

/* =========================================================================
   GRENADES
   ========================================================================= */
const grenades = [];

function spawnShockwaveGrenade(origin, dir, power, def) {
  const g = def || GRENADES.shockwave;
  const vel = dir.clone().multiplyScalar(power || 24);
  vel.y += 5;
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), mat(0x3b4756, true));
  mesh.position.copy(origin);
  mesh.castShadow = true;
  fxGroup.add(mesh);
  grenades.push({ pos: origin.clone(), vel, mesh, fuse: 1.25, bounces: 0, def: g });
}

/* One source of truth for accuracy: the crosshair gap and the actual pellet
   cone are both drawn from this. A trigger that has been quiet for a beat
   shoots dead straight again. */
const FIRST_ACCURACY_TIME = 0.4;

function currentSpread(w) {
  if (isAimTest()) return 0.0002;
  const scopedAds = aimDown && !!w.scoped;
  const first = w.pellets <= 1 && (state.time - (player.lastShotAt || -1e9)) >= FIRST_ACCURACY_TIME;
  let s = (first || scopedAds) ? 0.0002 : (aimDown ? w.ads : w.spread);
  s += player.bloom || 0;
  if (!aimDown) {
    const spd = Math.hypot(player.vel.x, player.vel.z);
    if (spd > 2) s += w.spread * clamp((spd - 2) / 6, 0, 1) * 0.4;
    if (!player.onGround && !player.dropping) s += w.spread * 0.7;
  }
  return s;
}

/* Grappler: fire a hook at whatever you're aiming at and get yanked toward it. */
function grappleFire() {
  const it = currentItem();
  if (!it || it.kind !== 'grappler') return;
  if (!player.alive || player.dropping || player.knocked) return;
  if (state.time < (player.nextGrapple || 0)) return;
  player.nextGrapple = state.time + 0.55;

  const origin = camera.position.clone();
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const hit = hitTest(origin, dir, GRAPPLER_RANGE, null, player.team);
  if (hit.kind === 'none') {
    toast('GRAPPLER · OUT OF RANGE', 'sub');
    sfx('reload');
    return;
  }

  const target = hit.point.clone();
  const from = new THREE.Vector3(player.pos.x, player.pos.y + 1.2, player.pos.z);
  const to = target.clone().sub(from);
  const dist = Math.max(2, to.length());
  to.divideScalar(dist);

  const pull = clamp(34 - dist * 0.18, 16, 34);
  player.vel.x = to.x * pull;
  player.vel.z = to.z * pull;
  player.vel.y = Math.max(8.5, to.y * pull * 0.8 + 8);
  player.grappleUntil = state.time + clamp(0.35 + dist / 45, 0.35, 1.6);
  player.grappleTo = target.clone();
  player.onGround = false;
  camRig.landDip = Math.max(camRig.landDip, 0.22);
  shake(0.1);
  tracerFX(new THREE.Vector3(player.pos.x, player.pos.y + 1.35, player.pos.z), target, 0x7dffb0);
  impactFX(target);
  sfx('throw');

  it.count -= 1;
  if (it.count <= 0) player.inv[player.slot] = null;
  refreshHotbar();
  toast('GRAPPLER · ' + Math.max(0, it.count) + ' LEFT', 'sub');
}

function throwGrenade() {
  const it = currentItem();
  if (!it || it.kind !== 'grenade') return;
  if (!player.alive || player.dropping || player.knocked) return;
  if (state.time < (player.nextThrow || 0)) return;
  player.nextThrow = state.time + 0.9;

  it.count--;
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const origin = new THREE.Vector3(player.pos.x, player.pos.y + 1.55, player.pos.z)
    .addScaledVector(dir, 0.7);
  spawnShockwaveGrenade(origin, dir, 24, GRENADES[it.type] || GRENADES.shockwave);

  if (it.count <= 0) player.inv[player.slot] = null;
  sfx('throw');
  refreshHotbar();
}

/* Pocket ability: one charge, chosen before the match. */
function usePocket() {
  if (!player.alive || player.dropping || player.knocked || invOpen) return;
  const type = player.pocketType || 'shock';
  const def = POCKETS[type] || POCKETS.shock;
  if ((player.pocketCd || 0) > 0.05) { sfx('reload'); return; }
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const origin = new THREE.Vector3(player.pos.x, player.pos.y + 1.55, player.pos.z)
    .addScaledVector(dir, 0.7);
  spawnPocketProjectile(origin, dir, type);
  player.pocketCd = def.cd;
  sfx(type === 'mist' ? 'heal' : 'throw');
  toast(def.name.toUpperCase(), 'sub');
}

function spawnPocketProjectile(origin, dir, type) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), mat(0x3b4756, true));
  mesh.position.copy(origin);
  mesh.castShadow = true;
  fxGroup.add(mesh);
  const vel = dir.clone().multiplyScalar(22);
  vel.y += 4;
  grenades.push({ pos: origin.clone(), vel, mesh, fuse: 1.1, bounces: 0, def: GRENADES.shockwave, pocket: type });
}

function spawnPocketEffect(type, pos) {
  if (type === 'bubble') {
    const c = pos.clone();
    c.y += 2.0;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(3.5, 18, 12),
      new THREE.MeshBasicMaterial({ color: 0x6bd0ff, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })
    );
    mesh.position.copy(c);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(3.3, 3.6, 40),
      new THREE.MeshBasicMaterial({ color: 0x6bd0ff, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.copy(pos);
    ring.position.y += 0.08;
    fxGroup.add(mesh, ring);
    bubbles.push({ pos: c, r: 3.5, life: 12, max: 12, mesh, ring });
    sfx('shieldBreak');
  } else if (type === 'mist') {
    const c = pos.clone();
    c.y += 1.6;
    const g = new THREE.Group();
    const m = new THREE.MeshBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: 0.15, depthWrite: false });
    for (let i = 0; i < 7; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(1.0 + Math.random() * 0.7, 8, 6), m);
      s.position.set(rand(-2, 2), rand(-0.6, 1.4), rand(-2, 2));
      g.add(s);
    }
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(3.4, 3.85, 36),
      new THREE.MeshBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    g.add(ring);
    g.position.copy(c);
    fxGroup.add(g);
    mists.push({ pos: c, r: 3.8, life: 11, max: 11, mesh: g });
    sfx('heal');
  } else {
    detonateShockwave(pos, GRENADES.shockwave);
  }
}

function updatePocketEffects(dt) {
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    b.life -= dt;
    b.mesh.scale.setScalar(1 + Math.sin(state.time * 4) * 0.01);
    b.mesh.material.opacity = 0.16 * (b.life < 1 ? Math.max(0, b.life) : 1);
    if (b.ring) b.ring.material.opacity = 0.32 + Math.sin(state.time * 3) * 0.14;
    if (b.life <= 0) {
      if (b.mesh.parent) b.mesh.parent.remove(b.mesh);
      if (b.ring && b.ring.parent) b.ring.parent.remove(b.ring);
      bubbles.splice(i, 1);
    }
  }
  for (let i = mists.length - 1; i >= 0; i--) {
    const s = mists[i];
    s.life -= dt;
    s.mesh.rotation.y += dt * 0.25;
    if (Math.abs(player.pos.y + 1 - s.pos.y) < 4 &&
        Math.hypot(player.pos.x - s.pos.x, player.pos.z - s.pos.z) < s.r) {
      if (player.alive) {
        player.hp = Math.min(player.maxHp, player.hp + 8 * dt);
        player.shield = Math.min(player.maxShield, player.shield + 8 * dt);
      }
      for (let bi = 0; bi < bots.length; bi++) {
        const b = bots[bi];
        if (!b.alive) continue;
        if (Math.hypot(b.pos.x - s.pos.x, b.pos.z - s.pos.z) < s.r) {
          b.hp = Math.min(100, b.hp + 8 * dt);
          b.shield = Math.min(100, b.shield + 8 * dt);
        }
      }
    }
    mists[i].mesh.traverse((o) => {
      if (o.material && o.material.transparent) {
        o.material.opacity = (s.life < 1 ? Math.max(0, s.life) : 1) * (o.isMesh && o.geometry.type === 'RingGeometry' ? 0.4 : 0.15);
      }
    });
    if (s.life <= 0) {
      if (s.mesh.parent) s.mesh.parent.remove(s.mesh);
      mists.splice(i, 1);
    }
  }
}

function updateShieldRegen(dt) {
  const now = state.time;
  if (player.alive && !player.dropping && !player.knocked && now - (player.lastDamage || -99) > 4) {
    player.overshield = Math.min(player.maxOvershield, (player.overshield || 0) + 10 * dt);
  }
  if (state.netGuest) return;
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || b.dropping) continue;
    if (now - (b.lastHit || -99) > 4) {
      b.overshield = Math.min(50, (b.overshield || 0) + 10 * dt);
    }
  }
}

/* Bots use their pocket shockwave too. */
function botPocketThrow(b, target) {
  if (b.pocketCd > 0) return;
  b.pocketCd = POCKET_COOLDOWN;
  const eye = new THREE.Vector3(b.pos.x, b.pos.y + 1.4, b.pos.z);
  const aim = new THREE.Vector3(target.pos.x, target.pos.y + 0.4, target.pos.z);
  const dir = aim.sub(eye).normalize();
  const origin = eye.clone().addScaledVector(dir, 0.8);
  spawnShockwaveGrenade(origin, dir, 20);
  sfxPanned('throw', b.pos);
}

function botPocketEscape(b, target) {
  if (b.pocketCd > 0) return;
  b.pocketCd = POCKET_COOLDOWN;
  const away = new THREE.Vector3(b.pos.x - target.pos.x, 0, b.pos.z - target.pos.z);
  if (away.lengthSq() < 0.01) away.set(rand(-1, 1), 0, rand(-1, 1));
  away.normalize();
  if (!b.knock) b.knock = new THREE.Vector3();
  b.knock.x += away.x * 26;
  b.knock.z += away.z * 26;
  b.hop = Math.max(b.hop || 0, 3.5);
  const origin = new THREE.Vector3(b.pos.x, b.pos.y + 0.35, b.pos.z);
  spawnShockwaveGrenade(origin, new THREE.Vector3(0, -1, 0), 4);
  sfxPanned('throw', b.pos);
}

function updateGrenades(dt) {
  for (let i = grenades.length - 1; i >= 0; i--) {
    const g = grenades[i];
    g.vel.y -= 24 * (gravityNow() / GRAVITY) * dt;
    g.pos.addScaledVector(g.vel, dt);

    const ground = Math.max(terrainHeight(g.pos.x, g.pos.z), TERRAIN_FLOOR) + 0.14;
    if (g.pos.y < ground) {
      g.pos.y = ground;
      if (g.vel.y < -3) {
        g.vel.y = -g.vel.y * 0.35;
        g.vel.x *= 0.6;
        g.vel.z *= 0.6;
        if (g.bounces++ === 0 && g.fuse > 0.45) g.fuse = 0.35;
      } else {
        g.vel.set(0, 0, 0);
      }
    }

    g.fuse -= dt;
    g.mesh.position.copy(g.pos);
    g.mesh.rotation.x += dt * 9;
    g.mesh.rotation.z += dt * 6;

    if (g.fuse <= 0) {
      if (g.mesh.parent) g.mesh.parent.remove(g.mesh);
      grenades.splice(i, 1);
      if (g.pocket) spawnPocketEffect(g.pocket, g.pos);
      else detonateShockwave(g.pos, g.def);
    }
  }
}

function detonateShockwave(pos, def) {
  const R = def.radius, F = def.force;
  const list = [];
  if (player.alive && !player.dropping) list.push(player);
  if (!def.selfOnly) {
    for (let i = 0; i < bots.length; i++) {
      if (bots[i].alive && !bots[i].dropping) list.push(bots[i]);
    }
  }

  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    const dx = t.pos.x - pos.x, dz = t.pos.z - pos.z;
    const d = Math.hypot(dx, dz);
    if (d > R) continue;
    const fall = 1 - d / R;
    const nx = d > 0.001 ? dx / d : rand(-1, 1);
    const nz = d > 0.001 ? dz / d : rand(-1, 1);

    if (def.dmg) {
      if (t === player) hurtPlayer(def.dmg * fall * anomalyDamageMul(), def.name || 'Frag Grenade', false, pos.clone());
      else damageBot(t, def.dmg * fall * anomalyDamageMul(), 'You', false, t.pos.clone());
    }

    if (t === player) {
      player.vel.x += nx * F * fall * 1.3;
      player.vel.z += nz * F * fall * 1.3;
      player.vel.y = Math.max(player.vel.y, 12 + fall * 14);
      player.onGround = false;
      camRig.landDip = Math.max(camRig.landDip, 0.3 + fall * 0.4);
      shake(0.1 + fall * 0.22);
    } else {
      if (!t.knock) t.knock = new THREE.Vector3();
      t.knock.x += nx * F * fall * 1.5;
      t.knock.z += nz * F * fall * 1.5;
      t.hop = Math.max(t.hop || 0, 2.5 + fall * 5);
    }
  }
  shockwaveFX(pos, R);
  sfx('shock');
}

function shockwaveFX(pos, R) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.95, 40),
    new THREE.MeshBasicMaterial({ color: 0xcdefff, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.copy(pos);
  ring.position.y += 0.15;
  fxGroup.add(ring);
  fx.push({ mesh: ring, life: 0.45, max: 0.45, grow: R / 0.95, flat: true });

  const flash = new THREE.Mesh(
    new THREE.SphereGeometry(0.7, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xe6f7ff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  flash.position.copy(pos);
  fxGroup.add(flash);
  fx.push({ mesh: flash, life: 0.2, max: 0.2, grow: 2.6 });
}

/* =========================================================================
   BOTS
   ========================================================================= */
const SHIRTS = [0xc0392b, 0x8e44ad, 0x16a085, 0xd35400, 0x2c3e50, 0xe67e22, 0x2980b9, 0x27ae60, 0xb03a8a, 0x7f8c8d];
const PANTS = [0x2a3342, 0x3d3d3d, 0x4a3b2a, 0x1f2937, 0x5a4a3a];
const SKIN_TONES = [0xf0c9a0, 0xd8a878, 0xb07a4a, 0x8a5a36, 0xe8be98];

const BOT_NAMES = [
  'Ravager', 'SlyFox', 'NovaKid', 'Tundra', 'Blitz', 'Maverick', 'Onyx', 'Havoc', 'Pixel', 'Rogue',
  'Cipher', 'Wraith', 'Juno', 'Kodiak', 'Vortex', 'Echo', 'Saber', 'Moth', 'Tango', 'Zephyr',
  'Grim', 'Fable', 'Sparrow', 'Cobalt', 'Rift', 'Nyx', 'Bolt', 'Static', 'Drift', 'Quill',
  'Ember', 'Frost', 'Halo', 'Ironclad', 'Jinx', 'Kilo', 'Lynx', 'Mirage', 'Nimbus', 'Osprey',
  'Prowler', 'Quasar', 'Raptor', 'Sable', 'Talon', 'Umbra', 'Vesper', 'Warden', 'Xeno', 'Yeti',
];

const bots = [];
let botNamePool = [];
let botPhase = 0;

function botWeaponType(level) {
  if (mod('snipers')) return pick(allowedOnly(['deepwater', 'squall', 'floodlance', 'deepwater']));
  if (mod('shotguns')) return pick(allowedOnly(['saltburst', 'coralgun', 'driftwood', 'saltwind', 'riptide']));
  if (isGunGame()) return GUN_ORDER[Math.min(GUN_ORDER.length - 1, level || 0)];
  return pick(lootPoolForMode());
}

function botDmgMul() { return 0.42 + state.botTier * 0.42; }

/* Bots on the big island hit each other more gently, so the lobby thins at a
   steady pace instead of collapsing in the first minutes. The bigger the
   lobby, the softer each hit lands — 40 players means twice the fights going
   at once, so each fight lasts longer and the match keeps its length.
   Reload, Blitz and Gun Game keep their quick tempo. */
function botFightMul() {
  if (isBlitz() || mapTheme() !== 'pirate' || isGunGame()) return 1;
  const n = Math.max(1, state.botsWanted || 20);
  return clamp(0.7 * Math.sqrt(20 / n), 0.42, 0.7);
}

function spawnBot(i) {
  const name = botNamePool[i % botNamePool.length] || ('Bot' + i);
  const ang = Math.random() * TAU;
  const rad = Math.sqrt(Math.random()) * 205;
  const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
  const y = 160 + Math.random() * 90;
  const tier = state.botTier || 0;
  const skill = clamp(0.36 + tier * 0.58 + (Math.random() - 0.5) * 0.14, 0.2, 0.98);

  const rig = makeRig(pick(SHIRTS), pick(PANTS), pick(SKIN_TONES));
  rig.group.position.set(x, y, z);
  dynGroup.add(rig.group);

  const gunLevel = isGunGame() ? randInt(0, 2) : 0;
  const type = botWeaponType(gunLevel);
  let w;
  // Bots can carry the good stuff too, more often as the lobby gets harder.
  const specialChance = isGunGame() || isOG() ? 0 : 0.06 + tier * 0.2;
  if (Math.random() < specialChance) {
    w = Math.random() < 0.5 ? makeWeapon(pick(mythicPoolForMode()), R_MYTHIC) : makeWeapon(pick(exoticPoolForMode()), R_EXOTIC);
  } else {
    w = makeWeapon(type, rarityRoll(0.05 + tier * 0.12));
  }
  if (!state.remoteJoin) setRigWeapon(rig, w.type);

  bots.push({
    name, skill, rig,
    pos: new THREE.Vector3(x, y, z),
    vel: new THREE.Vector3(0, -10, 0),
    yaw: Math.random() * TAU,
    hp: mod('glass') ? 55 : 100, shield: Math.random() < 0.45 ? 50 : 0,
    overshield: 50, pocketCd: 0,
    pocketType: pick(['shock', 'bubble', 'mist']),
    alive: true, dropping: true,
    team: 1, mate: false, knocked: false, bleed: 0, reviveT: 0, rebootT: 0,
    gunLevel,
    weapon: w, mag: WEAPONS[w.type].mag, heat: 0, heatLock: 0,
    nextFire: 0, reloadEnd: 0,
    target: null, think: Math.random() * 0.5,
    goal: null, goalTime: 0,
    strafe: Math.random() < 0.5 ? 1 : -1, strafeT: 0,
    buildCooldown: 0,
    moveT: Math.random() * 10,
    lastHit: -99,
    attackerPos: null,
    respawnsLeft: (isReload() || isReloadDuos()) ? RELOAD_LIVES - 1 : 0,
    respawnAt: 0,
    out: false,
    knock: null,
    hop: 0,
    stuckT: 0,
    avoidT: 0,
    avoidDir: 1,
  });
}

function spawnBots(n) {
  bots.length = 0;
  botNamePool = BOT_NAMES.slice().sort(() => Math.random() - 0.5);
  for (let i = 0; i < n; i++) spawnBot(i);
}

/* =========================================================================
   BOSSES — named bruisers that hold the named places. They are bots
   underneath, so every system already knows how to hit them, but they carry
   nine hundred health, never get knocked down, and drop vault-grade loot.
   ========================================================================= */
const BOSS_NAMES = ['THE DROWNED KING', 'SALT MOTHER', 'WRECK WARDEN', 'TIDE COLOSSUS'];

function spawnBosses() {
  if (isOG() || isGunGame() || isAimTest() || isSandbox()) return;
  const spots = worldPOIs.slice();
  const want = clamp(Math.round(bots.length / 12), 1, 3);
  for (let i = 0; i < want && spots.length; i++) {
    const poi = spots.splice(Math.floor(Math.random() * spots.length), 1)[0];
    const before = bots.length;
    spawnBot(before);
    const b = bots[before];
    if (!b) continue;
    const x = poi.x + rand(-8, 8);
    const z = poi.z + rand(-8, 8);
    b.pos.set(x, Math.max(terrainHeight(x, z), TERRAIN_FLOOR) + 0.12, z);
    b.vel.set(0, 0, 0);
    b.dropping = false;
    b.boss = true;
    b.name = BOSS_NAMES[i % BOSS_NAMES.length];
    b.skill = 0.95;
    b.hp = 900;
    b.shield = 100;
    b.overshield = 100;
    b.team = 1;
    b.mate = false;
    b.weapon = makeWeapon(pick(['mythic_deepwater', 'mythic_brine', 'exotic_geyser', 'mythic_tidepistol']), R_MYTHIC);
    b.mag = WEAPONS[b.weapon.type].mag;
    b.maxHp = b.hp;

    // a health bar over the head: the same billboarded plate the boats carry
    const bar = new THREE.Group();
    const barBack = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 0.46),
      new THREE.MeshBasicMaterial({ color: 0x0b1214, transparent: true, opacity: 0.75, depthWrite: false })
    );
    const barFill = new THREE.Mesh(
      new THREE.PlaneGeometry(3.5, 0.28),
      new THREE.MeshBasicMaterial({ color: 0xff4d5e, transparent: true, opacity: 0.95, depthWrite: false })
    );
    barFill.position.z = 0.02;
    bar.add(barBack, barFill);
    bar.visible = false;
    bar.renderOrder = 12;
    dynGroup.add(bar);
    b.bar = bar;
    b.barFill = barFill;

    if (b.rig) {
      b.rig.group.position.copy(b.pos);
      b.rig.group.scale.setScalar(1.5);
      if (!state.remoteJoin) setRigWeapon(b.rig, b.weapon.type);
    }
  }
}

/* Bosses carry their health over their head, so the fight reads at a glance. */
function updateBossBars() {
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.boss || !b.bar) continue;
    const on = b.alive && !b.out && !b.dropping && !b.knocked;
    b.bar.visible = on;
    if (!on) continue;
    b.bar.position.set(b.pos.x, b.pos.y + 3.4, b.pos.z);
    b.bar.quaternion.copy(camera.quaternion);
    const frac = clamp(b.hp / (b.maxHp || 900), 0, 1);
    b.barFill.scale.x = Math.max(0.001, frac);
    b.barFill.position.x = -(1 - frac) * 3.5 / 2;
  }
}

function assignTeams() {
  for (let i = 0; i < bots.length; i++) {
    bots[i].team = 1;
    bots[i].mate = false;
  }
  if (!state.teamMode) return;
  if (isRumble()) {
    const mates = Math.min(RUMBLE_TEAMMATES, bots.length);
    for (let i = 0; i < mates; i++) bots[i].team = 0;
  } else if (isDuos()) {
    if (bots[0]) { bots[0].team = 0; bots[0].mate = true; }
    for (let i = 1; i < bots.length; i++) bots[i].team = 1 + Math.floor((i - 1) / 2);
  }
}

function chooseBotGoal(b) {
  const dx = b.pos.x - storm.center.x, dz = b.pos.z - storm.center.z;
  const d = Math.hypot(dx, dz);
  const safeR = Math.max(6, storm.radius - 14);
  if (d > safeR) {
    const ang = Math.random() * TAU;
    const rad = Math.random() * safeR * 0.75;
    return new THREE.Vector3(storm.center.x + Math.cos(ang) * rad, b.pos.y, storm.center.z + Math.sin(ang) * rad);
  }
  let bestChest = null, bd = 95;
  for (const c of chests) {
    if (c.opened) continue;
    const dd = Math.hypot(c.x - b.pos.x, c.z - b.pos.z);
    if (dd < bd) { bd = dd; bestChest = c; }
  }
  if (bestChest && Math.random() < 0.75) {
    return new THREE.Vector3(bestChest.x, bestChest.y, bestChest.z);
  }
  const ang = Math.random() * TAU;
  const rad = Math.random() * safeR * 0.9;
  return new THREE.Vector3(storm.center.x + Math.cos(ang) * rad, b.pos.y, storm.center.z + Math.sin(ang) * rad);
}

function acquireTarget(b) {
  const now = state.time;

  // Whoever just shot this bot is the target, bot or player, for a few
  // seconds. Without this, bots forget a rival the moment it stops being the
  // closest thing and the fight between them dies out.
  const hitBack = b.retaliate;
  if (hitBack && hitBack.alive && !hitBack.dropping && !hitBack.knocked && !hitBack.out &&
      now - (b.retaliateAt || -99) < 6 &&
      !(state.teamMode && hitBack.team === b.team) &&
      b.pos.distanceTo(hitBack.pos) < 92) {
    return hitBack;
  }

  const playerOk = player.alive && !player.dropping && !player.knocked && !player.out && !player.inBus &&
    (!state.teamMode || player.team !== b.team);

  // The human should not be the whole lobby's target. The cap is deliberately
  // low: a couple of bots can pressure you, the rest fight each other.
  let onPlayer = 0;
  for (let i = 0; i < bots.length; i++) {
    if (bots[i] !== b && bots[i].target === player) onPlayer++;
  }
  const playerCap = 2 + Math.round((state.botTier || 0) * 2);

  let best = null, bestScore = Infinity;
  for (let i = 0; i < bots.length; i++) {
    const o = bots[i];
    if (o === b || !o.alive || o.dropping || o.knocked || o.out) continue;
    if (state.teamMode && o.team === b.team) continue;
    const d = b.pos.distanceTo(o.pos);
    if (d > 88) continue;
    // A little noise per bot means two bots side by side do not always pick
    // the same victim.
    const score = d * (0.88 + Math.random() * 0.24);
    if (score < bestScore) { bestScore = score; best = o; }
  }
  if (playerOk) {
    const d = b.pos.distanceTo(player.pos);
    const reach = onPlayer >= playerCap ? 22 : 58;
    if (d < reach) {
      // The human has to be clearly closer than any bot to be chosen.
      const score = d * 1.18 * (0.92 + Math.random() * 0.16);
      if (score < bestScore) { bestScore = score; best = player; }
    }
  }
  if (!best && b.target && b.target.alive && b.pos.distanceTo(b.target.pos) < 90) return b.target;
  return best;
}

function botFire(b, target) {
  if (state.time < b.nextFire || state.time < b.reloadEnd) return;
  const def = WEAPONS[b.weapon.type];
  if (state.time < (b.heatLock || 0)) return;
  const d = b.pos.distanceTo(target.pos);
  const reach = def.range;
  if (d > reach) return;

  b.lastShotAt = state.time;
  const usesAmmo = weaponUsesAmmo(b.weapon);
  if (usesAmmo) {
    if ((b.weapon.mag || 0) <= 0) {
      const w = WEAPONS[b.weapon.type];
      b.weapon.mag = w.mag;
      b.reloadEnd = state.time + (w.reload || 2);
      return;
    }
    b.weapon.mag = Math.max(0, (b.weapon.mag || 0) - 1);
  } else {
    b.heat = (b.heat || 0) + heatPerShot(def) * (def.burst || 1);
    if (b.heat >= 1) { b.heat = 0.5; b.heatLock = state.time + 1.8; }
  }
  b.nextFire = state.time + (60 / def.rpm) * (1 + rand(0, 0.35));
  if (def.auto && Math.random() < 0.05) b.nextFire = state.time + 0.45 + Math.random() * 0.8;

  const bSpeed = def.bulletSpeed || (isAimTest() ? AIM_TEST_SPEED : 0);
  const eye = new THREE.Vector3(b.pos.x, b.pos.y + 1.5, b.pos.z);
  const aimPoint = new THREE.Vector3(
    target.pos.x,
    target.pos.y + (Math.random() < 0.22 ? 1.7 : 0.95),
    target.pos.z
  );
  // A travelling round needs a lead, and a good bot reads it better than a
  // rookie. Strafing out of the line is what makes the round miss.
  if (bSpeed && target.vel) {
    const lead = Math.min(1.2, d / bSpeed) * (0.35 + b.skill * 0.65);
    aimPoint.x += target.vel.x * lead;
    aimPoint.z += target.vel.z * lead;
    aimPoint.y += clamp(target.vel.y * lead, -1.2, 1.2);
  }
  const err = (1 - b.skill) * 0.17 + 0.03;
  aimPoint.x += (Math.random() - 0.5) * err * d;
  aimPoint.y += (Math.random() - 0.5) * err * d * 0.6;
  aimPoint.z += (Math.random() - 0.5) * err * d;

  const dir = aimPoint.clone().sub(eye).normalize();
  const hit = hitTest(eye, dir, reach, b, b.team);
  flashMuzzle(b.rig);
  const land = (resolved) => {
    const h = resolved || hit;
    if (h.kind === 'player') {
      const m = RARITY[b.weapon.rarity].mult;
      hurtPlayer(def.dmg * m * botDmgMul() * anomalyDamageMul() * (h.head ? def.hs * 0.7 : 1), b.name, false, eye);
    } else if (h.kind === 'bot' && h.bot) {
      const m = RARITY[b.weapon.rarity].mult;
      damageBot(h.bot, def.dmg * m * botDmgMul() * botFightMul() * anomalyDamageMul() * (h.head ? def.hs : 1), b.name, h.head, h.point, b);
    } else if (h.kind === 'world' && h.col) {
      damageCollider(h.col, def.dmg * 0.55 * anomalyDamageMul());
    } else if (h.kind === 'vehicle') {
      const m = RARITY[b.weapon.rarity].mult;
      damageVehicle(h.vehicle, def.dmg * m * botDmgMul() * anomalyDamageMul(), b.name, h.point);
    }
  };
  if (bSpeed) {
    const flight = travelDistanceFor(eye, dir, reach, b, b.team, hit.dist);
    const end = eye.clone().addScaledVector(dir, flight);
    spawnTravelBullet(
      eye, end, bSpeed, land, laserTint(b.weapon.type),
      () => hitTest(eye, dir, reach, b, b.team)
    );
  } else { tracerFX(eye, hit.point, laserTint(b.weapon.type)); land(); }
  sfxPanned(def.sfx, b.pos);
}

/* Three walls in a U around a bot, facing the threat. */
function buildBox(b, threat) {
  if (mod('nobuild')) return;
  let tx = b.pos.x + Math.sin(b.yaw) * 10;
  let tz = b.pos.z + Math.cos(b.yaw) * 10;
  if (threat) { tx = threat.x; tz = threat.z; }
  const dx = tx - b.pos.x, dz = tz - b.pos.z;
  let ax = Math.abs(dx) >= Math.abs(dz) ? Math.sign(dx) : 0;
  let az = ax === 0 ? Math.sign(dz) : 0;
  if (ax === 0 && az === 0) az = 1;
  placeWall(wallSpecAt(b.pos.x, b.pos.z, ax, az, b.pos.y), 0xa07a4c, true);
  const px = ax !== 0 ? 0 : 1;
  const pz = ax !== 0 ? 1 : 0;
  placeWall(wallSpecAt(b.pos.x, b.pos.z, px, pz, b.pos.y), 0xa07a4c, true);
  placeWall(wallSpecAt(b.pos.x, b.pos.z, -px, -pz, b.pos.y), 0xa07a4c, true);
}

function botBuild(b) {
  if (b.boss) return;   // a boss does not box up
  if (state.time < b.buildCooldown || mod('nobuild')) return;
  const src = b.attackerPos || (b.target ? b.target.pos : null);
  if (!src) return;
  b.buildCooldown = state.time + 5;
  if (b.skill > 0.55) {
    buildBox(b, src);
  } else {
    const dx = src.x - b.pos.x, dz = src.z - b.pos.z;
    const cardX = Math.abs(dx) > Math.abs(dz) ? Math.sign(dx) : 0;
    const cardZ = cardX === 0 ? Math.sign(dz) : 0;
    placeWall(wallSpecAt(b.pos.x, b.pos.z, cardX, cardZ, b.pos.y), 0xa07a4c, true);
  }
}

function updateBot(b, dt) {
  if (!b.alive || b.out) return;
  const bDef = WEAPONS[b.weapon ? b.weapon.type : ''] || { rpm: 100 };
  if (state.time - (b.lastShotAt || -99) > heatDelayFor(bDef)) {
    b.heat = Math.max(0, (b.heat || 0) - dt * 0.30);
  }
  if (b.knocked) { updateBotCrawl(b, dt); return; }

  // a boat carries them: no walking, no swimming, just the hull
  if (b.boat) return;
  if (waterDepthAt(b.pos.x, b.pos.z) > 1.15 && state.time > (b.boatTryAt || 0)) {
    b.boatTryAt = state.time + 1.2;
    botTryBoat(b);
    if (b.boat) return;
  }

  if (b.dropping) {
    b.vel.y -= 38 * (gravityNow() / GRAVITY) * dt;
    b.vel.y = Math.max(b.vel.y, -58);
    b.pos.y += b.vel.y * dt;
    const g = groundHeightAt(b.pos.x, b.pos.z, b.pos.y, Math.max(STEP_UP, -b.vel.y * dt + 0.05));
    // a bot that comes down over deep water floats instead of sinking
    if (waterDepthAt(b.pos.x, b.pos.z) > 1.2 && b.pos.y <= WATER_Y - 0.4) {
      b.pos.y = WATER_Y - 0.35;
      b.vel.y = 0;
      b.dropping = false;
      b.goal = chooseBotGoal(b);
      b.goalTime = state.time + 9;
    } else if (b.pos.y <= g) {
      b.pos.y = g;
      b.vel.y = 0;
      b.dropping = false;
      b.goal = chooseBotGoal(b);
      b.goalTime = state.time + 9;
    }
    b.rig.group.position.copy(b.pos);
    return;
  }

  b.think -= dt;
  if (b.think <= 0) {
    b.think = 0.34 - state.botTier * 0.14 + Math.random() * 0.22;
    if (b.mate) {
      mateDecision(b);
    } else {
      b.target = acquireTarget(b);
    }
    if (!b.goal || state.time > b.goalTime) {
      if (!b.mate) {
        b.goal = chooseBotGoal(b);
        b.goalTime = state.time + 9;
      }
    }
    const tgt = b.target && b.target.alive ? b.target : null;
    if (tgt && (b.pocketCd || 0) <= 0 && b.pos.distanceTo(tgt.pos) < 14) {
      const pt = b.pocketType || 'shock';
      if (pt === 'shock') {
        if (b.hp + b.shield < 45 && Math.random() < 0.35) botPocketEscape(b, tgt);
        else if (Math.random() < 0.09) botPocketThrow(b, tgt);
      } else if (b.hp + b.shield < 70 && Math.random() < 0.12) {
        spawnPocketEffect(pt, b.pos.clone());
        b.pocketCd = POCKETS[pt].cd;
      }
    }
  }
  b.pocketCd = Math.max(0, (b.pocketCd || 0) - dt);

  const target = b.target && b.target.alive ? b.target : null;
  let moveX = 0, moveZ = 0, speed = 5.6;

  if (target) {
    const dx = target.pos.x - b.pos.x, dz = target.pos.z - b.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    b.yaw = Math.atan2(dx, dz);
    b.attackerPos = target.pos.clone();

    if (d > 30) { moveX = dx / d; moveZ = dz / d; speed = 6.6; }
    else if (d < 9) { moveX = -dx / d; moveZ = -dz / d; speed = 4.6; }
    else {
      b.strafeT -= dt;
      if (b.strafeT <= 0) { b.strafeT = 0.9 + Math.random() * 1.8; b.strafe = Math.random() < 0.5 ? 1 : -1; }
      moveX = (-dz / d) * b.strafe;
      moveZ = (dx / d) * b.strafe;
      speed = 4.4;
    }
    botFire(b, target);
  } else if (b.goal) {
    const dx = b.goal.x - b.pos.x, dz = b.goal.z - b.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > 3) {
      moveX = dx / d; moveZ = dz / d;
      speed = 6.4;
      b.yaw = Math.atan2(dx, dz);
      if (d < 10) {
        for (let ci = 0; ci < chests.length; ci++) {
          const c = chests[ci];
          if (c.opened) continue;
          if (Math.hypot(c.x - b.pos.x, c.z - b.pos.z) > 3.2) continue;
          c.opened = true;
          c.lid.rotation.x = -1.1;
          c.glow.material.opacity = 0.12;
          c.beam.material.opacity = 0.03;
          if (Math.random() < 0.65) b.shield = Math.min(100, b.shield + 50);
          if (b.weapon.rarity < R_ASCENDANT) {
            b.weapon = makeWeapon(b.weapon.type, Math.min(R_LEGENDARY, b.weapon.rarity + 1));
            b.mag = WEAPONS[b.weapon.type].mag;
            setRigWeapon(b.rig, b.weapon.type);
          }
        }
      }
    } else {
      if (!b.mate) {
        b.goal = chooseBotGoal(b);
        b.goalTime = state.time + 8;
      }
    }
  }

  const sd = Math.hypot(b.pos.x - storm.center.x, b.pos.z - storm.center.z);
  if (sd > storm.radius - 6 && storm.dps > 0) {
    const ang = Math.atan2(storm.center.z - b.pos.z, storm.center.x - b.pos.x);
    moveX = Math.cos(ang); moveZ = Math.sin(ang);
    speed = 8.4;
    b.goal = new THREE.Vector3(storm.center.x, b.pos.y, storm.center.z);
    b.goalTime = state.time + 3;
  }

  if (b.frozenUntil > state.time) speed *= 0.45;

  if (moveX || moveZ) {
    const sx = b.pos.x, sz = b.pos.z;

    // obstacle avoidance: if the way ahead is blocked, slide along it
    if (b.avoidT > 0) {
      b.avoidT -= dt;
      const pxv = -moveZ * b.avoidDir, pzv = moveX * b.avoidDir;
      moveX = pxv * 0.95 + moveX * 0.25;
      moveZ = pzv * 0.95 + moveZ * 0.25;
      const ml = Math.hypot(moveX, moveZ) || 1;
      moveX /= ml;
      moveZ /= ml;
    }

    const sp = speed * (anomalyUnstoppable() ? 1.25 : 1);
    // a boss holds its own ground: it will not walk out into the sea
    if (b.boss && terrainHeight(b.pos.x + moveX * sp * dt, b.pos.z + moveZ * sp * dt) < -0.4 &&
        terrainHeight(b.pos.x, b.pos.z) > -0.4) {
      moveX = 0;
      moveZ = 0;
    }
    b.pos.x += moveX * sp * dt;
    b.pos.z += moveZ * sp * dt;
    resolveCollisions(b.pos, b.pos.y, b.boss ? 0.62 : 0.45, b.boss ? 2.5 : 1.7);
    b.moveT += dt;

    const moved = Math.hypot(b.pos.x - sx, b.pos.z - sz);
    if (moved < speed * dt * 0.35) b.stuckT += dt;
    else b.stuckT = Math.max(0, b.stuckT - dt * 2.5);

    if (b.stuckT > 0.3 && b.avoidT <= 0) {
      const pxv = -moveZ, pzv = moveX;
      const leftFree = sideClear(b.pos.x + pxv * 2.6, b.pos.z + pzv * 2.6, b.pos.y);
      const rightFree = sideClear(b.pos.x - pxv * 2.6, b.pos.z - pzv * 2.6, b.pos.y);
      // keep the side we already committed to unless it is the blocked one
      if (leftFree && !rightFree) b.avoidDir = 1;
      else if (!leftFree && rightFree) b.avoidDir = -1;
      else if (!leftFree && !rightFree) b.avoidDir = -b.avoidDir;
      b.avoidT = 0.9 + Math.random() * 0.6;
      b.stuckT = 0;
    }
  } else {
    b.stuckT = Math.max(0, b.stuckT - dt * 2.5);
  }

  if (b.knock) {
    b.pos.x += b.knock.x * dt;
    b.pos.z += b.knock.z * dt;
    b.knock.multiplyScalar(Math.exp(-2.2 * dt));
    resolveCollisions(b.pos, b.pos.y, b.boss ? 0.62 : 0.45, b.boss ? 2.5 : 1.7);
    if (b.knock.lengthSq() < 1.5) b.knock = null;
  }
  b.pos.y = groundHeightAt(b.pos.x, b.pos.z, b.pos.y);
  if (waterDepthAt(b.pos.x, b.pos.z) > 1.15 && b.pos.y < WATER_Y - 0.35) b.pos.y = WATER_Y - 0.35;

  const r = Math.hypot(b.pos.x, b.pos.z);
  if (r > 320) { b.pos.x *= 320 / r; b.pos.z *= 320 / r; }

  b.rig.group.position.copy(b.pos);
  if (b.hop > 0) {
    b.hop = Math.max(0, b.hop - dt * 6);
    b.rig.group.position.y = b.pos.y + b.hop;
  }
  b.rig.group.rotation.y = b.yaw;
  b.rig.group.rotation.x = 0;
  animateRig(b.rig, (moveX || moveZ) ? speed : 0, state.time + b.moveT * 0.6);
}

/* Downed bots crawl toward the nearest living team mate. */
function updateBotCrawl(b, dt) {
  let tx = 0, tz = 0, has = false;
  for (let i = 0; i < bots.length; i++) {
    const o = bots[i];
    if (o === b || !o.alive || o.knocked || o.out || o.dropping) continue;
    if (state.teamMode && o.team !== b.team) continue;
    tx = o.pos.x; tz = o.pos.z; has = true; break;
  }
  if (!has && player.alive && !player.knocked && !player.out &&
      (!state.teamMode || player.team === b.team)) {
    tx = player.pos.x; tz = player.pos.z; has = true;
  }
  let moveX = 0, moveZ = 0;
  if (has) {
    const dx = tx - b.pos.x, dz = tz - b.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    if (d > 2.2) { moveX = dx / d; moveZ = dz / d; }
    b.yaw = Math.atan2(dx, dz);
  }
  b.pos.x += moveX * 1.5 * dt;
  b.pos.z += moveZ * 1.5 * dt;
  resolveCollisions(b.pos, b.pos.y, 0.45, 1.7);
  b.pos.y = groundHeightAt(b.pos.x, b.pos.z, b.pos.y);
  if (waterDepthAt(b.pos.x, b.pos.z) > 1.15 && b.pos.y < WATER_Y - 0.35) b.pos.y = WATER_Y - 0.35;
  if (b.rig) {
    b.rig.group.position.copy(b.pos);
    b.rig.group.rotation.y = b.yaw;
    b.rig.group.rotation.x = 1.25;
  }
}

/* The duos bot partner: fight back when attacked, then revive, reboot, regroup. */
function mateDecision(b) {
  b.reviving = false;

  // lock in: someone is shooting at us (or is right on top of us)
  const threat = acquireTarget(b);
  const engaged = threat && (state.time - (b.lastHit || -99) < 2.5 || b.pos.distanceTo(threat.pos) < 14);
  if (engaged) {
    b.target = threat;
    return;
  }

  if (player.alive && player.knocked) {
    b.reviving = true;
    b.target = null;
    b.goal = new THREE.Vector3(player.pos.x, player.pos.y, player.pos.z);
    b.goalTime = state.time + 1.0;
    return;
  }
  if (!player.alive && player.out && rebootVans.length) {
    const van = nearestVan(b.pos, 500);
    if (van) {
      b.target = null;
      b.goal = new THREE.Vector3(van.x, van.y, van.z);
      b.goalTime = state.time + 3;
      return;
    }
  }
  const t = acquireTarget(b);
  b.target = t;
  if (!t) {
    const ang = player.yaw;
    b.goal = new THREE.Vector3(
      player.pos.x - Math.sin(ang) * 5,
      player.pos.y,
      player.pos.z - Math.cos(ang) * 5
    );
    b.goalTime = state.time + 1.2;
  }
}

/* =========================================================================
   BUILDING
   ========================================================================= */
const buildState = { active: false, piece: 'wall' };
const ghostMat = new THREE.MeshBasicMaterial({ color: 0x66d8ff, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide });
const ghostBad = new THREE.MeshBasicMaterial({ color: 0xff5a5a, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });

const RAMP_GEO_X = new THREE.BoxGeometry(5.66, 0.24, 4);
const RAMP_GEO_Z = new THREE.BoxGeometry(4, 0.24, 5.66);

const ghosts = {
  wall: new THREE.Mesh(new THREE.BoxGeometry(0.26, 4, 4), ghostMat),
  floor: new THREE.Mesh(new THREE.BoxGeometry(4, 0.3, 4), ghostMat),
  ramp: new THREE.Mesh(RAMP_GEO_X, ghostMat),
};
for (const k in ghosts) { ghosts[k].visible = false; ghosts[k].renderOrder = 3; scene.add(ghosts[k]); }

function wallSpecAt(px, pz, cardX, cardZ, feetY) {
  const tx = px + cardX * 2.0, tz = pz + cardZ * 2.0;
  const baseY = Math.round(feetY * 2) / 2;
  if (cardX !== 0) {
    return {
      kind: 'wall',
      x: Math.round(tx / TILE) * TILE,
      z: (Math.floor(tz / TILE) + 0.5) * TILE,
      y: baseY + 2,
      hx: 0.13, hy: 2, hz: TILE / 2,
      rotY: 0,
    };
  }
  return {
    kind: 'wall',
    x: (Math.floor(tx / TILE) + 0.5) * TILE,
    z: Math.round(tz / TILE) * TILE,
    y: baseY + 2,
    hx: TILE / 2, hy: 2, hz: 0.13,
    rotY: Math.PI / 2,
  };
}

function floorSpecAt(px, pz, cardX, cardZ, feetY) {
  const tx = px + cardX * 2.0, tz = pz + cardZ * 2.0;
  return {
    kind: 'floor',
    x: (Math.floor(tx / TILE) + 0.5) * TILE,
    z: (Math.floor(tz / TILE) + 0.5) * TILE,
    y: feetY - 0.15,
    hx: 2, hy: 0.15, hz: 2,
    rotY: 0,
  };
}

function rampSpecAt(px, pz, cardX, cardZ, feetY) {
  const tx = px + cardX * 2.0, tz = pz + cardZ * 2.0;
  return {
    kind: 'ramp',
    x: (Math.floor(tx / TILE) + 0.5) * TILE,
    z: (Math.floor(tz / TILE) + 0.5) * TILE,
    y: feetY + 2,
    cardX, cardZ,
    rotX: cardZ !== 0 ? (cardZ > 0 ? -Math.PI / 4 : Math.PI / 4) : 0,
    rotZ: cardX !== 0 ? (cardX > 0 ? Math.PI / 4 : -Math.PI / 4) : 0,
    yLow: feetY, yHigh: feetY + 4,
  };
}

function currentBuildSpec() {
  const card = Math.round(player.yaw / (Math.PI / 2)) * (Math.PI / 2);
  const fx2 = Math.sin(card), fz2 = Math.cos(card);
  const cardX = Math.abs(fx2) > Math.abs(fz2) ? Math.sign(fx2) : 0;
  const cardZ = cardX === 0 ? Math.sign(fz2) : 0;
  if (buildState.piece === 'floor') return floorSpecAt(player.pos.x, player.pos.z, cardX, cardZ, player.pos.y);
  if (buildState.piece === 'ramp') return rampSpecAt(player.pos.x, player.pos.z, cardX, cardZ, player.pos.y);
  return wallSpecAt(player.pos.x, player.pos.z, cardX, cardZ, player.pos.y);
}

function registerPiece(c) {
  builds.push(c);
  gridInsert(c);
  if (builds.length > 140) {
    const old = builds[0];
    if (old) removeCollider(old);
  }
}

function placeWall(spec, color, isBot) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(0.24, spec.hx * 2), spec.hy * 2, Math.max(0.24, spec.hz * 2)),
    mat(color, true)
  );
  mesh.position.set(spec.x, spec.y, spec.z);
  buildGroup.add(mesh);
  const c = addBox(spec.x, spec.y, spec.z, spec.hx, spec.hy, spec.hz, mesh, { hp: 200, kind: 'build' });
  c.owner = isBot ? 'bot' : 'player';
  registerPiece(c);
  return c;
}

function placeFloor(spec, color) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(4, 0.3, 4), mat(color, true));
  mesh.position.set(spec.x, spec.y, spec.z);
  buildGroup.add(mesh);
  const c = addBox(spec.x, spec.y, spec.z, spec.hx, spec.hy, spec.hz, mesh, { hp: 200, kind: 'build' });
  c.owner = 'player';
  registerPiece(c);
  return c;
}

function placeRamp(spec) {
  const mesh = new THREE.Mesh((spec.cardX !== 0 ? RAMP_GEO_X : RAMP_GEO_Z).clone(), mat(0xb98a53, true));
  mesh.position.set(spec.x, spec.y, spec.z);
  mesh.rotation.set(spec.rotX, 0, spec.rotZ);
  buildGroup.add(mesh);
  ramps.push({
    cx: spec.x, cz: spec.z,
    axis: spec.cardX !== 0 ? 'x' : 'z',
    sx: spec.cardX || 0,
    sz: spec.cardZ || 0,
    yLow: spec.yLow, yHigh: spec.yHigh,
    mesh, dead: false,
  });
  if (ramps.length > 60) {
    const old = ramps.shift();
    if (old && old.mesh && old.mesh.parent) old.mesh.parent.remove(old.mesh);
  }
}

function placeBuild() {
  if (!player.alive || player.knocked) return;
  if (mod('nobuild')) return;
  const freeBuild = isSandbox() || adminOn('infMats');
  const cost = freeBuild ? 0 : 10;
  if (player.wood < cost) { toast('NOT ENOUGH WOOD', 'sub'); sfx('reload'); return; }
  const spec = currentBuildSpec();
  if (!freeBuild) player.wood -= cost;
  if (spec.kind === 'wall') placeWall(spec, 0xb98a53, false);
  else if (spec.kind === 'floor') placeFloor(spec, 0xb98a53);
  else placeRamp(spec);
  sfx('build');
  refreshHotbar();
}

function updateBuildGhost() {
  for (const k in ghosts) ghosts[k].visible = false;
  if (!buildState.active || !player.alive) return;
  const spec = currentBuildSpec();
  const g = ghosts[buildState.piece];
  if (!g) return;
  g.visible = true;
  g.position.set(spec.x, spec.y, spec.z);
  if (spec.kind === 'ramp') {
    g.geometry = spec.cardX !== 0 ? RAMP_GEO_X : RAMP_GEO_Z;
    g.rotation.set(spec.rotX, 0, spec.rotZ);
    g.material = ghostMat;
  } else {
    g.rotation.set(0, spec.rotY || 0, 0);
    g.material = player.wood >= 10 ? ghostMat : ghostBad;
  }
}

/* =========================================================================
   STORM
   ========================================================================= */
const STORM_PHASES = [
  { wait: 34, shrink: 32, radius: 0.62, dps: 1 },
  { wait: 26, shrink: 28, radius: 0.58, dps: 2 },
  { wait: 22, shrink: 24, radius: 0.55, dps: 3 },
  { wait: 20, shrink: 21, radius: 0.5, dps: 5 },
  { wait: 18, shrink: 18, radius: 0.45, dps: 8 },
  { wait: 14, shrink: 15, radius: 0.42, dps: 10 },
  { wait: 12, shrink: 14, radius: 0.0, dps: 15 },
];

const storm = {
  center: { x: 0, z: 0 },
  targetCenter: { x: 0, z: 0 },
  startCenter: { x: 0, z: 0 },
  radius: 300,
  startRadius: 300,
  targetRadius: 300,
  phase: 0,
  state: 'waiting',
  timer: 34,
  shrinkTotal: 32,
  dps: 0,
  tick: 0,
  active: false,
  visual: null,
  ring: null,
};

function buildStormVisual() {
  if (storm.visual) return;
  const geo = new THREE.CylinderGeometry(1, 1, 1, 80, 1, true);
  const stormMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0x9a4bff) } },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float b1 = sin(vUv.x * 96.0 + uTime * 1.6 + vUv.y * 12.0) * 0.5 + 0.5;
        float b2 = sin(vUv.x * 24.0 - uTime * 0.9 - vUv.y * 5.0) * 0.5 + 0.5;
        float a = 0.30 + 0.34 * b1 * b2;
        a *= smoothstep(0.0, 0.22, vUv.y);
        vec3 col = mix(uColor * 0.8, uColor * 1.9, b1 * b2);
        gl_FragColor = vec4(col, a);
      }
    `,
  });
  const cyl = new THREE.Mesh(geo, stormMat);
  cyl.frustumCulled = false;
  scene.add(cyl);
  storm.visual = cyl;

  const ringGeo = new THREE.RingGeometry(0.96, 1.0, 96);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xd08bff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  scene.add(ring);
  storm.ring = ring;
}
buildStormVisual();

function resetStorm() {
  storm.center.x = 0; storm.center.z = 0;
  storm.startCenter = { x: 0, z: 0 };
  storm.targetCenter = { x: 0, z: 0 };
  storm.radius = 300;
  storm.startRadius = 300;
  storm.targetRadius = 300;
  storm.phase = 0;
  storm.state = 'waiting';
  storm.timer = STORM_PHASES[0].wait * stormScale();
  storm.shrinkTotal = STORM_PHASES[0].shrink * stormScale();
  storm.dps = 0;
  storm.tick = 0;
  storm.active = false;
  if (storm.visual) storm.visual.visible = false;
  if (storm.ring) storm.ring.visible = false;
}

function nextStormPhase() {
  const p = STORM_PHASES[storm.phase];
  if (!p) { storm.state = 'done'; return; }
  const nr = storm.radius * p.radius;
  const maxMove = Math.max(0, (storm.radius - nr) * 0.8);
  const ang = Math.random() * TAU;
  const mv = Math.random() * maxMove;
  storm.startRadius = storm.radius;
  storm.startCenter = { x: storm.center.x, z: storm.center.z };
  storm.targetRadius = nr;
  storm.targetCenter = {
    x: storm.center.x + Math.cos(ang) * mv,
    z: storm.center.z + Math.sin(ang) * mv,
  };
  storm.state = 'closing';
  storm.shrinkTotal = p.shrink * stormScale();
  storm.timer = p.shrink * stormScale();
  storm.dps = p.dps;
  storm.phase++;
  blitzAddXp(2);
  toast('STORM CLOSING', 'sub');
  sfx('storm');
  // A rift anomaly now runs non-stop: one opens the moment a phase does, an
  // event lasts through its own close AND the next countdown — two phases
  // technically — and the next one opens the instant the last fades. Nothing
  // waits for a cooldown and nothing rolls a die.
  if (anomaly.type) {
    if (anomaly.age >= 1) endAnomaly();
    else anomaly.age++;
  }
  if (!anomaly.type && anomalyAllowed()) startAnomaly();
}

function outsideStorm(x, z) {
  return Math.hypot(x - storm.center.x, z - storm.center.z) > storm.radius;
}

function updateStorm(dt) {
  if (storm.visual) {
    storm.visual.visible = storm.active || !!state.netGuest;
    storm.ring.visible = storm.active || !!state.netGuest;
    storm.visual.material.uniforms.uTime.value = state.time;
    const R = Math.max(0.6, storm.radius);
    storm.visual.scale.set(R, 420, R);
    storm.visual.position.set(storm.center.x, 140, storm.center.z);
    storm.ring.position.set(storm.center.x, 0.35, storm.center.z);
    storm.ring.scale.set(R, R, R);
  }
  if (!storm.active) return;

  if (storm.state === 'waiting') {
    storm.timer -= dt;
    if (storm.timer <= 0) nextStormPhase();
  } else if (storm.state === 'closing') {
    storm.timer -= dt;
    const total = storm.shrinkTotal || 1;
    const t = clamp(1 - storm.timer / total, 0, 1);
    storm.radius = lerp(storm.startRadius, storm.targetRadius, t);
    storm.center.x = lerp(storm.startCenter.x, storm.targetCenter.x, t);
    storm.center.z = lerp(storm.startCenter.z, storm.targetCenter.z, t);
    if (storm.timer <= 0) {
      storm.radius = storm.targetRadius;
      storm.center.x = storm.targetCenter.x;
      storm.center.z = storm.targetCenter.z;
      const nxt = STORM_PHASES[storm.phase];
      if (nxt) { storm.state = 'waiting'; storm.timer = nxt.wait * stormScale(); }
      else { storm.state = 'done'; }
      // anomalies keep running through the close; they fade at the next open
    }
  }

  storm.tick += dt;
  if (storm.tick >= 1 && storm.dps > 0) {
    storm.tick -= 1;
    if (player.alive && !player.dropping && outsideStorm(player.pos.x, player.pos.z)) {
      hurtPlayer(storm.dps, 'Storm', true);
      flashHurt(false);
    }
    for (const b of bots) {
      if (b.alive && !b.dropping && outsideStorm(b.pos.x, b.pos.z)) damageBot(b, storm.dps, 'Storm', false, null);
    }
  }
}

/* =========================================================================
   AUDIO
   ========================================================================= */
let actx = null;
let noiseBuf = null;
let revIn = null;
let masterBus = null;

/* A short synthetic room, done with a feedback delay rather than a
   convolution reverb: same sense of space for a fraction of the cost. */
function audioInit() {
  if (actx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = new AC();
    // A limiter so a full-auto fight cannot clip the speaker.
    masterBus = actx.createDynamicsCompressor();
    masterBus.threshold.value = -12;
    masterBus.knee.value = 18;
    masterBus.ratio.value = 10;
    masterBus.attack.value = 0.003;
    masterBus.release.value = 0.25;
    masterBus.connect(actx.destination);
    // Just over a second of slightly pinked noise — white noise alone hisses.
    const len = Math.floor(actx.sampleRate * 1.2);
    noiseBuf = actx.createBuffer(1, len, actx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let low = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      low = (low + 0.02 * w) / 1.02;
      data[i] = Math.max(-1, Math.min(1, w * 0.7 + low * 3.2));
    }
    // A very short, single slap — well under the echo threshold, so it thickens
    // a sound instead of repeating it. The feedback loop this used to have was
    // what made everything sound like it fired twice.
    revIn = actx.createGain();
    revIn.gain.value = 0.9;
    const dly = actx.createDelay(0.2);
    dly.delayTime.value = 0.038;
    const damp = actx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 2400;
    revIn.connect(dly);
    dly.connect(damp);
    damp.connect(masterBus || actx.destination);
  } catch (e) { actx = null; revIn = null; }
}

/* ============================== RIFT ANOMALIES ==============================
   Match-wide events rolled after each storm phase OPENS on the big island —
   battle royale only, omitted from ranked, Blitz, Reload and Gun Game. Most
   effects last until their two-phase window ends, and what they spawn is
   marked on the map. Our rotation of six:
   - SPRITE HUNT: buried X-marked chests across the island; dig each one for a
     sprite pod, a jolt of sprite XP and gold.
   - STABILIZE THE RIFT: drones ring a sealed beacon. Shoot every one down and
     the beacon bursts open into a vault drop.
   - FEELING UNSTOPPABLE: everyone sprints 25% faster and every landed hit
     shoves the target flying.
   - GOLD RUSH: all gold pays double, and six marked caches land on the island.
   - BOUNTY MARK: one bot is marked live on the map — cash the bounty for a
     Mythic drop plus gold, then a new mark is set.
   - MOON GRAVITY: the whole island runs at 45% gravity until the anomaly fades.
   */
const anomaly = { type: '', data: null, age: 0, last: '' };
const DIG_COUNT = 8;
const DRONE_COUNT = 5;
const DRONE_HP = 150;
/* The vault's headline prize: usually a fresh Mythic roll, but one time in
   three a super broken relic rides out of the rift instead. */
const VAULT_RELICS = ['mythic_reaper', 'mythic_heavyar', 'exotic_zero'];
const VAULT_RELIC_CHANCE = 0.35;

function anomalyAllowed() {
  return storm.active && mapTheme() === 'pirate' && !isGunGame() && !isRanked() && !isBlitz();
}
function anomalyUnstoppable() { return anomaly.type === 'unstoppable'; }

/* The announcement card: a flat banner drops in at the top of the screen and
   holds for a few seconds, so an anomaly opening reads as an event, not a
   whisper in the toast corner. */
let evBannerTimer = 0;
function showEventBanner(title, sub, icon) {
  const el = document.getElementById('eventBanner');
  if (!el) return;
  clearTimeout(evBannerTimer);
  el.classList.add('on');
  const t = document.getElementById('evTitle');
  const s = document.getElementById('evSub');
  const ic = document.getElementById('evIcon');
  if (t) t.textContent = title;
  if (s) s.textContent = sub || '';
  if (ic) ic.innerHTML = icon || '';
  evBannerTimer = setTimeout(() => el.classList.remove('on'), 4500);
}

function riftColumn(x, y, z, sealed) {
  const g = new THREE.Group();
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xb45cf0, transparent: true, opacity: sealed ? 0.16 : 0.3, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.7, 55, 12, 1, true), beamMat);
  beam.position.set(x, y + 27, z);
  g.add(beam);
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.6), new THREE.MeshBasicMaterial({ color: 0xd08bff }));
  crystal.position.set(x, y + 7, z);
  g.add(crystal);
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.9, 40), new THREE.MeshBasicMaterial({ color: 0xd08bff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, y + 0.18, z);
  g.add(ring);
  dynGroup.add(g);
  return { group: g, beam, crystal, ring };
}

/* A fair spot for an event: land, inside the current circle. */
function anomalySpot() {
  for (let i = 0; i < 30; i++) {
    const ang = Math.random() * TAU;
    const rad = Math.sqrt(Math.random()) * Math.max(40, storm.radius * 0.8);
    const x = storm.center.x + Math.cos(ang) * rad;
    const z = storm.center.z + Math.sin(ang) * rad;
    if (terrainHeight(x, z) > 2.2) return { x, z };
  }
  return null;
}

/* ---- SPRITE HUNT ---- */
function startSpriteHunt() {
  anomaly.data = [];
  let placed = 0;
  for (let i = 0; i < DIG_COUNT * 3 && placed < DIG_COUNT; i++) {
    const spot = anomalySpot();
    if (!spot) continue;
    if (anomaly.data.some((m) => Math.hypot(m.x - spot.x, m.z - spot.z) < 45)) continue;
    const y = terrainHeight(spot.x, spot.z);
    const g = new THREE.Group();
    const mound = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 6), mat(0x6b4f33, true));
    mound.scale.set(1, 0.42, 1);
    mound.position.set(spot.x, y + 0.15, spot.z);
    g.add(mound);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 2.2), mat(0xffc844, true));
    cross.position.set(spot.x, y + 0.42, spot.z);
    g.add(cross);
    const cross2 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.5), cross.material);
    cross2.position.copy(cross.position);
    g.add(cross2);
    dynGroup.add(g);
    anomaly.data.push({ x: spot.x, z: spot.z, y, group: g, opened: false });
    placed++;
  }
  if (placed) showEventBanner('RIFT ANOMALY · SPRITE HUNT', placed + ' X MARKS ON THE MAP · DIG FOR SPRITES', spriteArt(pick(SPRITE_IDS), false));
}

function endSpriteHunt() {
  const mounds = anomaly.data || [];
  for (const m of mounds) {
    if (m.group && m.group.parent) m.group.parent.remove(m.group);
    try { disposeTree(m.group); } catch (e) { /* ignore */ }
  }
  anomaly.data = null;
}

function nearestDig(r) {
  if (anomaly.type !== 'spritehunt' || !anomaly.data) return null;
  let best = null, bd = r;
  for (const m of anomaly.data) {
    if (m.opened) continue;
    const d = Math.hypot(player.pos.x - m.x, player.pos.z - m.z);
    if (d < bd) { bd = d; best = m; }
  }
  return best;
}

function digSprite(m) {
  if (!m || m.opened) return;
  m.opened = true;
  if (m.group && m.group.parent) m.group.parent.remove(m.group);
  try { disposeTree(m.group); } catch (e) { /* ignore */ }
  const id = pick(SPRITE_IDS);
  spawnLoot(m.x, m.y + 0.6, m.z, makeSpritePod(id));
  spawnLoot(m.x + rand(-0.8, 0.8), m.y + 0.5, m.z + rand(-0.8, 0.8), makeGold(100));
  spriteGainXP(id, 150);
  shake(0.2);
  sfx('unlock');
  impactFX(new THREE.Vector3(m.x, m.y + 0.5, m.z));
  toast('SPRITE UNEARTHED · POD + XP + GOLD', 'sub');
}

/* ---- STABILIZE THE RIFT ---- */
function startStabilize() {
  const spot = anomalySpot();
  if (!spot) { anomaly.type = ''; return; }
  const y = terrainHeight(spot.x, spot.z);
  const vis = riftColumn(spot.x, y, spot.z, true);
  const drones = [];
  for (let i = 0; i < DRONE_COUNT; i++) {
    const a = (i / DRONE_COUNT) * TAU;
    const dx = spot.x + Math.cos(a) * 9;
    const dz = spot.z + Math.sin(a) * 9;
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.62), mat(0x7b4bd0, true));
    g.add(body);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), mat(0xff4d5e, true));
    eye.position.set(0, 0, 0.45);
    g.add(eye);
    g.position.set(dx, y + 4.5, dz);
    dynGroup.add(g);
    const col = addBox(dx, y + 4.5, dz, 0.55, 0.55, 0.55, body, { hp: DRONE_HP, kind: 'build' });
    registerPiece(col);
    drones.push({ x: dx, y: y + 4.5, z: dz, group: g, col, done: false });
  }
  anomaly.data = { x: spot.x, y, z: spot.z, vis, drones, left: DRONE_COUNT, opened: false };
  showEventBanner('RIFT ANOMALY · STABILIZE THE RIFT', 'DESTROY THE DRONES · VAULT UNDER THE BEACON', GUN_ICONS.radar);
}

function endStabilize() {
  const s = anomaly.data;
  if (!s) return;
  for (const d of s.drones) {
    if (!d.col.dead) removeCollider(d.col);
    if (d.group.parent) d.group.parent.remove(d.group);
    try { disposeTree(d.group); } catch (e) { /* ignore */ }
  }
  if (s.vis.group.parent) s.vis.group.parent.remove(s.vis.group);
  try { disposeTree(s.vis.group); } catch (e) { /* ignore */ }
  anomaly.data = null;
}

function stabilizeOpenVault(s) {
  s.opened = true;
  if (s.vis.group.parent) s.vis.group.parent.remove(s.vis.group);
  try { disposeTree(s.vis.group); } catch (e) { /* ignore */ }
  shockwaveFX(new THREE.Vector3(s.x, s.y + 1, s.z), 5);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    let rarity = i === 0 ? R_MYTHIC : i === 1 ? R_EXOTIC : R_LEGENDARY;
    const pool = rarity === R_MYTHIC ? mythicPoolForMode() : rarity === R_EXOTIC ? exoticPoolForMode() : allowedOnly(lootPoolForMode());
    let type = pick(pool);
    // The headline slot: sometimes the rift pays out a vault relic instead —
    // the Mythic Reaper Sniper, the power-hour Heavy AR, or Zero Hour.
    if (i === 0 && Math.random() < VAULT_RELIC_CHANCE) {
      type = pick(VAULT_RELICS);
      rarity = type.indexOf('exotic_') === 0 ? R_EXOTIC : R_MYTHIC;
    }
    spawnLoot(s.x + Math.cos(a) * 2.4, s.y + 0.6, s.z + Math.sin(a) * 2.4, makeWeapon(type, rarity));
  }
  spawnLoot(s.x, s.y + 0.6, s.z, makeGold(150));
  toast('RIFT STABILIZED · THE VAULT IS OPEN', 'sub');
  showEventBanner('RIFT STABILIZED', 'THE VAULT IS OPEN · MYTHIC LOOT INSIDE', GUN_ICONS.token);
  sfx('unlock');
}

/* ---- FEELING UNSTOPPABLE ---- */
function startUnstoppable() {
  showEventBanner('RIFT ANOMALY · FEELING UNSTOPPABLE', 'EVERYONE SPRINTS HARDER · HITS SEND PEOPLE FLYING', GUN_ICONS.boots);
  sfx('unlock');
}

/* ---- GOLD RUSH ----
   All gold pays double, and marked caches land across the island. */
function anomalyGoldMul() { return anomaly.type === 'goldrush' ? 2 : 1; }

/* Rift anomalies change the field, not the maths: nothing is scaled any more. */
function anomalyDamageMul() { return 1; }

function startGoldRush() {
  anomaly.data = [];
  let placed = 0;
  for (let i = 0; i < 20 && placed < 6; i++) {
    const spot = anomalySpot();
    if (!spot) continue;
    spawnLoot(spot.x, terrainHeight(spot.x, spot.z) + 0.4, spot.z, makeGold(randInt(100, 200)));
    anomaly.data.push({ x: spot.x, z: spot.z });
    placed++;
  }
  if (placed) showEventBanner('RIFT ANOMALY · GOLD RUSH', placed + ' CACHES ON THE MAP · ALL GOLD DOUBLED', GUN_ICONS.token);
}

/* ---- BOUNTY MARK ----
   One bot wears the mark — shown live on the map. Cash the bounty and a
   Mythic weapon plus gold drops where they fell, then a new mark is set. */
let bountyBot = null;

function pickBounty() {
  const alive = bots.filter((b) => b.alive && !b.out && !b.dropping && b !== bountyBot);
  if (!alive.length) return;
  bountyBot = alive[Math.floor(Math.random() * alive.length)];
}

function startBounty() {
  pickBounty();
  if (bountyBot) showEventBanner('RIFT ANOMALY · BOUNTY MARK', bountyBot.name + ' IS MARKED · CUT THEM DOWN FOR A MYTHIC DROP', GUN_ICONS.token);
}

/* ---- MOON GRAVITY ----
   The whole island at 45% gravity until the anomaly fades. */
function startMoonGravity() {
  showEventBanner('RIFT ANOMALY · MOON GRAVITY', 'THE WHOLE ISLAND AT 45% GRAVITY', GUN_ICONS.shockwave);
  sfx('unlock');
}

/* ---- EVENT LIFECYCLE ---- */
function startAnomaly() {
  // Stabilize the Rift is the headline event, so it comes up half the time;
  // the other five share the rest evenly. The one that just ran is taken out
  // of the hat, so events never repeat back to back.
  const pool = [
    'stabilize', 'stabilize', 'stabilize', 'stabilize', 'stabilize',
    'spritehunt', 'goldrush', 'bounty', 'unstoppable', 'moongrav',
  ].filter((t) => t !== anomaly.last);
  anomaly.type = pick(pool.length ? pool : ['stabilize']);
  anomaly.last = anomaly.type;
  anomaly.data = null;
  anomaly.age = 0;
  if (anomaly.type === 'spritehunt') startSpriteHunt();
  else if (anomaly.type === 'stabilize') startStabilize();
  else if (anomaly.type === 'goldrush') startGoldRush();
  else if (anomaly.type === 'bounty') startBounty();
  else if (anomaly.type === 'moongrav') startMoonGravity();
  else startUnstoppable();
}

function endAnomaly() {
  if (!anomaly.type) return;
  if (anomaly.type === 'spritehunt') endSpriteHunt();
  else if (anomaly.type === 'stabilize') endStabilize();
  else if (anomaly.type === 'bounty') bountyBot = null;
  if (state.phase === 'play') toast('RIFT ANOMALY FADED', 'sub');
  anomaly.type = '';
  anomaly.data = null;
}

/* ---- PER-FRAME ---- */
function updateAnomaly(dt) {
  if (state.phase !== 'play') return;
  // nothing is ever quiet now: the moment one event ends, the next opens
  if (!anomaly.type && anomalyAllowed()) startAnomaly();
  if (anomaly.type !== 'stabilize' || !anomaly.data) return;
  const s = anomaly.data;
  for (const d of s.drones) {
    if (d.done) continue;
    d.group.rotation.y += dt * 1.2;
    d.group.position.y = d.y + Math.sin(state.time * 1.5 + d.x) * 0.4;
    if (d.col.dead) {
      d.done = true;
      s.left--;
      impactFX(d.group.position);
      if (d.group.parent) d.group.parent.remove(d.group);
      try { disposeTree(d.group); } catch (e) { /* ignore */ }
    }
  }
  if (s.vis.beam) s.vis.beam.material.opacity = 0.12 + Math.abs(Math.sin(state.time * 2)) * 0.08;
  if (s.left <= 0 && !s.opened) stabilizeOpenVault(s);
}

function sfx(kind) { playSound(kind, 1); }

let lastPanned = 0;

function sfxPanned(kind, pos) {
  if (!actx) return;
  const d = player.pos.distanceTo(pos);
  if (d > 95) return;
  // A squad firing at once should not stack fifty voices on one frame.
  if (actx.currentTime - lastPanned < 0.045) return;
  lastPanned = actx.currentTime;
  playSound(kind, 0.55 * (1 - d / 95));
}

const lastSoundAt = {};

function playSound(kind, vol) {
  if (!actx || !noiseBuf) return;
  if (actx.state === 'suspended') actx.resume();
  const t0 = actx.currentTime;
  // Rapid fire of one weapon does not need every shot to spawn its own stack.
  if (lastSoundAt[kind] != null && t0 - lastSoundAt[kind] < 0.02) return;
  lastSoundAt[kind] = t0;
  const outVol = clamp(vol, 0, 1) * 0.42;
  if (outVol <= 0.002) return;

  const master = actx.createGain();
  master.gain.value = outVol;
  master.connect(masterBus || actx.destination);

  function sendTo(node, amount) {
    if (!revIn || !amount) return;
    const s = actx.createGain();
    s.gain.value = amount;
    node.connect(s);
    s.connect(revIn);
  }

  /* A band of noise that sweeps and dies. Everything percussive is built from
     these instead of oscillators, which is what stops it sounding 8-bit. */
  function noiseLayer(o) {
    const at = o.at || 0;
    const dur = o.dur || 0.1;
    const src = actx.createBufferSource();
    src.buffer = noiseBuf;
    src.playbackRate.value = o.rate || 1;
    const flt = actx.createBiquadFilter();
    flt.type = o.type || 'bandpass';
    flt.frequency.setValueAtTime(Math.max(40, o.f1 || 1000), t0 + at);
    if (o.f2) flt.frequency.exponentialRampToValueAtTime(Math.max(40, o.f2), t0 + at + dur);
    flt.Q.value = o.q == null ? 1 : o.q;
    const g = actx.createGain();
    g.gain.setValueAtTime(0.0001, t0 + at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.gain == null ? 0.4 : o.gain), t0 + at + (o.attack || 0.002));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
    src.connect(flt); flt.connect(g); g.connect(master);
    sendTo(g, o.rev);
    src.start(t0 + at, Math.random() * 0.35);
    src.stop(t0 + at + dur + 0.03);
  }

  /* The moving air under the noise: a low sine that drops away. */
  function thump(o) {
    const at = o.at || 0;
    const dur = o.dur || 0.12;
    const osc = actx.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(Math.max(20, o.f1 || 120), t0 + at);
    osc.frequency.exponentialRampToValueAtTime(Math.max(16, o.f2 || 44), t0 + at + dur);
    const g = actx.createGain();
    g.gain.setValueAtTime(0.0001, t0 + at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.gain == null ? 0.3 : o.gain), t0 + at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
    osc.connect(g); g.connect(master);
    sendTo(g, o.rev);
    osc.start(t0 + at); osc.stop(t0 + at + dur + 0.03);
  }

  /* A gunshot is a crack, a blast and a push of air at once, then the room. */
  function shot(c) {
    const k = rand(0.94, 1.06);
    const revK = c.dry ? 0 : (c.rev == null ? 1 : c.rev);
    const tailF = (c.tail || 640) * k;
    noiseLayer({ type: 'highpass', f1: c.crack * k, f2: c.crack * k * 0.5, dur: c.crackDur || 0.055, gain: c.crackGain || 0.5, rev: 0.2 * revK });
    noiseLayer({ type: 'bandpass', f1: c.body * k, f2: c.body * k * 0.3, q: 0.8, dur: c.bodyDur || 0.15, gain: c.bodyGain || 0.5, rev: 0.35 * revK });
    noiseLayer({ type: 'lowpass', f1: c.low * k, f2: c.low * k * 0.35, q: 0.7, dur: c.lowDur || 0.2, gain: c.lowGain || 0.45, rev: 0.3 * revK });
    thump({ f1: c.thump * k, f2: c.thump * k * 0.4, dur: c.thumpDur || 0.12, gain: c.thumpGain || 0.28, rev: 0.12 * revK });
    if (c.tailDur) {
      noiseLayer({ type: 'bandpass', f1: tailF, f2: tailF * 0.4, q: 0.45, dur: c.tailDur, gain: (c.tailGain || 0.22) * (c.dry ? 0.3 : 1), rev: 0.6 * revK, at: 0.05, attack: 0.012 });
    }
    if (c.click) noiseLayer({ type: 'bandpass', f1: 2600 * k, q: 2.5, dur: 0.016, gain: c.clickGain || 0.14, at: c.clickAt || 0.04 });
  }

  switch (kind) {
    case 'ar': shot({ crack: 3600, body: 1250, low: 420, thump: 118, dry: true }); break;
    case 'lmg': shot({ crack: 3100, body: 1050, bodyDur: 0.19, low: 380, lowDur: 0.26, lowGain: 0.5, thump: 104, thumpDur: 0.16, thumpGain: 0.3, dry: true }); break;
    case 'heavyar': shot({ crack: 2700, body: 820, bodyDur: 0.26, bodyGain: 0.56, low: 250, lowDur: 0.36, lowGain: 0.58, thump: 80, thumpDur: 0.24, thumpGain: 0.34, click: true }); break;
    case 'smg': shot({ crack: 4600, crackDur: 0.038, crackGain: 0.44, body: 1750, bodyDur: 0.075, bodyGain: 0.4, low: 560, lowDur: 0.1, lowGain: 0.32, thump: 150, thumpDur: 0.06, thumpGain: 0.16, dry: true }); break;
    case 'tacsmg': shot({ crack: 5600, crackDur: 0.03, crackGain: 0.36, body: 2100, bodyDur: 0.06, bodyGain: 0.34, low: 640, lowDur: 0.085, lowGain: 0.26, thump: 190, thumpDur: 0.05, thumpGain: 0.12, dry: true }); break;
    case 'drum': shot({ crack: 3300, body: 1050, bodyDur: 0.14, bodyGain: 0.5, low: 380, lowDur: 0.2, lowGain: 0.46, thump: 96, thumpDur: 0.12, thumpGain: 0.28, dry: true }); break;
    case 'minigun': shot({ crack: 2800, crackDur: 0.028, crackGain: 0.3, body: 880, bodyDur: 0.06, bodyGain: 0.4, low: 300, lowDur: 0.09, lowGain: 0.4, thump: 72, thumpDur: 0.07, thumpGain: 0.3, dry: true }); break;
    case 'pistol': shot({ crack: 3000, body: 950, low: 330, thump: 100, click: true }); break;
    case 'suppressed': shot({ dry: true, crack: 950, crackDur: 0.05, crackGain: 0.16, body: 560, bodyDur: 0.1, bodyGain: 0.3, low: 260, lowDur: 0.14, lowGain: 0.3, thump: 130, thumpDur: 0.07, thumpGain: 0.18, click: true, clickGain: 0.06 }); break;
    case 'shotgun': shot({ crack: 2400, crackDur: 0.09, crackGain: 0.5, body: 760, bodyDur: 0.28, bodyGain: 0.62, low: 220, lowDur: 0.4, lowGain: 0.62, thump: 82, thumpDur: 0.26, thumpGain: 0.34, tail: 420, tailDur: 0.4 }); break;
    case 'tacshot': shot({ crack: 2600, crackDur: 0.07, crackGain: 0.45, body: 900, bodyDur: 0.2, bodyGain: 0.55, low: 265, lowDur: 0.3, lowGain: 0.55, thump: 96, thumpDur: 0.18, thumpGain: 0.3 }); break;
    case 'doublebarrel': shot({ crack: 2100, crackDur: 0.11, crackGain: 0.5, body: 640, bodyDur: 0.36, bodyGain: 0.66, low: 190, lowDur: 0.52, lowGain: 0.7, thump: 68, thumpDur: 0.34, thumpGain: 0.4, tail: 360, tailDur: 0.5 }); break;
    case 'hunting': shot({ crack: 4300, crackDur: 0.05, crackGain: 0.5, body: 800, bodyDur: 0.2, bodyGain: 0.5, low: 220, lowDur: 0.3, lowGain: 0.5, thump: 80, thumpDur: 0.2, thumpGain: 0.34, tail: 700, tailDur: 0.45, rev: 0.5 }); break;
    case 'lever': shot({ crack: 3700, crackDur: 0.06, crackGain: 0.5, body: 840, bodyDur: 0.22, bodyGain: 0.5, low: 235, lowDur: 0.3, lowGain: 0.5, thump: 88, thumpDur: 0.2, thumpGain: 0.32, click: true, clickAt: 0.12, clickGain: 0.2, tail: 660, tailDur: 0.4 }); break;
    case 'sniper': shot({ crack: 5200, crackDur: 0.07, crackGain: 0.66, body: 700, bodyDur: 0.32, bodyGain: 0.55, low: 165, lowDur: 0.55, lowGain: 0.58, thump: 60, thumpDur: 0.4, thumpGain: 0.42, tail: 600, tailDur: 0.75, rev: 0.7 }); break;
    case 'laserPistol':
      thump({ type: 'sawtooth', f1: 1800, f2: 420, dur: 0.08, gain: 0.22 });
      thump({ type: 'sine', f1: 900, f2: 260, dur: 0.1, gain: 0.12 });
      break;
    case 'laserSmg':
      thump({ type: 'square', f1: 2200, f2: 700, dur: 0.05, gain: 0.16 });
      break;
    case 'laserRifle':
      thump({ type: 'sawtooth', f1: 1500, f2: 300, dur: 0.11, gain: 0.2 });
      noiseLayer({ type: 'highpass', f1: 3400, f2: 1200, dur: 0.05, gain: 0.09 });
      break;
    case 'laserLmg':
      thump({ type: 'square', f1: 900, f2: 240, dur: 0.14, gain: 0.24 });
      thump({ type: 'sawtooth', f1: 300, f2: 90, dur: 0.16, gain: 0.16 });
      break;
    case 'laserScatter':
      thump({ type: 'sawtooth', f1: 800, f2: 120, dur: 0.2, gain: 0.3 });
      thump({ type: 'square', f1: 320, f2: 70, dur: 0.24, gain: 0.2 });
      noiseLayer({ type: 'bandpass', f1: 2200, f2: 700, q: 1.1, dur: 0.18, gain: 0.18, rev: 0.3 });
      break;
    case 'laserSnipe':
      thump({ type: 'sine', f1: 240, f2: 2200, dur: 0.14, gain: 0.18 });
      thump({ type: 'sawtooth', f1: 2400, f2: 160, dur: 0.34, gain: 0.26, rev: 0.4 });
      break;
    case 'laserMarks':
      thump({ type: 'sine', f1: 520, f2: 1700, dur: 0.12, gain: 0.16 });
      thump({ type: 'sawtooth', f1: 1700, f2: 220, dur: 0.24, gain: 0.2, rev: 0.3 });
      break;
    case 'overheat':
      thump({ type: 'square', f1: 260, f2: 70, dur: 0.4, gain: 0.16 });
      noiseLayer({ type: 'bandpass', f1: 1600, f2: 420, q: 1.8, dur: 0.45, gain: 0.26, rev: 0.2 });
      break;
    case 'vent':
      noiseLayer({ type: 'highpass', f1: 1400, f2: 3200, dur: 0.5, gain: 0.22, rev: 0.2 });
      break;
    case 'engine':
      thump({ f1: 128, f2: 210, dur: 0.5, gain: 0.24 });
      noiseLayer({ type: 'lowpass', f1: 420, f2: 170, dur: 0.6, gain: 0.2 });
      break;
    case 'crash':
      noiseLayer({ type: 'highpass', f1: 3600, f2: 1200, dur: 0.22, gain: 0.28, rev: 0.25 });
      noiseLayer({ type: 'lowpass', f1: 700, f2: 180, dur: 0.3, gain: 0.4 });
      thump({ f1: 150, f2: 50, dur: 0.26, gain: 0.3 });
      break;
    case 'hit': noiseLayer({ type: 'lowpass', f1: 1100, f2: 420, dur: 0.06, gain: 0.32 }); thump({ f1: 200, f2: 90, dur: 0.05, gain: 0.22 }); break;
    case 'hurt': noiseLayer({ type: 'bandpass', f1: 520, q: 0.9, dur: 0.2, gain: 0.55 }); thump({ f1: 165, f2: 52, dur: 0.22, gain: 0.4 }); break;
    case 'shieldHit': noiseLayer({ type: 'bandpass', f1: 2700, q: 7, dur: 0.13, gain: 0.35, rev: 0.3 }); noiseLayer({ type: 'highpass', f1: 5200, dur: 0.05, gain: 0.16 }); break;
    case 'shieldBreak': noiseLayer({ type: 'bandpass', f1: 2200, q: 4, dur: 0.34, gain: 0.45, rev: 0.4 }); noiseLayer({ type: 'highpass', f1: 6200, dur: 0.2, gain: 0.2 }); thump({ f1: 400, f2: 110, dur: 0.3, gain: 0.26 }); break;
    case 'wipe': thump({ f1: 150, f2: 60, dur: 0.5, gain: 0.4, rev: 0.4 }); noiseLayer({ type: 'lowpass', f1: 900, f2: 300, dur: 0.7, gain: 0.3, rev: 0.5 }); thump({ f1: 320, f2: 640, dur: 0.6, gain: 0.16, at: 0.1 }); break;
    case 'shock': noiseLayer({ type: 'lowpass', f1: 620, f2: 110, dur: 0.5, gain: 0.6, rev: 0.4 }); thump({ f1: 280, f2: 40, dur: 0.45, gain: 0.45 }); noiseLayer({ type: 'highpass', f1: 2600, dur: 0.14, gain: 0.25 }); break;
    case 'throw': noiseLayer({ type: 'bandpass', f1: 1500, f2: 700, q: 1.4, dur: 0.14, gain: 0.18 }); break;
    case 'respawn': thump({ f1: 320, f2: 820, dur: 0.4, gain: 0.22, rev: 0.3 }); noiseLayer({ type: 'highpass', f1: 3000, dur: 0.3, gain: 0.12, rev: 0.3 }); break;
    case 'elim': noiseLayer({ type: 'bandpass', f1: 3200, q: 2, dur: 0.06, gain: 0.32, rev: 0.25 }); thump({ f1: 680, f2: 1300, dur: 0.14, gain: 0.24 }); thump({ f1: 520, f2: 880, dur: 0.22, gain: 0.16, at: 0.06 }); break;
    case 'pickup': noiseLayer({ type: 'bandpass', f1: 2400, q: 2, dur: 0.03, gain: 0.2 }); thump({ f1: 780, f2: 1180, dur: 0.07, gain: 0.13 }); break;
    case 'chest': noiseLayer({ type: 'bandpass', f1: 1600, q: 1.6, dur: 0.06, gain: 0.3 }); thump({ f1: 380, f2: 780, dur: 0.16, gain: 0.2, rev: 0.3 }); break;
    case 'build': noiseLayer({ type: 'lowpass', f1: 800, f2: 260, dur: 0.13, gain: 0.5 }); thump({ f1: 150, f2: 70, dur: 0.1, gain: 0.26 }); break;
    case 'reload': noiseLayer({ type: 'bandpass', f1: 1900, q: 3, dur: 0.022, gain: 0.26 }); noiseLayer({ type: 'bandpass', f1: 850, q: 2, dur: 0.032, gain: 0.22, at: 0.1 }); break;
    case 'heal': noiseLayer({ type: 'bandpass', f1: 600, f2: 1200, q: 1.2, dur: 0.26, gain: 0.14, rev: 0.3 }); break;
    case 'storm': noiseLayer({ type: 'bandpass', f1: 380, f2: 220, q: 0.6, dur: 0.9, gain: 0.2, rev: 0.4 }); thump({ f1: 92, f2: 58, dur: 0.9, gain: 0.18 }); break;
    case 'death': noiseLayer({ type: 'lowpass', f1: 520, f2: 90, dur: 0.7, gain: 0.4, rev: 0.4 }); thump({ f1: 230, f2: 38, dur: 0.65, gain: 0.34 }); break;
    case 'bodyfall': noiseLayer({ type: 'lowpass', f1: 320, f2: 110, dur: 0.2, gain: 0.5 }); thump({ f1: 95, f2: 45, dur: 0.16, gain: 0.34 }); break;
    case 'land': noiseLayer({ type: 'lowpass', f1: 300, f2: 110, dur: 0.16, gain: 0.42 }); thump({ f1: 90, f2: 45, dur: 0.12, gain: 0.28 }); break;
    case 'switch': noiseLayer({ type: 'bandpass', f1: 3000, q: 4, dur: 0.016, gain: 0.2 }); noiseLayer({ type: 'bandpass', f1: 1400, q: 3, dur: 0.02, gain: 0.14, at: 0.04 }); break;
    case 'purchase': thump({ f1: 620, f2: 980, dur: 0.12, gain: 0.2, rev: 0.3 }); noiseLayer({ type: 'highpass', f1: 4200, dur: 0.06, gain: 0.1 }); break;
    case 'bpBuy': thump({ f1: 280, f2: 1120, dur: 0.9, gain: 0.26, rev: 0.5 }); noiseLayer({ type: 'highpass', f1: 3000, dur: 0.7, gain: 0.12, rev: 0.5 }); break;
    case 'unlock': thump({ f1: 520, f2: 524, dur: 0.4, gain: 0.16, rev: 0.5 }); thump({ f1: 780, f2: 786, dur: 0.5, gain: 0.14, rev: 0.5, at: 0.05 }); noiseLayer({ type: 'highpass', f1: 5000, dur: 0.45, gain: 0.1, rev: 0.5 }); break;
    case 'win': thump({ f1: 523, f2: 523, dur: 0.5, gain: 0.2, rev: 0.5 }); thump({ f1: 659, f2: 659, dur: 0.55, gain: 0.18, rev: 0.5, at: 0.06 }); thump({ f1: 784, f2: 784, dur: 0.7, gain: 0.2, rev: 0.5, at: 0.12 }); break;
    default: break;
  }
}

/* Victory fanfare: a rising triangle-wave arpeggio over a swelling bass and a
   shimmer of noise — played once when the crown lands. */
function victoryFanfare() {
  if (!actx) return;
  if (actx.state === 'suspended') actx.resume();
  const t0 = actx.currentTime + 0.02;
  const master = actx.createGain();
  master.gain.value = 0.24;
  master.connect(actx.destination);

  const notes = [
    [0.00, 523.25, 0.32], [0.14, 659.25, 0.32], [0.28, 783.99, 0.34], [0.42, 1046.50, 0.42],
    [0.72, 783.99, 0.28], [0.86, 1046.50, 0.32], [1.00, 1318.51, 0.40],
    [1.34, 1046.50, 0.50], [1.34, 1567.98, 0.22],
  ];
  for (let i = 0; i < notes.length; i++) {
    const t = notes[i][0], f = notes[i][1], g = notes[i][2];
    const o = actx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f, t0 + t);
    const gn = actx.createGain();
    gn.gain.setValueAtTime(0.0001, t0 + t);
    gn.gain.exponentialRampToValueAtTime(g, t0 + t + 0.02);
    gn.gain.exponentialRampToValueAtTime(0.0001, t0 + t + 0.6);
    o.connect(gn); gn.connect(master);
    o.start(t0 + t); o.stop(t0 + t + 0.65);
  }

  const b = actx.createOscillator();
  b.type = 'sine';
  b.frequency.setValueAtTime(65.41, t0);
  b.frequency.exponentialRampToValueAtTime(130.81, t0 + 1.8);
  const bg = actx.createGain();
  bg.gain.setValueAtTime(0.0001, t0);
  bg.gain.exponentialRampToValueAtTime(0.24, t0 + 0.3);
  bg.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.2);
  b.connect(bg); bg.connect(master);
  b.start(t0); b.stop(t0 + 2.3);

  if (noiseBuf) {
    const src = actx.createBufferSource();
    src.buffer = noiseBuf;
    const flt = actx.createBiquadFilter();
    flt.type = 'highpass';
    flt.frequency.value = 3200;
    const ng = actx.createGain();
    ng.gain.setValueAtTime(0.0001, t0);
    ng.gain.exponentialRampToValueAtTime(0.12, t0 + 0.5);
    ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.2);
    src.connect(flt); flt.connect(ng); ng.connect(master);
    src.start(t0); src.stop(t0 + 2.3);
  }
}

/* =========================================================================
   EFFECTS
   ========================================================================= */
const fx = [];
/* Tracers are pooled: building a geometry and a material per shot is what made
   automatic weapons hitch. */
/* Laser beams are pooled: each shot grabs a free additive cylinder pair and
   stretches it between the muzzle and the impact point. */
const tracerPool = [];
function tracerFX(from, to, color) {
  const tint = color || 0x9dffd8;
  let seg = null;
  for (let i = 0; i < tracerPool.length; i++) {
    if (!tracerPool[i].active) { seg = tracerPool[i]; break; }
  }
  if (!seg) {
    if (tracerPool.length >= 40) return;
    const group = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 1, 5),
      new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 1, 6),
      new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    group.add(core, glow);
    group.frustumCulled = false;
    group.visible = false;
    group.active = false;
    group.life = 0;
    group.core = core;
    group.glow = glow;
    fxGroup.add(group);
    tracerPool.push(group);
    seg = group;
  }
  const dir = to.clone().sub(from);
  const len = dir.length();
  if (len < 0.001) return;
  dir.normalize();
  seg.position.copy(from).addScaledVector(dir, len * 0.5);
  seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  seg.scale.set(1, len, 1);
  seg.core.material.color.set(tint);
  seg.glow.material.color.set(tint);
  seg.core.material.opacity = 0.95;
  seg.glow.material.opacity = 0.32;
  seg.visible = true;
  seg.active = true;
  seg.life = 0.085;
}

/* Long guns fire a round that travels. The round is laid along the ray you
   fired, and the hit is only worked out when it arrives: whatever is on that
   line at that moment is what gets hit. If the target walked out of the line
   while the round was in the air, it is a miss — so a travelling shot has to
   be led, not just delayed. `resolve` re-traces the ray at impact time. */
const bullets = [];
function spawnTravelBullet(from, to, speed, onLand, color, resolve) {
  const dist = from.distanceTo(to);
  const settle = () => {
    if (onLand) onLand(resolve ? resolve() : null);
  };
  if (bullets.length > 24 || dist < 1) { settle(); return; }
  const dir = to.clone().sub(from);
  if (dir.lengthSq() < 1e-6) { settle(); return; }
  dir.normalize();
  const bolt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 3.2, 6),
    new THREE.MeshBasicMaterial({ color: color || 0x9dffd8, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  bolt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  bolt.position.copy(from);
  fxGroup.add(bolt);
  bullets.push({ mesh: bolt, dir, half: 1.6, from: from.clone(), to: to.clone(), t: 0, travel: Math.max(0.02, dist / Math.max(1, speed)), onLand: settle });
}

function impactFX(p) {
  if (fx.length > 90) return;
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 6, 4),
    new THREE.MeshBasicMaterial({ color: 0xbfffe0, transparent: true, opacity: 0.9, depthWrite: false })
  );
  m.position.copy(p);
  fxGroup.add(m);
  fx.push({ mesh: m, life: 0.12, max: 0.12 });
}

function updateFX(dt) {
  for (let i = 0; i < tracerPool.length; i++) {
    const t = tracerPool[i];
    if (!t.active) continue;
    t.life -= dt;
    if (t.life <= 0) {
      t.active = false;
      t.visible = false;
    } else {
      const k = clamp(t.life / 0.085, 0, 1);
      if (t.core) t.core.material.opacity = k * 0.95;
      if (t.glow) t.glow.material.opacity = k * 0.32;
    }
  }
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.t += dt;
    const k = clamp(b.t / b.travel, 0, 1);
    b.mesh.position.lerpVectors(b.from, b.to, k).addScaledVector(b.dir, -b.half);
    if (k >= 1) {
      if (b.mesh.parent) b.mesh.parent.remove(b.mesh);
      if (b.mesh.geometry) b.mesh.geometry.dispose();
      if (b.mesh.material) b.mesh.material.dispose();
      bullets.splice(i, 1);
      if (b.onLand) b.onLand();
    }
  }
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i];
    f.life -= dt;
    if (f.life <= 0) {
      if (f.mesh.parent) f.mesh.parent.remove(f.mesh);
      if (f.mesh.geometry) f.mesh.geometry.dispose();
      if (f.mesh.material) f.mesh.material.dispose();
      fx.splice(i, 1);
    } else {
      f.mesh.material.opacity = clamp(f.life / f.max, 0, 1) * 0.9;
      if (f.grow) {
        const t = 1 - f.life / f.max;
        const s = 1 + (f.grow - 1) * t;
        f.mesh.scale.set(s, f.flat ? 1 : s, s);
      }
    }
  }
}

const dmgLayer = document.getElementById('dmgLayer');
const hitmarkEl = document.getElementById('hitmarker');
let hitmarkT = 0;

const dmgAnchors = [];

/* One number per target that stacks up. It is pinned where the hit landed in
   world space, so looking around keeps it on the enemy but the enemy walking
   away leaves it behind. */
function damageNumber(worldPos, amount, opts) {
  opts = opts || {};
  if (!dmgLayer) return;
  const now = state.time;
  let a = null;
  for (let i = 0; i < dmgAnchors.length; i++) {
    const x = dmgAnchors[i];
    if (x.ref === opts.ref && now - x.t < 1.1) { a = x; break; }
  }
  if (!a) {
    const p = worldPos.clone();
    const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
    p.x -= fz * 0.8;
    p.z += fx * 0.8;
    p.y += 0.3;
    const el = document.createElement('div');
    el.className = 'dmg';
    const v0 = p.clone().project(camera);
    if (v0.z <= 1) {
      el.style.left = ((v0.x * 0.5 + 0.5) * window.innerWidth).toFixed(1) + 'px';
      el.style.top = ((-v0.y * 0.5 + 0.5) * window.innerHeight).toFixed(1) + 'px';
    } else {
      el.style.opacity = '0';
    }
    dmgLayer.appendChild(el);
    a = { ref: opts.ref || null, pos: p, amount: 0, t: now, shield: !!opts.shield, head: !!opts.head, el };
    dmgAnchors.push(a);
    while (dmgAnchors.length > 8) removeDmgAnchor(dmgAnchors.shift());
  }
  a.amount += amount;
  a.t = now;
  if (!opts.shield) a.shield = false;
  if (opts.head) a.head = true;
  a.el.className = 'dmg' + (a.shield ? ' shield' : '') + (a.head && !a.shield ? ' head' : '');
  a.el.textContent = Math.round(a.amount);
  a.el.classList.remove('pop');
  void a.el.offsetWidth;
  a.el.classList.add('pop');
}

function removeDmgAnchor(a) {
  if (a && a.el && a.el.parentNode) a.el.parentNode.removeChild(a.el);
}

function clearDamageNumbers() {
  for (let i = 0; i < dmgAnchors.length; i++) removeDmgAnchor(dmgAnchors[i]);
  dmgAnchors.length = 0;
}

function updateDamageNumbers() {
  if (!dmgAnchors.length) return;
  const W = window.innerWidth, H = window.innerHeight;
  for (let i = dmgAnchors.length - 1; i >= 0; i--) {
    const a = dmgAnchors[i];
    const age = state.time - a.t;
    if (age > 1.15) {
      removeDmgAnchor(a);
      dmgAnchors.splice(i, 1);
      continue;
    }
    const v = a.pos.clone().project(camera);
    if (v.z > 1) { a.el.style.opacity = '0'; continue; }
    a.el.style.left = ((v.x * 0.5 + 0.5) * W).toFixed(1) + 'px';
    a.el.style.top = ((-v.y * 0.5 + 0.5) * H).toFixed(1) + 'px';
    const fade = age > 0.8 ? Math.max(0, 1 - (age - 0.8) / 0.35) : 1;
    a.el.style.opacity = fade.toFixed(2);
  }
}

function hitmarker(kill, shield) {
  hitmarkEl.classList.add('show');
  hitmarkEl.classList.toggle('shield', !!shield);
  hitmarkEl.classList.toggle('kill', !!kill && !shield);
  clearTimeout(hitmarkT);
  hitmarkT = setTimeout(() => {
    hitmarkEl.classList.remove('show');
    hitmarkerReset();
  }, 140);
}
function hitmarkerReset() {
  hitmarkEl.classList.remove('shield');
  hitmarkEl.classList.remove('kill');
}

/* =========================================================================
   TAKE-DAMAGE FEEDBACK — sound + direction of the shot
   ========================================================================= */
const dmgDirsEl = document.getElementById('dmgDirs');
const hurtVigEl = document.getElementById('hurtVig');
let lastHurtSfx = -99;
let hurtVigT = 0;

/* Point a marker at wherever the shot came from, relative to the camera. */
function damageDirection(src, shielded) {
  if (!dmgDirsEl || !src) return;
  const dx = src.x - player.pos.x;
  const dz = src.z - player.pos.z;
  if (dx * dx + dz * dz < 0.04) return;

  // direction from the player to the shot, expressed in camera orientation
  // (not camera position) so it maps cleanly onto the screen
  const d = new THREE.Vector3(dx, src.y - (player.pos.y + 1.5), dz);
  d.applyQuaternion(camera.quaternion.clone().invert());
  const behind = d.z > 0;
  let x = behind ? -d.x : d.x;
  let y = behind ? -d.y : d.y;
  if (Math.abs(x) < 1e-4 && Math.abs(y) < 1e-4) y = 1;
  const ang = Math.atan2(x, y) * 180 / Math.PI + (behind ? 180 : 0);

  const el = document.createElement('div');
  el.className = 'dmgDir' + (shielded ? ' shield' : '');
  el.style.setProperty('--ang', ang.toFixed(1) + 'deg');
  el.innerHTML = '<svg viewBox="0 0 300 300"><path d="M 90 46.1 A 120 120 0 0 1 210 46.1"/></svg>';
  dmgDirsEl.appendChild(el);
  while (dmgDirsEl.childElementCount > 4) dmgDirsEl.firstElementChild.remove();
  setTimeout(() => { if (el.parentNode) el.remove(); }, 1000);
}

function flashHurt(shieldOnly) {
  if (!hurtVigEl) return;
  hurtVigEl.classList.toggle('shield', !!shieldOnly);
  hurtVigEl.classList.add('on');
  clearTimeout(hurtVigT);
  hurtVigT = setTimeout(() => hurtVigEl.classList.remove('on'), 130);
}

function hurtFeedback(shieldPart, healthPart, fromPos) {
  const tookHealth = healthPart > 0.5;
  const tookShield = shieldPart > 0.5;

  if (state.time - lastHurtSfx > 0.045) {
    lastHurtSfx = state.time;
    if (tookShield) sfx('shieldHit');
    else if (tookHealth) sfx('hurt');
    else sfx('hit');
  }

  flashHurt(!tookHealth && tookShield);
  if (fromPos) damageDirection(fromPos, !tookHealth && tookShield);
}

const feedEl = document.getElementById('feed');
function addFeed(killer, victim, mine) {
  const row = document.createElement('div');
  row.className = 'feedRow' + (mine ? ' you' : '');
  row.innerHTML = '<b>' + killer + '</b> eliminated ' + victim;
  feedEl.appendChild(row);
  while (feedEl.childElementCount > 5) feedEl.firstElementChild.remove();
  setTimeout(() => { if (row.parentNode) row.remove(); }, 7000);
}

const toastsEl = document.getElementById('toasts');
function toast(text, cls) {
  const el = document.createElement('div');
  el.className = 'toast' + (cls ? ' ' + cls : '');
  el.textContent = text;
  toastsEl.appendChild(el);
  while (toastsEl.childElementCount > 3) toastsEl.firstElementChild.remove();
  setTimeout(() => { if (el.parentNode) el.remove(); }, 1900);
}

/* Big event cards: elimination, knock, team wipe, storm, respawn. */
const ANN_ICONS = {
  skull: SKULL_SVG,
  knock: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M24 8v13M13 15l6 8M35 15l-6 8"/><circle cx="24" cy="34" r="8"/></svg>',
  storm: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M8 18c6-6 12 6 18 0s10-4 14 0"/><path d="M8 30c6-6 12 6 18 0s10-4 14 0"/></svg>',
  up: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M24 38V12M14 22l10-10 10 10"/></svg>',
  hit: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><circle cx="24" cy="24" r="9"/><path d="M24 6v7M24 35v7M6 24h7M35 24h7"/></svg>',
};

function announce(opts) {
  if (!toastsEl) return;
  const impact = opts.kind === 'kill' || opts.kind === 'knock';
  const el = document.createElement('div');
  el.className = 'ann ' + (opts.kind || '') + (impact ? ' impact' : '');
  el.innerHTML =
    (opts.icon ? '<div class="annIcon">' + opts.icon + '</div>' : '') +
    '<div class="annBody">' +
    '<div class="annKicker">' + (opts.kicker || '') + '</div>' +
    '<div class="annTitle">' + (opts.title || '') + '</div>' +
    (opts.sub ? '<div class="annSub">' + opts.sub + '</div>' : '') +
    '</div><div class="annBar"></div>';
  if (impact) {
    const burst = document.createElement('div');
    burst.className = 'annBurst';
    el.appendChild(burst);
  }
  toastsEl.appendChild(el);
  while (toastsEl.childElementCount > 2) toastsEl.firstElementChild.remove();
  const dur = opts.dur || 2600;
  const bar = el.querySelector('.annBar');
  if (bar) bar.style.animationDuration = dur + 'ms';
  setTimeout(() => el.classList.add('out'), dur);
  setTimeout(() => { if (el.parentNode) el.remove(); }, dur + 430);
}

/* The knock / elimination banner: one card, gold for a knock, red with a
   skull for a kill. It punches in, sweeps a highlight across, shakes once and
   lifts away. */
const resultCardEl = document.getElementById('resultCard');
const rcTitleEl = document.getElementById('rcTitle');
const rcNameEl = document.getElementById('rcName');
const rcIconEl = document.getElementById('rcIcon');
let rcInTimer = 0;
let rcOutTimer = 0;

function showResultCard(kind, name) {
  if (!resultCardEl) return;
  const kill = kind === 'kill';
  clearTimeout(rcInTimer);
  clearTimeout(rcOutTimer);
  resultCardEl.classList.remove('on', 'out', 'hide', 'kill', 'knock');
  void resultCardEl.offsetWidth;
  resultCardEl.classList.add(kill ? 'kill' : 'knock');
  if (rcTitleEl) rcTitleEl.textContent = kill ? 'ELIMINATED!' : 'KNOCKED!';
  if (rcNameEl) rcNameEl.textContent = name || '';
  if (rcIconEl) rcIconEl.innerHTML = kill ? SKULL_SVG : ANN_ICONS.knock;
  resultCardEl.classList.add('on');
  rcInTimer = setTimeout(() => {
    resultCardEl.classList.remove('on');
    resultCardEl.classList.add('out');
    rcOutTimer = setTimeout(() => {
      resultCardEl.classList.remove('out');
      resultCardEl.classList.add('hide');
    }, 380);
  }, 2100);
}

/* hard-hit feedback for a kill or knock */
function killPulse() {
  shake(0.2);
  const f = document.getElementById('killFlash');
  if (!f) return;
  f.classList.remove('on');
  void f.offsetWidth;
  f.classList.add('on');
}

/* =========================================================================
   PLAYER / DROP UPDATE
   ========================================================================= */
function updateDrop(dt) {
  const p = player.pos;
  const fx2 = Math.sin(player.yaw), fz2 = Math.cos(player.yaw);
  const rx = -Math.cos(player.yaw), rz = Math.sin(player.yaw);
  let mx = fx2 * input.fwd + rx * input.right;
  let mz = fz2 * input.fwd + rz * input.right;
  const len = Math.hypot(mx, mz);
  if (len > 1) { mx /= len; mz /= len; }

  const glide = p.y < 58;
  const hSpeed = glide ? 17 : 32;
  const k = 1 - Math.exp(-2.6 * dt);
  player.vel.x = lerp(player.vel.x, mx * hSpeed, k);
  player.vel.z = lerp(player.vel.z, mz * hSpeed, k);
  player.vel.y = glide ? -14 : Math.max(-58, player.vel.y - 42 * (gravityNow() / GRAVITY) * dt);

  p.x += player.vel.x * dt;
  p.z += player.vel.z * dt;
  p.y += player.vel.y * dt;

  const r = Math.hypot(p.x, p.z);
  if (r > 305) { p.x *= 305 / r; p.z *= 305 / r; }

  // water breaks the fall: you splash and swim, you do not stand on the floor
  if (p.y <= WATER_Y - 0.45 && waterDepthAt(p.x, p.z) > 1.2) {
    p.y = WATER_Y - 0.35;
    player.vel.set(0, 0, 0);
    player.dropping = false;
    player.onGround = false;
    player.swimming = true;
    toast('SPLASH', 'sub');
    sfx('land');
    return;
  }

  const g = groundHeightAt(p.x, p.z, p.y, Math.max(STEP_UP, -player.vel.y * dt + 0.05));
  if (p.y <= g) {
    p.y = g;
    player.vel.set(0, 0, 0);
    player.dropping = false;
    player.onGround = true;
    toast('LANDED', 'sub');
    sfx('land');
    // one long gun waiting near the landing spot, once per match
    if (!state.landGunSeeded && !isGunGame()) {
      state.landGunSeeded = true;
      seedLongGunNear(p);
    }
  }

  if (player.rig) {
    player.rig.group.position.copy(p);
    rigYaw = player.yaw;
    player.rig.group.rotation.y = rigYaw;
    player.rig.legL.rotation.x = 0.5;
    player.rig.legR.rotation.x = 0.5;
    player.rig.armGun.rotation.x = -1.9;
    player.rig.elbowGun.rotation.x = -0.2;
    player.rig.armOff.rotation.x = -1.9;
    player.rig.elbowOff.rotation.x = -0.2;
  }
}

function updatePlayer(dt) {
  if (!player.alive) return;

  if (input.lookDX || input.lookDY) {
    player.yaw -= input.lookDX * LOOK_SENS;
    player.pitch = clamp(player.pitch - input.lookDY * LOOK_SENS, -1.15, 0.95);
    input.lookDX = 0;
    input.lookDY = 0;
  }

  if (player.inBus) return;                // the bus carries the player until they jump
  if (player.driving) return;   // updateVehicles moves the car, and the player with it

  if (player.dropping) { updateDrop(dt); return; }

  if (player.knocked) { updateCrawl(dt); return; }

  // utilities are passives, so they tick before anything else this frame
  if (hasBoon('med_tide') && player.swimming && player.hp < player.maxHp) {
    player.hp = Math.min(player.maxHp, player.hp + 2 * dt);
  }
  if (hasBoon('regen') && player.shield < player.maxShield && state.time >= (player.lastDamage || 0) + 4) {
    player.shield = Math.min(player.maxShield, player.shield + 3 * dt);
  }
  if (hasBoon('synth')) {
    player.synthAcc = (player.synthAcc || 0) + dt;
    if (player.synthAcc >= 1) {
      const gain = Math.floor(player.synthAcc) * 2;
      player.synthAcc -= Math.floor(player.synthAcc);
      for (const k in player.ammo) player.ammo[k] = Math.min(300, player.ammo[k] + gain);
    }
  }

  if (player.channel) {
    const c = player.channel;
    const away = c.van ? Math.hypot(player.pos.x - c.van.x, player.pos.z - c.van.z) : 0;
    if (input.fwd || input.right || input.jump || away > 4.5) {
      player.channel = null;
      toast('REBOOT CANCELLED', 'sub');
    } else if (state.time >= c.end) {
      finishChannel();
    }
  }

  player.pocketCd = Math.max(0, (player.pocketCd || 0) - dt);

  // Emitter heat is per weapon: only the held gun cools, every other one keeps
  // the charge it was put away with.
  const heldIt = currentItem();
  const heldW = (heldIt && heldIt.kind === 'weapon') ? WEAPONS[heldIt.type] : null;
  if (!heldW || weaponUsesAmmo(heldIt)) {
    player.heat = 0;
    player.overheated = false;
  } else {
    player.heat = itemHeat(heldIt);
    player.overheated = !!heldIt.overheated;
    const venting = !!(player.ventEnd && state.time < player.ventEnd);
    const idleDelay = heatDelayFor(heldW);
    const heatIdle = state.time - (player.lastShotAt || -99) > idleDelay;
    player.heat = clamp(player.heat - (venting ? 0.95 : heatIdle ? 0.30 : 0.04) * dt, 0, 1);
    if (player.overheated && player.heat <= 0.25) player.overheated = false;
    heldIt.heat = player.heat;
    heldIt.overheated = player.overheated;
  }

  if (player.reloading && state.time >= player.reloadEnd) finishReload();
  if (player.using && state.time >= player.useEnd) finishUse();

  const fx2 = Math.sin(player.yaw), fz2 = Math.cos(player.yaw);
  const rx = -Math.cos(player.yaw), rz = Math.sin(player.yaw);
  let mx = fx2 * input.fwd + rx * input.right;
  let mz = fz2 * input.fwd + rz * input.right;
  const len = Math.hypot(mx, mz);
  if (len > 1) { mx /= len; mz /= len; }

  let speed = 6.3;
  const autoSprint = !!(profile.settings && profile.settings.autoSprint);
  if ((input.sprint || autoSprint) && !aimDown && input.fwd > 0) speed = 8.8;
  if (aimDown) speed = 3.6;
  if (player.using) speed = 2.2;
  // Feeling Unstoppable: the whole lobby moves faster.
  if (anomalyUnstoppable()) speed *= 1.25;
  if (adminOn('speed')) speed *= 2.4;
  if (hasBoon('boots')) speed *= 1.12;
  // in water you swim: slow, low, and no sprint
  player.swimming = player.pos.y < WATER_Y + 0.15 && waterDepthAt(player.pos.x, player.pos.z) > 1.15;
  if (player.swimming) speed = 5.2;

  const moving = (mx !== 0 || mz !== 0);
  const accel = player.onGround ? (moving ? 22 : 17) : 6.5;
  const k = 1 - Math.exp(-accel * dt);
  if (player.grappleTo && state.time < (player.grappleUntil || 0) && player.alive && !player.knocked) {
    // fly to the hook: steer the velocity straight at the anchor every frame
    const tx = player.grappleTo.x, ty = player.grappleTo.y + 1.0, tz = player.grappleTo.z;
    const dx = tx - player.pos.x;
    const dy = ty - (player.pos.y + 1.0);
    const dz = tz - player.pos.z;
    const dist3 = Math.hypot(dx, dy, dz);
    if (dist3 < 2.0) {
      player.grappleTo = null;
      player.grappleUntil = 0;
      player.vel.x *= 0.35;
      player.vel.z *= 0.35;
    } else {
      const sp = Math.min(46, 16 + dist3 * 2.0);
      player.vel.x = (dx / dist3) * sp;
      player.vel.y = (dy / dist3) * sp;
      player.vel.z = (dz / dist3) * sp;
      player.onGround = false;
    }
  } else {
    // no grapple: always let normal movement damping act, so blast momentum
    // can never leave us sliding across the island
    player.grappleTo = null;
    player.grappleUntil = 0;
    player.vel.x += (mx * speed - player.vel.x) * k;
    player.vel.z += (mz * speed - player.vel.z) * k;
  }

  player.pos.x += player.vel.x * dt;
  player.pos.z += player.vel.z * dt;
  resolveCollisions(player.pos, player.pos.y, PLAYER_R, 1.7);

  player.coyote = player.onGround ? 0.12 : Math.max(0, (player.coyote || 0) - dt);
  if (input.jump && player.coyote > 0 && !player.swimming) {
    player.vel.y = 9.0;
    player.coyote = 0;
    player.onGround = false;
    input.jump = false;
  }
  player.vel.y -= gravityNow() * dt;
  player.vel.y = Math.max(player.vel.y, -32);
  player.pos.y += player.vel.y * dt;

  const g = groundHeightAt(player.pos.x, player.pos.z, player.pos.y, Math.max(STEP_UP, -player.vel.y * dt + 0.05));
  if (player.pos.y <= g + 0.02) {
    if (!player.onGround && player.vel.y < -7) {
      camRig.landDip = clamp(-player.vel.y * 0.035, 0, 0.6);
    }
    // fall damage: anything past a jump's own landing speed is a bill, and a
    // long one is most of a health bar
    if (!player.onGround && player.vel.y < -14) {
      const fall = Math.min(80, (-player.vel.y - 14) * 3.4);
      if (fall > 1) {
        camRig.landDip = clamp(-player.vel.y * 0.05, 0, 0.8);
        shake(clamp(-player.vel.y / 90, 0.08, 0.4));
        sfx('hurt');
        hurtPlayer(fall, 'The Fall', false, player.pos.clone());
      }
    }
    player.pos.y = g;
    player.vel.y = 0;
    player.onGround = true;
  } else {
    player.onGround = false;
  }

  // deep water floats you at the surface instead of the sea floor
  const swimDepth = waterDepthAt(player.pos.x, player.pos.z);
  player.swimming = swimDepth > 1.15 && player.pos.y < WATER_Y + 0.1;
  if (player.swimming) {
    const surf = WATER_Y - 0.35;
    if (player.pos.y < surf) {
      player.pos.y = Math.min(surf, player.pos.y + Math.max(1.8, -player.vel.y) * dt * 1.5);
      player.vel.y = 0;
    }
    player.onGround = false;
  }

  // Soft world edge: the shoreline is walkable, only the deep ocean stops you.
  const r = Math.hypot(player.pos.x, player.pos.z);
  if (r > WORLD_EDGE) {
    const k = WORLD_EDGE / r;
    player.pos.x *= k;
    player.pos.z *= k;
  }

  if (player.rig) {
    if (player.alive) player.rig.group.visible = scopeAmount < 0.5;
    player.rig.group.position.copy(player.pos);
    player.rig.group.rotation.x = 0;
    rigYaw = angLerp(rigYaw, player.yaw, 1 - Math.exp(-17 * dt));
    player.rig.group.rotation.y = rigYaw;
    animateRig(player.rig, Math.hypot(player.vel.x, player.vel.z), state.time);
    const held = currentItem();
    setRigWeapon(player.rig, player.using ? 'heal' : (held ? (held.kind === 'weapon' ? held.type : held.kind) : null));
  }
}

/* =========================================================================
   CAMERA
   ========================================================================= */
/* Downed crawl + reboot channel */
function updateCrawl(dt) {
  const fx2 = Math.sin(player.yaw), fz2 = Math.cos(player.yaw);
  const rx = -Math.cos(player.yaw), rz = Math.sin(player.yaw);
  let mx = fx2 * input.fwd + rx * input.right;
  let mz = fz2 * input.fwd + rz * input.right;
  const len = Math.hypot(mx, mz);
  if (len > 1) { mx /= len; mz /= len; }
  const k = 1 - Math.exp(-10 * dt);
  player.vel.x += (mx * 1.7 - player.vel.x) * k;
  player.vel.z += (mz * 1.7 - player.vel.z) * k;
  player.pos.x += player.vel.x * dt;
  player.pos.z += player.vel.z * dt;
  resolveCollisions(player.pos, player.pos.y, PLAYER_R, 1.7);
  player.vel.y -= gravityNow() * dt;
  player.pos.y += player.vel.y * dt;
  const g = groundHeightAt(player.pos.x, player.pos.z, player.pos.y);
  if (player.pos.y <= g) { player.pos.y = g; player.vel.y = 0; }
  if (player.rig) {
    player.rig.group.position.copy(player.pos);
    player.rig.group.rotation.y = player.yaw;
    player.rig.group.rotation.x = 1.25;
  }
}

function finishChannel() {
  const c = player.channel;
  player.channel = null;
  if (!c) return;
  if (c.type === 'reboot') rebootMate();
  if (c.type === 'extract') extractSprite();
}

function startChannel(type, van) {
  if (player.channel) return;
  const dur = type === 'extract' ? EXTRACT_TIME : REBOOT_TIME;
  player.channel = { type, van: van || null, start: state.time, end: state.time + dur };
  sfx('reload');
  toast(type === 'extract' ? 'EXTRACTING SPRITE…' : 'REBOOTING MATE…', 'sub');
}

/* Banking a Sprite is what makes it permanent. Winning with one counts too. */
function extractSprite() {
  if (!player.spriteId) return;
  player.spriteExtracted = true;
  const id = player.spriteId;
  const isNew = !ownsSprite(id);
  profile.sprites = profile.sprites || {};
  if (isNew) profile.sprites[id] = { xp: 0 };
  spriteGainXP(id, isNew ? 120 : 80);
  saveProfile();
  renderBoonList();
  sfx('unlock');
  toast('SPRITE EXTRACTED · ' + SPRITES[id].name.toUpperCase(), 'sub');
}

function interactWithSite(site) {
  if (!site || !player.spriteId || player.spriteExtracted) return;
  startChannel('extract', site);
}

/* =========================================================================
   CAMERA — over-the-shoulder rig that pins the character to one screen spot
   ========================================================================= */
let camFov = 76;
let scopeAmount = 0;
const camRig = {
  pos: new THREE.Vector3(),
  ready: false,
  bobT: 0,
  landDip: 0,
  recoil: 0,
  shake: 0,
};

function shake(a) {
  camRig.shake = Math.max(camRig.shake, a);
}

function angLerp(a, b, t) {
  const d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI;
  return a + d * t;
}

function updateCamera(dt) {
  if (player.inBus) { updateBusCamera(dt); return; }
  if (player.driving) { updateVehicleCamera(dt); return; }
  const aspect = camera.aspect || (window.innerWidth / Math.max(1, window.innerHeight));
  const specMate = (!player.alive && player.out && isDuos()) ? mateOf() : null;
  const viewPos = specMate ? specMate.pos : player.pos;
  const viewYaw = specMate ? specMate.yaw : player.yaw;
  const ads = (!specMate && aimDown && !player.using) ? 1 : 0;
  const dropping = specMate ? false : player.dropping;
  const item = currentItem();

  // ---- target view ------------------------------------------------------
  let adsFov = 62;
  if (ads && item && item.kind === 'weapon') {
    const wd = WEAPONS[item.type];
    if (wd.scopedFov) adsFov = wd.scopedFov;
  }
  let fov = lerp(76, adsFov, ads);
  if (dropping) fov = 84;

  const speed2d = specMate ? 0 : Math.hypot(player.vel.x, player.vel.z);
  fov += clamp((speed2d - 6.5) / 2.5, 0, 1) * 3;

  const pitch = clamp((specMate ? 0.04 : player.pitch) + camRig.recoil, -1.3, 1.1);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const yaw = viewYaw;

  const fwd = new THREE.Vector3(Math.sin(yaw) * cp, sp, Math.cos(yaw) * cp);
  const right = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
  const up = new THREE.Vector3().crossVectors(right, fwd);

  // ---- scope blend -------------------------------------------------------
  const scopedNow = !!(!dropping && ads && item && item.kind === 'weapon' && WEAPONS[item.type].scoped);
  scopeAmount = lerp(scopeAmount, scopedNow ? 1 : 0, 1 - Math.exp(-14 * dt));
  if (scopeLabelEl && scopedNow) {
    const wNow = WEAPONS[item.type];
    scopeLabelEl.textContent = wNow.scope === 'reddot'
      ? 'RED DOT · ' + (wNow.zoom || '2X')
      : wNow.scope === 'marksman'
        ? (wNow.zoom || '4X') + ' MARKSMAN'
        : (wNow.zoom || '8X') + ' SCOPE';
  }

  // ---- rig shape: character pinned to a fixed fraction of the screen ----
  let dist = dropping ? 6.4 : lerp(4.3, 2.4, ads);
  const tanV = Math.tan((fov * 0.5) * Math.PI / 180);
  const ndcX = Math.abs((dropping ? 0.5 : 0.37) * 2 - 1);
  const ndcY = Math.abs(1 - (dropping ? 0.6 : 0.635) * 2);
  let shoulder = dist * ndcX * tanV * aspect;
  let upOff = dist * ndcY * tanV;
  if (scopeAmount > 0.01) {
    dist = lerp(dist, 0.85, scopeAmount);
    shoulder = lerp(shoulder, 0.2, scopeAmount);
    upOff = lerp(upOff, 0.12, scopeAmount);
  }

  const head = new THREE.Vector3(viewPos.x, viewPos.y + 1.5, viewPos.z);
  const wanted = head.clone()
    .addScaledVector(fwd, -dist)
    .addScaledVector(right, shoulder)
    .addScaledVector(up, upOff);

  // ---- pull the camera in against geometry ------------------------------
  const toCam = wanted.clone().sub(head);
  const wantLen = toCam.length();
  const dirCam = toCam.clone().normalize();
  let maxLen = wantLen;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.dead) continue;
    const t = rayBox(head, dirCam, c);
    if (t > 0.3 && t < maxLen) maxLen = t;
  }
  maxLen = Math.max(1.0, maxLen - 0.35);
  const target = head.clone().addScaledVector(dirCam, Math.min(wantLen, maxLen));

  const floorY = Math.max(terrainHeight(target.x, target.z), TERRAIN_FLOOR) + 0.7;
  if (target.y < floorY) target.y = floorY;

  // ---- smooth follow (supple, still never clips through walls) ----------
  if (!camRig.ready) {
    camRig.pos.copy(target);
    camRig.ready = true;
  } else {
    camRig.pos.lerp(target, 1 - Math.exp(-16 * dt));
  }

  const fromHead = camRig.pos.clone().sub(head);
  if (fromHead.length() > maxLen) {
    camRig.pos.copy(head.clone().addScaledVector(fromHead.normalize(), maxLen));
  }
  const camFloor = Math.max(terrainHeight(camRig.pos.x, camRig.pos.z), TERRAIN_FLOOR) + 0.6;
  if (camRig.pos.y < camFloor) camRig.pos.y = camFloor;

  // ---- head bob / breathing / landing dip -------------------------------
  const bobAmt = (player.onGround && !dropping) ? clamp(speed2d / 8.8, 0, 1) : 0;
  camRig.bobT += dt * (6.5 + speed2d * 1.2);
  const bobY = (Math.sin(camRig.bobT * 2) * 0.03 + Math.sin(camRig.bobT) * 0.008) * bobAmt;
  const bobX = Math.sin(camRig.bobT) * 0.045 * bobAmt;
  const breathe = Math.sin(state.time * 1.6) * 0.006;

  camRig.landDip = Math.max(0, camRig.landDip - dt * 2.4);
  const dip = camRig.landDip * camRig.landDip * 1.1;

  camera.position.copy(camRig.pos)
    .addScaledVector(up, bobY + breathe - dip)
    .addScaledVector(right, bobX);

  if (camRig.shake > 0.001) {
    camera.position.x += rand(-1, 1) * camRig.shake;
    camera.position.y += rand(-1, 1) * camRig.shake;
    camera.position.z += rand(-1, 1) * camRig.shake;
    camRig.shake *= Math.exp(-7 * dt);
  }

  // ---- orientation: exactly the aim direction, no roll ------------------
  const basis = new THREE.Matrix4().makeBasis(right, up, fwd.clone().negate());
  camera.quaternion.setFromRotationMatrix(basis);

  // ---- fov --------------------------------------------------------------
  camFov = lerp(camFov, fov, 1 - Math.exp(-9 * dt));
  if (Math.abs(camera.fov - camFov) > 0.01) {
    camera.fov = camFov;
    camera.updateProjectionMatrix();
  }

  // ---- recoil recovery --------------------------------------------------
  camRig.recoil *= Math.exp(-8 * dt);
  if (Math.abs(camRig.recoil) < 0.0003) camRig.recoil = 0;
}

/* ---------------- crosshair bloom / scope overlay ---------------- */
const crosshairEl = document.getElementById('crosshair');
const scopeEl = document.getElementById('scope');
const scopeLabelEl = document.getElementById('scopeLabel');
let crosshairGap = 8;

function updateCrosshair(dt) {
  if (!crosshairEl) return;

  if (scopeEl) {
    const held = currentItem();
    const sc = (held && held.kind === 'weapon' && WEAPONS[held.type].scope) || '';
    if (sc) scopeEl.dataset.scope = sc;
    scopeEl.style.opacity = String(clamp(scopeAmount, 0, 1).toFixed(2));
    scopeEl.classList.toggle('hide', scopeAmount < 0.03);
  }
  crosshairEl.style.opacity = (player.alive && scopeAmount < 0.5) ? '0.95' : '0';

  const it = currentItem();
  let gapPx = 6;
  if (it && it.kind === 'weapon') {
    const w = WEAPONS[it.type];
    player.bloom = Math.max(0, (player.bloom || 0) - w.spread * 3.4 * dt);
    const spr = currentSpread(w);
    const fovRad = (camera.fov || 76) * Math.PI / 180;
    gapPx = (spr / Math.tan(fovRad / 2)) * (window.innerHeight / 2);
  } else {
    player.bloom = 0;
  }
  const targetGap = clamp(gapPx, 1.5, 74);
  const rate = targetGap > crosshairGap ? 46 : 14;
  crosshairGap = lerp(crosshairGap, targetGap, 1 - Math.exp(-rate * dt));
  const g = clamp(crosshairGap, 1.5, 46);
  crosshairEl.style.setProperty('--gap', g.toFixed(1) + 'px');
  crosshairEl.style.setProperty('--dot', (g > 15 ? 0 : 1).toFixed(2));
  crosshairEl.classList.toggle('ads', !!aimDown);

  const held = currentItem();
  const shotgun = !!(held && held.kind === 'weapon' && WEAPONS[held.type].pellets > 1);
  crosshairEl.classList.toggle('shotgun', shotgun);
  if (shotgun) crosshairEl.style.setProperty('--pel', (g * 1.05 + 6).toFixed(1) + 'px');

  let grapIn = false;
  const grappling = !!(held && held.kind === 'grappler');
  if (grappling) {
    const o = camera.position.clone();
    const d = new THREE.Vector3();
    camera.getWorldDirection(d);
    const gh = hitTest(o, d, GRAPPLER_RANGE, null, player.team);
    grapIn = gh.kind !== 'none';
  }
  crosshairEl.classList.toggle('grapIn', grapIn);
  crosshairEl.classList.toggle('grapOut', grappling && !grapIn);
}

/* =========================================================================
   HUD
   ========================================================================= */
const elHotbar = document.getElementById('hotbar');
const elShieldFill = document.getElementById('shieldFill');
const elOverFill = document.getElementById('overFill');
const elHpFill = document.getElementById('hpFill');
const elShieldNum = document.getElementById('shieldNum');
const elHpNum = document.getElementById('hpNum');
const hpBarEl = document.querySelector('.bar.health');
const shieldBarEl = document.querySelector('.bar.shield');
const pocketSlotEl = document.getElementById('pocketSlot');
const pocketFillEl = document.getElementById('pocketFill');
const pocketCdEl = document.getElementById('pocketCd');
const pocketIconEl = document.getElementById('pocketIcon');
const elMatWood = document.getElementById('matWood');
const matWoodBigEl = document.getElementById('matWoodBig');
const elMatGold = document.getElementById('matGold');
const elMatGoldBig = document.getElementById('matGoldBig');

function updateHudGold() {
  const g = player.gold || 0;
  if (elMatGold) elMatGold.textContent = g;
  if (elMatGoldBig) elMatGoldBig.textContent = g;
  if (vendOpen) {
    const vg = document.getElementById('vendGold');
    if (vg) vg.textContent = g + ' G';
  }
}
const questCountEl = document.getElementById('questCount');
const questTextEl = document.getElementById('questText');
const ammoBoxEl = document.getElementById('ammoBox');
const ammoMagEl = document.getElementById('ammoMag');
const ammoResEl = document.getElementById('ammoRes');
const weaponNameEl = document.getElementById('weaponName');
const ammoGaugeEl = document.getElementById('ammoGauge');
const ammoArcFillEl = document.getElementById('ammoArcFill');
const aliveEl = document.getElementById('aliveCount');
const elimEl = document.getElementById('elimCount');
const compassStripEl = document.getElementById('cStrip');
const mapNameEl = document.getElementById('mapName');
const stormLabelEl = document.getElementById('stormLabel');
const stormBarEl = document.getElementById('stormBarFill');
const stormTimeEl = document.getElementById('stormTime');
const promptEl = document.getElementById('prompt');
const useBarEl = document.getElementById('useBar');
const useBarFill = useBarEl.querySelector('i');
const buildHudEl = document.getElementById('buildHud');
const tourneyHudEl = document.getElementById('tourneyHud');
const thPtsEl = document.getElementById('thPts');
const thGameEl = document.getElementById('thGame');
const thLabelEl = document.getElementById('thLabel');
const thUnitEl = document.getElementById('thUnit');
const stormWarnEl = document.getElementById('stormWarn');
const stormDpsEl = document.getElementById('stormDps');
const stormTagEl = document.getElementById('stormTag');
const teamPanelEl = document.getElementById('teamPanel');
const spectateEl = document.getElementById('spectate');
const specNameEl = document.getElementById('specName');
const specHintEl = document.getElementById('specHint');
const mateTimerEl = document.getElementById('mateTimer');
const mateSecsEl = document.getElementById('mateSeconds');
const mateFillEl = document.getElementById('mateFill');
let teamPanelKey = '';

let lastHotbarSlot = -1;

function buildHotbarDOM() {  elHotbar.innerHTML = '';
  for (let i = 0; i < 5; i++) {
    const d = document.createElement('div');
    d.className = 'slot empty';
    d.innerHTML =
      '<span class="key">' + (i + 1) + '</span>' +
      '<span class="ic" style="display:flex"></span>' +
      '<span class="cnt"></span>' +
      '<span class="rar"></span>';
    elHotbar.appendChild(d);
  }
}
buildHotbarDOM();

function refreshHotbar() {
  for (let i = 0; i < 5; i++) {
    const el = elHotbar.children[i];
    if (!el) continue;
    const it = player.inv[i];
    const ic = el.querySelector('.ic');
    const cnt = el.querySelector('.cnt');
    const rar = el.querySelector('.rar');
    if (!it) {
      el.classList.add('empty');
      ic.innerHTML = '';
      cnt.textContent = '';
      rar.style.background = 'transparent';
    } else {
      el.classList.remove('empty');
      ic.innerHTML = itemIconHTML(it);
      ic.style.color = itemColor(it);
      rar.style.background = itemColor(it);
      if (it.kind === 'weapon') cnt.textContent = weaponUsesAmmo(it) ? String(it.mag || 0) : '∞';
      else if (it.count !== undefined) cnt.textContent = 'x' + it.count;
      else cnt.textContent = '';
    }
    el.classList.toggle('active', i === player.slot);
    if (i === player.slot && lastHotbarSlot !== i) {
      lastHotbarSlot = i;
      el.classList.remove('pop');
      void el.offsetWidth;
      el.classList.add('pop');
      if (ammoBoxEl) {
        ammoBoxEl.classList.remove('bump');
        void ammoBoxEl.offsetWidth;
        ammoBoxEl.classList.add('bump');
      }
    }
  }

  const it = currentItem();
  if (it && it.kind === 'weapon') {
    const w = WEAPONS[it.type];
    if (weaponUsesAmmo(it)) {
      ammoMagEl.textContent = String(it.mag || 0);
      ammoResEl.textContent = player.reloading ? ' | RELOADING' : ' / ' + ((player.ammo[w.ammo] || 0));
    } else {
      ammoMagEl.textContent = player.reloading ? '—' : '∞';
      ammoResEl.textContent = player.overheated ? ' | OVERHEATED' : ' | HEAT ' + Math.round(clamp(player.heat || 0, 0, 1) * 100) + '%';
    }
    weaponNameEl.textContent = RARITY[it.rarity].name + ' ' + w.name;
    weaponNameEl.style.color = RARITY[it.rarity].color;
  } else if (it && (it.kind === 'heal' || it.kind === 'grenade')) {
    ammoMagEl.textContent = 'x' + it.count;
    ammoResEl.textContent = '';
    weaponNameEl.textContent = itemLabel(it);
    weaponNameEl.style.color = '';
  } else {
    ammoMagEl.textContent = '—';
    ammoResEl.textContent = '';
    weaponNameEl.textContent = 'EMPTY';
    weaponNameEl.style.color = '';
  }
  updateAmmoDial();
}

/* Per-shot ammo refresh: only the numbers that change, because a 750 rpm
   weapon calls this twelve times a second and the full bar is DOM work. */
function updateAmmoReadout() {
  const it = currentItem();
  if (it && it.kind === 'weapon' && weaponUsesAmmo(it)) {
    if (ammoMagEl) ammoMagEl.textContent = String(it.mag || 0);
    if (ammoResEl) ammoResEl.textContent = player.reloading
      ? ' | RELOADING'
      : ' / ' + ((player.ammo[WEAPONS[it.type].ammo] || 0));
  } else if (it && it.kind === 'weapon') {
    if (ammoMagEl) ammoMagEl.textContent = player.reloading ? '—' : '∞';
    if (ammoResEl) ammoResEl.textContent = player.overheated ? ' | OVERHEATED' : ' | HEAT ' + Math.round(clamp(player.heat || 0, 0, 1) * 100) + '%';
  } else if (it && (it.kind === 'heal' || it.kind === 'grenade')) {
    if (ammoMagEl) ammoMagEl.textContent = 'x' + it.count;
    if (ammoResEl) ammoResEl.textContent = '';
  } else {
    if (ammoMagEl) ammoMagEl.textContent = '—';
    if (ammoResEl) ammoResEl.textContent = '';
  }
  const el = elHotbar ? elHotbar.children[player.slot] : null;
  if (el) {
    const cnt = el.querySelector('.cnt');
    if (cnt) cnt.textContent = (it && it.kind === 'weapon')
      ? (weaponUsesAmmo(it) ? String(it.mag || 0) : '∞')
      : '';
  }
}

/* Coolant dial around the crosshair: full when the emitter is cold, gold as it
   heats, coral when it is close to a lockout, dimmed while venting. */
function updateAmmoDial() {
  if (!ammoGaugeEl || !ammoArcFillEl) return;
  const it = currentItem();
  let show = false;
  let pct = 0;
  if (it && it.kind === 'weapon') {
    show = true;
    if (weaponUsesAmmo(it)) {
      const def = WEAPONS[it.type];
      pct = clamp((it.mag || 0) / Math.max(1, def.mag), 0, 1);
    } else {
      pct = clamp(1 - (player.heat || 0), 0, 1);
    }
  } else if (it && (it.kind === 'heal' || it.kind === 'grenade')) {
    show = true;
    pct = clamp((it.count || 0) / 5, 0, 1);
  }
  ammoGaugeEl.classList.toggle('on', show);
  ammoGaugeEl.classList.toggle('reloading', show && !!player.reloading);
  ammoGaugeEl.classList.toggle('crit', show && pct <= 0.12);
  ammoGaugeEl.classList.toggle('low', show && pct > 0.12 && pct <= 0.3);
  ammoArcFillEl.style.height = (pct * 100).toFixed(1) + '%';
}

/* Teammates: health, shield, knock state and revive progress. */
function renderTeamPanel() {
  if (!teamPanelEl) return;
  const on = state.teamMode && state.phase !== 'menu';
  teamPanelEl.classList.toggle('hide', !on);
  if (!on) return;
  const mates = [];
  for (let i = 0; i < bots.length; i++) if (bots[i].team === player.team) mates.push(bots[i]);
  const key = mates.map((m) => m.name).join('|');
  if (key !== teamPanelKey) {
    teamPanelKey = key;
    teamPanelEl.innerHTML = '<div class="tpHead">TEAM</div><div class="tpRows">' + mates.map((m) =>
      '<div class="tpRow"><div class="tpTop"><span class="tpName">' + m.name.toUpperCase() +
      '</span><span class="tpState"></span></div><div class="tpBars">' +
      '<div class="tpBar tpHealth"><i></i></div><div class="tpBar tpShield"><i></i></div></div></div>'
    ).join('') + '</div>';
  }
  const rows = teamPanelEl.querySelectorAll('.tpRow');
  for (let i = 0; i < mates.length; i++) {
    const m = mates[i];
    const row = rows[i];
    if (!row) continue;
    const down = !m.alive || m.out;
    row.className = 'tpRow' + (m.knocked ? ' knocked' : down ? ' out' : '');
    const hp = row.querySelector('.tpHealth > i');
    const sh = row.querySelector('.tpShield > i');
    if (hp) hp.style.width = clamp(down ? 0 : m.hp, 0, 100) + '%';
    if (sh) sh.style.width = clamp(((m.shield || 0) + (m.overshield || 0)) / 1.5, 0, 100) + '%';
    const st = row.querySelector('.tpState');
    if (!st) continue;
    if (m.knocked) {
      st.textContent = reviverFor(m)
        ? 'REVIVING ' + Math.round(clamp(m.reviveT / REVIVE_TIME, 0, 1) * 100) + '%'
        : 'KNOCKED ' + Math.max(0, Math.ceil(m.bleed)) + 's';
    } else if (down) {
      st.textContent = isDuos() ? 'OUT · REBOOT' : 'ELIMINATED';
    } else {
      st.textContent = Math.ceil(m.hp) + ' HP';
    }
  }
}

/* Teammate nameplates: above their head when visible, pinned to the screen edge
   pointing the right way when they are off screen or behind you. */
const platesEl = document.getElementById('nameplates');
const plateEls = [];
let plateKey = '';

function updateNameplates() {
  if (!platesEl) return;
  const on = state.teamMode && state.phase !== 'menu' && state.phase !== 'staging' && !state.ended;
  platesEl.classList.toggle('hide', !on);
  const mates = on ? bots.filter((b) => b.team === player.team) : [];
  const key = mates.map((m) => m.name).join('|');
  if (key !== plateKey) {
    plateKey = key;
    for (let i = 0; i < plateEls.length; i++) plateEls[i].el.remove();
    plateEls.length = 0;
    for (let i = 0; i < mates.length; i++) {
      const el = document.createElement('div');
      el.className = 'np';
      el.innerHTML = '<span class="npName"></span><span class="npDist"></span>';
      platesEl.appendChild(el);
      plateEls.push({ m: mates[i], el, name: el.querySelector('.npName'), dist: el.querySelector('.npDist') });
    }
  }
  if (!on) return;

  const W = window.innerWidth, H = window.innerHeight;
  const cx = W / 2, cy = H / 2;
  const hx = cx - 56, hy = cy - 44;

  for (let i = 0; i < plateEls.length; i++) {
    const p = plateEls[i], m = p.m;
    const head = new THREE.Vector3(m.pos.x, m.pos.y + 2.12, m.pos.z);
    const v = head.clone().project(camera);
    const vs = head.clone().applyMatrix4(camera.matrixWorldInverse);
    const dist = Math.round(player.pos.distanceTo(m.pos));
    let off = false, px, py;

    if (vs.z < -0.4 && Math.abs(v.x) < 0.92 && Math.abs(v.y) < 0.9) {
      px = (v.x * 0.5 + 0.5) * W;
      py = (-v.y * 0.5 + 0.5) * H;
    } else {
      off = true;
      let dx = vs.x, dy = -vs.y;
      if (vs.z >= -0.4) { dx = -dx; dy = -dy; }
      const len = Math.hypot(dx, dy);
      if (len < 1e-4) { dx = 0; dy = 1; } else { dx /= len; dy /= len; }
      const sx = Math.abs(dx) > 1e-3 ? hx / Math.abs(dx) : 1e6;
      const sy = Math.abs(dy) > 1e-3 ? hy / Math.abs(dy) : 1e6;
      const s = Math.min(sx, sy);
      px = cx + dx * s;
      py = cy + dy * s;
    }

    p.el.style.left = px.toFixed(1) + 'px';
    p.el.style.top = py.toFixed(1) + 'px';
    p.el.className = 'np' + (off ? ' off' : '') +
      (m.knocked ? ' knocked' : (!m.alive || m.out) ? ' out' : '');
    p.name.textContent = m.name.toUpperCase() + (m.knocked ? ' · DOWN' : '');
    p.dist.textContent = (off ? '▸ ' : '') + Math.min(999, dist) + 'm';
  }
}

function fmtTime(sec) {
  sec = Math.max(0, Math.ceil(sec));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m + ':' + (s < 10 ? '0' : '') + s;
}

let interactTarget = null;

/* ---- compass strip + map location ---------------------------------------
   The strip is built once from -180 to 540 degrees, so the copy that belongs
   on screen is always inside it, and per frame it is only translated. */
const COMPASS_PX = 3;                 // pixels per degree
const COMPASS_LABELS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const SECTOR_NAMES = [
  'NEON STRIP', 'CATHODE ROW', 'RELAY NINE', 'VOID GARDEN', 'SPIRE YARD', 'GLASS STEP',
  'HELIX DOCK', 'ION FLATS', 'HALO YARD', 'NULL BASIN', 'PHASE REEF', 'CIRCUIT WALK',
  'TESLA FIELD', 'SHARD BANKS', 'PULSE GATE', 'LUMEN CUT', 'ARC HOLLOW', 'DRIFT STEPS',
  'BEACON RIDGE', 'PRISM CREEK', 'QUARTZ BRAKE', 'SIGNAL DECK', 'ECHO VAULT', 'CORE LINE',
  'ORBIT ROW', 'COIL YARD', 'FAR MAST', 'INK SHORE', 'LAST SIGNAL', 'SOUTH ARRAY',
  'SEVER BAY', 'CARBON RUN', 'FREE PORT', 'TETHER POINT', 'ZERO LINE', 'AFTERMATH',
];

const CLASSIC_SECTOR_NAMES = [
  'PLEASANT PARK', 'SHADY ACRES', 'MAPLE RIDGE', 'OLD TOWN', 'BLUE BARN', 'STONE CROSSING',
  'WILLOW FARM', 'SUNSET HOLLOW', 'CLOVER FIELD', 'GRANITE PASS', 'HARBOR ROW', 'LAKESIDE',
  'CREEK BEND', 'ASPEN WOODS', 'BRICK YARD', 'MILL ROAD', 'FOX HILL', 'SANDY COVE',
  'WINDMILL', "TRADER'S CORNER", 'RED ROOF', 'GREEN BELT', 'COPPER GULCH', 'LONG SHORE',
  'HICKORY DRIVE', 'ORCHARD STEPS', 'BLACKWATER', 'CLIFFSIDE', 'FAIRVIEW', 'BACKYARD',
  'STATION ROAD', 'TANNERY', 'FROST KNOLL', 'HAY BARN', 'NORTH GATE', 'OLD QUARRY',
];

const PIRATE_SECTOR_NAMES = [
  'SALT WAKE', 'GULL POINT', 'BLACK TIDE', 'CANNON BAY', 'RUM ROW', 'ANCHOR DROP',
  'KRAKEN REACH', 'DEAD MAN COVE', 'BONE HARBOR', 'RED SAIL', 'TREASURE PIKE', 'LAGOON FLATS',
  'SUNKEN JEWEL', 'WRECK WARD', 'MAROON RIDGE', 'CUTLASS CUT', 'PALM GROVE', 'TIDE MILL',
  'HALF MOON', 'CORSAIR NECK', 'SMUGGLER RUN', 'BRINE FIELDS', 'GOLD SANDS', 'SPYGLASS HILL',
  'PORT SORROW', 'ROPE WALK', 'BARREL BAR', 'PLANK END', 'DOUBLOON BAY', 'IRON CAPE',
  'LUCKLESS SHORE', 'JUNGLE VEIL', 'STORM ANCHOR', 'TALLOW CREEK', 'DRY DOCK', 'LAST LIGHT',
];

let MIXED_SECTOR_NAMES = null;

function sectorNamesForMode() {
  const t = mapTheme();
  if (t === 'classic') return CLASSIC_SECTOR_NAMES;
  if (t === 'pirate') return PIRATE_SECTOR_NAMES;
  if (t === 'future') return SECTOR_NAMES;
  if (!MIXED_SECTOR_NAMES) {
    MIXED_SECTOR_NAMES = PIRATE_SECTOR_NAMES.map((n, i) => (i % 2 ? CLASSIC_SECTOR_NAMES[i] : n));
  }
  return MIXED_SECTOR_NAMES;
}

function buildCompass() {
  const strip = compassStripEl;
  if (!strip || strip.dataset.built) return;
  strip.dataset.built = '1';
  let html = '';
  for (let d = -180; d <= 540; d += 15) {
    const x = (d + 180) * COMPASS_PX;
    const norm = ((d % 360) + 360) % 360;
    const major = norm % 45 === 0;
    html += '<i class="cTick' + (major ? ' major' : '') + '" style="left:' + x + 'px"></i>';
    if (major) {
      html += '<span class="cLbl' + (norm % 90 === 0 ? ' card' : '') + '" style="left:' + x + 'px">' +
        COMPASS_LABELS[norm / 45] + '</span>';
    }
  }
  strip.innerHTML = html;
}

function updateCompass() {
  if (!compassStripEl) return;
  buildCompass();
  const hdg = ((player.yaw * 180 / Math.PI) % 360 + 360) % 360;
  const win = compassStripEl.parentNode;
  const half = ((win && win.clientWidth) || 272) / 2;
  compassStripEl.style.transform = 'translateX(' + (half - (hdg + 180) * COMPASS_PX) + 'px)';
}

function updateMapName() {
  if (!mapNameEl) return;
  // Inside a town, say so: the name matters more than the sector grid.
  let nm = '';
  for (let i = 0; i < worldPOIs.length; i++) {
    const poi = worldPOIs[i];
    if (Math.hypot(player.pos.x - poi.x, player.pos.z - poi.z) < poi.r) { nm = poi.name; break; }
  }
  if (!nm) {
    const cx = clamp(Math.floor((player.pos.x / WORLD_EDGE + 1) / 2 * 6), 0, 5);
    const cz = clamp(Math.floor((player.pos.z / WORLD_EDGE + 1) / 2 * 6), 0, 5);
    nm = sectorNamesForMode()[cz * 6 + cx] || 'THE COAST';
  }
  if (mapNameEl.dataset.sec !== nm) {
    mapNameEl.dataset.sec = nm;
    mapNameEl.textContent = nm;
  }
}

function updateHUD() {
  updateBlitzWheel();
  updateCompass();
  updateMapName();
  updateAmmoDial();
  const hpPct = clamp(player.hp / player.maxHp, 0, 1) * 100;
  const totalShield = player.shield + (player.overshield || 0);
  const maxBoth = player.maxShield + player.maxOvershield;
  const shPct = clamp(player.shield / maxBoth, 0, 1) * 100;
  const overPct = clamp((player.overshield || 0) / maxBoth, 0, 1) * 100;
  elHpFill.style.width = hpPct + '%';
  elShieldFill.style.width = shPct + '%';
  if (elOverFill) {
    elOverFill.style.left = shPct + '%';
    elOverFill.style.width = overPct + '%';
    elOverFill.style.display = overPct > 0.2 ? 'block' : 'none';
  }
  elHpNum.textContent = Math.ceil(player.hp);
  elShieldNum.textContent = Math.ceil(totalShield);
  if (shieldBarEl) shieldBarEl.classList.toggle('over', (player.overshield || 0) > 0.5);

  if (pocketSlotEl) {
    const cd = Math.max(0, player.pocketCd || 0);
    const pk = POCKETS[player.pocketType || 'shock'] || POCKETS.shock;
    pocketFillEl.style.height = clamp(cd / pk.cd, 0, 1) * 100 + '%';
    pocketCdEl.textContent = cd > 0.05 ? String(Math.ceil(cd)) : '';
    pocketSlotEl.classList.toggle('ready', cd <= 0.05);
    if (pocketIconEl && pocketIconEl.dataset.t !== (player.pocketType || 'shock')) {
      pocketIconEl.dataset.t = player.pocketType || 'shock';
      pocketIconEl.innerHTML = GUN_ICONS[pk.icon] || '';
    }
    const pl = pocketSlotEl.querySelector('.plabel');
    if (pl) pl.textContent = pk.short;
  }
  const livesRowEl = document.getElementById('livesRow');
  if (livesRowEl) {
    const reload = isReload() || isReloadDuos();
    livesRowEl.classList.toggle('hide', !reload);
    if (reload) {
      const lives = (player.alive || player.respawnAt > 0) ? 1 + Math.max(0, player.respawnsLeft) : 0;
      for (let i = 0; i < 3; i++) livesRowEl.children[i].classList.toggle('off', i >= lives);
    }
  }
  hpBarEl.classList.toggle('low', player.hp <= 35);
  elMatWood.textContent = player.wood;
  if (matWoodBigEl) matWoodBigEl.textContent = player.wood;
  updateHudGold();
  if (questTextEl) {
    const q = !player.spriteId ? 'Find a Sprite Pod'
      : !player.spriteExtracted ? 'Extract your Sprite'
      : 'Sprite banked';
    if (questTextEl.dataset.q !== q) {
      questTextEl.dataset.q = q;
      questTextEl.textContent = q;
      if (questCountEl) questCountEl.textContent = player.spriteExtracted ? '1/1' : '0/1';
    }
  }

  let alive = 0;
  for (const b of bots) if (b.alive && !b.boss) alive++;
  if (player.alive) alive++;
  aliveEl.textContent = alive;
  elimEl.textContent = player.kills;

  if (!storm.active) {
    stormLabelEl.textContent = 'STORM';
    stormBarEl.style.width = '100%';
  } else if (storm.state === 'waiting') {
    stormLabelEl.textContent = 'STORM CLOSING IN';
    const ph = STORM_PHASES[storm.phase];
    const total = ((ph && ph.wait) || Math.max(1, storm.timer)) * stormScale();
    stormBarEl.style.width = clamp(storm.timer / total, 0, 1) * 100 + '%';
  } else if (storm.state === 'closing') {
    stormLabelEl.textContent = 'STORM SHRINKING';
    stormBarEl.style.width = clamp(storm.timer / (storm.shrinkTotal || 1), 0, 1) * 100 + '%';
  } else {
    stormLabelEl.textContent = 'FINAL CIRCLE';
    stormBarEl.style.width = '0%';
  }
  if (stormTagEl) {
    if (!storm.active) {
      stormTagEl.classList.add('hide');
    } else {
      stormTagEl.classList.remove('hide');
      stormTagEl.innerHTML = storm.state === 'closing'
        ? 'SHRINKING · <b>' + storm.dps + '</b> DPS'
        : storm.state === 'waiting'
          ? 'NEXT CIRCLE IN <b>' + Math.ceil(Math.max(0, storm.timer)) + '</b>s'
          : 'FINAL CIRCLE · <b>' + storm.dps + '</b> DPS';
    }
  }
  stormTimeEl.textContent = fmtTime(storm.timer);

  // interaction prompt
  interactTarget = null;
  let promptText = '';
  const carNear = (!player.driving && player.alive && !player.dropping && !player.knocked)
    ? nearestVehicle(player.pos, 4.2) : null;
  if (state.phase === 'staging') {
    promptText = '<b>PRE-GAME LOBBY</b> · BUS IN ' + Math.max(0, Math.ceil((state.stageEnd || 0) - state.time)) + 's';
  } else if (player.inBus) {
    promptText = (bus && state.time < bus.lockEnd)
      ? '<b>HOLD ON</b> · DOORS IN ' + Math.max(0, Math.ceil(bus.lockEnd - state.time)) + 's'
      : '<b>SPACE</b> JUMP';
  } else if (player.driving) {
    // a car has no ammo counter, so the prompt line carries the speed instead
    promptText = '<b>' + Math.round(Math.abs(player.driving.speed) * 1.94) + '</b> KN · <b>E</b> TO GET OUT';
  } else if (carNear) {
    interactTarget = { type: 'vehicle', obj: carNear };
    promptText = '<b>E</b> BOARD';
  } else if (player.alive && !player.dropping && !player.knocked) {
    const site = (player.spriteId && !player.spriteExtracted) ? nearestExtractSite(player.pos, EXTRACT_RANGE) : null;
    const van = site ? null : (mateNeedsReboot() ? nearestVan(player.pos, 3.6) : null);
    if (site) {
      interactTarget = { type: 'extract', obj: site };
      const pct = (player.channel && player.channel.type === 'extract')
        ? Math.round(clamp((player.channel.end - state.time) / EXTRACT_TIME, 0, 1) * 100) + '%'
        : '';
      promptText = pct ? '<b>EXTRACTING SPRITE…</b> ' + pct : '<b>E</b> EXTRACT SPRITE';
    } else if (van) {
      interactTarget = { type: 'van', obj: van };
      promptText = player.channel ? '<b>REBOOTING MATE…</b>' : '<b>E</b> REBOOT MATES';
    } else {
      const chest = nearestChest(3.2);
      if (chest) {
        interactTarget = { type: 'chest', obj: chest };
        promptText = '<b>E</b> OPEN CHEST';
      } else {
        const vm = nearestVending(player.pos, 3.4);
        if (vm) {
          interactTarget = { type: 'vending', obj: vm };
          const left = vm.stock.filter((s) => !s.bought).length;
          promptText = left
            ? '<b>E</b> BROWSE ' + left + ' GUNS · ' + VEND_PRICE + ' G EACH'
            : 'SOLD OUT';
        } else {
          const dig = nearestDig(3.4);
          if (dig) {
            interactTarget = { type: 'dig', obj: dig };
            promptText = '<b>E</b> DIG FOR A SPRITE';
          } else {
            const l = nearestLoot(3.2);
            if (l) {
              interactTarget = { type: 'loot', obj: l };
              const nm = l.item.kind === 'weapon' ? RARITY[l.item.rarity].name + ' ' + WEAPONS[l.item.type].name
                : itemLabel(l.item);
              promptText = '<b>E</b> PICK UP ' + nm.toUpperCase();
            }
          }
        }
      }
    }
  }
  if (promptText) { promptEl.innerHTML = promptText; promptEl.classList.add('on'); }
  else promptEl.classList.remove('on');

  if (player.using) {
    const total = HEALS[player.using].time;
    const p = clamp((state.time - player.useStart) / total, 0, 1);
    useBarFill.style.width = p * 100 + '%';
    useBarEl.classList.add('on');
  } else if (player.channel) {
    const total = Math.max(0.01, player.channel.end - player.channel.start);
    const p = clamp((state.time - player.channel.start) / total, 0, 1);
    useBarFill.style.width = p * 100 + '%';
    useBarEl.classList.add('on');
  } else {
    useBarEl.classList.remove('on');
  }

  buildHudEl.classList.toggle('on', buildState.active);
  if (buildState.active) {
    for (const el of buildHudEl.children) {
      el.classList.toggle('sel', el.dataset.piece === buildState.piece);
    }
  }

  renderTeamPanel();

  if (mateTimerEl) {
    const mateBot = mateOf();
    const waiting = isReloadDuos() && player.alive && !player.out &&
      !!mateBot && !mateBot.alive && !mateBot.out && mateBot.respawnAt > 0;
    mateTimerEl.classList.toggle('hide', !waiting);
    if (waiting) {
      const left = Math.max(0, mateBot.respawnAt - state.time);
      if (mateSecsEl) mateSecsEl.textContent = Math.ceil(left) + 's';
      if (mateFillEl) mateFillEl.style.width = (100 - clamp(left / SURVIVE_TIME, 0, 1) * 100).toFixed(1) + '%';
      mateTimerEl.classList.toggle('urgent', left <= 6);
    }
  }

  if (spectateEl) {
    const spec = (!player.alive && player.out && isDuos() && state.phase !== 'menu');
    spectateEl.classList.toggle('hide', !spec);
    if (spec) {
      const m = mateOf();
      if (specNameEl) specNameEl.textContent = m ? m.name.toUpperCase() : 'MATE';
      if (specHintEl) {
        specHintEl.textContent = isReloadDuos()
          ? (player.respawnAt > 0
            ? 'SURVIVE ' + Math.max(0, Math.ceil(player.respawnAt - state.time)) + 's TO BRING YOU BACK'
            : 'NO RESPAWNS LEFT')
          : (m && m.knocked) ? 'YOUR MATE IS KNOCKED'
            : (m && m.rebootT > 0.05) ? 'REBOOTING YOU · ' + Math.round(clamp(m.rebootT / REBOOT_TIME, 0, 1) * 100) + '%'
            : (m && nearestVan(m.pos, 6)) ? 'YOUR MATE IS AT A REBOOT VAN'
            : 'YOUR MATE IS HEADING TO A REBOOT VAN';
      }
    }
  }

  if (stormWarnEl) {
    const out = storm.active && storm.dps > 0 && player.alive && !player.dropping &&
      outsideStorm(player.pos.x, player.pos.z);
    stormWarnEl.classList.toggle('hide', !out);
    if (out && stormDpsEl) stormDpsEl.textContent = String(storm.dps);
  }

  if (tourneyHudEl) {
    const t = profile.tourney;    const tour = !!(state.tourneyId && t && !t.done);
    const ranked = isRanked() && (state.phase === 'play' || state.phase === 'drop');
    const on = tour || ranked;
    tourneyHudEl.classList.toggle('hide', !on);
    if (on && thPtsEl && thGameEl && thLabelEl && thUnitEl) {
      if (ranked) {
        const rp = rankedRp() + state.rpPoints;
        thLabelEl.textContent = isRankedReload() ? 'RELOAD' : 'RANKED';
        thUnitEl.textContent = 'RP';
        thPtsEl.textContent = String(rp);
        thGameEl.textContent = rankInfo(rp).name;
      } else {
        thLabelEl.textContent = 'TOURNAMENT';
        thUnitEl.textContent = 'PTS';
        thPtsEl.textContent = String(((t.pts || 0) + state.tourPoints) || 0);
        thGameEl.textContent = 'GAME ' + Math.min(TOURNEY_GAMES, t.games + 1) + '/' + TOURNEY_GAMES;
      }
    }
  }
}

/* ---------------- minimap ---------------- */
const mapCanvas = document.getElementById('minimap');
const mapCtx = mapCanvas.getContext('2d');
const MAP_SIZE = 256;
const MAP_WORLD = WORLD_SIZE * 0.82;

function w2m(x, z) {
  return [(x / MAP_WORLD + 0.5) * MAP_SIZE, (z / MAP_WORLD + 0.5) * MAP_SIZE];
}

/* A flat red skull, for the boss markers on the minimap. */
function drawBossSkull(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  // cranium
  ctx.beginPath();
  ctx.arc(0, -r * 0.18, r * 0.74, 0, TAU);
  ctx.fillStyle = '#ff3b4a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.75)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // jaw
  ctx.beginPath();
  ctx.moveTo(-r * 0.44, r * 0.34);
  ctx.lineTo(r * 0.44, r * 0.34);
  ctx.lineTo(r * 0.3, r * 0.98);
  ctx.lineTo(-r * 0.3, r * 0.98);
  ctx.closePath();
  ctx.fillStyle = '#ff3b4a';
  ctx.fill();
  ctx.stroke();
  // eye sockets and nose, cut out dark
  ctx.fillStyle = 'rgba(8,4,6,.92)';
  ctx.beginPath();
  ctx.arc(-r * 0.31, -r * 0.24, r * 0.2, 0, TAU);
  ctx.arc(r * 0.31, -r * 0.24, r * 0.2, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, r * 0.02);
  ctx.lineTo(r * 0.13, r * 0.3);
  ctx.lineTo(-r * 0.13, r * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

let mapFrame = 0;
function drawMinimap() {
  mapFrame++;
  if (mapFrame % 2) return;
  const ctx = mapCtx;
  ctx.clearRect(0, 0, MAP_SIZE, MAP_SIZE);
  if (mapBaseCanvas) ctx.drawImage(mapBaseCanvas, 0, 0, MAP_SIZE, MAP_SIZE);

  const [scx, scy] = w2m(storm.center.x, storm.center.z);
  const sr = storm.radius * (MAP_SIZE / MAP_WORLD);

  // shade everything outside the storm
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, MAP_SIZE, MAP_SIZE);
  ctx.arc(scx, scy, Math.max(0.5, sr), 0, TAU, true);
  ctx.fillStyle = 'rgba(146,74,255,0.42)';
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(scx, scy, Math.max(0.5, sr), 0, TAU);
  ctx.strokeStyle = 'rgba(226,188,255,0.95)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // next circle
  if (storm.state === 'closing') {
    const [tx, ty] = w2m(storm.targetCenter.x, storm.targetCenter.z);
    const tr = storm.targetRadius * (MAP_SIZE / MAP_WORLD);
    ctx.beginPath();
    ctx.arc(tx, ty, Math.max(0.5, tr), 0, TAU);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // ---- town names, printed across the map in big type. Drawn after the storm
  // shade so they stay white against the purple.
  if (worldPOIs.length && !isOG()) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < worldPOIs.length; i++) {
      const poi = worldPOIs[i];
      const [tx, ty] = w2m(poi.x, poi.z);
      ctx.font = '800 10px Archivo, Inter, system-ui, sans-serif';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(3,9,12,.88)';
      ctx.strokeText(poi.name, tx, ty);
      ctx.fillStyle = 'rgba(255,255,255,.97)';
      ctx.fillText(poi.name, tx, ty);
    }
    ctx.restore();
  }

  // rift anomaly markers — what the active event has spawned
  if (anomaly.type === 'spritehunt' && anomaly.data) {
    ctx.save();
    ctx.strokeStyle = '#ffc844';
    ctx.lineWidth = 2;
    for (const m of anomaly.data) {
      if (m.opened) continue;
      const [mx, my] = w2m(m.x, m.z);
      ctx.beginPath();
      ctx.moveTo(mx - 3, my - 3);
      ctx.lineTo(mx + 3, my + 3);
      ctx.moveTo(mx + 3, my - 3);
      ctx.lineTo(mx - 3, my + 3);
      ctx.stroke();
    }
    ctx.restore();
  } else if (anomaly.type === 'stabilize' && anomaly.data && !anomaly.data.opened) {
    const [sx, sy] = w2m(anomaly.data.x, anomaly.data.z);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#d08bff';
    ctx.fillRect(-3.4, -3.4, 6.8, 6.8);
    ctx.restore();
  } else if (anomaly.type === 'goldrush' && anomaly.data) {
    ctx.fillStyle = '#ffc844';
    for (const m of anomaly.data) {
      const [gx, gy] = w2m(m.x, m.z);
      ctx.beginPath();
      ctx.arc(gx, gy, 2.8, 0, TAU);
      ctx.fill();
    }
  } else if (anomaly.type === 'bounty' && bountyBot && bountyBot.alive && !bountyBot.dropping) {
    const [bx, by] = w2m(bountyBot.pos.x, bountyBot.pos.z);
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#ffc844';
    ctx.fillRect(-3.4, -3.4, 6.8, 6.8);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-3.4, -3.4, 6.8, 6.8);
    ctx.restore();
  }

  // bots — a Rift Radar in your bag puts every one of them on the map
  const radar = hasBoon('radar') || hasBoon('med_hunt');
  for (const b of bots) {
    if (!b.alive || b.dropping) continue;
    const d = Math.hypot(b.pos.x - player.pos.x, b.pos.z - player.pos.z);
    if (!radar && d > 95) continue;
    const [bx, by] = w2m(b.pos.x, b.pos.z);
    const mate = state.teamMode && b.team === player.team;
    ctx.beginPath();
    ctx.arc(bx, by, radar ? 3.6 : 3.2, 0, TAU);
    ctx.fillStyle = mate ? '#5fd0ff' : '#ff4d5e';
    ctx.fill();
    if (radar) {
      ctx.beginPath();
      ctx.arc(bx, by, 6.4, 0, TAU);
      ctx.strokeStyle = mate ? 'rgba(95,208,255,.45)' : 'rgba(255,77,94,.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // bosses — a big red skull, shown wherever they are on the map
  for (const b of bots) {
    if (!b.boss || !b.alive || b.out || b.dropping) continue;
    const [bx, by] = w2m(b.pos.x, b.pos.z);
    drawBossSkull(ctx, bx, by, 9);
  }

  // reboot vans
  if (isDuos()) {
    for (let i = 0; i < rebootVans.length; i++) {
      const v = rebootVans[i];
      const [vx, vy] = w2m(v.x, v.z);
      ctx.fillStyle = '#ffc844';
      ctx.fillRect(vx - 3, vy - 3, 6, 6);
      ctx.strokeStyle = 'rgba(0,0,0,.65)';
      ctx.strokeRect(vx - 3, vy - 3, 6, 6);
    }
  }

  // vending machines — gold diamonds on the map
  for (let i = 0; i < vendingMachines.length; i++) {
    const vm = vendingMachines[i];
    const [mx, my] = w2m(vm.x, vm.z);
    ctx.beginPath();
    ctx.moveTo(mx, my - 4.4);
    ctx.lineTo(mx + 4.4, my);
    ctx.lineTo(mx, my + 4.4);
    ctx.lineTo(mx - 4.4, my);
    ctx.closePath();
    ctx.fillStyle = vm.bought ? 'rgba(255,200,68,.35)' : '#ffc844';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.75)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // vehicles — a small square, lime while it is free, ink while you are in it
  for (let i = 0; i < vehicles.length; i++) {
    const vg = vehicles[i].group.position;
    const [vx, vy] = w2m(vg.x, vg.z);
    ctx.fillStyle = vehicles[i].driver === 'player' ? '#eaf3ff' : '#c2ff3d';
    ctx.fillRect(vx - 2.4, vy - 2.4, 4.8, 4.8);
    ctx.strokeStyle = 'rgba(0,0,0,.75)';
    ctx.lineWidth = 1;
    ctx.strokeRect(vx - 2.4, vy - 2.4, 4.8, 4.8);
  }

  // player arrow (or your mate's, while spectating)
  const mapMate = (!player.alive && player.out && isDuos()) ? mateOf() : null;
  const arrowX = mapMate ? mapMate.pos.x : player.pos.x;
  const arrowZ = mapMate ? mapMate.pos.z : player.pos.z;
  const arrowYaw = mapMate ? mapMate.yaw : player.yaw;
  const [px, py] = w2m(arrowX, arrowZ);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-arrowYaw + Math.PI);
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(6.5, 7);
  ctx.lineTo(0, 3.5);
  ctx.lineTo(-6.5, 7);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fill();
  ctx.restore();
}

/* =========================================================================
   INPUT
   ========================================================================= */
const keys = {};

/* Rebindable actions. Mouse buttons are stored as Mouse0 / Mouse1 / Mouse2. */
const KEY_ACTIONS = [
  { id: 'forward', label: 'MOVE FORWARD', def: 'KeyW' },
  { id: 'back', label: 'MOVE BACK', def: 'KeyS' },
  { id: 'left', label: 'MOVE LEFT', def: 'KeyA' },
  { id: 'right', label: 'MOVE RIGHT', def: 'KeyD' },
  { id: 'sprint', label: 'SPRINT', def: 'ShiftLeft' },
  { id: 'jump', label: 'JUMP', def: 'Space' },
  { id: 'fire', label: 'FIRE / GRAPPLE', def: 'Mouse0' },
  { id: 'aim', label: 'AIM DOWN SIGHTS', def: 'Mouse2' },
  { id: 'reload', label: 'RELOAD', def: 'KeyR' },
  { id: 'interact', label: 'INTERACT', def: 'KeyE' },
  { id: 'build', label: 'BUILD MODE', def: 'KeyQ' },
  { id: 'pocket', label: 'POCKET ITEM', def: 'KeyF' },
  { id: 'heal', label: 'QUICK HEAL', def: 'KeyH' },
  { id: 'drop', label: 'DROP ITEM', def: 'KeyG' },
  { id: 'inventory', label: 'INVENTORY', def: 'KeyI' },
];
let keyCapture = null;

function bindOf(action) {
  let custom = null;
  try { custom = profile.keys ? profile.keys[action] : null; } catch (e) { custom = null; }
  if (custom) return custom;
  for (let i = 0; i < KEY_ACTIONS.length; i++) {
    if (KEY_ACTIONS[i].id === action) return KEY_ACTIONS[i].def;
  }
  return '';
}

function actionForCode(code) {
  for (let i = 0; i < KEY_ACTIONS.length; i++) {
    if (bindOf(KEY_ACTIONS[i].id) === code) return KEY_ACTIONS[i].id;
  }
  return '';
}

function codeLabel(code) {
  if (!code) return '—';
  if (code.indexOf('Mouse') === 0) {
    const n = parseInt(code.slice(5), 10);
    return n === 0 ? 'LMB' : n === 2 ? 'RMB' : 'M' + n;
  }
  const map = {
    Space: 'SPACE', ShiftLeft: 'L SHIFT', ShiftRight: 'R SHIFT',
    ControlLeft: 'L CTRL', ControlRight: 'R CTRL', AltLeft: 'L ALT', AltRight: 'R ALT',
    ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT',
    Tab: 'TAB', Enter: 'ENTER', Backspace: 'BACKSPACE', CapsLock: 'CAPS',
  };
  if (map[code]) return map[code];
  if (code.indexOf('Key') === 0) return code.slice(3);
  if (code.indexOf('Digit') === 0) return code.slice(5);
  if (code.indexOf('Numpad') === 0) return 'NUM ' + code.slice(6);
  return code.toUpperCase();
}

function keyHeld(action) {
  const code = bindOf(action);
  return code ? !!keys[code] : false;
}

function updateMoveFromKeys() {
  const f = (keyHeld('forward') ? 1 : 0) - (keyHeld('back') ? 1 : 0);
  const r = (keyHeld('right') ? 1 : 0) - (keyHeld('left') ? 1 : 0);
  input.fwd = f;
  input.right = r;
  input.sprint = keyHeld('sprint');
}

function interact() {
  if (state.phase === 'staging' || player.inBus) return;
  if (player.driving) { exitVehicle(); return; }
  if (!player.alive || player.dropping || player.knocked) return;
  const car = nearestVehicle(player.pos, 4.6);
  if (car) { boardVehicle(car); return; }
  if (vendOpen) { closeVending(); return; }
  if (interactTarget) {
    if (interactTarget.type === 'chest') openChest(interactTarget.obj);
    else if (interactTarget.type === 'loot') pickupLoot(interactTarget.obj);
    else if (interactTarget.type === 'dig') digSprite(interactTarget.obj);
    else if (interactTarget.type === 'van') startChannel('reboot', interactTarget.obj);
    else if (interactTarget.type === 'extract') interactWithSite(interactTarget.obj);
    else if (interactTarget.type === 'vending') openVending(interactTarget.obj);
    return;
  }
  const site = (player.spriteId && !player.spriteExtracted) ? nearestExtractSite(player.pos, EXTRACT_RANGE) : null;
  if (site) { interactWithSite(site); return; }
  const van = mateNeedsReboot() ? nearestVan(player.pos, 3.6) : null;
  if (van) { startChannel('reboot', van); return; }
  const chest = nearestChest(3.2);
  if (chest) { openChest(chest); return; }
  const vm = nearestVending(player.pos, 3.4);
  if (vm) { buyVending(vm); return; }
  const l = nearestLoot(3.2);
  if (l) pickupLoot(l);
}

function toggleBuild() {
  if (mod('nobuild')) { toast('BUILDING DISABLED', 'sub'); sfx('reload'); return; }
  if (!player.alive || player.knocked || player.driving || player.inBus || state.phase === 'staging') return;
  buildState.active = !buildState.active;
  if (buildState.active) toast('BUILD MODE', 'sub');
}

function selectSlot(i) {
  if (i < 0 || i > 4) return;
  const changed = player.slot !== i;
  player.slot = i;
  player.reloading = false;
  player.ventEnd = 0;
  player.reloadEnd = 0;
  player.using = null;
  equipHeatSync();
  if (changed) sfx('switch');
  refreshHotbar();
}

function quickHeal() {
  if (!player.alive || player.dropping || player.knocked || player.using) return;
  let best = -1;
  for (let i = 0; i < player.inv.length; i++) {
    const it = player.inv[i];
    if (!it || it.kind !== 'heal') continue;
    const h = HEALS[it.type];
    if (!h) continue;
    const hpNeed = h.hp > 0 && player.hp < player.maxHp;
    const shNeed = h.shield > 0 && player.shield < player.maxShield;
    if (!hpNeed && !shNeed) continue;
    best = i;
    break;
  }
  if (best < 0) { toast('NO HEALS', 'sub'); return; }
  player.slot = best;
  refreshHotbar();
  startUse();
}

window.addEventListener('keydown', (e) => {
  if (keyCapture) return;
  if (e.code !== 'Escape') return;
  const el = document.getElementById('rankRecap');
  if (el && !el.classList.contains('hide')) closeRankedRecap();
});

window.addEventListener('keydown', (e) => {
  if (keyCapture) return;
  const act = actionForCode(e.code);
  if (e.repeat) {
    if (act === 'jump') e.preventDefault();
    return;
  }
  keys[e.code] = true;
  updateMoveFromKeys();
  if (act === 'jump') e.preventDefault();

  if (state.phase === 'menu' || state.phase === 'over') return;

  if (vendOpen) {
    if (e.code === 'Escape' || act === 'interact') {
      e.preventDefault();
      closeVending();
      return;
    }
    const vendDigit = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
    if (vendDigit >= 0) {
      e.preventDefault();
      buyVending(vendOpen, vendDigit);
      return;
    }
    e.preventDefault();
    return;
  }

  if (act === 'fire') { input.fire = true; input.fireJust = true; }
  if (act === 'aim') aimDown = true;
  if (act === 'heal') quickHeal();

  if (act === 'inventory' || e.code === 'Tab') {
    e.preventDefault();
    toggleInventory();
    return;
  }
  if (e.code === 'Escape') {
    if (invOpen) toggleInventory(false);
    return;
  }
  if (invOpen) return;
  if (act === 'drop') {
    if (player.knocked) { e.preventDefault(); giveUpKnocked(); } else dropCurrentItem();
    return;
  }

  if (act === 'jump') input.jump = true;
  if (act === 'pocket') usePocket();
  if (act === 'reload') startReload();
  if (act === 'interact') interact();
  if (act === 'build') toggleBuild();

  const digit = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].indexOf(e.code);
  if (digit >= 0) {
    if (buildState.active) {
      buildState.piece = ['wall', 'floor', 'ramp'][Math.min(2, digit)];
      toast('PLACE ' + buildState.piece.toUpperCase(), 'sub');
    } else {
      selectSlot(digit);
    }
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  updateMoveFromKeys();
  const act = actionForCode(e.code);
  if (act === 'jump') input.jump = false;
  if (act === 'fire') input.fire = false;
  if (act === 'aim') aimDown = false;
});

function lockPointer() {
  if (COARSE) return;
  try {
    const p = canvas.requestPointerLock && canvas.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch(function () {});
  } catch (e) { /* ignore */ }
}

canvas.addEventListener('click', () => {
  if (invOpen) return;
  if (state.phase !== 'menu' && state.phase !== 'over') {
    if (!document.pointerLockElement) lockPointer();
  }
});

document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas) {
    input.lookDX += e.movementX || 0;
    input.lookDY += e.movementY || 0;
  } else if (e.target === canvas && (state.phase === 'play' || state.phase === 'drop' ||
    state.phase === 'staging' || state.phase === 'bus')) {
    // Fallback for environments where pointer lock is unavailable
    input.lookDX += (e.movementX || 0) * 0.8;
    input.lookDY += (e.movementY || 0) * 0.8;
  }
});

document.addEventListener('mousedown', (e) => {
  if (keyCapture) return;
  if (state.phase === 'menu' || state.phase === 'over') return;
  if (invOpen) return;
  const act = actionForCode('Mouse' + e.button);
  if (act === 'fire') { input.fire = true; input.fireJust = true; }
  if (act === 'aim') aimDown = true;
});

document.addEventListener('mouseup', (e) => {
  if (keyCapture) return;
  const act = actionForCode('Mouse' + e.button);
  if (act === 'fire') input.fire = false;
  if (act === 'aim') aimDown = false;
});

document.addEventListener('contextmenu', (e) => e.preventDefault());

/* ---------------- touch ---------------- */
const stickEl = document.getElementById('stick');
const knobEl = document.getElementById('stickKnob');
let stickId = null;
const stickCenter = { x: 0, y: 0 };

if (COARSE) document.getElementById('touch').classList.remove('hide');

stickEl.addEventListener('pointerdown', (e) => {
  stickId = e.pointerId;
  const r = stickEl.getBoundingClientRect();
  stickCenter.x = r.left + r.width / 2;
  stickCenter.y = r.top + r.height / 2;
  stickEl.setPointerCapture(e.pointerId);
  e.preventDefault();
});

stickEl.addEventListener('pointermove', (e) => {
  if (e.pointerId !== stickId) return;
  let dx = e.clientX - stickCenter.x;
  let dy = e.clientY - stickCenter.y;
  const max = 44;
  const m = Math.hypot(dx, dy);
  if (m > max) { dx = (dx / m) * max; dy = (dy / m) * max; }
  knobEl.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
  input.right = dx / max;
  input.fwd = -dy / max;
  e.preventDefault();
});

function releaseStick(e) {
  if (e.pointerId !== stickId) return;
  stickId = null;
  knobEl.style.transform = 'translate(0,0)';
  input.right = 0;
  input.fwd = 0;
}
stickEl.addEventListener('pointerup', releaseStick);
stickEl.addEventListener('pointercancel', releaseStick);

let lookId = null;
let lookX = 0, lookY = 0;
canvas.addEventListener('pointerdown', (e) => {
  if (!COARSE) return;
  lookId = e.pointerId;
  lookX = e.clientX;
  lookY = e.clientY;
});
canvas.addEventListener('pointermove', (e) => {
  if (!COARSE || e.pointerId !== lookId) return;
  input.lookDX += (e.clientX - lookX) * 1.5;
  input.lookDY += (e.clientY - lookY) * 1.5;
  lookX = e.clientX;
  lookY = e.clientY;
});
canvas.addEventListener('pointerup', (e) => { if (e.pointerId === lookId) lookId = null; });
canvas.addEventListener('pointercancel', (e) => { if (e.pointerId === lookId) lookId = null; });

document.querySelectorAll('#touchBtns .tbtn').forEach((btn) => {
  const act = btn.dataset.act;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (act === 'fire') { input.fire = true; input.fireJust = true; }
    else if (act === 'jump') input.jump = true;
    else if (act === 'build') toggleBuild();
    else if (act === 'reload') startReload();
    else if (act === 'inv') toggleInventory();
    else if (act === 'pocket') usePocket();
    else if (act === 'use') interact();
  });
  btn.addEventListener('pointerup', (e) => {
    e.preventDefault();
    if (act === 'fire') input.fire = false;
    if (act === 'jump') input.jump = false;
  });
});

/* =========================================================================
   MATCH FLOW
   ========================================================================= */
const menuScatterDone = false;

function resetPlayerForMatch() {
  const ang = Math.random() * TAU;
  const rad = Math.sqrt(Math.random()) * 165;
  player.pos.set(Math.cos(ang) * rad, 165, Math.sin(ang) * rad);
  player.vel.set(0, 0, 0);
  player.yaw = Math.random() * TAU;
  player.pitch = -0.25;
  player.spriteId = profile.sprite || '';
  player.spriteExtracted = true;
  player.maxHp = (mod('glass') ? 55 : 100) + (hasSpritePower('hp') ? 25 : 0);
  player.hp = player.maxHp;
  player.shield = hasSpritePower('shield') ? 25 : 0;
  player.lumenReady = hasSpritePower('lumen');
  player.overshield = player.maxOvershield;
  player.lastDamage = -99;
  player.pocketCd = 0;
  player.alive = true;
  player.onGround = false;
  player.dropping = true;
  player.driving = null;
  player.inBus = false;
  player.swimming = false;
  player.team = 0;
  player.knocked = false;
  player.bleed = 0;
  player.reviveT = 0;
  player.out = false;
  player.channel = null;
  player.slot = 0;
  player.gunLevel = 0;
  player.inv = makeStartingInventory();
  const sw = player.inv[0] ? player.inv[0].type : defaultStartWeapon();
  player.boons = [];
  pixelScale = 1;
  qualityDrops = 0;
  qualityAcc = 0;
  qualityFrames = 0;
  applyGraphics();
  renderBoons();
  renderBoonList();
  player.ammo = ammoKit(sw);
  player.ammo[WEAPONS[sw].ammo] = isGunGame() ? 240 : 90;
  player.wood = isSandbox() ? 9999 : 400;
  player.gold = 0;
  player.kills = 0;
  player.damage = 0;
  player.nextFire = 0;
  player.reloading = false;
  player.using = null;
  player.lastHitBy = '';
  player.rig = null;
  player.grappleTo = null;
  player.grappleUntil = 0;
  player.nextGrapple = 0;
  player.coyote = 0;
  player.respawnsLeft = (isReload() || isReloadDuos()) ? RELOAD_LIVES - 1 : 0;
  player.respawnAt = 0;
  player.nextThrow = 0;
  aimDown = false;
  rigYaw = player.yaw;
  camRig.ready = false;
  camRig.recoil = 0;
  camRig.landDip = 0;
  player.bloom = 0;
  crosshairGap = 8;
  buildState.active = false;
  buildState.piece = 'wall';
  input.fwd = 0; input.right = 0;
  input.fire = false; input.fireJust = false;
  input.lookDX = 0; input.lookDY = 0; input.jump = false;
  state.alive = state.botsWanted + 1;
}

function plannedBotCount() {
  switch (state.mode) {
    case 'reload': return RELOAD_TOTAL - 1;
    case 'rankedreload': return RELOAD_TOTAL - 1;
    case 'rumble': return RUMBLE_TEAMMATES + RUMBLE_ENEMIES;
    case 'duos': return DUO_ENEMY_TEAMS * 2 + 1;
    case 'rankedduos': return DUO_ENEMY_TEAMS * 2 + 1;
    case 'reloadduos': return DUO_ENEMY_TEAMS * 2 + 1;
    case 'sandbox': return 0;
    default: return state.botsWanted;
  }
}

function defaultStartWeapon() {
  if (isOG()) return 'pistol';   // OG drops you in with the day-one sidearm
  if (mod('snipers')) return 'deepwater';
  if (mod('shotguns')) return 'saltburst';
  return 'tidepistol';
}

/* The spawn loadout: every weapon flagged startingWeapon in weapons.json, in
   file order, capped at five slots. Falls back to the mode's default pistol. */
function startingLoadout() {
  if (isGunGame()) return [GUN_ORDER[0]];
  const chosen = WEAPON_FLAGS.starting.filter((t) => WEAPONS[t] && weaponAllowed(t));
  const list = chosen.length ? chosen : allowedOnly([defaultStartWeapon()]);
  const out = [];
  for (const t of list) {
    if (weaponAllowed(t) && out.indexOf(t) < 0) out.push(t);
    if (out.length >= 5) break;
  }
  return out.length ? out : [defaultStartWeapon()];
}

function startWeaponType() { return isOG() ? 'pistol' : startingLoadout()[0]; }

/* A starting gun keeps its own class: an Exotic leaves the box Exotic, not a
   plain Common copy of itself. Ordinary guns still start at Common. */
function startingRarity(type) {
  if (type.indexOf('exotic_') === 0) return R_EXOTIC;
  if (type.indexOf('mythic_') === 0) return R_MYTHIC;
  return 0;
}

function makeStartingInventory() {
  // OG drops you in with the original day-one sidearm.
  if (isOG()) return [makeWeapon('pistol', 0), null, null, null, null];
  const load = startingLoadout();
  const inv = [null, null, null, null, null];
  for (let i = 0; i < load.length && i < inv.length; i++) inv[i] = makeWeapon(load[i], startingRarity(load[i]));
  return inv;
}

function placeOnGround(e) {
  e.pos.y = Math.max(terrainHeight(e.pos.x, e.pos.z), TERRAIN_FLOOR) + 0.12;
  e.dropping = false;
  e.onGround = true;
  e.vel.set(0, 0, 0);
  if (e.rig) e.rig.group.position.copy(e.pos);
}

function positionFighters() {
  if (groundStart()) {
    for (const b of bots) placeOnGround(b);
    placeOnGround(player);
  }
  if (isRumble()) {
    const a = teamSpawnPoint(0);
    player.pos.set(a.x, Math.max(terrainHeight(a.x, a.z), TERRAIN_FLOOR) + 0.12, a.z);
    player.dropping = false;
    player.onGround = true;
    player.vel.set(0, 0, 0);
    if (player.rig) player.rig.group.position.copy(player.pos);
    for (const b of bots) {
      const p = teamSpawnPoint(b.team);
      b.pos.set(p.x, Math.max(terrainHeight(p.x, p.z), TERRAIN_FLOOR) + 0.12, p.z);
      b.dropping = false;
      b.vel.set(0, 0, 0);
      if (b.rig) b.rig.group.position.copy(b.pos);
    }
  }
  if (isDuos()) {
    const m = mateOf();
    if (m) {
      m.pos.set(player.pos.x + rand(-6, 6), player.pos.y, player.pos.z + rand(-6, 6));
      if (m.rig) m.rig.group.position.copy(m.pos);
      m.goal = new THREE.Vector3(player.pos.x, player.pos.y, player.pos.z);
    }
  }
}

function badgeText() {
  if (isRumble()) return 'RUMBLE · <b>BLUE v RED</b>';
  if (isRankedReload()) return 'RANKED RELOAD · <b>' + rankInfo(rankedRp()).name + '</b>';
  if (isReloadDuos()) return 'RELOAD DUOS · <b>MATE SURVIVES 20s</b>';
  if (isDuos()) return (isRanked() ? 'RANKED DUOS · <b>' + rankInfo(profile.rankRp || 0).name + '</b>' : 'DUOS · <b>YOU + MATE</b>');
  if (isGunGame()) return 'GUN GAME · <b>1/' + GUN_ORDER.length + '</b>';
  if (isReload()) return 'RELOAD · <b>3</b> LIVES';
  if (isRanked()) return 'RANKED · <b>' + rankInfo(profile.rankRp || 0).name + '</b>';
  if (isSandbox()) return 'SANDBOX · <b>CREATIVE</b>';
  if (isAimTest()) return 'AIM TEST · <b>0</b> BLOOM · ALL ROUNDS TRAVEL';
  if (isBlitz()) return 'BLITZ · LV <b>' + (state.blitzLvl || 1) + '</b> · ' + (state.blitzXp || 0) + '/' + blitzNeed();
  return 'SOLO · <b>' + (bots.length + 1) + '</b> PLAYERS';
}

/* ---- Blitz progression: kills and storm circles level you up, each level
   hands you a random mythic or exotic (or drops it if the bag is full). ---- */
function blitzNeed() { return 2 + ((state.blitzLvl || 1) - 1) * 2; }

let blitzWheelLvl = -1;
let blitzWheelPct = -1;

/* Ring gauge on the right: level in the middle, progress round the rim. */
function updateBlitzWheel() {
  const el = document.getElementById('blitzWheel');
  if (!el) return;
  const on = isBlitz() && (state.phase === 'play' || state.phase === 'drop');
  el.classList.toggle('hide', !on);
  if (!on) return;

  const lvl = state.blitzLvl || 1;
  if (lvl !== blitzWheelLvl) {
    const b = document.getElementById('bwLvl');
    if (b) b.textContent = String(lvl);
    blitzWheelLvl = lvl;
  }
  const pct = clamp((state.blitzXp || 0) / blitzNeed(), 0, 1);
  const rounded = Math.round(pct * 100);
  if (rounded !== blitzWheelPct) {
    const f = document.getElementById('bwFill');
    if (f) f.style.strokeDashoffset = String(263.89 * (1 - pct));
    blitzWheelPct = rounded;
  }
}

function blitzGrantReward() {
  const mythic = Math.random() < 0.5;
  const type = mythic ? pick(mythicPoolForMode()) : pick(exoticPoolForMode());
  const item = makeWeapon(type, mythic ? R_MYTHIC : R_EXOTIC);
  let free = -1;
  for (let i = 0; i < player.inv.length; i++) {
    if (!player.inv[i]) { free = i; break; }
  }
  if (free >= 0) {
    player.inv[free] = item;
    player.slot = free;
    refreshHotbar();
    showRareFind(item, 'BLITZ LEVEL ' + state.blitzLvl, 'ADDED TO YOUR INVENTORY');
  } else {
    spawnLoot(player.pos.x + rand(-1.6, 1.6), player.pos.y, player.pos.z + rand(-1.6, 1.6), item);
    showRareFind(item, 'BLITZ LEVEL ' + state.blitzLvl, 'NO FREE SLOT · DROPPED AT YOUR FEET');
  }
}

function blitzAddXp(n) {
  if (!isBlitz() || !n) return;
  if (!state.blitzLvl) { state.blitzLvl = 1; state.blitzXp = 0; }
  state.blitzXp += n;
  let levels = 0;
  while (state.blitzXp >= blitzNeed()) {
    state.blitzXp -= blitzNeed();
    state.blitzLvl++;
    levels++;
  }
  if (!levels) return;
  const badge = document.getElementById('modeBadge');
  if (badge) badge.innerHTML = badgeText();
  toast('BLITZ LEVEL ' + state.blitzLvl, '');
  for (let i = 0; i < levels; i++) blitzGrantReward();
}

function startMatch() {
  audioInit();
  state.ended = false;
  state.time = 0;
  state.paused = false;
  net.remoteRig = null;
  state.netGuest = false;

  const def = modeDef();
  state.mods = Object.assign({}, profile.mods || {});
  state.teamMode = !!def.toggle;
  const tDef = state.tourneyId ? tourneyDef(state.tourneyId) : null;
  state.botTier = isRanked() ? rankBotTier()
    : tDef ? clamp(0.32 + tDef.tier * 0.08, 0.3, 0.95)
    : 0.4;
  state.score = { 0: 0, 1: 0 };
  state.tourPoints = 0;
  state.tourPlaceAwarded = 0;
  state.rpPoints = 0;
  state.rpPlaceAwarded = 0;
  state.blitzLvl = 1;
  state.blitzXp = 0;
  blitzWheelLvl = -1;
  blitzWheelPct = -1;

  const botCount = plannedBotCount();

  bullets.length = 0;
  tracerPool.length = 0;
  fx.length = 0;
  clearWorld();
  resetDeathCine();
  paintTerrain(mapTheme());
  populateWorld();
  scatterLoot(Math.random);
  if (!isGunGame()) seedLongGunLoot();
  resetStorm();
  resetPlayerForMatch();
  player.pocketType = profile.pocket || 'shock';
  player.pocketCd = 0;
  createPlayerRig();
  spawnBots(botCount);
  assignTeams();
  positionFighters();
  spawnVehicles();
  spawnBosses();
  // A drop seeds its long gun when the player lands; a ground start seeds it here.
  state.landGunSeeded = false;
  if (!player.dropping && !isGunGame()) {
    seedLongGunNear(player.pos);
    state.landGunSeeded = true;
  }
  state.alive = bots.filter((b) => !b.boss).length + 1;

  if (net.connected) {
    netEnsureRemoteRig();
    if (net.isHost) netSend({ t: 'start', bots: botCount, mode: state.mode });
  }

  storm.active = !noStorm();
  if (storm.active && isBlitz()) {
    storm.state = 'closing';
    storm.phase = 1;
    storm.startRadius = 300;
    storm.radius = 300;
    storm.startCenter = { x: 0, z: 0 };
    storm.targetRadius = 300 * STORM_PHASES[0].radius;
    storm.targetCenter = { x: rand(-45, 45), z: rand(-45, 45) };
    storm.shrinkTotal = 24;
    storm.timer = 24;
    storm.dps = 1;
  } else if (storm.active) {
    storm.timer = STORM_PHASES[0].wait * stormScale();
    storm.dps = 0;
  }

  document.getElementById('menu').classList.add('hide');
  document.getElementById('end').classList.add('hide');
  document.getElementById('respawn').classList.add('hide');
  hideDownOverlay();
  hideRankedRecap();
  document.getElementById('hud').classList.add('on');
  document.getElementById('touch').classList.toggle('hide', !COARSE);

  // a drop match opens in the lobby and then on the bus; a ground start just plays
  if (player.dropping && usesBus()) beginStaging();
  else state.phase = player.dropping ? 'drop' : 'play';
  refreshHotbar();
  const badge = document.getElementById('modeBadge');
  if (badge) badge.innerHTML = badgeText();
  const stormInfo = document.getElementById('stormInfo');
  if (stormInfo) stormInfo.classList.toggle('hide', noStorm());
  const teamScore = document.getElementById('teamScore');
  if (teamScore) teamScore.classList.toggle('hide', !isRumble());
  updateScoreHUD();
  const quit = document.getElementById('quitBtn');
  if (quit) quit.classList.toggle('hide', !!state.netGuest);

  const startToast = {
    rumble: 'TEAM RUMBLE', duos: 'DUOS · STAY TOGETHER', reloadduos: 'RELOAD DUOS',
    gungame: 'GUN GAME · UPGRADE ON ELIM', blitz: 'BLITZ',
    sandbox: 'SANDBOX · BUILD ANYTHING', ranked: 'RANKED · ' + rankInfo(profile.rankRp || 0).name,
    rankedduos: 'RANKED DUOS · ' + rankInfo(profile.rankRp || 0).name,
    rankedreload: 'RANKED RELOAD · ' + rankInfo(profile.reloadRp || 0).name,
    reload: 'RELOAD · 3 LIVES',
    aimtest: 'AIM TESTING · 0 BLOOM',
  }[state.mode] || 'DROPPING IN';
  const hint = isRumble() ? 'ENDLESS RESPAWNS · FIRST TO 30'
    : isReloadDuos() ? 'IF YOU DIE YOUR MATE MUST SURVIVE 20s'
    : isDuos() ? 'YOUR MATE CAN REVIVE AND REBOOT YOU'
    : isSandbox() ? 'INFINITE MATS · NO STORM'
    : isAimTest() ? 'NO BLOOM · EVERY ROUND HAS TO BE LED'
    : isGunGame() ? 'NEW WEAPON ON EVERY ELIMINATION'
    : isBlitz() ? 'THE STORM IS ALREADY CLOSING'
    : isRankedReload() ? 'RELOAD RP · YOUR BR RANK IS SAFE'
    : isRanked() ? 'EARN RP FOR ELIMS AND PLACEMENT'
    : 'LOOT UP · SURVIVE THE STORM';
  toast(startToast, '');
  setTimeout(() => toast(hint, 'sub'), 1200);
  if (tDef && profile.tourney) {
    setTimeout(() => toast('TOURNAMENT · GAME ' +
      Math.min(TOURNEY_GAMES, profile.tourney.games + 1) + '/' + TOURNEY_GAMES, 'sub'), 2400);
  }

  if (!COARSE) lockPointer();
}

function playerWaiting() {
  if (isGunGame()) return player.respawnAt > 0;
  if (isReload() && player.respawnAt > 0) return true;
  if (isReloadDuos()) return player.respawnAt > 0 || mateAlive();
  if (isRumble()) return true;
  if (isDuos()) return !mateGone();
  return false;
}

function placementNow(win) {
  if (win) return 1;
  if (isRumble()) return state.score[player.team] >= RUMBLE_TARGET ? 1 : 2;
  if (isDuos()) {
    const teams = new Set();
    for (const b of bots) {
      if (b.team === player.team || b.out || !b.alive) continue;
      teams.add(b.team);
    }
    return teams.size + 1;
  }
  let aliveBots = 0;
  for (const b of bots) if ((isReload() ? !b.out : b.alive) && !b.boss) aliveBots++;
  return aliveBots + 1;
}

const CREST_CROWN = '<svg viewBox="0 0 64 64" fill="currentColor"><path d="M8 22l10 10 14-20 14 20 10-10-4 28H12z"/><rect x="12" y="50" width="40" height="6" rx="2"/></svg>';
const CREST_SKULL = SKULL_SVG;

function showEndScreen(win) {
  const endEl = document.getElementById('end');
  const crest = document.getElementById('endCrest');
  if (crest) crest.innerHTML = win ? CREST_CROWN : CREST_SKULL;
  const cf = document.getElementById('endConfetti');
  if (cf) {
    cf.innerHTML = '';
    if (win) {
      const colors = ['#ffd166', '#ff8a1e', '#ffe9a8', '#7fe3ff', '#ffffff', '#ffb347'];
      for (let i = 0; i < 80; i++) {
        const c = document.createElement('i');
        c.style.left = rand(1, 99).toFixed(1) + '%';
        c.style.background = pick(colors);
        c.style.width = (5 + Math.random() * 6).toFixed(1) + 'px';
        c.style.height = (8 + Math.random() * 10).toFixed(1) + 'px';
        c.style.animationDuration = (2.2 + Math.random() * 3.4).toFixed(2) + 's';
        c.style.animationDelay = (Math.random() * 2.6).toFixed(2) + 's';
        cf.appendChild(c);
      }
    }
  }
  endEl.classList.remove('lose', 'win');
  void endEl.offsetWidth;
  endEl.classList.add(win ? 'win' : 'lose');
  endEl.classList.remove('hide');

  if (win) {
    // stats count up under the crown
    const kEl = document.getElementById('statKills');
    const dEl = document.getElementById('statDmg');
    const kTo = parseInt(kEl ? kEl.textContent : '0', 10) || 0;
    const dTo = parseInt(dEl ? dEl.textContent : '0', 10) || 0;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / 900);
      const e = 1 - Math.pow(1 - t, 3);
      if (kEl) kEl.textContent = String(Math.round(kTo * e));
      if (dEl) dEl.textContent = String(Math.round(dTo * e));
      if (t < 1) requestAnimationFrame(tick);
    };
    if (kEl) kEl.textContent = '0';
    if (dEl) dEl.textContent = '0';
    requestAnimationFrame(tick);
  }
}

function endMatch(win, killerName) {
  if (state.ended) return;
  state.ended = true;
  state.phase = 'over';
  player.channel = null;
  player.knocked = false;
  hideDownOverlay();
  closeReport();

  const placement = placementNow(!!win);

  let tourRes = null;
  if (state.tourneyId) {
    syncTourPlacement(placement);
    tourRes = recordTourneyGame(!!win, placement, state.tourPoints);
    state.tourneyId = null;
  }

  const endEl = document.getElementById('end');
  document.getElementById('endPlace').textContent = '#' + placement;
  document.getElementById('endTitle').textContent = win ? 'STORM CLEARED' : (isRumble() ? 'DEFEAT' : 'ELIMINATED');

  let sub;
  if (win) {
    sub = isRumble() ? 'YOUR TEAM TOOK THE RUMBLE'
      : isDuos() ? 'LAST TEAM STANDING'
      : 'YOU ARE THE LAST ONE STANDING';
  } else if (isRumble()) {
    sub = 'RED TOOK THE RUMBLE';
  } else {
    sub = 'ELIMINATED BY ' + String(killerName || 'THE STORM').toUpperCase() +
      ' — PLACED #' + placement + ' OF ' + (bots.length + 1);
  }

  let rankRecap = null;
  if (isRanked()) {
    syncRankPlacement(placement);
    const reload = isRankedReload();
    const perKill = reload ? 10 : 12;
    const beforeRp = rankedRp();
    const cutoff = reload ? 8 : 5;
    const lossRp = rankLossFor(rankInfo(beforeRp).tier, reload);
    const killRp = player.kills * perKill;
    const rawGain = state.rpPoints + (state.rpPlaceAwarded === 0 && placement > cutoff ? lossRp : 0);
    setRankedRp(beforeRp + rawGain);
    const gain = rankedRp() - beforeRp;
    saveProfile();
    refreshRank();
    sub += ' · ' + (gain >= 0 ? '+' : '') + gain + ' RP · ' + rankInfo(rankedRp()).name;
    rankRecap = {
      beforeRp, afterRp: rankedRp(), gain, rawGain,
      killRp, placeRp: rawGain - killRp, kills: player.kills, placement, win: !!win,
      perKill, ladder: reload ? 'RELOAD' : 'BATTLE ROYALE',
    };
  }

  if (tourRes) {
    sub += ' · TOURNEY +' + tourRes.pts + ' PTS';
    if (tourRes.done) sub += tourRes.won ? ' · PAID $' + tourRes.prize : ' · NO PAYOUT';
    state.tourneyReturn = true;
  }

  document.getElementById('endSub').textContent = sub;
  document.getElementById('statKills').textContent = player.kills;
  document.getElementById('statDmg').textContent = Math.round(player.damage);
  document.getElementById('statTime').textContent = fmtTime(state.time);

  if (win) {
    state.timeScale = 0.3;
    announce({
      kind: 'good', kicker: 'VICTORY', title: 'STORM CLEARED',
      sub: 'LAST ONE STANDING', icon: CREST_CROWN, dur: 3200,
    });
    setTimeout(() => startVictoryCine(sub, placement, bots.length + 1, rankRecap), 950);
  } else {
    startDeathCine(String(killerName || 'The Storm'), placement, bots.length + 1, rankRecap);
  }
  document.getElementById('respawn').classList.add('hide');
  toggleInventory(false);
  hideVending();
  document.getElementById('touch').classList.add('hide');
  if (document.pointerLockElement) document.exitPointerLock();
  if (win) {
    awardBpXp(500);
    victoryFanfare();
    if (hasBoon('token')) setTimeout(redeemDeepPearl, 1500);
  }
  if (player.spriteId && (player.spriteExtracted || win)) {
    if (!ownsSprite(player.spriteId)) {
      profile.sprites = profile.sprites || {};
      profile.sprites[player.spriteId] = { xp: 0 };
    }
    spriteGainXP(player.spriteId, player.kills * 40 + (win ? 150 : 0) + (placement <= 5 ? 60 : 0));
  }
  if (net.isHost && net.connected) netSend({ t: 'end', win: !!win, killer: killerName || 'The Storm' });
  // The ranked recap now lives inside the cinematic — only the unlock reveals
  // wait for the controls to settle.
  setTimeout(processRevealQueue, state.deathCine ? 2600 : 750);
}

/* The death cinematic: a second of the kill itself, a red gradient wash,
   then the controls slide in at the edges while the middle of the screen
   stays open on the lobby still fighting around your body. The win runs the
   same shape in gold — crown, confetti and a slow count-up. */
let dcTimers = [];

function beginCine() {
  const cine = document.getElementById('deathCine');
  if (!cine) return false;
  cine.classList.remove('on', 'controls', 'win');
  void cine.offsetWidth;
  cine.classList.add('on');
  document.body.classList.add('death-ui');
  shake(0.25);
  dcTimers.push(setTimeout(() => document.getElementById('deathVeil').classList.add('on'), 1000));
  dcTimers.push(setTimeout(() => {
    document.getElementById('deathVeil').classList.add('soft');
    cine.classList.add('controls');
  }, 1800));
  return true;
}

function startDeathCine(killerName, placement, total, rankRecap) {
  state.deathCine = true;
  document.getElementById('dcTitle').textContent = 'ELIMINATED';
  document.getElementById('dcCrest').innerHTML = '';
  document.getElementById('dcConfetti').innerHTML = '';
  document.getElementById('dcHint').textContent = 'WATCHING THE LOBBY · BOTS KEEP FIGHTING';
  document.getElementById('dcKiller').textContent =
    'BY ' + killerName.toUpperCase() + ' — PLACED #' + placement + ' OF ' + total;
  paintCineRank(rankRecap);
  document.getElementById('dcKills').textContent = player.kills;
  document.getElementById('dcDmg').textContent = Math.round(player.damage);
  document.getElementById('dcPlace').textContent = '#' + placement;
  document.getElementById('dcTime').textContent = fmtTime(state.time);
  if (!beginCine()) { showEndScreen(false); return; }
}

function startVictoryCine(subText, placement, total, rankRecap) {
  state.deathCine = true;
  document.getElementById('dcTitle').textContent = 'STORM CLEARED';
  document.getElementById('dcCrest').innerHTML = CREST_CROWN;
  document.getElementById('dcKiller').textContent =
    String(subText || 'LAST ONE STANDING').toUpperCase() + ' — PLACED #' + placement + ' OF ' + total;
  document.getElementById('dcHint').textContent = 'WATCHING THE ISLAND · THE STORM HAS PASSED';
  paintCineRank(rankRecap);
  document.getElementById('deathVeil').classList.add('gold');
  const cf = document.getElementById('dcConfetti');
  cf.innerHTML = '';
  const colors = ['#ffd166', '#ff8a1e', '#ffe9a8', '#7fe3ff', '#ffffff', '#ffb347'];
  for (let i = 0; i < 80; i++) {
    const c = document.createElement('i');
    c.style.left = rand(1, 99).toFixed(1) + '%';
    c.style.background = pick(colors);
    c.style.width = (5 + Math.random() * 6).toFixed(1) + 'px';
    c.style.height = (8 + Math.random() * 10).toFixed(1) + 'px';
    c.style.animationDuration = (2.2 + Math.random() * 3.4).toFixed(2) + 's';
    c.style.animationDelay = (Math.random() * 2.6).toFixed(2) + 's';
    cf.appendChild(c);
  }
  if (!beginCine()) { showEndScreen(true); return; }
  document.getElementById('deathCine').classList.add('win');
  const kEl = document.getElementById('dcKills');
  const dEl = document.getElementById('dcDmg');
  const kTo = player.kills;
  const dTo = Math.round(player.damage);
  const start = performance.now();
  const tick = (now) => {
    const t = Math.min(1, (now - start) / 900);
    const e = 1 - Math.pow(1 - t, 3);
    kEl.textContent = String(Math.round(kTo * e));
    dEl.textContent = String(Math.round(dTo * e));
    if (t < 1) requestAnimationFrame(tick);
  };
  kEl.textContent = '0';
  dEl.textContent = '0';
  requestAnimationFrame(tick);
}

function resetDeathCine() {
  state.deathCine = false;
  dcTimers.forEach(clearTimeout);
  dcTimers = [];
  document.getElementById('deathCine').classList.remove('on', 'controls', 'win');
  document.getElementById('deathVeil').classList.remove('on', 'soft', 'gold');
  document.getElementById('dcConfetti').innerHTML = '';
  document.getElementById('dcRpCell').style.display = 'none';
  document.getElementById('dcRankBanner').classList.add('hide');
  document.body.classList.remove('death-ui');
}

/* The ranked recap folds into the cinematic instead of popping its own card:
   an RP cell in the bottom strip, and a RANK UP / DOWN banner under the title. */
function paintCineRank(d) {
  const cell = document.getElementById('dcRpCell');
  if (!d) { cell.style.display = 'none'; document.getElementById('dcRankBanner').classList.add('hide'); return; }
  const after = rankInfo(d.afterRp);
  const before = rankInfo(d.beforeRp);
  const rpEl = document.getElementById('dcRp');
  rpEl.textContent = (d.gain >= 0 ? '+' : '') + d.gain + ' RP';
  rpEl.classList.toggle('neg', d.gain < 0);
  document.getElementById('dcRank').textContent = after.name + ' · ' + d.ladder;
  cell.style.display = '';
  const banner = document.getElementById('dcRankBanner');
  if (after.tier > before.tier) banner.textContent = 'RANK UP';
  else if (after.tier < before.tier) banner.textContent = 'RANK DOWN';
  else banner.textContent = '';
  banner.classList.toggle('down', after.tier < before.tier);
  banner.classList.toggle('hide', !banner.textContent);
}
document.getElementById('dcMenu').addEventListener('click', () => { audioInit(); backToMenu(); });

function backToMenu() {
  resetDeathCine();
  document.getElementById('end').classList.add('hide');
  document.getElementById('respawn').classList.add('hide');
  document.getElementById('menu').classList.remove('hide');
  document.getElementById('hud').classList.remove('on');
  document.getElementById('touch').classList.add('hide');
  hideDownOverlay();
  hideRankedRecap();
  closeReport();
  hideRareFind();
  const teamScore = document.getElementById('teamScore');
  if (teamScore) teamScore.classList.add('hide');
  const stormInfo = document.getElementById('stormInfo');
  if (stormInfo) stormInfo.classList.remove('hide');
  const quit = document.getElementById('quitBtn');
  if (quit) quit.classList.add('hide');
  toggleInventory(false);
  hideVending();
  switchTab('play');
  if (state.tourneyReturn) {
    state.tourneyReturn = false;
    switchTab('comp');
  }
  refreshWallet();
  state.phase = 'menu';
  state.ended = false;
  state.time = 0;
  state.tourneyId = null;

  clearWorld();
  populateWorld();
  resetStorm();
  player.rig = null;
  player.grappleTo = null;
  player.grappleUntil = 0;
  if (document.pointerLockElement) document.exitPointerLock();
  setTimeout(processRevealQueue, 420);
}

/* ------------------------------------------------------------------------ */
const botRangeEl = document.getElementById('botRange');
const botCountEl = document.getElementById('botCount');

function setBotCount(n) {
  state.botsWanted = clamp(Math.round(n), 10, 40);
  botRangeEl.value = String(state.botsWanted);
  botCountEl.textContent = state.botsWanted;
  document.querySelectorAll('.mcount').forEach((el) => {
    el.textContent = String(state.botsWanted);
  });
  const def = modeDef();
  const q = document.getElementById('queueMode');
  if (q && def.queue) q.textContent = def.short + ' — ' + def.queue(state.botsWanted);
}
botRangeEl.addEventListener('input', () => setBotCount(parseInt(botRangeEl.value, 10)));
document.getElementById('botMinus').addEventListener('click', () => { setBotCount(state.botsWanted - 1); sfx('reload'); });
document.getElementById('botPlus').addEventListener('click', () => { setBotCount(state.botsWanted + 1); sfx('reload'); });

/* ---------------- game mode selection ---------------- */
function setMode(m) {
  state.mode = MODE_KEYS.indexOf(m) >= 0 ? m : 'br';
  // OG mode reskins the whole interface to the navy day-one build.
  document.body.classList.toggle('og-ui', state.mode === 'og');
  const tag = document.querySelector('.tagline');
  if (tag) tag.innerHTML = state.mode === 'og' ? 'OG BUILD · <b>v1.0.0</b>' : 'SEASON <b>9</b>';
  const def = modeDef();
  document.querySelectorAll('.modeBtn').forEach((b) => {
    b.classList.toggle('active', b.dataset.mode === state.mode);
  });
  const seat = document.getElementById('botSeatEl');
  if (seat) seat.classList.toggle('hide', !def.adjustable);
  const info = document.getElementById('reloadInfo');
  if (info) {
    info.classList.toggle('hide', !def.rules);
    const box = info.querySelector('.reloadRules');
    if (box && def.rules) box.innerHTML = def.rules.map((r) => '<span>' + r + '</span>').join('');
  }
  const q = document.getElementById('queueMode');
  if (q) {
    const n = plannedBotCount();
    q.textContent = def.short + ' — ' + (def.queue ? def.queue(n) : 'FIRST TO ' + RUMBLE_TARGET);
  }
  const sub = document.getElementById('queueSub');
  if (sub) sub.textContent = def.desc;
  const mb = document.getElementById('mbMode');
  if (mb) mb.textContent = def.name.toUpperCase();
  const menuEl = document.getElementById('menu');
  if (menuEl) menuEl.classList.remove('modesOpen');
  refreshRank();
}

/* ---------------- versioning ----------------
   MAJOR . MINOR . PATCH — this is the official build now.
   MAJOR is the season number: Season 9 ships on 9.x, and 9.0.0 is the launch.
   - minor goes up for a big update (9.0.0 -> 9.1.0)
   - patch goes up for a small one (9.0.0 -> 9.0.1)
   The numbers are plain and never roll over: 9.9.0 is followed by 9.10.0.
   VERSION_PREV is always the version string this build replaced, and the
   notes card is rewritten with every release so it shows only that update.
   ------------------------------------------------- */
const VERSION = { major: 9, minor: 0, patch: 0 };
const VERSION_PREV = '8.4.9';

function versionString() {
  return VERSION.major + '.' + VERSION.minor + '.' + VERSION.patch;
}

function setVersionUI() {
  const v = 'v' + versionString();
  document.querySelectorAll('#verTag, #wnVersion').forEach((el) => {
    el.textContent = v;
  });
  const hist = document.getElementById('wnHist');
  if (hist) hist.textContent = 'FROM v' + VERSION_PREV;
  const lvl = document.getElementById('wnLevel');
  if (lvl) lvl.textContent = (VERSION.minor === 0 && VERSION.patch === 0) ? 'SEASON LAUNCH'
    : VERSION.patch === 0 ? 'MAJOR UPDATE' : 'SMALL UPDATE';
}

/* ---------------- launch gate ----------------
   The game is locked until Season 9 opens: 08:30 PST on Monday 23 November
   2026, one fixed instant so every clock agrees. Until then the gate is the
   only thing on screen, and the moment the instant passes it lifts by itself
   without a reload. */
const LAUNCH_AT = new Date('2026-11-23T08:30:00-08:00').getTime();

function launchMsLeft() { return LAUNCH_AT - Date.now(); }
function seasonIsClosed() { return launchMsLeft() > 0; }   // locked before launch

function fmtCountdown(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => (n < 10 ? '0' + n : String(n));
  return d + 'D ' + pad(h) + 'H ' + pad(m) + 'M ' + pad(s) + 'S';
}

function updateSeasonTimer() {
  const ms = launchMsLeft();
  const clock = document.getElementById('scClock');
  if (clock) clock.textContent = ms > 0 ? fmtCountdown(ms) : 'THE DOORS ARE OPEN';
  const el = document.getElementById('seasonTimer');
  if (!el) return;
  if (ms <= 0) {
    if (el.dataset.done !== '1') {
      el.dataset.done = '1';
      el.innerHTML = 'SEASON 9 · LIVE';
    }
    return;
  }
  const totalH = Math.floor(ms / 3600000);
  const text = 'SEASON 9 OPENS IN <b>' + Math.floor(totalH / 24) + 'D ' + (totalH % 24) + 'H</b>';
  if (el.dataset.t !== text) {
    el.dataset.t = text;
    el.innerHTML = text;
  }
}

function showSeasonClosed() {
  const el = document.getElementById('seasonClosed');
  if (el) el.classList.remove('hide');
  const menu = document.getElementById('menu');
  if (menu) menu.classList.add('hide');
  const end = document.getElementById('end');
  if (end) end.classList.add('hide');
  const hud = document.getElementById('hud');
  if (hud) hud.classList.remove('on');
  const wn = document.getElementById('whatsNew');
  if (wn) wn.classList.add('hide');
}

/* One tick a second drives both the gate clock and the lobby countdown, and
   lifts the gate on its own when the launch instant passes. */
function tickLaunchGate() {
  updateSeasonTimer();
  if (!seasonIsClosed()) {
    const el = document.getElementById('seasonClosed');
    if (el && !el.classList.contains('hide')) {
      el.classList.add('hide');
      const menu = document.getElementById('menu');
      if (menu) menu.classList.remove('hide');
    }
  }
}

updateSeasonTimer();
setInterval(tickLaunchGate, 1000);

/* =========================================================================
   PROFILE · V-BUCKS · COSMETICS
   ========================================================================= */
const SKINS = [
  { id: 'default', name: 'Recruit', shirt: 0x2f7fd8, pants: 0x2a3342, skin: 0xe8b98a, accent: 0x1b2a40, rarity: 0 },
  { id: 'ember', name: 'Ember Cloak', shirt: 0xe25822, pants: 0x2b1a12, skin: 0xd8a878, accent: 0x3a1408, rarity: 3, price: 1200 },
  { id: 'tundra', name: 'Tundra Scout', shirt: 0x9fd8f0, pants: 0x2f4a5a, skin: 0xf0c9a0, accent: 0x2b3d4a, rarity: 2, price: 800 },
  { id: 'venom', name: 'Venom Strike', shirt: 0x5ad63a, pants: 0x1d2b1a, skin: 0x9fd8a0, accent: 0x14200f, rarity: 3, price: 1200 },
  { id: 'royal', name: 'Royal Guard', shirt: 0x8b5cf6, pants: 0x2a1e4a, skin: 0xe8b98a, accent: 0x3a2a66, rarity: 4, price: 1500 },
  { id: 'frost', name: 'Frostbite', shirt: 0x7fd0ff, pants: 0x253a4a, skin: 0xf0c9a0, accent: 0x1a2a3a, rarity: 2, price: 800 },
  { id: 'shadow', name: 'Shadow Ops', shirt: 0x2e3440, pants: 0x15181e, skin: 0xd8a878, accent: 0x0d0f13, rarity: 3, price: 1200 },
  { id: 'neon', name: 'Neon Pulse', shirt: 0xff3fa4, pants: 0x1a0f1f, skin: 0xe8b98a, accent: 0x3a0a28, rarity: 4, price: 1500 },
  { id: 'bp1', name: 'Storm Runner', shirt: 0x3fa9f5, pants: 0x1b2a44, skin: 0xe8b98a, accent: 0x123048, rarity: 2 },
  { id: 'bp2', name: 'Void Walker', shirt: 0x2b1b3a, pants: 0x120a1e, skin: 0xb07a4a, accent: 0x4a2a66, rarity: 3 },
  { id: 'bp3', name: 'Crimson Ace', shirt: 0xc0392b, pants: 0x2b0f0f, skin: 0xf0c9a0, accent: 0x5a1a1a, rarity: 3 },
  { id: 'bp4', name: 'Aurora', shirt: 0x7fe3ff, pants: 0x1d3a4a, skin: 0xd8a878, accent: 0x2a5a6a, rarity: 4 },
  { id: 's3a', name: 'Frost Warden', shirt: 0x8fe3ff, pants: 0x1d3a4a, skin: 0xf0c9a0, accent: 0x2a5a6a, rarity: 2 },
  { id: 's3b', name: 'Neon Ronin', shirt: 0xff3fa4, pants: 0x20101e, skin: 0xe8b98a, accent: 0x40102a, rarity: 3 },
  { id: 's3c', name: 'Storm Sage', shirt: 0x6bd0ff, pants: 0x243a52, skin: 0xb07a4a, accent: 0x14304a, rarity: 3 },
  { id: 's3d', name: 'Crimson Vanguard', shirt: 0xc0392b, pants: 0x2b0f0f, skin: 0xd8a878, accent: 0x5a1a1a, rarity: 4 },
  { id: 's3e', name: 'Mythic Core', shirt: 0xffc844, pants: 0x3a2a08, skin: 0xe8b98a, accent: 0x7a5a10, rarity: 4 },
  // Season 4 battle pass
  { id: 's4a', name: 'Ember Warden', shirt: 0xff7a3d, pants: 0x2b1508, skin: 0xe8b98a, accent: 0x5a2208, rarity: 2 },
  { id: 's4b', name: 'Glacier Ops', shirt: 0x7fd0ff, pants: 0x1d3a4a, skin: 0xf0c9a0, accent: 0x1a3040, rarity: 3 },
  { id: 's4c', name: 'Venom Reign', shirt: 0x8dff5a, pants: 0x1a2b12, skin: 0x9fd8a0, accent: 0x14200f, rarity: 3 },
  { id: 's4d', name: 'Solar Flare', shirt: 0xffc844, pants: 0x3a2a08, skin: 0xe8b98a, accent: 0x7a5a10, rarity: 4 },
  { id: 's4e', name: 'Obsidian Prime', shirt: 0x2b2f3a, pants: 0x0f1116, skin: 0xd8a878, accent: 0x5eead4, rarity: 4 },
  // Season 5 battle pass
  { id: 's5a', name: 'Rift Marauder', shirt: 0x5b7cff, pants: 0x141a2e, skin: 0xe8b98a, accent: 0x2a3a6a, rarity: 2 },
  { id: 's5b', name: 'Ashfall', shirt: 0x8a94a6, pants: 0x1c2028, skin: 0xd8a878, accent: 0x3b4552, rarity: 3 },
  { id: 's5c', name: 'Volt Ranger', shirt: 0x7dffb0, pants: 0x123023, skin: 0xb07a4a, accent: 0x1e5a3a, rarity: 3 },
  { id: 's5d', name: 'Solar Sentinel', shirt: 0xffd23f, pants: 0x3a2d08, skin: 0xf0c9a0, accent: 0x7a5c10, rarity: 4 },
  { id: 's5e', name: 'Nightfall Prime', shirt: 0x2b2f5a, pants: 0x0f1120, skin: 0xb07a4a, accent: 0xa06bff, rarity: 4 },
  // Season 6 battle pass — the island's own materials
  { id: 's6a', name: 'Null Courier', shirt: 0x2a6f7a, pants: 0x0f1f24, skin: 0xe8b98a, accent: 0x4ff0d0, rarity: 2 },
  { id: 's6b', name: 'Circuit Fold', shirt: 0x3a4a5e, pants: 0x141a24, skin: 0xd8a878, accent: 0x9fe8ff, rarity: 3 },
  { id: 's6c', name: 'Helix Runner', shirt: 0x1f4b45, pants: 0x0e2020, skin: 0xb07a4a, accent: 0xc6ff4a, rarity: 3 },
  { id: 's6d', name: 'Prism Warden', shirt: 0x5e4a8e, pants: 0x17122a, skin: 0xf0c9a0, accent: 0xff5ea8, rarity: 4 },
  { id: 's6e', name: 'Zero Signal', shirt: 0x111820, pants: 0x0a0e13, skin: 0xd8a878, accent: 0x6dffd8, rarity: 4 },
  { id: 's7a', name: 'Salt Wake', shirt: 0x2f8f9a, pants: 0x123236, skin: 0xe8b98a, accent: 0x5fe0d0, rarity: 2 },
  { id: 's7b', name: 'Tar Hand', shirt: 0x3a3a44, pants: 0x16161c, skin: 0xb07a4a, accent: 0xffc844, rarity: 3 },
  { id: 's7c', name: 'Red Sail', shirt: 0xb03a34, pants: 0x2b1210, skin: 0xf0c9a0, accent: 0xe8dcc0, rarity: 3 },
  { id: 's7d', name: 'Kraken Mark', shirt: 0x1f5a6b, pants: 0x0d2530, skin: 0x9fd8c0, accent: 0xc6ff4a, rarity: 4 },
  { id: 's7e', name: "Dead Man's Toll", shirt: 0x14181c, pants: 0x0a0c0f, skin: 0xd8cbb0, accent: 0xffc844, rarity: 4 },
  // Season 7 item shop rotation
  { id: 'shop_corsair', name: 'Corsair', shirt: 0x2b4a6b, pants: 0x101c2b, skin: 0xe8b98a, accent: 0xffc844, rarity: 3, price: 1200, fresh: true },
  { id: 'shop_galleon', name: 'Galleon Warden', shirt: 0x6b4a2e, pants: 0x2b1c10, skin: 0xd8a878, accent: 0xe8dcc0, rarity: 3, price: 1200, fresh: true },
  { id: 'shop_powder', name: 'Powder Monkey', shirt: 0xffa63d, pants: 0x3a2208, skin: 0xb07a4a, accent: 0x8a2f2f, rarity: 2, price: 800, fresh: true },
  { id: 'shop_bonecoin', name: 'Bonecrown', shirt: 0xe8e2cf, pants: 0x2a2a2e, skin: 0x9fd8c0, accent: 0xffc844, rarity: 4, price: 1500, fresh: true },
  // Season 5 item shop rotation
  { id: 'shop_rift', name: 'Riftwalker', shirt: 0x7b6bff, pants: 0x161228, skin: 0xe8b98a, accent: 0x3a2a7a, rarity: 3, price: 1200, fresh: true },
  { id: 'shop_tide', name: 'Tide Breaker', shirt: 0x39c6c0, pants: 0x0f2a2a, skin: 0xf0c9a0, accent: 0x1a4a48, rarity: 3, price: 1200, fresh: true },
  { id: 'shop_sun', name: 'Sunstrike', shirt: 0xffa63d, pants: 0x3a2208, skin: 0xd8a878, accent: 0x7a3a08, rarity: 2, price: 800, fresh: true },
  { id: 'shop_hoar', name: 'Hoarfrost', shirt: 0xd8f4ff, pants: 0x243a4a, skin: 0xf0c9a0, accent: 0x6ab8d8, rarity: 4, price: 1500, fresh: true },
  { id: 'shop_grave', name: 'Grave Warden', shirt: 0x4a5a68, pants: 0x161a20, skin: 0xb07a4a, accent: 0x8dff5a, rarity: 4, price: 1500, fresh: true },
  { id: 'shop_pulse', name: 'Pulse Gambit', shirt: 0xff3fa4, pants: 0x1a0f1f, skin: 0xe8b98a, accent: 0x6b2fff, rarity: 2, price: 800, fresh: true },
  // Last season's rotation — still owned by whoever bought them.
  { id: 'shop_dune', name: 'Dune Raider', shirt: 0xd8b06a, pants: 0x4a3a1e, skin: 0xb07a4a, accent: 0x2a2010, rarity: 2, price: 800 },
  { id: 'shop_coral', name: 'Coral Drift', shirt: 0xff8fa3, pants: 0x3a1a26, skin: 0xf0c9a0, accent: 0x5a2030, rarity: 3, price: 1200 },
  { id: 'shop_verdant', name: 'Verdant Ghost', shirt: 0x6bd07f, pants: 0x1d3a26, skin: 0xd8a878, accent: 0x103018, rarity: 3, price: 1200 },
  { id: 'shop_ice', name: 'Ice Monarch', shirt: 0xcfefff, pants: 0x2a4a5a, skin: 0xf0c9a0, accent: 0x1a3040, rarity: 4, price: 1500 },
  { id: 'shop_cyber', name: 'Cyber Wraith', shirt: 0x9b5cff, pants: 0x18122a, skin: 0xb07a4a, accent: 0x2a1a4a, rarity: 4, price: 1500 },
  { id: 'shop_ronin', name: 'Ash Ronin', shirt: 0x6f7787, pants: 0x22262e, skin: 0xd8a878, accent: 0x3a3f4a, rarity: 2, price: 800 },
];

/* The shop is a rotation now: only this season's featured outfits are on sale. */
const SHOP_ITEMS = SKINS.filter((s) => s.price && s.fresh);

const BP_TIERS = [
  { xp: 250, type: 'vb', amount: 100, name: '100 V-BUCKS' },
  { xp: 500, type: 'skin', id: 's7a', name: 'Salt Wake' },
  { xp: 800, type: 'vb', amount: 150, name: '150 V-BUCKS' },
  { xp: 1100, type: 'skin', id: 's7b', name: 'Tar Hand' },
  { xp: 1450, type: 'vb', amount: 200, name: '200 V-BUCKS' },
  { xp: 1800, type: 'skin', id: 's7c', name: 'Red Sail' },
  { xp: 2200, type: 'vb', amount: 250, name: '250 V-BUCKS' },
  { xp: 2600, type: 'skin', id: 's7d', name: 'Kraken Mark' },
  { xp: 3000, type: 'vb', amount: 300, name: '300 V-BUCKS' },
  { xp: 3500, type: 'skin', id: 's7e', name: "Dead Man's Toll" },
];
const BP_COST = 1000;
const PROFILE_KEY = 'stormfall.profile.v1';

const SEASON = 7;

const TOURNEY_GAMES = 3;

/* Easier modes pay less: the prize is the tournament's base times this. */
const TOURNEY_MODE_MULT = { br: 1, reload: 0.85, blitz: 0.7, gungame: 0.8, duos: 1.15 };

const TOURNAMENTS = [
  { id: 'rookie', name: 'ROOKIE CUP', modes: ['br', 'blitz', 'reload'], tier: 0, prize: 750, qualify: 8, field: 12 },
  { id: 'blitzbrawl', name: 'BLITZ BRAWL', modes: ['blitz', 'gungame'], tier: 0, prize: 1200, qualify: 6, field: 10 },
  { id: 'reloadrush', name: 'RELOAD RUSH', modes: ['reload', 'br'], tier: 1, prize: 2000, qualify: 5, field: 10 },
  { id: 'duoduel', name: 'DUO DUEL', modes: ['duos', 'reload'], tier: 2, prize: 3000, qualify: 4, field: 8 },
  { id: 'gunguantlet', name: 'GUN GAUNTLET', modes: ['gungame', 'duos'], tier: 3, prize: 4500, qualify: 3, field: 8 },
  { id: 'eliteseries', name: 'ELITE SERIES', modes: ['br', 'duos', 'gungame'], tier: 5, prize: 8000, qualify: 2, field: 8 },
  { id: 'unrealmasters', name: 'UNREAL MASTERS', modes: ['br', 'duos'], tier: 7, prize: 20000, qualify: 1, field: 8 },
];

function tourneyDef(id) {
  for (let i = 0; i < TOURNAMENTS.length; i++) if (TOURNAMENTS[i].id === id) return TOURNAMENTS[i];
  return null;
}

function tourneyModeFor(def) {
  const pickMode = profile.tourneyModes && profile.tourneyModes[def.id];
  return def.modes.indexOf(pickMode) >= 0 ? pickMode : def.modes[0];
}

function tourneyPrizeFor(def, mode) {
  return Math.round(def.prize * (TOURNEY_MODE_MULT[mode] || 1));
}

/* Bump this id to wipe every account's V-Bucks once, on next load. */
const VB_RESET_ID = 'wipe-6.5.3';

function defaultProfile() {
  return {
    vbucks: 0, vbReset: VB_RESET_ID, owned: ['default'], equipped: 'default',
    battlePass: false, bpXp: 0, claimed: [], deepPearl: false,
    sprites: {}, sprite: '', spritePicked: false,
    pocket: 'shock',
    rankRp: 0,
    reloadRp: 0,
    cash: 0,
    tourney: null,
    tourneyModes: {},
    mods: {},
    season: SEASON,
    banUntil: 0,
    keys: {},
    settings: { sens: 1, fps: false, dmg: true, autoSprint: false, perf: false },
  };
}

function loadProfile() {
  let p = null;
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) p = JSON.parse(raw);
  } catch (e) { /* ignore */ }
  return loadProfileFrom(p);
}

/* Builds a profile from any saved object: this device's, or the account's. */
function loadProfileFrom(p) {
  const base = defaultProfile();
  try {
    if (p && typeof p === 'object') {
      {
        base.vbucks = Math.max(0, Math.floor(p.vbucks || 0));
        base.owned = Array.isArray(p.owned) ? p.owned : ['default'];
        base.equipped = p.equipped || 'default';
        base.pocket = p.pocket || 'shock';
        base.rankRp = Math.max(0, Math.floor(p.rankRp || 0));
        base.reloadRp = Math.max(0, Math.floor(p.reloadRp || 0));
        base.cash = Math.max(0, Math.floor(p.cash || 0));
        base.tourney = normalizeTourney(p.tourney);
        base.tourneyModes = (p.tourneyModes && typeof p.tourneyModes === 'object') ? p.tourneyModes : {};
        base.mods = (p.mods && typeof p.mods === 'object') ? p.mods : {};
        base.banUntil = Math.max(0, Math.floor(p.banUntil || 0));
        base.vbReset = p.vbReset || '';
        base.settings = Object.assign({ sens: 1, fps: false, dmg: true, autoSprint: false }, p.settings || {});
        base.keys = (p.keys && typeof p.keys === 'object') ? p.keys : {};
        base.sprites = (p.sprites && typeof p.sprites === 'object') ? p.sprites : {};
        base.sprite = typeof p.sprite === 'string' ? p.sprite : '';
        base.spritePicked = !!p.spritePicked;
        base.deepPearl = !!(p.deepPearl || p.pirateToken);
        if (p.season === SEASON) {
          base.battlePass = !!p.battlePass;
          base.bpXp = Math.max(0, p.bpXp || 0);
          base.claimed = Array.isArray(p.claimed) ? p.claimed : [];
        } else {
          base.rankRp = 0;
          base.reloadRp = 0;
        }
      }
    }
  } catch (e) { /* ignore */ }
  if (base.owned.indexOf('default') < 0) base.owned.push('default');
  return base;
}

let profile = loadProfile();

/* One-time wipe: every account starts this build with an empty V-Bucks balance. */
if (profile.vbReset !== VB_RESET_ID) {
  profile.vbucks = 0;
  profile.vbReset = VB_RESET_ID;
  saveProfile();
}

function saveProfile() {
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch (e) { /* ignore */ }
  // the account block is declared further down the module; skip until it exists
  if (typeof scheduleAccountSave === 'function') scheduleAccountSave();
}

function skinById(id) {
  for (let i = 0; i < SKINS.length; i++) if (SKINS[i].id === id) return SKINS[i];
  return SKINS[0];
}
function equippedSkin() { return skinById(profile.equipped); }
function ownsSkin(id) { return profile.owned.indexOf(id) >= 0; }
function bpTierCount() {
  let n = 0;
  for (let i = 0; i < BP_TIERS.length; i++) if (profile.bpXp >= BP_TIERS[i].xp) n++;
  return n;
}

function refreshWallet() {
  refreshCash();
  const el = document.getElementById('vbAmount');
  if (el) el.textContent = String(profile.vbucks);
  const buy = document.getElementById('buyPassBtn');
  if (buy) {
    if (profile.battlePass) {
      buy.textContent = 'BATTLE PASS OWNED';
      buy.disabled = true;
      buy.classList.add('owned');
    } else {
      buy.textContent = 'BUY BATTLE PASS · 1000 V-BUCKS';
      buy.disabled = false;
      buy.classList.remove('owned');
    }
  }
  const pcSkin = document.getElementById('pcSkin');
  const pcAvatar = document.getElementById('pcAvatar');
  const heroFig = document.getElementById('lobbyHeroFig');
  const heroName = document.getElementById('lobbyHeroName');
  if (pcSkin) {
    const sk = equippedSkin();
    pcSkin.textContent = sk.name.toUpperCase();
    if (pcAvatar && pcAvatar.dataset.skin !== sk.id) {
      pcAvatar.dataset.skin = sk.id;
      pcAvatar.innerHTML = miniHTML(sk);
    }
    if (heroFig && heroFig.dataset.skin !== sk.id) {
      heroFig.dataset.skin = sk.id;
      heroFig.innerHTML = miniHTML(sk);
    }
    if (heroName) heroName.textContent = sk.name.toUpperCase();
  }
}

function refreshRank() {
  const rpv = rankedRp();
  const info = rankInfo(rpv);
  const crest = document.getElementById('rankCrest');
  const name = document.getElementById('rankName');
  const rp = document.getElementById('rankRp');
  const fill = document.getElementById('rankFill');
  if (crest) paintCrest(crest, info);
  if (name) name.textContent = info.name;
  if (rp) rp.textContent = rpv + ' RP';
  if (fill) fill.style.width = (info.progress * 100).toFixed(1) + '%';
  const lbl = document.querySelector('#rankPanel .seatLabel');
  if (lbl) lbl.textContent = isRankedReload() ? 'RELOAD RANK' : 'RANK';
}

function renderMods() {
  document.querySelectorAll('.modChip').forEach((c) => {
    c.classList.toggle('on', !!(profile.mods && profile.mods[c.dataset.mod]));
  });
}
document.querySelectorAll('.modChip').forEach((c) => {
  c.addEventListener('click', () => {
    profile.mods = profile.mods || {};
    profile.mods[c.dataset.mod] = !profile.mods[c.dataset.mod];
    saveProfile();
    state.mods = Object.assign({}, profile.mods);
    renderMods();
    audioInit();
    sfx('switch');
  });
});

/* ---------------- settings · graphics ---------------- */

/* Shadows are off and the render target is 0.8x on every device now, so the
   graphics ladder has one rung. Performance mode only touches the interface. */
function applyGraphics() {
  try {
    renderer.shadowMap.enabled = false;
    sun.castShadow = false;
    renderer.setPixelRatio(PERF_PIXEL_RATIO * pixelScale);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  } catch (e) { /* renderer not ready yet */ }
}

function settingOn(key) {
  return !!(profile.settings && profile.settings[key]);
}

function renderOpts() {
  document.querySelectorAll('.optChip').forEach((c) => {
    c.classList.toggle('on', settingOn(c.dataset.opt));
  });
  const switches = { perfSwitch: 'perf', sprintSwitch: 'autoSprint' };
  Object.keys(switches).forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.setAttribute('aria-checked', settingOn(switches[id]) ? 'true' : 'false');
  });
  const stateEl = document.getElementById('settingsState');
  if (stateEl) stateEl.textContent = settingOn('perf') ? 'GRAPHICS: PERFORMANCE' : 'GRAPHICS: STANDARD';
}

function applyOpts() {
  document.body.classList.toggle('perf', settingOn('perf'));
  applyGraphics();
}

function setSetting(key, on) {
  profile.settings = profile.settings || {};
  profile.settings[key] = !!on;
  saveProfile();
  renderOpts();
  applyOpts();
  audioInit();
  sfx('switch');
}

document.querySelectorAll('.optChip').forEach((c) => {
  c.addEventListener('click', () => setSetting(c.dataset.opt, !settingOn(c.dataset.opt)));
});
const perfSwitchEl = document.getElementById('perfSwitch');
if (perfSwitchEl) perfSwitchEl.addEventListener('click', () => setSetting('perf', !settingOn('perf')));
const sprintSwitchEl = document.getElementById('sprintSwitch');
if (sprintSwitchEl) sprintSwitchEl.addEventListener('click', () => setSetting('autoSprint', !settingOn('autoSprint')));

/* ---------------- keybinds + fullscreen ---------------- */
function renderControlHints() {
  document.querySelectorAll('[data-bind]').forEach((el) => {
    const ids = String(el.dataset.bind).split(',');
    el.textContent = ids.map((id) => codeLabel(bindOf(id))).join(' ');
  });
}

function renderKeybinds() {
  const el = document.getElementById('bindList');
  if (!el) return;
  el.innerHTML = KEY_ACTIONS.map((a) =>
    '<div class="bindRow"><span class="bindLabel">' + a.label + '</span>' +
    '<button class="bindKey' + (keyCapture === a.id ? ' wait' : '') + '" data-bindkey="' + a.id + '">' +
    (keyCapture === a.id ? 'PRESS…' : codeLabel(bindOf(a.id))) + '</button></div>'
  ).join('');
  el.querySelectorAll('.bindKey').forEach((b) => {
    b.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      beginKeyCapture(b.dataset.bindkey);
    });
  });
}

function setBind(action, code) {
  profile.keys = profile.keys || {};
  for (let i = 0; i < KEY_ACTIONS.length; i++) {
    const id = KEY_ACTIONS[i].id;
    if (id !== action && bindOf(id) === code) delete profile.keys[id];
  }
  profile.keys[action] = code;
  saveProfile();
  for (const k in keys) keys[k] = false;
  updateMoveFromKeys();
  renderControlHints();
  sfx('switch');
}

function beginKeyCapture(action) {
  keyCapture = action;
  renderKeybinds();
  const finish = () => {
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('mousedown', onMouse, true);
    keyCapture = null;
    renderKeybinds();
  };
  function onKey(e) {
    e.preventDefault();
    e.stopPropagation();
    if (e.code !== 'Escape') setBind(action, e.code);
    finish();
  }
  function onMouse(e) {
    if (e.button === 1) return;
    e.preventDefault();
    e.stopPropagation();
    setBind(action, 'Mouse' + e.button);
    finish();
  }
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('mousedown', onMouse, true);
}

const bindResetEl = document.getElementById('bindReset');
if (bindResetEl) {
  bindResetEl.addEventListener('click', () => {
    profile.keys = {};
    saveProfile();
    for (const k in keys) keys[k] = false;
    updateMoveFromKeys();
    renderKeybinds();
    renderControlHints();
    sfx('switch');
  });
}

/* The plain one: the site itself in a new tab, address bar and all. */
function openFullscreenTab() {
  const base = location.href.split('#')[0];
  const w = window.open(base + '#fullscreen', '_blank');
  if (!w) toast('ALLOW POP-UPS TO PLAY FULLSCREEN', 'sub');
}

/* Opens a genuinely blank tab — about:blank — and puts the real game in a
   full-viewport frame inside it. The frame is what loads the 3D engine, so the
   blank document never has to resolve the module import itself, which is the
   part that used to fail and throw the "engine couldn't be loaded" screen. */
function openFullscreenBlank() {
  const base = location.href.split('#')[0];
  const w = window.open('about:blank', '_blank');
  if (!w) { toast('ALLOW POP-UPS TO PLAY FULLSCREEN', 'sub'); return; }
  const safe = base.replace(/"/g, '&quot;');
  const shell = '<!DOCTYPE html><html><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover">' +
    '<title>Stormfall</title>' +
    '<style>html,body{margin:0;padding:0;height:100%;overflow:hidden;background:#05070a}' +
    'iframe{display:block;width:100%;height:100%;border:0}</style></head><body>' +
    '<iframe id="gameFrame" src="' + safe + '#fullscreen" allow="fullscreen; autoplay; pointer-lock" allowfullscreen></iframe>' +
    '</body></html>';
  try {
    w.document.open();
    w.document.write(shell);
    w.document.close();
  } catch (e) {
    try { w.location.href = base + '#fullscreen'; } catch (e2) { try { w.close(); } catch (e3) { /* ignore */ } }
    return;
  }
  // If the frame never navigated away from about:blank it was blocked, so send
  // the tab straight at the game instead of leaving a black rectangle.
  setTimeout(() => {
    let blocked = false;
    try {
      const f = w.document.getElementById('gameFrame');
      const href = (f && f.contentWindow) ? String(f.contentWindow.location.href) : '';
      blocked = !href || href.indexOf('about:blank') === 0;
    } catch (e) { blocked = false; }
    if (blocked) {
      try { w.location.href = base + '#fullscreen'; } catch (e) { /* tab closed */ }
    }
  }, 4000);
}

/* A tab opened by that button asks for the screen once the player actually
   touches it, which is when browsers allow the request. */
function maybeGoFullscreen() {
  if (location.hash !== '#fullscreen') return;
  const go = () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        const p = document.documentElement.requestFullscreen();
        if (p && p.catch) p.catch(() => {});
      }
    } catch (e) { /* the tab still plays without fullscreen */ }
  };
  window.addEventListener('pointerdown', go, { once: true });
  window.addEventListener('keydown', go, { once: true });
  setTimeout(go, 800);
}
maybeGoFullscreen();

const fsBlankEl = document.getElementById('fsLaunchBlank');
if (fsBlankEl) fsBlankEl.addEventListener('click', openFullscreenBlank);
const fsTabEl = document.getElementById('fsLaunchTab');
if (fsTabEl) fsTabEl.addEventListener('click', openFullscreenTab);

/* Deep in settings: wipe both ranked ladders back to Bronze I. */
const rankResetBtn = document.getElementById('rankResetBtn');
if (rankResetBtn) {
  let rankArmTimer = 0;
  const disarm = () => {
    rankResetBtn.classList.remove('armed');
    rankResetBtn.textContent = 'RESET MY RANKS';
  };
  rankResetBtn.addEventListener('click', () => {
    if (!rankResetBtn.classList.contains('armed')) {
      rankResetBtn.classList.add('armed');
      rankResetBtn.textContent = 'CLICK AGAIN TO WIPE YOUR RANKS';
      clearTimeout(rankArmTimer);
      rankArmTimer = setTimeout(disarm, 3500);
      return;
    }
    clearTimeout(rankArmTimer);
    disarm();
    profile.rankRp = 0;
    profile.reloadRp = 0;
    saveProfile();
    refreshRank();
    renderCompetitive();
    sfx('switch');
    toast('RANKS RESET · BRONZE I', 'sub');
  });
}

renderKeybinds();
renderControlHints();

/* =========================================================================
   COMPETITIVE · TOURNAMENTS · CASH
   ========================================================================= */

const CASH_OFFERS = [
  { cash: 750, vb: 300 },
  { cash: 2000, vb: 900 },
  { cash: 5000, vb: 2500 },
];

function tourneyPlacePts(placement) {
  if (placement === 1) return 25;
  if (placement === 2) return 20;
  if (placement === 3) return 17;
  if (placement <= 5) return 12;
  if (placement <= 10) return 8;
  return 0;
}

function tourneyPointsFor(placement, kills) {
  return tourneyPlacePts(placement) + kills * 3;
}

/* ---------------- live points: tournament + ranked ---------------- */
const ptsFeedEl = document.getElementById('ptsFeed');

function showPointsCard(n, label, detail, kind) {
  if (!ptsFeedEl) return;
  const row = document.createElement('div');
  row.className = 'ptsRow' + (n >= 12 ? ' big' : '') + (kind ? ' ' + kind : '');
  row.innerHTML = '<span class="pAdd">+' + n + '</span><span class="pWhy"><b>' + label + '</b>' +
    (detail ? String(detail).toUpperCase() : '') + '</span>';
  ptsFeedEl.appendChild(row);
  while (ptsFeedEl.childElementCount > 4) ptsFeedEl.firstElementChild.remove();
  setTimeout(() => row.classList.add('out'), 2600);
  setTimeout(() => { if (row.parentNode) row.remove(); }, 3000);
}

function bumpPointsHud() {
  if (!tourneyHudEl) return;
  tourneyHudEl.classList.remove('bump');
  void tourneyHudEl.offsetWidth;
  tourneyHudEl.classList.add('bump');
}

function awardTourPoints(n, label, detail) {
  if (!state.tourneyId || !n) return;
  state.tourPoints += n;
  showPointsCard(n, label, detail, '');
  if (thPtsEl) thPtsEl.textContent = String(((profile.tourney && profile.tourney.pts) || 0) + state.tourPoints);
  bumpPointsHud();
  sfx('pickup');
}

function awardRankPoints(n, label, detail) {
  if (!isRanked() || !n) return;
  state.rpPoints += n;
  showPointsCard(n, label, detail, 'rp');
  if (thPtsEl) thPtsEl.textContent = String(rankedRp() + state.rpPoints);
  bumpPointsHud();
  sfx('pickup');
}

function updateTourPlacement() {
  if (!state.tourneyId || state.ended || !player.alive) return;
  const place = placementNow(false);
  const target = tourneyPlacePts(place);
  if (target <= state.tourPlaceAwarded) return;
  const add = target - state.tourPlaceAwarded;
  state.tourPlaceAwarded = target;
  awardTourPoints(add, place === 1 ? 'WINNER' : place <= 3 ? 'TOP ' + place : 'TOP ' + (place <= 5 ? 5 : 10), '#' + place + ' PLACE');
}

/* Reload places lower but ranks faster: 60 RP for the win, 20 for a top five. */
function rankPlaceTarget(place) {
  if (isRankedReload()) return place === 1 ? 60 : place <= 5 ? 20 : 0;
  return place === 1 ? 75 : place <= 5 ? 20 : 0;
}

function updateRankPlacement() {
  if (!isRanked() || state.ended || !player.alive) return;
  const place = placementNow(false);
  const target = rankPlaceTarget(place);
  if (target <= state.rpPlaceAwarded) return;
  const add = target - state.rpPlaceAwarded;
  state.rpPlaceAwarded = target;
  awardRankPoints(add, place === 1 ? 'WINNER' : 'TOP 5', '#' + place + ' PLACE');
}

/* Ranked and tournament siphon lives with the heal helpers above. */
function syncTourPlacement(placement) {
  if (!state.tourneyId) return;
  const target = tourneyPlacePts(placement);
  if (target > state.tourPlaceAwarded) {
    state.tourPoints += target - state.tourPlaceAwarded;
    state.tourPlaceAwarded = target;
  }
}

function syncRankPlacement(placement) {
  if (!isRanked()) return;
  const target = rankPlaceTarget(placement);
  if (target > state.rpPlaceAwarded) {
    state.rpPoints += target - state.rpPlaceAwarded;
    state.rpPlaceAwarded = target;
  }
}

function tourneyPosition() {
  const t = profile.tourney;
  if (!t) return 0;
  let pos = 1;
  for (let i = 0; i < t.rivals.length; i++) if (t.rivals[i].pts > t.pts) pos++;
  return pos;
}

function normalizeTourney(t) {
  if (!t || typeof t !== 'object' || !tourneyDef(t.id)) return null;
  const rivals = Array.isArray(t.rivals)
    ? t.rivals.filter((r) => r && typeof r.name === 'string')
      .map((r) => ({ name: String(r.name).slice(0, 14), pts: Math.max(0, Math.floor(r.pts || 0)) }))
    : [];
  if (!rivals.length) return null;
  return {
    id: t.id,
    mode: tourneyDef(t.id).modes.indexOf(t.mode) >= 0 ? t.mode : tourneyDef(t.id).modes[0],
    prize: Math.max(0, Math.floor(t.prize || 0)),
    games: clamp(Math.floor(t.games || 0), 0, TOURNEY_GAMES),
    pts: Math.max(0, Math.floor(t.pts || 0)),
    rivals,
    done: !!t.done,
    won: !!t.won,
    paid: Math.max(0, Math.floor(t.paid || 0)),
    position: Math.max(0, Math.floor(t.position || 0)),
  };
}

function refreshCash() {
  const el = document.getElementById('cashAmount');
  if (el) el.textContent = String(profile.cash || 0);
}

function startTournament(id) {
  const def = tourneyDef(id);
  if (!def || profile.tourney) return;
  if (banLeft() > 0) {
    toast('SUSPENDED FOR ' + Math.ceil(banLeft() / 1000) + 's', 'sub');
    sfx('reload');
    return;
  }
  if (rankInfo(profile.rankRp || 0).tier < def.tier) {
    toast('REQUIRES ' + RANKS[def.tier].name, 'sub');
    sfx('reload');
    return;
  }
  const names = BOT_NAMES.slice().sort(() => Math.random() - 0.5);
  const rivals = [];
  for (let i = 0; i < def.field - 1; i++) {
    rivals.push({ name: names[i % names.length] || 'Rival', pts: 0 });
  }
  profile.tourney = {
    id: def.id, mode: tourneyModeFor(def), prize: tourneyPrizeFor(def, tourneyModeFor(def)),
    games: 0, pts: 0, rivals, done: false, won: false, paid: 0, position: 0,
  };
  saveProfile();
  renderCompetitive();
  sfx('unlock');
  toast('ENTERED ' + def.name, 'sub');
}

function playTournamentGame() {
  const t = profile.tourney;
  if (!t || t.done) return;
  if (banLeft() > 0) {
    toast('SUSPENDED FOR ' + Math.ceil(banLeft() / 1000) + 's', 'sub');
    sfx('reload');
    return;
  }
  const def = tourneyDef(t.id);
  if (!def) return;
  state.tourneyId = def.id;
  setMode(t.mode || def.mode || def.modes[0]);
  audioInit();
  showMatchfinder(() => {
    if (!assets.ready) { pendingStart = true; showLoading(); return; }
    startMatch();
  });
}

function recordTourneyGame(win, placement, livePoints) {
  const t = profile.tourney;
  if (!t || t.done) return null;
  const def = tourneyDef(t.id);
  if (!def) return null;

  const pts = livePoints !== undefined
    ? Math.max(0, Math.round(livePoints))
    : tourneyPointsFor(placement, player.kills);
  t.pts += pts;
  t.games++;

  const base = 7 + def.tier * 2;
  for (let i = 0; i < t.rivals.length; i++) {
    t.rivals[i].pts += randInt(Math.max(3, base - 3), base + 9);
  }

  if (t.games >= TOURNEY_GAMES) {
    const finalPos = tourneyPosition();
    t.position = finalPos;
    t.done = true;
    if (finalPos <= def.qualify) {
      const prize = t.prize || tourneyPrizeFor(def, t.mode || def.modes[0]);
      t.won = true;
      t.paid = prize;
      profile.cash += prize;
      playReveal({
        kicker: 'TOURNAMENT PAYOUT',
        title: 'CASH PRIZE',
        name: '$' + prize,
        sub: def.name + ' · FINISHED #' + finalPos,
        art: '<div class="mini"><i class="mHead" style="background:#ffe08a"></i>' +
          '<i class="mBody" style="background:#37d96a"></i><i class="mLegs" style="background:#0b3d22"></i></div>',
      });
    }
  }
  saveProfile();
  refreshCash();
  return {
    pts, games: t.games, total: TOURNEY_GAMES,
    done: t.done, won: t.won, position: t.position,
    prize: t.prize || tourneyPrizeFor(def, t.mode || def.modes[0]), qualify: def.qualify,
  };
}

function buyVbucksWithCash(i) {
  const o = CASH_OFFERS[i];
  if (!o) return;
  if ((profile.cash || 0) < o.cash) { toast('NOT ENOUGH CASH', 'sub'); sfx('reload'); return; }
  profile.cash -= o.cash;
  profile.vbucks += o.vb;
  saveProfile();
  refreshWallet();
  renderCompetitive();
  sfx('purchase');
  toast('+' + o.vb + ' V-BUCKS', 'sub');
}

function renderCompetitive() {
  refreshCash();
  const meta = document.getElementById('compMeta');
  if (meta) meta.textContent = 'BALANCE $' + (profile.cash || 0);

  const ex = document.getElementById('compExchange');
  if (ex) {
    ex.innerHTML = CASH_OFFERS.map((o, i) =>
      '<button class="exBtn" data-offer="' + i + '"' + ((profile.cash || 0) < o.cash ? ' disabled' : '') + '>' +
      '<b>$' + o.cash.toLocaleString() + '</b><span>' + o.vb + ' V-BUCKS</span></button>'
    ).join('');
    ex.querySelectorAll('.exBtn').forEach((b) => {
      b.addEventListener('click', () => buyVbucksWithCash(parseInt(b.dataset.offer, 10)));
    });
  }

  const grid = document.getElementById('compGrid');
  const active = profile.tourney;
  const tier = rankInfo(profile.rankRp || 0).tier;

  if (grid) {
    grid.innerHTML = '';
    for (let i = 0; i < TOURNAMENTS.length; i++) {
      const def = TOURNAMENTS[i];
      const unlocked = tier >= def.tier;
      const mine = !!active && active.id === def.id;
      const card = document.createElement('div');
      card.className = 'card compCard' + (!unlocked ? ' locked' : '') + (mine ? ' equipped' : '');

      let btn = 'ENTER · FREE';
      let dis = !unlocked;
      if (mine) {
        if (active.done) { btn = active.won ? 'PAID · $' + active.paid : 'FINISH · NO PRIZE'; dis = false; }
        else { btn = 'PLAY GAME ' + Math.min(TOURNEY_GAMES, active.games + 1) + '/' + TOURNEY_GAMES; dis = false; }
      } else if (active) {
        btn = 'IN PROGRESS'; dis = true;
      } else if (!unlocked) {
        btn = 'REQUIRES ' + RANKS[def.tier].name; dis = true;
      }

      const mode = mine ? (active.mode || tourneyModeFor(def)) : tourneyModeFor(def);
      const prize = mine ? (active.prize || tourneyPrizeFor(def, mode)) : tourneyPrizeFor(def, mode);
      const modeName = MODE_DEFS[mode] ? MODE_DEFS[mode].name : mode;
      const chips = (!mine && unlocked && !active)
        ? '<div class="tmRow">' + def.modes.map((m) =>
          '<button class="tmChip' + (m === mode ? ' on' : '') + '" data-mode="' + m + '">' +
          (MODE_DEFS[m] ? MODE_DEFS[m].short : m) + '</button>').join('') + '</div>'
        : '';
      card.innerHTML =
        '<div class="rarBar" style="background:' + (mine ? '#4fc3ff' : unlocked ? '#5fd0ff' : '#5a6a7a') + '"></div>' +
        '<div class="cType">' + modeName + '</div>' +
        '<div class="cName">' + def.name + '</div>' +
        '<div class="cPrize">$' + prize.toLocaleString() + '<small>PRIZE</small></div>' +
        '<div class="cReq ' + (unlocked ? 'ok' : 'bad') + '">' + RANKS[def.tier].name + '+ REQUIRED</div>' +
        chips +
        '<div class="cType">' + TOURNEY_GAMES + ' GAMES · TOP ' + def.qualify + ' PAID</div>' +
        (mine ? '<div class="cProg">' + (active.done
          ? (active.won ? 'PAID #' + active.position : 'FINISHED #' + active.position)
          : 'GAME ' + Math.min(TOURNEY_GAMES, active.games + 1) + '/' + TOURNEY_GAMES + ' · ' + active.pts + ' PTS') + '</div>' : '') +
        '<div class="cFoot"><button class="cardBtn' + (mine && !active.done ? ' buy' : '') + '"' + (dis ? ' disabled' : '') + '>' + btn + '</button>' +
        (mine && !active.done ? '<button class="cardBtn ghost" data-left>WITHDRAW</button>' : '') + '</div>';

      card.querySelectorAll('.tmChip').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          profile.tourneyModes = profile.tourneyModes || {};
          profile.tourneyModes[def.id] = btn.dataset.mode;
          saveProfile();
          renderCompetitive();
          sfx('switch');
        });
      });

      const leaveBtn = card.querySelector('.cardBtn.ghost');
      if (leaveBtn) {
        leaveBtn.addEventListener('click', () => {
          profile.tourney = null;
          saveProfile();
          renderCompetitive();
          sfx('switch');
          toast('LEFT THE TOURNAMENT', 'sub');
        });
      }

      const b = card.querySelector('button.cardBtn');      if (!dis && b) {
        b.addEventListener('click', () => {
          audioInit();
          if (mine) {
            if (active.done) {
              profile.tourney = null;
              saveProfile();
              renderCompetitive();
              sfx('switch');
            } else {
              playTournamentGame();
            }
          } else {
            startTournament(def.id);
          }
        });
      }
      grid.appendChild(card);
    }
  }

  const wrap = document.getElementById('compBoardWrap');
  const board = document.getElementById('compBoard');
  if (wrap) wrap.classList.toggle('hide', !active);
  if (board && active) {
    const def = tourneyDef(active.id) || { qualify: 0, prize: 0 };
    const rows = active.rivals.map((r) => ({ name: r.name, pts: r.pts, me: false }));
    rows.push({ name: 'YOU', pts: active.pts, me: true });
    rows.sort((a, b) => (b.pts - a.pts) || (a.me ? -1 : 1));
    board.innerHTML = rows.map((r, i) =>
      '<div class="compRow' + (r.me ? ' me' : '') + (i + 1 > def.qualify ? ' cut' : '') + '">' +
      '<span class="pos">#' + (i + 1) + '</span>' +
      '<span class="nm">' + String(r.name).toUpperCase() + '</span>' +
      '<span class="pts">' + r.pts + '</span></div>'
    ).join('');
    const note = document.getElementById('compPayout');
    if (note) {
      const left = Math.max(0, TOURNEY_GAMES - active.games);
      note.textContent = active.done
        ? (active.won ? 'PAID · $' + active.paid + ' CASH ADDED' : 'FINISHED #' + active.position + ' · NO PAYOUT')
        : 'TOP ' + def.qualify + ' PAID · ' + left + ' GAME' + (left === 1 ? '' : 'S') + ' LEFT';
    }
  }
}

function awardBpXp(n) {
  if (!n) return;
  profile.bpXp += n;
  saveProfile();
  refreshWallet();
  claimBpTiers();
}

/* ---------------- unlock reveal ---------------- */
const revealQueue = [];
let revealActive = false;
let revealTimer = 0;

function playReveal(entry) {
  revealQueue.push(entry);
  processRevealQueue();
}

function processRevealQueue() {
  if (revealActive || !revealQueue.length) return;
  if (state.phase === 'play' || state.phase === 'drop' || state.phase === 'staging' || state.phase === 'bus') return;
  const entry = revealQueue.shift();
  const el = document.getElementById('reveal');
  if (!el) return;
  revealActive = true;
  document.getElementById('revKicker').textContent = entry.kicker || '';
  document.getElementById('revTitle').textContent = entry.title || 'UNLOCKED';
  document.getElementById('revName').textContent = entry.name || '';
  document.getElementById('revSub').textContent = entry.sub || '';
  document.getElementById('revArt').innerHTML = entry.art || '';
  el.classList.remove('hide');
  el.querySelectorAll('.revSpark').forEach((s) => s.remove());
  for (let i = 0; i < 14; i++) {
    const sp = document.createElement('div');
    sp.className = 'revSpark';
    const a = Math.random() * Math.PI * 2;
    const d = 60 + Math.random() * 160;
    sp.style.left = '50%';
    sp.style.top = '50%';
    sp.style.setProperty('--dx', Math.cos(a) * d + 'px');
    sp.style.setProperty('--dy', Math.sin(a) * d + 'px');
    sp.style.animationDelay = (Math.random() * 0.15).toFixed(2) + 's';
    el.appendChild(sp);
  }
  sfx('unlock');
  clearTimeout(revealTimer);
  revealTimer = setTimeout(closeReveal, 4200);
}

function closeReveal() {
  clearTimeout(revealTimer);
  const el = document.getElementById('reveal');
  if (el) el.classList.add('hide');
  revealActive = false;
  if (revealQueue.length) setTimeout(processRevealQueue, 260);
}

/* ---------------- rare chest find — big in-match celebration ---------------- */
let rareFindTimer = 0;

function showRareFind(item, kicker, subLine) {
  const el = document.getElementById('rareFind');
  if (!el) return;
  const token = item.kind === 'token';
  const medal = item.kind === 'boon';
  const mythic = !token && !medal && item.rarity >= R_MYTHIC;
  const ascendant = !mythic && !token && !medal && item.rarity >= R_ASCENDANT;
  el.dataset.tier = token || medal || mythic ? 'mythic' : ascendant ? 'ascendant' : 'exotic';
  el.classList.toggle('noDim', isBlitz());

  const kick = document.getElementById('rfKicker');
  const title = document.getElementById('rfTitle');
  const name = document.getElementById('rfName');
  const sub = document.getElementById('rfSub');
  const art = document.getElementById('rfArt');
  if (kick) kick.textContent = kicker || 'RARE CHEST FIND';
  if (title) title.textContent = token ? 'RARE CHEST FIND' : medal ? 'BOSS DROP' : RARITY[item.rarity].name.toUpperCase() + ' FOUND';
  if (name) name.textContent = token ? 'DEEP PEARL'
    : medal ? BOONS[item.type].name.toUpperCase()
    : (RARITY[item.rarity].name + ' ' + WEAPONS[item.type].name).toUpperCase();
  if (sub) sub.textContent = subLine || (medal ? 'A MEDALLION · GRAB IT BEFORE IT VANISHES'
    : RARITY[item.rarity].name.toUpperCase() + ' · GRAB IT BEFORE IT VANISHES');
  if (art) art.innerHTML = token ? GUN_ICONS.token
    : medal ? (GUN_ICONS[BOONS[item.type].icon] || '')
    : (GUN_ICONS[item.type] || '');

  el.classList.remove('hide');
  el.classList.remove('on');
  void el.offsetWidth;
  el.classList.add('on');

  const sparks = document.getElementById('rfSparks');
  if (sparks) {
    sparks.innerHTML = '';
    for (let i = 0; i < 22; i++) {
      const s = document.createElement('div');
      s.className = 'rfSpark';
      const a = Math.random() * Math.PI * 2;
      const d = 120 + Math.random() * 320;
      s.style.setProperty('--dx', Math.cos(a) * d + 'px');
      s.style.setProperty('--dy', Math.sin(a) * d + 'px');
      s.style.animationDelay = (Math.random() * 0.4).toFixed(2) + 's';
      sparks.appendChild(s);
    }
  }

  sfx('unlock');
  shake(0.25);
  clearTimeout(rareFindTimer);
  rareFindTimer = setTimeout(hideRareFind, 4200);
}

function hideRareFind() {
  clearTimeout(rareFindTimer);
  const el = document.getElementById('rareFind');
  if (el) {
    el.classList.add('hide');
    el.classList.remove('on');
  }
}

/* =========================================================================
   RANKED RECAP — RP swing, progress animation, rank up / down
   ========================================================================= */
let rrToken = 0;

const RR_ARC_LEN = 251.33;

function rrSetFill(pct, animated) {
  const arc = document.getElementById('rrArc');
  if (!arc) return;
  const off = RR_ARC_LEN * (1 - clamp(pct, 0, 100) / 100);
  if (!animated) {
    arc.style.transition = 'none';
    arc.style.strokeDashoffset = off;
    void arc.getBoundingClientRect();
    arc.style.transition = '';
  } else {
    arc.style.strokeDashoffset = off;
  }
}

function rrSparks() {
  const box = document.getElementById('rrSparks');
  if (!box) return;
  box.innerHTML = '';
  for (let i = 0; i < 26; i++) {
    const s = document.createElement('i');
    const a = Math.random() * Math.PI * 2;
    const d = 60 + Math.random() * 110;
    s.style.setProperty('--dx', (Math.cos(a) * d).toFixed(0) + 'px');
    s.style.setProperty('--dy', (Math.sin(a) * d).toFixed(0) + 'px');
    s.style.animationDelay = (Math.random() * 0.25).toFixed(2) + 's';
    box.appendChild(s);
  }
}

function rrCount(fromPct, toPct, ms, token) {
  const el = document.getElementById('rrPct');
  if (!el) return;
  if (fromPct === toPct) { el.textContent = Math.round(toPct) + '%'; return; }
  const t0 = performance.now();
  const step = (now) => {
    if (token !== rrToken) return;
    const t = clamp((now - t0) / Math.max(1, ms), 0, 1);
    const e = 1 - Math.pow(1 - t, 3);
    el.textContent = Math.round(fromPct + (toPct - fromPct) * e) + '%';
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* RP the player still needs for the next tier, and what that tier is called. */
function rrMeta(info) {
  const withinEl = document.getElementById('rrWithin');
  const targetEl = document.getElementById('rrTarget');
  if (withinEl) withinEl.textContent = info.within + ' / ' + info.need + ' RP';
  if (targetEl) {
    targetEl.textContent = info.tier >= RANKS.length - 1
      ? 'TOP OF THE LADDER'
      : 'NEXT: ' + RANKS[Math.min(RANKS.length - 1, info.tier + 1)].name + ' I';
  }
}

/* The big RP number counts up instead of appearing fully formed. */
function rrCountDelta(gain) {
  const el = document.getElementById('rrDelta');
  if (!el) return;
  const token = rrToken;
  const t0 = performance.now();
  const step = (now) => {
    if (token !== rrToken) return;
    const t = clamp((now - t0) / 720, 0, 1);
    const e = 1 - Math.pow(1 - t, 3);
    const v = Math.round(gain * e);
    el.textContent = (v >= 0 ? '+' : '') + v + ' RP';
    if (t < 1) requestAnimationFrame(step);
  };
  el.textContent = (gain >= 0 ? '+' : '') + '0 RP';
  requestAnimationFrame(step);
}

function showRankedRecap(d) {
  const el = document.getElementById('rankRecap');
  if (!el) return;
  if (state.phase === 'play' || state.phase === 'drop' || state.phase === 'staging' || state.phase === 'bus') return;
  rrToken++;
  const token = rrToken;

  const before = rankInfo(d.beforeRp);
  const after = rankInfo(d.afterRp);
  const up = after.tier > before.tier;
  const down = after.tier < before.tier;

  const deltaEl = document.getElementById('rrDelta');
  deltaEl.className = 'rrDelta' + (d.gain < 0 ? ' down' : '') + ' pop';
  rrCountDelta(d.gain);

  const ladderEl = document.getElementById('rrLadder');
  if (ladderEl) ladderEl.textContent = d.ladder === 'RELOAD' ? 'RELOAD LADDER' : 'BATTLE ROYALE LADDER';
  rrMeta(before);

  const crest = document.getElementById('rrCrest');
  const nameText = document.getElementById('rrNameText');
  const rankSub = document.getElementById('rrRankSub');
  paintCrest(crest, before);
  crest.classList.remove('pop');
  nameText.textContent = before.name;
  rankSub.textContent = d.ladder === 'RELOAD' ? 'RELOAD RANK' : 'YOUR RANK';

  const arcEl = document.getElementById('rrArc');
  if (arcEl) arcEl.style.stroke = d.gain < 0 ? '#ff8a9a' : '#4f9dff';
  const wheelEl = document.getElementById('rrWheel');
  if (wheelEl) wheelEl.classList.remove('rankup', 'rankdown');
  const sparksEl = document.getElementById('rrSparks');
  if (sparksEl) sparksEl.innerHTML = '';

  document.getElementById('rrBreak').innerHTML =
    '<div class="rrRow"><span>ELIMINATIONS</span><em>' + d.kills + ' × ' + (d.perKill || 12) + '</em><b>' +
    (d.killRp < 0 ? '' : '+') + d.killRp + '</b></div>' +
    '<div class="rrRow"><span>PLACEMENT</span><em>#' + d.placement + '</em><b class="' +
    (d.placeRp < 0 ? 'neg' : '') + '">' + (d.placeRp >= 0 ? '+' : '') + d.placeRp + '</b></div>';

  const note = document.getElementById('rrNote');
  note.textContent = d.gain !== d.rawGain ? 'RANK PROTECTED · NO RP LOST'
    : (!up && !down) ? 'NO RANK CHANGE' : '';

  const pctDelta = document.getElementById('rrPctDelta');
  pctDelta.className = 'rrPctDelta';
  pctDelta.textContent = '';

  const banner = document.getElementById('rrBanner');
  banner.className = 'rrBanner';

  el.classList.remove('hide');

  const startPct = Math.round(before.progress * 100);
  const endPct = Math.round(after.progress * 100);
  rrSetFill(startPct, false);
  rrCount(startPct, startPct, 1, token);

  const finish = () => {
    if (token !== rrToken) return;
    rrMeta(after);
    if (before.name !== after.name) {
      paintCrest(crest, after);
      crest.classList.add('pop');
      nameText.textContent = after.name;
      rankSub.textContent = 'FROM ' + before.name;
    }
    if (up) pctDelta.textContent = 'RANK UP';
    else if (down) pctDelta.textContent = 'RANK DOWN';
    else pctDelta.textContent = (endPct - startPct >= 0 ? '+' : '') + (endPct - startPct) + '%';
    pctDelta.classList.toggle('neg', endPct < startPct && !up);
    pctDelta.classList.add('on');
  };

  if (!up && !down) {
    setTimeout(() => {
      if (token !== rrToken) return;
      rrSetFill(endPct, true);
      rrCount(startPct, endPct, 950, token);
      setTimeout(finish, 980);
    }, 220);
    return;
  }

  // crossed a rank: run to the edge, swap the badge, then fill the new rank
  const edge = up ? 100 : 0;
  setTimeout(() => {
    if (token !== rrToken) return;
    rrSetFill(edge, true);
    rrCount(startPct, edge, 520, token);
  }, 240);

  setTimeout(() => {
    if (token !== rrToken) return;
    paintCrest(crest, after);
    crest.classList.add('pop');
    nameText.textContent = after.name;
    rankSub.textContent = 'FROM ' + before.name;
    banner.textContent = up ? 'RANK UP' : 'RANK DOWN';
    banner.className = 'rrBanner ' + (up ? 'up' : 'down') + ' on';
    if (wheelEl) {
      wheelEl.classList.add(up ? 'rankup' : 'rankdown');
      rrSparks();
    }
    const opposite = up ? 0 : 100;
    rrSetFill(opposite, false);
    rrCount(opposite, opposite, 1, token);
    setTimeout(() => {
      if (token !== rrToken) return;
      rrSetFill(endPct, true);
      rrCount(opposite, endPct, 650, token);
      setTimeout(finish, 680);
    }, 130);
  }, 880);
}

function closeRankedRecap() {
  rrToken++;
  const el = document.getElementById('rankRecap');
  if (el) el.classList.add('hide');
  setTimeout(processRevealQueue, 300);
}

function hideRankedRecap() {
  rrToken++;
  const el = document.getElementById('rankRecap');
  if (el) el.classList.add('hide');
}

/* ---------------- rendering ---------------- */
function miniHTML(sk) {
  return '<div class="mini">' +
    '<i class="mHead" style="background:#' + sk.skin.toString(16).padStart(6, '0') + '"></i>' +
    '<i class="mBody" style="background:#' + sk.shirt.toString(16).padStart(6, '0') + '"></i>' +
    '<i class="mLegs" style="background:#' + sk.pants.toString(16).padStart(6, '0') + '"></i>' +
    '<i class="mGun"></i></div>';
}

function renderSprites() {
  const grid = document.getElementById('spriteGrid');
  if (!grid) return;
  grid.innerHTML = '';
  let owned = 0;
  SPRITE_IDS.forEach((id) => {
    const s = SPRITES[id];
    const has = ownsSprite(id);
    const lv = has ? spriteLevel(id) : 0;
    if (has) owned++;
    const equipped = profile.sprite === id;
    const d = document.createElement('div');
    d.className = 'spriteCard' + (has ? '' : ' locked') + (equipped ? ' equipped' : '');
    d.innerHTML =
      '<div class="spArt" style="color:' + s.color + '">' + spriteArt(id, !has) + '</div>' +
      '<div class="spName">' + (has ? s.name : '???') + '</div>' +
      '<div class="spRar" style="color:' + RARITY[s.rarity].color + '">' + RARITY[s.rarity].name + (lv >= 5 ? ' · MASTERED' : '') + '</div>' +
      '<div class="spDesc">' + (has ? s.desc : 'NOT COLLECTED') + '</div>' +
      '<div class="spPips">' +
        [1, 2, 3, 4, 5].map((n) => '<i class="' + (n <= lv ? 'on' : '') + '"></i>').join('') +
      '</div>' +
      (has
        ? '<button class="spBtn' + (equipped ? ' on' : '') + '" data-equip="' + id + '">' + (equipped ? 'EQUIPPED' : 'EQUIP') + '</button>'
        : '<button class="spBtn" disabled>LOCKED</button>');
    grid.appendChild(d);
  });
  grid.querySelectorAll('[data-equip]').forEach((b) => {
    b.addEventListener('click', () => {
      profile.sprite = b.dataset.equip;
      saveProfile();
      renderSprites();
      renderBoonList();
      sfx('switch');
    });
  });
  const meta = document.getElementById('spriteMeta');
  if (meta) {
    meta.textContent = owned + ' / ' + SPRITE_IDS.length + ' COLLECTED' +
      (profile.sprite ? ' · ' + SPRITES[profile.sprite].name.toUpperCase() : '');
  }
}

let pickSpriteChoice = '';

function openSpritePick(onDone) {
  const el = document.getElementById('spritePick');
  if (!el) { if (onDone) onDone(); return; }
  el.classList.remove('hide');
  pickSpriteChoice = '';
  const grid = document.getElementById('spkGrid');
  const btn = document.getElementById('spkConfirm');
  if (!grid || !btn) return;
  grid.innerHTML = '';
  SPRITE_STARTERS.forEach((id) => {
    const s = SPRITES[id];
    const d = document.createElement('div');
    d.className = 'spkItem';
    d.innerHTML =
      '<div class="spArt" style="color:' + s.color + '">' + spriteArt(id, false) + '</div>' +
      '<div class="spName">' + s.name + '</div>' +
      '<div class="spRar" style="color:' + RARITY[s.rarity].color + '">' + RARITY[s.rarity].name + '</div>' +
      '<div class="spDesc">' + s.desc + '</div>';
    d.addEventListener('click', () => {
      pickSpriteChoice = id;
      grid.querySelectorAll('.spkItem').forEach((n) => n.classList.toggle('sel', n === d));
      btn.disabled = false;
      btn.textContent = 'TAKE ' + s.name.toUpperCase();
      sfx('switch');
    });
    grid.appendChild(d);
  });
  btn.disabled = true;
  btn.textContent = 'TAKE IT';
  btn.onclick = () => {
    if (!pickSpriteChoice) return;
    profile.sprites = profile.sprites || {};
    profile.sprites[pickSpriteChoice] = { xp: 0 };
    profile.sprite = pickSpriteChoice;
    profile.spritePicked = true;
    saveProfile();
    el.classList.add('hide');
    renderSprites();
    renderBoonList();
    sfx('unlock');
    toast('SPRITE BONDED · ' + SPRITES[pickSpriteChoice].name.toUpperCase(), 'sub');
    if (onDone) setTimeout(onDone, 500);
  };
}

function renderShop() {
  const grid = document.getElementById('shopGrid');
  if (!grid) return;
  grid.innerHTML = '';
  const pool = SHOP_ITEMS.slice().sort((a, b) => (b.fresh ? 1 : 0) - (a.fresh ? 1 : 0));
  for (let i = 0; i < pool.length; i++) {
    const sk = pool[i];
    const owned = ownsSkin(sk.id);
    const d = document.createElement('div');
    d.className = 'card' + (owned ? ' equipped' : '');
    d.innerHTML =
      '<div class="rarBar" style="background:' + RARITY[sk.rarity].color + '"></div>' +
      miniHTML(sk) +
      '<div class="cName">' + sk.name + '</div>' +
      '<div class="cType">' + (sk.fresh ? '<span class="cNew">NEW</span>' : '') + RARITY[sk.rarity].name + ' OUTFIT</div>' +
      '<div class="cFoot"><button class="cardBtn ' + (owned ? '' : 'buy') + '"' +
      (owned ? ' disabled' : '') + '>' + (owned ? 'OWNED' : 'BUY · ' + sk.price) + '</button></div>';
    if (!owned) d.querySelector('button').addEventListener('click', () => buySkin(sk.id));
    grid.appendChild(d);
  }
}

function renderLocker() {
  const grid = document.getElementById('lockerGrid');
  if (!grid) return;
  grid.innerHTML = '';
  let ownedCount = 0;
  for (let i = 0; i < SKINS.length; i++) {
    const sk = SKINS[i];
    const owned = ownsSkin(sk.id);
    const equipped = profile.equipped === sk.id;
    if (owned) ownedCount++;
    const d = document.createElement('div');
    d.className = 'card' + (equipped ? ' equipped' : '') + (!owned ? ' locked' : '');
    d.innerHTML =
      '<div class="rarBar" style="background:' + RARITY[sk.rarity].color + '"></div>' +
      miniHTML(sk) +
      '<div class="cName">' + sk.name + '</div>' +
      '<div class="cType">' + RARITY[sk.rarity].name + '</div>' +
      '<div class="cFoot"><button class="cardBtn' + (equipped ? '' : ' buy') + '"' +
      (!owned || equipped ? ' disabled' : '') + '>' +
      (equipped ? 'EQUIPPED' : owned ? 'EQUIP' : 'LOCKED') + '</button></div>';
    if (owned && !equipped) d.querySelector('button').addEventListener('click', () => equipSkin(sk.id));
    grid.appendChild(d);
  }
  const meta = document.getElementById('lockerMeta');
  if (meta) meta.textContent = ownedCount + ' / ' + SKINS.length + ' OUTFITS';
}

function renderPass() {
  const track = document.getElementById('passTrack');
  if (!track) return;
  const tier = bpTierCount();
  const stateEl = document.getElementById('passState');
  if (stateEl) stateEl.textContent = profile.battlePass ? 'OWNED · TIER ' + tier : 'NOT OWNED';
  const fill = document.getElementById('passFill');
  const maxXp = BP_TIERS[BP_TIERS.length - 1].xp;
  if (fill) fill.style.width = clamp(profile.bpXp / maxXp, 0, 1) * 100 + '%';
  const tierEl = document.getElementById('passTier');
  if (tierEl) tierEl.textContent = 'TIER ' + tier + ' / ' + BP_TIERS.length;
  const xpEl = document.getElementById('passXp');
  if (xpEl) xpEl.textContent = profile.bpXp + ' XP';

  track.innerHTML = '';
  for (let i = 0; i < BP_TIERS.length; i++) {
    const t = BP_TIERS[i];
    const reached = profile.bpXp >= t.xp;
    const claimed = profile.claimed.indexOf(i) >= 0;
    const ready = reached && profile.battlePass && !claimed;
    const d = document.createElement('div');
    d.className = 'tier' + (claimed ? ' done' : '') + (ready ? ' ready' : '');
    d.innerHTML = '<div class="tNum">TIER ' + (i + 1) + '</div>' +
      '<div class="tName">' + t.name + '</div>' +
      '<div class="tState">' + (claimed ? 'CLAIMED' : ready ? 'READY' : reached ? 'LOCKED' : t.xp + ' XP') + '</div>';
    track.appendChild(d);
  }
  refreshWallet();
}

function buySkin(id) {
  const sk = skinById(id);
  if (!sk.price || ownsSkin(id)) return;
  if (!account.signedIn) { toast('SIGN IN TO BUY', 'sub'); sfx('reload'); openAccountGate('in'); return; }
  if (profile.vbucks < sk.price) { toast('NOT ENOUGH V-BUCKS', 'sub'); sfx('reload'); return; }
  profile.vbucks -= sk.price;
  profile.owned.push(id);
  saveProfile();
  refreshWallet();
  renderShop();
  renderLocker();
  sfx('purchase');
  playReveal({
    kicker: 'ITEM SHOP',
    title: 'PURCHASED',
    name: sk.name,
    sub: RARITY[sk.rarity].name + ' OUTFIT',
    art: miniHTML(sk),
  });
}

function equipSkin(id) {
  if (!ownsSkin(id)) return;
  profile.equipped = id;
  saveProfile();
  renderLocker();
  refreshWallet();
  sfx('switch');
}

function buyBattlePass() {
  if (profile.battlePass) return;
  if (!account.signedIn) { toast('SIGN IN TO BUY THE PASS', 'sub'); sfx('reload'); openAccountGate('in'); return; }
  if (profile.vbucks < BP_COST) { toast('NEED 1000 V-BUCKS', 'sub'); sfx('reload'); return; }
  profile.vbucks -= BP_COST;
  profile.battlePass = true;
  saveProfile();
  refreshWallet();
  renderPass();
  renderLocker();
  sfx('bpBuy');
  playReveal({
    kicker: 'SEASON 7',
    title: 'BATTLE PASS',
    name: 'UNLOCKED',
    sub: 'ALL REWARDS ARE NOW YOURS TO EARN',
    art: '<div class="mini"><i class="mHead" style="background:#ffc844"></i>' +
      '<i class="mBody" style="background:#8b5cf6"></i><i class="mLegs" style="background:#2a1e4a"></i></div>',
  });
  setTimeout(() => claimBpTiers(), 900);
}

function claimBpTiers() {
  if (!profile.battlePass) { renderPass(); return; }
  let changed = false;
  for (let i = 0; i < BP_TIERS.length; i++) {
    const t = BP_TIERS[i];
    if (profile.bpXp < t.xp) break;
    if (profile.claimed.indexOf(i) >= 0) continue;
    profile.claimed.push(i);
    changed = true;
    if (t.type === 'vb') {
      profile.vbucks += t.amount;
    } else if (t.type === 'skin' && !ownsSkin(t.id)) {
      profile.owned.push(t.id);
    }
    const sk = t.type === 'skin' ? skinById(t.id) : null;
    playReveal({
      kicker: 'BATTLE PASS · TIER ' + (i + 1),
      title: 'UNLOCKED',
      name: t.name,
      sub: sk ? RARITY[sk.rarity].name + ' OUTFIT' : 'V-BUCKS',
      art: sk ? miniHTML(sk)
        : '<div class="mini"><i class="mHead" style="background:#9fe9ff"></i>' +
          '<i class="mBody" style="background:#2f8fd0"></i><i class="mLegs" style="background:#04263a"></i></div>',
    });
  }
  if (changed) {
    saveProfile();
    refreshWallet();
    renderLocker();
  }
  renderPass();
}

/* ---------------- deep pearl ----------------
   The chest find. Picked up it sits in your boon slots; only a win with it
   still on you buys out the entire item shop — every outfit that has ever
   carried a price — and unlocks this season's battle pass, permanently. Losing
   costs you the pearl, so it has to be earned. Kept in the profile with the
   pearl flag so a second one is a no-op. */
function redeemDeepPearl() {
  if (!account.signedIn) { toast('SIGN IN TO REDEEM THE PEARL', 'sub'); return; }
  let gained = 0;
  for (let i = 0; i < SKINS.length; i++) {
    const sk = SKINS[i];
    if (!sk.price || ownsSkin(sk.id)) continue;
    profile.owned.push(sk.id);
    gained++;
  }
  profile.deepPearl = true;
  profile.battlePass = true;
  saveProfile();
  refreshWallet();
  renderShop();
  renderLocker();
  renderPass();
  claimBpTiers();
  sfx('bpBuy');
  shake(0.3);
  playReveal({
    kicker: 'DEEP PEARL · WON',
    title: 'THE WHOLE SHOP',
    name: 'UNLOCKED',
    sub: gained + ' OUTFITS AND THE BATTLE PASS, FREE',
    art: GUN_ICONS.token,
  });
  toast('DEEP PEARL REDEEMED · ' + gained + ' OUTFITS', 'sub');
}

function selectPocket(type) {
  if (!POCKETS[type]) return;
  profile.pocket = type;
  saveProfile();
  document.querySelectorAll('.pocketOpt').forEach((b) => {
    b.classList.toggle('sel', b.dataset.pocket === type);
  });
  sfx('switch');
}
document.querySelectorAll('.pocketOpt').forEach((b) => {
  b.addEventListener('click', () => selectPocket(b.dataset.pocket));
});

/* ---------------- menu tabs ---------------- */
function switchTab(tab) {
  state.menuTab = tab;
  const menuEl = document.getElementById('menu');
  if (menuEl) menuEl.classList.remove('modesOpen');
  document.querySelectorAll('.tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.tab === tab);
  });
  const play = tab === 'play';
  const lobbyEl = document.getElementById('lobbyEl');
  const playRowEl = document.getElementById('playRowEl');
  if (lobbyEl) lobbyEl.classList.toggle('hide', !play);
  if (playRowEl) playRowEl.classList.toggle('hide', !play);
  const panels = { locker: 'panelLocker', sprites: 'panelSprites', shop: 'panelShop', pass: 'panelPass', comp: 'panelComp', mp: 'panelMp', settings: 'panelSettings', admin: 'panelAdmin' };
  Object.keys(panels).forEach((k) => {
    const el = document.getElementById(panels[k]);
    if (el) el.classList.toggle('hide', k !== tab);
  });
  if (tab === 'shop') renderShop();
  if (tab === 'locker') renderLocker();
  if (tab === 'sprites') renderSprites();
  if (tab === 'pass') renderPass();
  if (tab === 'comp') renderCompetitive();
  if (tab === 'settings') { renderOpts(); renderKeybinds(); renderControlHints(); }
  if (tab === 'admin') renderAdmin();
  refreshWallet();
  if (tab !== 'play') sfx('switch');
}

document.querySelectorAll('.tab').forEach((t) => {
  t.addEventListener('click', () => switchTab(t.dataset.tab));
});
document.querySelectorAll('[data-back]').forEach((b) => {
  b.addEventListener('click', () => switchTab('play'));
});
const buyPassEl = document.getElementById('buyPassBtn');
if (buyPassEl) buyPassEl.addEventListener('click', buyBattlePass);
const revCloseEl = document.getElementById('revClose');
if (revCloseEl) revCloseEl.addEventListener('click', closeReveal);
const rrCloseEl = document.getElementById('rrClose');
if (rrCloseEl) rrCloseEl.addEventListener('click', closeRankedRecap);

document.querySelectorAll('.modeBtn').forEach((btn) => {
  btn.addEventListener('click', () => { setMode(btn.dataset.mode); audioInit(); sfx('reload'); });
});

const modeBarEl = document.getElementById('modeBar');
if (modeBarEl) {
  modeBarEl.addEventListener('click', () => {
    const m = document.getElementById('menu');
    if (m) m.classList.toggle('modesOpen');
    audioInit();
    sfx('reload');
  });
}
const modesCloseEl = document.getElementById('modesClose');
if (modesCloseEl) {
  modesCloseEl.addEventListener('click', (e) => {
    e.stopPropagation();
    const m = document.getElementById('menu');
    if (m) m.classList.remove('modesOpen');
    sfx('switch');
  });
}

/* ---------------- inventory ---------------- */
let invOpen = false;
let invHeld = null;

function renderInventory() {
  const grid = document.getElementById('invGrid');
  if (!grid) return;
  grid.innerHTML = '';
  for (let i = 0; i < 5; i++) {
    const it = player.inv[i];
    const d = document.createElement('div');
    d.className = 'invSlot' + (!it ? ' empty' : '') + (i === player.slot ? ' active' : '') + (invHeld === i ? ' held' : '');
    d.style.setProperty('--rar', it ? itemColor(it) : 'transparent');
    if (it) {
      d.innerHTML = '<div class="invIcon" style="color:' + itemColor(it) + '">' + itemIconHTML(it) + '</div>' +
        '<div class="invName">' + itemLabel(it) + '</div>' +
        '<div class="invMeta">' + itemMeta(it) + '</div>';
    } else {
      d.innerHTML = '<div class="invMeta">EMPTY</div>';
    }
    d.addEventListener('click', () => onInvSlotClick(i));
    grid.appendChild(d);
  }
  renderBoonList();
}

function onInvSlotClick(i) {
  if (invHeld === null) {
    if (!player.inv[i]) return;
    invHeld = i;
  } else if (invHeld === i) {
    invHeld = null;
  } else {
    const a = player.inv[invHeld];
    const b = player.inv[i];
    player.inv[invHeld] = b;
    player.inv[i] = a;
    if (player.slot === invHeld) player.slot = i;
    else if (player.slot === i) player.slot = invHeld;
    invHeld = null;
    sfx('reload');
    refreshHotbar();
  }
  renderInventory();
}

function dropHeldItem() {
  if (invHeld === null) return;
  const it = player.inv[invHeld];
  if (it) dropItem(it);
  player.inv[invHeld] = null;
  invHeld = null;
  refreshHotbar();
  renderInventory();
  sfx('pickup');
}

function toggleInventory(force) {
  const wasOpen = invOpen;
  const open = force === undefined ? !invOpen : !!force;
  invOpen = open;
  document.getElementById('inv').classList.toggle('hide', !open);
  if (open) {
    invHeld = null;
    renderInventory();
    aimDown = false;
    input.fire = false;
    input.fireJust = false;
    if (document.pointerLockElement) document.exitPointerLock();
  } else {
    invHeld = null;
    if (wasOpen && !COARSE && (state.phase === 'play' || state.phase === 'drop')) lockPointer();
  }
}

function dropCurrentItem() {
  if (!player.alive) return;
  const it = currentItem();
  if (!it) return;
  dropItem(it);
  player.inv[player.slot] = null;
  refreshHotbar();
  sfx('throw');
}

document.getElementById('invDrop').addEventListener('click', dropHeldItem);
document.getElementById('inv').addEventListener('click', (e) => {
  if (e.target && e.target.id === 'inv') toggleInventory(false);
});

/* vending panel */
const vendCloseEl = document.getElementById('vendClose');
if (vendCloseEl) vendCloseEl.addEventListener('click', closeVending);
const vendEl = document.getElementById('vend');
if (vendEl) {
  vendEl.addEventListener('click', (e) => {
    if (e.target === vendEl) closeVending();
  });
}
const vendListEl = document.getElementById('vendList');
if (vendListEl) {
  vendListEl.addEventListener('click', (e) => {
    const row = e.target && e.target.closest ? e.target.closest('.vendRow') : null;
    if (!row || !vendOpen) return;
    buyVending(vendOpen, parseInt(row.dataset.i, 10));
  });
}

/* ---------------- What's new ---------------- */
function showWhatsNew() {
  const el = document.getElementById('whatsNew');
  if (!el) return;
  setVersionUI();
  const btn = document.getElementById('wnClose');
  el.classList.remove('hide');
  let t = 5;
  btn.disabled = true;
  btn.textContent = 'CLOSE IN ' + t;
  const iv = setInterval(() => {
    t--;
    if (t <= 0) {
      clearInterval(iv);
      btn.disabled = false;
      btn.textContent = 'CLOSE';
    } else {
      btn.textContent = 'CLOSE IN ' + t;
    }
  }, 1000);
  btn.addEventListener('click', () => {
    if (btn.disabled) return;
    el.classList.add('hide');
    audioInit();
    sfx('pickup');
  });
}

/* A short matchmaking beat before the world builds: searching for a couple of
   seconds, then a found flourish, then the match itself. */
let mfToken = 0;

function showMatchfinder(done) {
  const el = document.getElementById('matchfinder');
  if (!el) { done(); return; }
  mfToken++;
  const token = mfToken;
  el.classList.remove('hide');
  el.dataset.state = 'searching';

  const kicker = document.getElementById('mfKicker');
  const title = document.getElementById('mfTitle');
  const bar = document.getElementById('mfBarFill');
  const modeEl = document.getElementById('mfMode');
  const playersEl = document.getElementById('mfPlayers');
  const burst = document.getElementById('mfBurst');
  const def = modeDef();
  const want = Math.max(2, (state.botsWanted || 23) + 1);

  if (kicker) kicker.textContent = 'SEARCHING FOR MATCH';
  if (title) title.textContent = 'FINDING PLAYERS';
  if (bar) bar.style.width = '6%';
  if (modeEl) modeEl.textContent = (def && def.name ? def.name : 'BATTLE ROYALE').toUpperCase();
  if (playersEl) playersEl.textContent = '0 / ' + want + ' PLAYERS';
  if (burst) burst.innerHTML = '';

  let count = 0;
  const step = setInterval(() => {
    if (token !== mfToken) return;
    count = Math.min(want, count + Math.max(1, Math.round(want / 6)));
    if (playersEl) playersEl.textContent = count + ' / ' + want + ' PLAYERS';
    if (bar) bar.style.width = Math.min(92, 6 + (count / want) * 84) + '%';
  }, 220);

  const findTimer = setTimeout(() => {
    if (token !== mfToken) return;
    clearInterval(step);
    el.dataset.state = 'found';
    if (kicker) kicker.textContent = 'MATCH FOUND';
    if (title) title.textContent = 'GET READY';
    if (bar) bar.style.width = '100%';
    if (playersEl) playersEl.textContent = want + ' / ' + want + ' PLAYERS';
    if (burst) {
      let h = '';
      for (let i = 0; i < 28; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = 60 + Math.random() * 260;
        h += '<i style="--dx:' + (Math.cos(a) * d).toFixed(0) + 'px;--dy:' +
          (Math.sin(a) * d).toFixed(0) + 'px;animation-delay:' +
          (Math.random() * 0.25).toFixed(2) + 's"></i>';
      }
      burst.innerHTML = h;
    }
    sfx('unlock');
    setTimeout(() => {
      if (token !== mfToken) return;
      el.classList.add('hide');
      done();
    }, 1250);
  }, 1800 + Math.random() * 1400);

  const cancel = document.getElementById('mfCancel');
  if (cancel) {
    cancel.onclick = () => {
      mfToken++;
      clearInterval(step);
      clearTimeout(findTimer);
      el.classList.add('hide');
      sfx('reload');
    };
  }
}

document.getElementById('playBtn').addEventListener('click', () => {
  audioInit();
  if (banLeft() > 0) {
    toast('SUSPENDED · ' + Math.ceil(banLeft() / 1000) + 's', 'sub');
    sfx('reload');
    return;
  }
  showMatchfinder(() => {
    if (!assets.ready) {
      pendingStart = true;
      showLoading();
      return;
    }
    startMatch();
  });
});
document.getElementById('againBtn').addEventListener('click', () => backToMenu());
document.getElementById('quitBtn').addEventListener('click', () => {
  if (state.phase === 'play' || state.phase === 'drop' || state.phase === 'staging' || state.phase === 'bus') backToMenu();
});

/* =========================================================================
   LOOP
   ========================================================================= */
let lastT = 0;
let hudAcc = 0;
let chAcc = 0;

/* =========================================================================
   RENDER DISTANCE
   ========================================================================= */
const RENDER_DIST = 140;
let rdAccum = 0;

function updateRenderDistance(dt) {
  const menu = state.phase === 'menu';
  const center = menu ? camera.position : player.pos;
  const R = menu ? 520 : RENDER_DIST;

  scene.fog.near = menu ? 300 : (mapTheme() === 'future' ? R * 0.62 : R * 4);
  scene.fog.far = menu ? 950 : (mapTheme() === 'future' ? R * 1.12 : R * 9);

  rdAccum += dt;
  if (rdAccum < 0.12) return;
  rdAccum = 0;

  for (let i = 0; i < renderNodes.length; i++) {
    const n = renderNodes[i];
    const dx = n.cx - center.x, dz = n.cz - center.z;
    const lim = R + n.r;
    n.obj.visible = (dx * dx + dz * dz) <= lim * lim;
  }

  const botR = R * 0.85;
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.rig) continue;
    const dx = b.pos.x - center.x, dz = b.pos.z - center.z;
    b.rig.group.visible = b.alive && (dx * dx + dz * dz) <= botR * botR;
  }

  const lootR = R * 0.6;
  for (let i = 0; i < loot.length; i++) {
    const l = loot[i];
    if (l.dead) continue;
    const dx = l.x - center.x, dz = l.z - center.z;
    l.mesh.visible = (dx * dx + dz * dz) <= lootR * lootR;
  }

  for (let i = 0; i < corpses.length; i++) {
    const c = corpses[i];
    const dx = c.g.position.x - center.x, dz = c.g.position.z - center.z;
    c.g.visible = (dx * dx + dz * dz) <= R * R;
  }
}

function updateLootVisuals(dt) {
  for (let i = loot.length - 1; i >= 0; i--) {
    const l = loot[i];
    if (l.dead) { loot.splice(i, 1); continue; }
    l.t += dt;
    l.age += dt;
    const left = l.life - l.age;
    if (left <= 0) {
      l.dead = true;
      if (l.mesh.parent) l.mesh.parent.remove(l.mesh);
      disposeTree(l.mesh);
      loot.splice(i, 1);
      continue;
    }
    l.box.rotation.y += dt * 1.4;
    l.box.position.y = 0.45 + Math.sin(l.t * 2.4) * 0.12;
    const fade = left < 6 ? Math.max(0, left / 6) : 1;
    if (fade < 1) {
      l.mesh.scale.setScalar(0.6 + fade * 0.4);
      l.mesh.position.y = l.y - (1 - fade) * 0.6;
    }
    if (l.special) {
      const pulse = 0.5 + Math.sin(l.t * 3.2) * 0.5;
      if (l.ring) l.ring.material.opacity = (0.45 + pulse * 0.35) * fade;
      if (l.beam) l.beam.material.opacity = (0.22 + pulse * 0.24) * fade;
      if (l.halo) l.halo.material.opacity = (0.08 + pulse * 0.2) * fade;
    } else {
      if (l.ring) l.ring.material.opacity = (0.32 + Math.sin(l.t * 2.4) * 0.18) * fade;
      if (l.beam) l.beam.material.opacity = 0.2 * fade;
    }
  }
}

function autoPickup() {
  if (!player.alive || player.dropping || player.knocked) return;
  for (let i = loot.length - 1; i >= 0; i--) {
    const l = loot[i];
    if (l.dead || (l.item.kind !== 'ammo' && l.item.kind !== 'gold')) continue;
    if (Math.hypot(l.x - player.pos.x, l.z - player.pos.z) < 3.2 && Math.abs(l.y - player.pos.y) < 2.5) {
      pickupLoot(l);
    }
  }
}

function handleCombatInput() {
  if (!player.alive || player.dropping || player.knocked || player.driving || player.inBus ||
      invOpen || vendOpen) { input.fireJust = false; return; }
  if (buildState.active) {
    if (input.fireJust) placeBuild();
  } else if (!player.using) {
    const it = currentItem();
    if (it && it.kind === 'weapon') {
      const auto = WEAPONS[it.type].auto;
      if (auto ? input.fire : input.fireJust) playerFire();
    } else if (it && it.kind === 'heal') {
      if (input.fireJust) startUse();
    } else if (it && it.kind === 'grenade') {
      if (input.fireJust) throwGrenade();
    } else if (it && it.kind === 'grappler') {
      if (input.fireJust) grappleFire();
    } else if (it && it.kind === 'sprite') {
      if (input.fireJust) equipBackSprite();
    }
  }
  input.fireJust = false;
}

function updateSun() {
  const v = (!player.alive && player.out && isDuos()) ? (mateOf() || player) : player;
  sun.position.set(v.pos.x + SUN_OFFSET.x, v.pos.y + SUN_OFFSET.y, v.pos.z + SUN_OFFSET.z);
  sun.target.position.set(v.pos.x, v.pos.y, v.pos.z);
  sun.target.updateMatrixWorld();
  if (skyMesh) skyMesh.position.copy(camera.position);
}

let menuT = 0;
function updateMenuCamera(dt) {
  menuT += dt * 0.05;
  const r = 245;
  camera.position.set(Math.cos(menuT) * r, 105 + Math.sin(menuT * 0.8) * 16, Math.sin(menuT) * r);
  camera.lookAt(0, 16, 0);
  if (Math.abs(camera.fov - 62) > 0.01) {
    camera.fov = 62;
    camera.updateProjectionMatrix();
  }
  if (skyMesh) skyMesh.position.copy(camera.position);
  sun.position.set(SUN_OFFSET.x, SUN_OFFSET.y, SUN_OFFSET.z);
  sun.target.position.set(0, 0, 0);
  sun.target.updateMatrixWorld();
}

function animate(now) {
  requestAnimationFrame(animate);  const dtRaw = (now - lastT) / 1000;
  lastT = now;
  const dtBase = clamp(isFinite(dtRaw) ? dtRaw : 0.016, 0, 0.05);
  const dt = dtBase * (state.timeScale || 1);
  if (state.timeScale < 1) state.timeScale = Math.min(1, state.timeScale + dtBase * 0.5);

  // Adaptive resolution: only ever drops, at most three times per match, and
  // never during the first seconds while the world is still settling. Re- sizing
  // the drawing buffer is expensive, so doing it both ways made the frame time
  // worse, not better.
  qualityAcc += dtBase;
  qualityFrames++;
  if (qualityAcc >= 3) {
    const fps = qualityFrames / qualityAcc;
    qualityAcc = 0;
    qualityFrames = 0;
    if (!document.hidden && state.phase !== 'menu' && state.time > 6 &&
        fps < 50 && pixelScale > 0.6 && qualityDrops < 3) {
      pixelScale = Math.max(0.6, pixelScale - 0.15);
      qualityDrops++;
      applyGraphics();
    }
  }

  if (state.phase === 'menu') {
    updateMenuCamera(dt);
    updateRenderDistance(dt);
    updateLootVisuals(dt);
    updateFX(dt);
    updateAntiCheat(dtBase);
    renderer.render(scene, camera);
    return;
  }

  state.time += dt;

  if (state.phase === 'staging' && state.time >= state.stageEnd) startBus();
  if (bus) updateBus(dt);
  if (state.phase === 'drop' && !player.dropping) state.phase = 'play';

  updatePlayer(dt);
  updateKnock(dt);
  updateCamera(dt);
  updateNameplates();
  updateRenderDistance(dt);
  // The reticle writes CSS every update, which forces a style pass; 30 Hz is
  // plenty and leaves the frame to the world.
  chAcc += dt;
  if (chAcc >= 0.033) {
    updateCrosshair(chAcc);
    chAcc = 0;
  }
  if (state.netGuest) {
    updateGuestBots(dt);
  } else {
    // Bots think at half rate, staggered across frames: the same behaviour for
    // roughly half the CPU, and dt is doubled so their timers stay honest.
    botPhase = botPhase ? 0 : 1;
    for (let i = botPhase; i < bots.length; i += 2) {
      const b = bots[i];
      if (state.phase === 'staging') continue;                                // still loading in
      if (b.releaseAt !== undefined && state.time < b.releaseAt) continue;    // still on the bus
      updateBot(b, dt * 2);
    }
  }
  updateShieldRegen(dt);
  updateNet(dt);
  // the storm waits for the field: it does not tick while the lobby fills or the bus flies
  if (state.phase !== 'staging' && state.phase !== 'bus') updateStorm(dt);
  updateAnomaly(dt);
  updateVehicles(dt);
  updateBossBars();
  updateGrenades(dt);
  updatePocketEffects(dt);
  updateRespawns();
  updateLootVisuals(dt);
  updateExtractSites(dt);
  updateFX(dt);
  updateDamageNumbers();
  updateCorpses(dt);
  updateSun();
  handleCombatInput();
  autoPickup();
  updateBuildGhost();
  hudAcc += dt;
  if (hudAcc >= 0.05) {
    hudAcc = 0;
    updateTourPlacement();
    updateRankPlacement();
    updateHUD();
    drawMinimap();
  }
  updateAntiCheat(dtBase);

  if (state.phase === 'play' && !player.alive && !state.ended && !playerWaiting()) {
    endMatch(false, player.lastHitBy || 'The Storm');
  }

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
});

/* =========================================================================
   MULTIPLAYER — PeerJS 6-digit rooms + direct (manual) WebRTC
   ========================================================================= */
const net = {
  mode: null,
  isHost: false,
  connected: false,
  conn: null,
  pc: null,
  peer: null,
  code: '',
  guest: null,
  host: null,
  remoteSkin: 'default',
  remoteRig: null,
  lastSnap: 0,
  lastInput: 0,
  stormTick: 0,
};

function netSend(obj) {
  if (!net.conn) return;
  try {
    const s = JSON.stringify(obj);
    if (net.mode === 'peer') net.conn.send(s);
    else if (net.conn.readyState === 'open') net.conn.send(s);
  } catch (e) { /* ignore */ }
}

function mpStatus(t) {
  const el = document.getElementById('mpStatus');
  if (el) el.textContent = t;
}

function netWireChannel(channel, mode) {
  net.mode = mode;
  net.conn = channel;
  if (mode === 'peer') {
    channel.on('data', (d) => netOnData(d));
    channel.on('open', () => netOnOpen());
    channel.on('close', () => netDisconnected());
    channel.on('error', () => netDisconnected());
  } else {
    channel.onopen = () => netOnOpen();
    channel.onmessage = (e) => netOnData(e.data);
    channel.onclose = () => netDisconnected();
  }
}

function applyNetQuality() {
  applyGraphics();
}

function netOnOpen() {
  if (net.connected) return;
  net.connected = true;
  applyNetQuality(true);
  mpStatus(net.isHost ? 'HOST · FRIEND CONNECTED' : 'JOINED · CONNECTED');
  netSend({ t: 'hello', skin: profile.equipped });
  toast(net.isHost ? 'FRIEND CONNECTED' : 'CONNECTED TO HOST', 'sub');
  sfx('unlock');
  const btn = document.getElementById('playBtn');
  if (btn) btn.disabled = !net.isHost;
}

function netDisconnected() {
  net.connected = false;
  net.conn = null;
  net.guest = null;
  applyNetQuality(false);
  mpStatus('DISCONNECTED');
  const btn = document.getElementById('playBtn');
  if (btn) btn.disabled = false;
  if (net.remoteRig) net.remoteRig.group.visible = false;
}

function netOnData(raw) {
  let msg = raw;
  if (typeof raw === 'string') {
    try { msg = JSON.parse(raw); } catch (e) { return; }
  }
  if (!msg || !msg.t) return;
  switch (msg.t) {
    case 'hello':
      net.remoteSkin = msg.skin || 'default';
      mpStatus(net.isHost ? 'HOST · FRIEND READY' : 'JOINED');
      break;
    case 'start': startGuestMatch(msg); break;
    case 'in': net.guest = msg; break;
    case 'snap': netApplySnapshot(msg); break;
    case 'shot': hostResolveShot(msg); break;
    case 'shotres': guestShotResult(msg); break;
    case 'feed': addFeed(msg.k, msg.v, false); break;
    case 'end': endMatch(!!msg.win, msg.killer || 'Friend'); break;
    default: break;
  }
}

/* ---------------- the other player's character ---------------- */
function netEnsureRemoteRig() {
  if (net.remoteRig) return net.remoteRig;
  const sk = skinById(net.remoteSkin || 'default');
  const rig = makeRig(sk.shirt, sk.pants, sk.skin, sk.accent);
  rig.group.visible = false;
  dynGroup.add(rig.group);
  setRigWeapon(rig, 'tidepistol');
  net.remoteRig = rig;
  return rig;
}

function netUpdateRemoteRig(pos, yaw) {
  const rig = netEnsureRemoteRig();
  rig.group.visible = true;
  rig.group.position.copy(pos);
  rig.group.rotation.y = yaw;
  animateRig(rig, 1, state.time);
}

/* ---------------- host: resolve guest shots ---------------- */
function hostResolveShot(msg) {
  const o = new THREE.Vector3(msg.o[0], msg.o[1], msg.o[2]);
  const d = new THREE.Vector3(msg.d[0], msg.d[1], msg.d[2]).normalize();
  const hit = hitTest(o, d, msg.range || 220, null);
  const res = { t: 'shotres', hit: false };
  if (hit.kind === 'bot' && hit.bot) {
    const dmg = msg.dmg || 20;
    res.hit = true;
    res.dmg = dmg;
    res.head = !!hit.head;
    res.pt = [hit.point.x, hit.point.y, hit.point.z];
    damageBot(hit.bot, dmg, 'Friend', hit.head, hit.point);
  }
  netSend(res);
}

function guestShotResult(m) {
  if (!m.hit) return;
  if (m.pt) {
    damageNumber(new THREE.Vector3(m.pt[0], m.pt[1], m.pt[2]), m.dmg, { head: m.head, shield: true, dx: -0.2 });
  }
  hitmarker(false, true);
  sfx('shieldHit');
}

/* ---------------- guest: apply host snapshot ---------------- */
function netApplySnapshot(msg) {
  if (!state.netGuest) return;
  const list = msg.bots || [];
  for (let i = 0; i < list.length; i++) {
    const b = bots[i];
    if (!b) continue;
    const e = list[i];
    b.netTarget = { x: e[0], y: e[1], z: e[2], yaw: e[3], alive: !!e[4], hp: e[5] };
  }
  if (msg.storm) {
    storm.center.x = msg.storm[0];
    storm.center.z = msg.storm[1];
    storm.radius = msg.storm[2];
  }
  if (msg.host) {
    netUpdateRemoteRig(new THREE.Vector3(msg.host[0], msg.host[1], msg.host[2]), msg.host[3]);
  }
}

function updateGuestBots(dt) {
  const k = 1 - Math.exp(-16 * dt);
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    const t = b.netTarget;
    if (!t) continue;
    b.pos.x += (t.x - b.pos.x) * k;
    b.pos.y += (t.y - b.pos.y) * k;
    b.pos.z += (t.z - b.pos.z) * k;
    b.yaw = t.yaw;
    if (b.alive !== t.alive) {
      b.alive = t.alive;
      if (b.rig) {
        b.rig.group.visible = b.alive;
        if (b.alive) dynGroup.add(b.rig.group);
      }
    }
    b.hp = t.hp;
    if (b.rig && b.alive) {
      b.rig.group.position.copy(b.pos);
      b.rig.group.rotation.y = b.yaw;
      animateRig(b.rig, 2, state.time + i);
    }
  }
}

/* ---------------- net loop ---------------- */
function updateNet(dt) {
  if (!net.connected) return;
  if (net.isHost) {
    net.lastSnap += dt;
    if (net.lastSnap >= 0.1) {
      net.lastSnap = 0;
      const arr = [];
      for (let i = 0; i < bots.length; i++) {
        const b = bots[i];
        arr.push([
          +b.pos.x.toFixed(1), +b.pos.y.toFixed(1), +b.pos.z.toFixed(1),
          +b.yaw.toFixed(2), b.alive ? 1 : 0, Math.round(b.hp),
        ]);
      }
      netSend({
        t: 'snap',
        bots: arr,
        storm: [+storm.center.x.toFixed(1), +storm.center.z.toFixed(1), +storm.radius.toFixed(1)],
        host: [+player.pos.x.toFixed(1), +player.pos.y.toFixed(1), +player.pos.z.toFixed(1), +player.yaw.toFixed(2)],
      });
    }
    if (net.guest) {
      netUpdateRemoteRig(new THREE.Vector3(net.guest.x, net.guest.y, net.guest.z), net.guest.yaw || 0);
    }
  } else {
    net.lastInput += dt;
    if (net.lastInput >= 0.1) {
      const li = net.lastIn;
      const changed = !li
        || Math.abs(li.x - player.pos.x) > 0.04
        || Math.abs(li.y - player.pos.y) > 0.04
        || Math.abs(li.z - player.pos.z) > 0.04
        || Math.abs(li.yaw - player.yaw) > 0.02
        || li.alive !== player.alive
        || net.lastInput >= 0.3;
      if (changed) {
        net.lastInput = 0;
        net.lastIn = { x: player.pos.x, y: player.pos.y, z: player.pos.z, yaw: player.yaw, alive: player.alive };
        netSend({
          t: 'in',
          x: +player.pos.x.toFixed(1),
          y: +player.pos.y.toFixed(1),
          z: +player.pos.z.toFixed(1),
          yaw: +player.yaw.toFixed(2),
          alive: player.alive,
        });
      }
    }
    storm.active = false;
    if (storm.visual) storm.visual.visible = true;
    if (storm.ring) storm.ring.visible = true;
    net.stormTick += dt;
    if (net.stormTick >= 1) {
      net.stormTick -= 1;
      if (player.alive && !player.dropping && outsideStorm(player.pos.x, player.pos.z)) {
        hurtPlayer(2, 'Storm', true);
      }
    }
  }
}

/* ---------------- connection UI ---------------- */
let peerLibPromise = null;

function ensurePeerLib() {
  if (window.Peer) return Promise.resolve(window.Peer);
  if (peerLibPromise) return peerLibPromise;
  peerLibPromise = new Promise((resolve) => {
    const done = () => resolve(window.Peer || null);
    const tryImport = (url) => import(url).then((mod) => {
      const P = mod && (mod.Peer || mod.default || (mod.default && mod.default.Peer));
      if (P && !window.Peer) window.Peer = P;
      return window.Peer || null;
    }).catch(() => null);

    (async () => {
      let P = await tryImport('https://cdn.jsdelivr.net/npm/peerjs@1.5.4/+esm');
      if (!P) P = await tryImport('https://unpkg.com/peerjs@1.5.4/+esm');
      if (!P) P = await tryImport('https://esm.sh/peerjs@1.5.4');
      if (!P) {
        await new Promise((res) => {
          const s = document.createElement('script');
          s.src = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
          s.onload = () => res();
          s.onerror = () => res();
          document.head.appendChild(s);
        });
      }
      done();
    })();
  });
  return peerLibPromise;
}

async function mpCreateRoom() {
  mpStatus('LOADING PEERJS…');
  const Peer = await ensurePeerLib();
  if (!Peer) {
    mpStatus('PEERJS COULD NOT LOAD — USE DIRECT P2P');
    toast('USE DIRECT P2P INSTEAD', 'sub');
    return;
  }
  const code = String(Math.floor(100000 + Math.random() * 900000));
  net.isHost = true;
  mpStatus('CREATING ROOM…');
  try {
    net.peer = new Peer('stormfall-' + code, { debug: 0 });
  } catch (e) { mpStatus('PEERJS ERROR'); return; }
  net.peer.on('open', () => {
    net.code = code;
    const box = document.getElementById('mpCodeBox');
    const val = document.getElementById('mpCodeVal');
    if (val) val.textContent = code;
    if (box) box.classList.remove('hide');
    mpStatus('HOST · WAITING FOR FRIEND');
  });
  net.peer.on('connection', (conn) => {
    netWireChannel(conn, 'peer');
  });
  net.peer.on('error', (err) => {
    mpStatus('ERROR: ' + (err && err.type ? err.type.toUpperCase() : 'CONNECTION'));
  });
}

async function mpJoinRoom() {
  const input = document.getElementById('mpCodeInput');
  const code = (input ? input.value : '').replace(/\D/g, '').slice(0, 6);
  if (code.length !== 6) { mpStatus('ENTER A 6-DIGIT CODE'); return; }
  mpStatus('LOADING PEERJS…');
  const Peer = await ensurePeerLib();
  if (!Peer) {
    mpStatus('PEERJS COULD NOT LOAD — USE DIRECT P2P');
    toast('USE DIRECT P2P INSTEAD', 'sub');
    return;
  }
  net.isHost = false;
  mpStatus('CONNECTING…');
  net.peer = new Peer(null, { debug: 0 });
  net.peer.on('open', () => {
    const conn = net.peer.connect('stormfall-' + code, { reliable: true });
    netWireChannel(conn, 'peer');
  });
  net.peer.on('error', (err) => {
    mpStatus('ERROR: ' + (err && err.type ? err.type.toUpperCase() : 'CONNECTION'));
  });
}

/* ---------------- direct (manual) WebRTC ---------------- */
function b64encode(s) {
  try { return btoa(unescape(encodeURIComponent(s))); } catch (e) { return s; }
}
function b64decode(s) {
  try { return decodeURIComponent(escape(atob(s.trim()))); } catch (e) { return s; }
}

function waitIce(pc) {
  return new Promise((resolve) => {
    if (pc.iceGatheringState === 'complete') { resolve(); return; }
    let done = false;
    const finish = () => { if (done) return; done = true; resolve(); };
    pc.addEventListener('icegatheringstatechange', () => {
      if (pc.iceGatheringState === 'complete') finish();
    });
    setTimeout(finish, 3000);
  });
}

function mpDirectCreateInvite() {
  net.isHost = true;
  net.mode = 'direct';
  net.pc = new RTCPeerConnection({ iceServers: [] });
  const dc = net.pc.createDataChannel('sf', { ordered: true });
  netWireChannel(dc, 'direct');
  net.pc.createOffer()
    .then((offer) => net.pc.setLocalDescription(offer))
    .then(() => waitIce(net.pc))
    .then(() => {
      const area = document.getElementById('mpOffer');
      if (area) area.value = b64encode(net.pc.localDescription.sdp);
      mpStatus('HOST · COPY THE INVITE AND SEND IT');
    })
    .catch(() => mpStatus('OFFER FAILED'));
}

function mpDirectAnswer() {
  const area = document.getElementById('mpOfferIn');
  const text = area ? area.value.trim() : '';
  if (!text) { mpStatus('PASTE THE INVITE FIRST'); return; }
  net.isHost = false;
  net.mode = 'direct';
  net.pc = new RTCPeerConnection({ iceServers: [] });
  net.pc.ondatachannel = (e) => netWireChannel(e.channel, 'direct');
  net.pc.setRemoteDescription({ type: 'offer', sdp: b64decode(text) })
    .then(() => net.pc.createAnswer())
    .then((ans) => net.pc.setLocalDescription(ans))
    .then(() => waitIce(net.pc))
    .then(() => {
      const out = document.getElementById('mpAnswerOut');
      if (out) out.value = b64encode(net.pc.localDescription.sdp);
      mpStatus('JOIN · COPY THE ANSWER BACK');
    })
    .catch(() => mpStatus('ANSWER FAILED'));
}

function mpDirectAccept() {
  const area = document.getElementById('mpAnswerBox');
  const text = area ? area.value.trim() : '';
  if (!text || !net.pc) { mpStatus('PASTE THE ANSWER FIRST'); return; }
  net.pc.setRemoteDescription({ type: 'answer', sdp: b64decode(text) })
    .then(() => mpStatus('HOST · CONNECTING…'))
    .catch(() => mpStatus('CONNECT FAILED'));
}

function mpDisconnect() {
  try { if (net.conn) net.conn.close(); } catch (e) { /* ignore */ }
  try { if (net.pc) net.pc.close(); } catch (e) { /* ignore */ }
  try { if (net.peer) net.peer.destroy(); } catch (e) { /* ignore */ }
  net.conn = null;
  net.pc = null;
  net.peer = null;
  net.connected = false;
  net.isHost = false;
  net.guest = null;
  applyNetQuality(false);
  if (net.remoteRig) net.remoteRig.group.visible = false;
  mpStatus('DISCONNECTED');
  const btn = document.getElementById('playBtn');
  if (btn) btn.disabled = false;
}

function startGuestMatch(msg) {
  if (state.netGuest) return;
  state.mode = MODE_KEYS.indexOf(msg.mode) >= 0 ? msg.mode : 'br';
  state.remoteJoin = true;
  startMatch();
  state.remoteJoin = false;
  state.netGuest = true;
  for (let i = 0; i < bots.length; i++) {
    bots[i].remote = true;
    bots[i].dropping = false;
  }
  storm.active = false;
  if (net.host) {
    netUpdateRemoteRig(new THREE.Vector3(net.host[0], net.host[1], net.host[2]), net.host[3]);
  }
  toast('IN A FRIEND\'S MATCH', 'sub');
}

const mpHostEl = document.getElementById('mpHostCode');
if (mpHostEl) mpHostEl.addEventListener('click', mpCreateRoom);
const mpJoinEl = document.getElementById('mpJoinCode');
if (mpJoinEl) mpJoinEl.addEventListener('click', mpJoinRoom);
const mpDirectEl = document.getElementById('mpDirectHost');
if (mpDirectEl) mpDirectEl.addEventListener('click', mpDirectCreateInvite);
const mpAnswerEl = document.getElementById('mpAnswer');
if (mpAnswerEl) mpAnswerEl.addEventListener('click', mpDirectAnswer);
const mpAcceptEl = document.getElementById('mpAcceptAnswer');
if (mpAcceptEl) mpAcceptEl.addEventListener('click', mpDirectAccept);
const mpLeaveEl = document.getElementById('mpLeave');
if (mpLeaveEl) mpLeaveEl.addEventListener('click', mpDisconnect);

/* host / join panes for direct P2P */
function mpSetTab(role) {
  document.querySelectorAll('.mpTab').forEach((b) => {
    b.classList.toggle('active', b.dataset.mp === role);
  });
  const host = document.getElementById('mpHostPane');
  const join = document.getElementById('mpJoinPane');
  if (host) host.classList.toggle('hide', role !== 'host');
  if (join) join.classList.toggle('hide', role !== 'join');
  if (!net.connected) mpStatus(role === 'join' ? 'JOIN · PASTE THE INVITE' : 'HOST · CREATE AN INVITE');
}
document.querySelectorAll('.mpTab').forEach((b) => {
  b.addEventListener('click', () => mpSetTab(b.dataset.mp));
});

function mpCopyText(text, label) {
  if (!text) { mpStatus('NOTHING TO COPY YET'); return; }
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        mpStatus(label + ' COPIED');
        toast(label + ' COPIED', 'sub');
      }).catch(() => mpStatus('COPY FAILED — SELECT MANUALLY'));
      return;
    }
  } catch (e) { /* ignore */ }
  mpStatus('COPY FAILED — SELECT MANUALLY');
}
const mpCopyOfferEl = document.getElementById('mpCopyOffer');
if (mpCopyOfferEl) {
  mpCopyOfferEl.addEventListener('click', () => {
    const a = document.getElementById('mpOffer');
    mpCopyText(a ? a.value : '', 'INVITE');
  });
}
const mpCopyAnswerEl = document.getElementById('mpCopyAnswer');
if (mpCopyAnswerEl) {
  mpCopyAnswerEl.addEventListener('click', () => {
    const a = document.getElementById('mpAnswerOut');
    mpCopyText(a ? a.value : '', 'ANSWER');
  });
}
mpSetTab('host');

/* =========================================================================
   ASSET PRELOAD
   ========================================================================= */
const TEX = {};
const assets = { ready: false, total: 1, loaded: 0 };
let pendingStart = false;

function makeTextureDataURL(size, draw) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  draw(c.getContext('2d'), size);
  return c.toDataURL('image/png');
}

function textureSpecs() {
  return {
    glow: makeTextureDataURL(128, (ctx, s) => {
      const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(255,255,255,0.5)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    }),
    ripple: makeTextureDataURL(128, (ctx, s) => {
      ctx.fillStyle = '#f2f8ff';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 1100; i++) {
        ctx.fillStyle = 'rgba(190,215,240,' + (Math.random() * 0.1).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(Math.random() * s, Math.random() * s, 1 + Math.random() * 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }),
  };
}

function setLoadProgress(p, status) {
  const pct = clamp(Math.round(p * 100), 0, 100);
  const fill = document.getElementById('loadFill');
  const num = document.getElementById('loadPct');
  const st = document.getElementById('loadStatus');
  if (fill) fill.style.width = pct + '%';
  if (num) num.textContent = pct + '%';
  if (st && status) st.textContent = status;
}

function showLoading() {
  const el = document.getElementById('loading');
  if (el) el.classList.remove('hide');
  setLoadProgress(0, 'LOADING ASSETS');
}

function hideLoading() {
  const el = document.getElementById('loading');
  if (el) el.classList.add('hide');
}

function applyTextures() {
  if (TEX.ripple && waterMesh && waterMesh.material) {
    const t = TEX.ripple;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(34, 34);
    t.colorSpace = THREE.SRGBColorSpace;
    waterMesh.material.map = t;
    waterMesh.material.needsUpdate = true;
  }
}

/* A texture that never calls back (a decoder that stalls, a data URL the web
   view refuses) must not hold the loading screen up for good, so every asset
   task is raced against a timer. */
function withAssetTimeout(promise, ms) {
  return new Promise((res) => {
    let done = false;
    const finish = () => { if (!done) { done = true; res(); } };
    promise.then(finish, finish);
    setTimeout(finish, ms);
  });
}

function loadAssets() {
  const started = performance.now();
  const specs = textureSpecs();
  const keys = Object.keys(specs);
  const tasks = [];

  tasks.push(withAssetTimeout(new Promise((res) => {
    if (!document.fonts || !document.fonts.load) { res(); return; }
    Promise.all([
      document.fonts.load('800 16px Archivo'),
      document.fonts.load('600 16px Inter'),
    ]).then(() => res()).catch(() => res());
  }), 2500));

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    tasks.push(withAssetTimeout(new Promise((res) => {
      new THREE.TextureLoader().load(specs[key], (t) => {
        TEX[key] = t;
        res();
      }, undefined, () => res());
    }), 4000));
  }

  assets.total = tasks.length;
  assets.loaded = 0;
  tasks.forEach((p) => p.then(() => {
    assets.loaded++;
    setLoadProgress(assets.loaded / assets.total, 'LOADING ASSETS');
  }));

  return Promise.all(tasks).then(() => new Promise((res) => {
    const wait = Math.max(0, 600 - (performance.now() - started));
    setTimeout(res, wait);
  }));
}

/* =========================================================================
   ADMIN PANEL
   ========================================================================= */
const ADMIN_PASS = 'password123';

/* Session-only cheats: nothing here is written to the profile or localStorage,
   and every flag drops back to off when the page reloads. */
const admin = {
  unlocked: false,
  god: false,
  aimbot: false,
  oneShot: false,
  infAmmo: false,
  infMats: false,
  speed: false,
};

function adminOn(key) { return admin.unlocked && !!admin[key]; }

const adminToVec = new THREE.Vector3();
const adminHeadVec = new THREE.Vector3();

/* Closest enemy near the crosshair with a clear line of sight: the aimbot
   target. Returns a normalised camera-to-head direction, or null. */
function adminAim(origin, dir, range) {
  let best = null, bestScore = Infinity;
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || b.dropping) continue;
    if (state.teamMode && b.team === player.team) continue;
    const to = adminToVec.set(b.pos.x, b.pos.y + 1.72, b.pos.z).sub(origin);
    const dist = to.length();
    if (dist < 1 || dist > range) continue;
    to.divideScalar(dist);
    const dot = dir.dot(to);
    if (dot < 0.4) continue;
    const los = hitTest(origin, to, dist + 0.6, null, player.team);
    if (los.kind !== 'bot' || los.bot !== b) continue;
    const score = (1 - dot) * 120 + dist * 0.05;
    if (score < bestScore) { bestScore = score; best = b; }
  }
  if (!best) return null;
  return adminHeadVec.set(best.pos.x, best.pos.y + 1.72, best.pos.z).sub(origin).normalize();
}

function adminTopUpAmmo() {
  Object.keys(player.ammo).forEach((k) => { player.ammo[k] = Math.max(player.ammo[k], 999); });
  const it = currentItem();
  if (it && it.kind === 'weapon') it.mag = WEAPONS[it.type].mag;
}

function renderAdmin() {
  document.querySelectorAll('.adminChip').forEach((c) => {
    c.classList.toggle('on', adminOn(c.dataset.adm));
  });
  const meta = document.getElementById('adminMeta');
  if (meta) meta.textContent = admin.unlocked ? 'UNLOCKED · SESSION ONLY' : 'LOCKED';
  const entry = document.getElementById('adminEntry');
  if (entry) {
    entry.classList.toggle('on', admin.unlocked);
    entry.textContent = admin.unlocked ? 'ADMIN ·' : 'ADMIN';
  }
}

function gateError(msg) {
  const input = document.getElementById('adminPass');
  const err = document.getElementById('adminErr');
  if (input) {
    input.classList.remove('err');
    void input.offsetWidth;
    input.classList.add('err');
    input.value = '';
  }
  if (err) err.textContent = msg;
}

function openAdminGate() {
  if (admin.unlocked) { switchTab('admin'); return; }
  const gate = document.getElementById('adminGate');
  if (!gate) return;
  gate.classList.remove('hide');
  const input = document.getElementById('adminPass');
  if (input) { input.value = ''; input.classList.remove('err'); }
  const err = document.getElementById('adminErr');
  if (err) err.textContent = '';
  setTimeout(() => { try { if (input) input.focus(); } catch (e) { /* ignore */ } }, 40);
}

function closeAdminGate() {
  const gate = document.getElementById('adminGate');
  if (gate) gate.classList.add('hide');
  const input = document.getElementById('adminPass');
  if (input) input.value = '';
}

function adminUnlock() {
  const input = document.getElementById('adminPass');
  if (!input || input.value.trim() !== ADMIN_PASS) {
    gateError('WRONG PASSWORD');
    sfx('reload');
    return;
  }
  admin.unlocked = true;
  closeAdminGate();
  renderAdmin();
  switchTab('admin');
  sfx('switch');
  toast('ADMIN UNLOCKED', 'sub');
}

function adminLock() {
  admin.unlocked = false;
  admin.god = false;
  admin.aimbot = false;
  admin.oneShot = false;
  admin.infAmmo = false;
  admin.infMats = false;
  admin.speed = false;
  renderAdmin();
  switchTab('play');
  toast('ADMIN LOCKED', 'sub');
}

function adminRefill() {
  if (!player.alive) { toast('START A MATCH FIRST', 'sub'); return; }
  player.hp = player.maxHp;
  player.shield = player.maxShield;
  player.overshield = player.maxOvershield;
  player.wood = Math.max(player.wood, 999);
  player.reloading = false;
  adminTopUpAmmo();
  refreshHotbar();
  sfx('heal');
  toast('REFILLED', 'sub');
}

function adminLoadout() {
  if (!player.alive) { toast('START A MATCH FIRST', 'sub'); return; }
  const picks = ['saltburst', 'coralgun', 'undertow', 'squall', 'deepwater'];
  for (let i = 0; i < picks.length && i < player.inv.length; i++) {
    player.inv[i] = makeWeapon(picks[i], 4);
  }
  player.slot = 0;
  player.reloading = false;
  adminTopUpAmmo();
  refreshHotbar();
  sfx('switch');
  toast('LEGENDARY LOADOUT', 'sub');
}

function adminKillAll() {
  if (state.phase !== 'play' && state.phase !== 'drop') { toast('START A MATCH FIRST', 'sub'); return; }
  let n = 0;
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive) continue;
    n++;
    damageBot(b, 9999, 'You', true, b.pos.clone());
  }
  toast(n ? n + ' BOTS ELIMINATED' : 'NO BOTS LEFT', 'sub');
  sfx('switch');
}

const adminEntryEl = document.getElementById('adminEntry');
if (adminEntryEl) adminEntryEl.addEventListener('click', () => { audioInit(); openAdminGate(); });
const adminCancelEl = document.getElementById('adminCancel');
if (adminCancelEl) adminCancelEl.addEventListener('click', closeAdminGate);
const adminSubmitEl = document.getElementById('adminSubmit');
if (adminSubmitEl) adminSubmitEl.addEventListener('click', adminUnlock);
const adminLockEl = document.getElementById('adminLock');
if (adminLockEl) adminLockEl.addEventListener('click', adminLock);
const adminRefillEl = document.getElementById('adminRefill');
if (adminRefillEl) adminRefillEl.addEventListener('click', adminRefill);
const adminLoadoutEl = document.getElementById('adminLoadout');
if (adminLoadoutEl) adminLoadoutEl.addEventListener('click', adminLoadout);
const adminKillAllEl = document.getElementById('adminKillAll');
if (adminKillAllEl) adminKillAllEl.addEventListener('click', adminKillAll);

const gateEl = document.getElementById('adminGate');
if (gateEl) {
  gateEl.addEventListener('click', (e) => { if (e.target === gateEl) closeAdminGate(); });
}
const adminPassEl = document.getElementById('adminPass');
if (adminPassEl) {
  adminPassEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); adminUnlock(); }
    else if (e.key === 'Escape') { e.preventDefault(); closeAdminGate(); }
  });
}

const ADMIN_LABEL = {
  god: 'GOD MODE', aimbot: 'AIMBOT', oneShot: 'ONE SHOT',
  infAmmo: 'INFINITE AMMO', infMats: 'INFINITE MATS', speed: 'SUPER SPEED',
};

document.querySelectorAll('.adminChip').forEach((c) => {
  c.addEventListener('click', () => {
    if (!admin.unlocked) return;
    const key = c.dataset.adm;
    admin[key] = !admin[key];
    if (key === 'infAmmo' && admin.infAmmo) adminTopUpAmmo();
    if (key === 'infMats' && admin.infMats) player.wood = Math.max(player.wood, 999);
    renderAdmin();
    refreshHotbar();
    sfx('switch');
    toast((admin[key] ? 'ON · ' : 'OFF · ') + ADMIN_LABEL[key], 'sub');
  });
});

/* =========================================================================
   REPORTS / ANTI-CHEAT
   ========================================================================= */
const BAN_MIN = 10;
const BAN_MAX = 30;

function competitiveMatch() { return isRanked() || !!state.tourneyId; }

function banLeft() { return Math.max(0, (profile.banUntil || 0) - Date.now()); }

/* Feed line that is not an elimination ("ANTI-CHEAT banned X"). */
function feedNote(html) {
  const row = document.createElement('div');
  row.className = 'feedRow';
  row.innerHTML = html;
  feedEl.appendChild(row);
  while (feedEl.childElementCount > 5) feedEl.firstElementChild.remove();
  setTimeout(() => { if (row.parentNode) row.remove(); }, 7000);
}

/* Lobby banner, PLAY lock and the suspension countdown, all in one place. */
function refreshSuspension() {
  const secs = Math.ceil(banLeft() / 1000);
  const locked = secs > 0;
  const banner = document.getElementById('suspBanner');
  if (banner) banner.classList.toggle('hide', !locked);
  const secsEl = document.getElementById('suspSecs');
  if (secsEl) secsEl.textContent = secs + 's';
  const play = document.getElementById('playBtn');
  if (play) play.disabled = locked || (net.connected && !net.isHost);
  const overlay = document.getElementById('reported');
  if (overlay && !overlay.classList.contains('hide')) {
    if (locked) {
      const banSecs = document.getElementById('banSecs');
      if (banSecs) banSecs.textContent = secs + 's';
    } else {
      overlay.classList.add('hide');
    }
  }
}

/* Busted in a ranked or tournament match: out of the match, into a timeout. */
function kickForCheating(reason) {
  const secs = randInt(BAN_MIN, BAN_MAX);
  profile.banUntil = Date.now() + secs * 1000;
  saveProfile();
  cheatSeen = 0;
  admin.god = false;
  admin.aimbot = false;
  admin.oneShot = false;
  admin.infAmmo = false;
  admin.infMats = false;
  admin.speed = false;
  renderAdmin();
  const overlay = document.getElementById('reported');
  const reasonEl = document.getElementById('banReason');
  const secsEl = document.getElementById('banSecs');
  if (reasonEl) reasonEl.textContent = 'CHEATING · ' + reason;
  if (secsEl) secsEl.textContent = secs + 's';
  if (overlay) overlay.classList.remove('hide');
  backToMenu();
  sfx('death');
  refreshSuspension();
}

let cheatSeen = 0;
let suspAcc = 0;

/* Watches for the dev cheats being used in ranked or tournament play. */
function updateAntiCheat(dt) {
  suspAcc += dt;
  if (suspAcc >= 0.25) { suspAcc = 0; refreshSuspension(); }

  if (state.phase !== 'play' && state.phase !== 'drop') { cheatSeen = 0; return; }
  if (!competitiveMatch() || banLeft() > 0) { cheatSeen = 0; return; }

  let seen = null;
  for (const k in ADMIN_LABEL) {
    if (adminOn(k)) { seen = ADMIN_LABEL[k]; break; }
  }
  if (!seen) { cheatSeen = Math.max(0, cheatSeen - dt * 2); return; }
  cheatSeen += dt;
  if (cheatSeen >= 2.5) kickForCheating(seen);
}

/* ---------------- manual reports ---------------- */
let reportBot = null;
let reportReason = 'AIMBOT';

function openReport() {
  if (state.phase !== 'play' && state.phase !== 'drop') {
    toast('REPORTS OPEN DURING A MATCH', 'sub');
    return;
  }
  const el = document.getElementById('report');
  const list = document.getElementById('reportList');
  if (!el || !list) return;

  reportBot = null;
  list.innerHTML = '';
  const alive = bots.filter((b) => b.alive && !b.dropping)
    .sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos))
    .slice(0, 8);

  if (!alive.length) { toast('NO PLAYERS TO REPORT', 'sub'); return; }

  alive.forEach((b) => {
    const row = document.createElement('button');
    row.className = 'repRow';
    row.innerHTML = '<b>' + b.name + '</b><span>' + Math.round(b.pos.distanceTo(player.pos)) + 'M</span>';
    row.addEventListener('click', () => {
      reportBot = b;
      list.querySelectorAll('.repRow').forEach((r) => r.classList.remove('sel'));
      row.classList.add('sel');
      sfx('switch');
    });
    list.appendChild(row);
  });

  document.querySelectorAll('.repReason').forEach((r) => {
    r.classList.toggle('sel', r.dataset.reason === reportReason);
  });

  el.classList.remove('hide');
  sfx('switch');
}

function closeReport() {
  const el = document.getElementById('report');
  if (el) el.classList.add('hide');
  reportBot = null;
}

function submitReport() {
  if (!reportBot) { toast('PICK A PLAYER FIRST', 'sub'); return; }
  const b = reportBot;
  closeReport();

  if (!competitiveMatch()) {
    toast('REPORTS COUNT IN RANKED AND TOURNAMENTS', 'sub');
    return;
  }

  const secs = randInt(BAN_MIN, BAN_MAX);
  b.alive = false;
  b.out = true;
  b.respawnAt = 0;
  b.dropping = false;
  b.knocked = false;
  if (b.rig) b.rig.group.visible = false;

  feedNote('<b>ANTI-CHEAT</b> banned ' + b.name + ' · ' + reportReason);
  toast(b.name.toUpperCase() + ' SUSPENDED ' + secs + 's', 'sub');
  sfx('switch');
  checkMatchEnd();
}

const reportBtnEl = document.getElementById('reportBtn');
if (reportBtnEl) reportBtnEl.addEventListener('click', () => { audioInit(); openReport(); });
const reportCancelEl = document.getElementById('reportCancel');
if (reportCancelEl) reportCancelEl.addEventListener('click', closeReport);
const reportSubmitEl = document.getElementById('reportSubmit');
if (reportSubmitEl) reportSubmitEl.addEventListener('click', submitReport);

document.querySelectorAll('.repReason').forEach((r) => {
  r.addEventListener('click', () => {
    reportReason = r.dataset.reason;
    document.querySelectorAll('.repReason').forEach((o) => {
      o.classList.toggle('sel', o === r);
    });
    sfx('switch');
  });
});

const banSkullEl = document.getElementById('banSkull');
if (banSkullEl) banSkullEl.innerHTML = SKULL_SVG;

window.addEventListener('keydown', (e) => {
  if (e.code !== 'Escape') return;
  const el = document.getElementById('report');
  if (el && !el.classList.contains('hide')) closeReport();
});

/* =========================================================================
   ACCOUNTS — sign in on any device
   Progress lives in a Supabase table, reached only through three database
   functions (sf_register, sf_login, sf_save). The page holds the project URL
   and the PUBLIC anon key, which is safe to ship: the table itself is locked
   and passwords are hashed on the server with bcrypt. Setup SQL: see the
   project's supabase-setup.sql.
   ========================================================================= */
const SUPABASE_URL = 'https://jvihxqhfczbiaoasdjrb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_K9EujgFCkHfmbidCQ1EaBw_R7c40FQF';
const ACCOUNT_KEY = 'stormfall.account.v1';
const ACCOUNT_USER_RE = /^[A-Za-z0-9_]{3,16}$/;
const ACCOUNT_PASS_MIN = 6;

const account = { name: '', pass: '', signedIn: false, busy: false, mode: 'in', saveTimer: 0 };

function accountSaved() {
  try {
    const raw = localStorage.getItem(ACCOUNT_KEY);
    if (!raw) return null;
    const a = JSON.parse(raw);
    return a && typeof a.name === 'string' && typeof a.pass === 'string' ? a : null;
  } catch (e) { return null; }
}

function accountRemember(name, pass) {
  try { localStorage.setItem(ACCOUNT_KEY, JSON.stringify({ name, pass })); } catch (e) { /* ignore */ }
}

function accountForget() {
  try { localStorage.removeItem(ACCOUNT_KEY); } catch (e) { /* ignore */ }
}

/* Calls one of the database functions. Resolves to the function's JSON. */
async function accountRpc(fn, body) {
  const res = await fetch(SUPABASE_URL + '/rest/v1/rpc/' + fn, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: 'Bearer ' + SUPABASE_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

/* The profile the server keeps: the local profile, minus anything that is
   per-device (the sprite pick flag and motd dismissal stay on the device). */
function accountProfilePayload() {
  const copy = Object.assign({}, profile);
  delete copy.spritePicked;
  return copy;
}

/* Saves are batched: a burst of changes becomes one write about two seconds later. */
function scheduleAccountSave() {
  if (!account.signedIn) return;
  clearTimeout(account.saveTimer);
  account.saveTimer = setTimeout(pushAccountSave, 2000);
}

async function pushAccountSave() {
  if (!account.signedIn) return;
  try {
    await accountRpc('sf_save', { p_username: account.name, p_secret: account.pass, p_profile: accountProfilePayload() });
    accountStatus('SAVED TO ACCOUNT');
  } catch (e) {
    accountStatus('COULD NOT SAVE · WILL RETRY');
    clearTimeout(account.saveTimer);
    account.saveTimer = setTimeout(pushAccountSave, 15000);
  }
}

/* Replaces the local profile with the one the account holds. */
function adoptProfile(remote) {
  if (!remote || typeof remote !== 'object' || !Object.keys(remote).length) return false;
  profile = loadProfileFrom(remote);
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch (e) { /* ignore */ }
  refreshWallet();
  refreshRank();
  renderLocker();
  renderShop();
  renderPass();
  renderSprites();
  return true;
}

function accountStatus(text) {
  const el = document.getElementById('accEntry');
  if (el) el.textContent = account.signedIn ? account.name.toUpperCase() : 'SIGN IN';
  const note = document.getElementById('accStatus');
  if (note) note.textContent = text || '';
}

function accountSetMode(mode) {
  account.mode = mode;
  document.getElementById('accTabIn').classList.toggle('active', mode === 'in');
  document.getElementById('accTabUp').classList.toggle('active', mode === 'up');
  document.getElementById('accTitle').textContent = mode === 'in' ? 'SIGN IN' : 'CREATE ACCOUNT';
  document.getElementById('accSubmit').textContent = mode === 'in' ? 'SIGN IN' : 'CREATE';
  document.getElementById('accPass').setAttribute('autocomplete', mode === 'in' ? 'current-password' : 'new-password');
  document.getElementById('accErr').textContent = '';
}

function openAccountGate(mode) {
  const gate = document.getElementById('accountGate');
  if (!gate) return;
  accountSetMode(mode || 'in');
  gate.classList.remove('hide');
  setTimeout(() => { const u = document.getElementById('accUser'); if (u && !u.value) u.focus(); }, 60);
}

function closeAccountGate() {
  const gate = document.getElementById('accountGate');
  if (gate) gate.classList.add('hide');
}

/* Checks the username and password on this device before anything is sent. */
function accountValidate(name, pass, mode) {
  if (!ACCOUNT_USER_RE.test(name)) return 'USE 3 TO 16 LETTERS, NUMBERS OR _';
  if (pass.length < ACCOUNT_PASS_MIN) return 'PASSWORD NEEDS AT LEAST 6 CHARACTERS';
  if (mode === 'up' && pass.length > 72) return 'PASSWORD IS TOO LONG';
  return '';
}

async function accountSubmit() {
  if (account.busy) return;
  const nameEl = document.getElementById('accUser');
  const passEl = document.getElementById('accPass');
  const errEl = document.getElementById('accErr');
  const name = (nameEl.value || '').trim();
  const pass = passEl.value || '';
  const bad = accountValidate(name, pass, account.mode);
  if (bad) { errEl.textContent = bad; sfx('reload'); return; }

  account.busy = true;
  errEl.textContent = account.mode === 'in' ? 'SIGNING IN…' : 'CREATING…';
  try {
    if (account.mode === 'up') {
      const out = await accountRpc('sf_register', { p_username: name, p_secret: pass, p_profile: accountProfilePayload() });
      if (!out.ok) {
        errEl.textContent = out.error === 'TAKEN' ? 'THAT USERNAME IS TAKEN' : 'COULD NOT CREATE · CHECK THE USERNAME';
        return;
      }
      finishSignIn(out.username, pass, false);
    } else {
      const out = await accountRpc('sf_login', { p_username: name, p_secret: pass });
      if (!out.ok) { errEl.textContent = 'WRONG USERNAME OR PASSWORD'; sfx('reload'); return; }
      finishSignIn(out.username, pass, true, out.profile);
    }
  } catch (e) {
    errEl.textContent = 'NO CONNECTION · TRY AGAIN';
  } finally {
    account.busy = false;
  }
}

function finishSignIn(username, pass, fromServer, remote) {
  account.name = username;
  account.pass = pass;
  account.signedIn = true;
  accountRemember(username, pass);
  // Signing in pulls the account's profile; only push back if it was empty.
  if (fromServer) {
    const used = adoptProfile(remote);
    if (!used) scheduleAccountSave();
  } else {
    scheduleAccountSave();
  }
  accountStatus('SIGNED IN');
  closeAccountGate();
  sfx('unlock');
  toast('SIGNED IN · ' + username.toUpperCase(), 'sub');
}

/* No sign-in, no items: the lobby hands a guest the default outfit and
   nothing else. The account keeps everything server-side, so signing back in
   brings it all back. */
function applyGuestLimits() {
  if (account.signedIn) return;
  profile.owned = ['default'];
  profile.equipped = 'default';
  profile.battlePass = false;
}

function accountSignOut() {
  clearTimeout(account.saveTimer);
  account.name = '';
  account.pass = '';
  account.signedIn = false;
  accountForget();
  accountStatus('');
  applyGuestLimits();
  saveProfile();
  refreshWallet();
  renderLocker();
  renderShop();
  renderPass();
  toast('SIGNED OUT · ITEMS NEED AN ACCOUNT', 'sub');
}

/* On boot: if a saved login exists, sign back in quietly and pull the account
   profile. Otherwise show the gate. */
async function accountBoot() {
  const saved = accountSaved();
  if (!saved) { openAccountGate('in'); return; }
  try {
    const out = await accountRpc('sf_login', { p_username: saved.name, p_secret: saved.pass });
    if (!out.ok) { accountForget(); applyGuestLimits(); saveProfile(); openAccountGate('in'); return; }
    account.name = out.username;
    account.pass = saved.pass;
    account.signedIn = true;
    adoptProfile(out.profile);
    accountStatus('SIGNED IN');
  } catch (e) {
    applyGuestLimits();
    saveProfile();
    accountStatus('OFFLINE · SIGN IN TO UNLOCK YOUR ITEMS');
  }
}

function wireAccountUI() {
  const entry = document.getElementById('accEntry');
  if (entry) entry.addEventListener('click', () => {
    if (account.signedIn) {
      if (confirm('Sign out of ' + account.name + ' on this device?')) accountSignOut();
    } else {
      openAccountGate('in');
    }
  });
  document.getElementById('accTabIn').addEventListener('click', () => accountSetMode('in'));
  document.getElementById('accTabUp').addEventListener('click', () => accountSetMode('up'));
  document.getElementById('accSubmit').addEventListener('click', accountSubmit);
  document.getElementById('accPlay').addEventListener('click', closeAccountGate);
  const pass = document.getElementById('accPass');
  const user = document.getElementById('accUser');
  const onKey = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); accountSubmit(); }
    else if (e.key === 'Escape') { e.preventDefault(); closeAccountGate(); }
    e.stopPropagation();
  };
  pass.addEventListener('keydown', onKey);
  user.addEventListener('keydown', onKey);
}

/* Typing in the account fields must not move or fire the player. */
window.addEventListener('keydown', (e) => {
  const t = e.target;
  if (!t || (t.tagName !== 'INPUT' && t.tagName !== 'TEXTAREA' && !t.isContentEditable)) return;
  if (e.target.id && e.target.id.indexOf('acc') === 0) e.stopImmediatePropagation();
}, true);

/* =========================================================================
   BOOT
   ========================================================================= */
/* quick test hook: load the page with ?test in the URL and it skips the lobby
   and the What's New popup, dropping you straight into a match. flip the
   constant to true to make it always do that while testing. */
const TEST_QUICK_START = /[?&]test\b/.test(location.search);

function boot() {
  window.__sfBooted = true;
  wireAccountUI();
  // No sign-in, no items: guests get the default outfit only. A saved login
  // keeps everything on screen until the sign-in settles.
  if (!accountSaved()) applyGuestLimits();
  buildHotbarDOM();
  setBotCount(state.botsWanted);
  setMode(state.mode);
  paintTerrain('pirate');   // the menu backdrop is this season's island
  populateWorld();
  resetStorm();
  refreshHotbar();
  if (pocketIconEl) pocketIconEl.innerHTML = GUN_ICONS.shockwave;
  refreshWallet();
  refreshRank();
  renderMods();
  renderOpts();
  applyOpts();
  renderKeybinds();
  renderControlHints();
  renderAdmin();
  renderCompetitive();
  state.mods = Object.assign({}, profile.mods || {});
  switchTab('play');
  showLoading();

  // The loading screen has to come down: the asset pass is guaranteed to settle
  // on its own, and this is the belt-and-braces call in case anything in the
  // boot sequence below hangs before it gets there.
  let booted = false;
  function finishBoot() {
    if (booted) return;
    booted = true;
    try { applyTextures(); } catch (e) { /* ignore */ }
    assets.ready = true;
    hideLoading();
    // Shader compile used to block the loading screen. Let the menu appear
    // first and compile behind it.
    setTimeout(() => { try { renderer.compile(scene, camera); } catch (e) { /* ignore */ } }, 40);
    if (seasonIsClosed()) {
      showSeasonClosed();
    } else if (pendingStart) {
      pendingStart = false;
      startMatch();
    } else if (TEST_QUICK_START) {
      startMatch();
    } else if (!profile.spritePicked) {
      openSpritePick(() => showWhatsNew());
    } else {
      showWhatsNew();
    }
    accountBoot();
    lastT = performance.now();
    requestAnimationFrame(animate);
  }

  loadAssets().then(finishBoot);
  setTimeout(finishBoot, 12000);
}
/* ---------------- message of the day ----------------
   The Gist URL below is shared by every player: editing that Gist and pressing
   Update changes the card for everyone, no new build needed. If the fetch
   fails, the game falls back to MOTD_DEFAULT (or the last message it fetched).
   Keep the URL on the revision-less /raw/ form, or edits will not show.
   Schema: { id, tag, title, body, link, linkText, minVersion, maxVersion }. */
const MOTD_URL = 'https://gist.githubusercontent.com/cannon164524/53e30ebd0b724394a72dd6729b454936/raw/announcement.json';
const MOTD_DEFAULT = {
  id: 's9-drowned-coast',
  tag: 'MESSAGE OF THE DAY',
  title: 'THE DROWNED COAST',
  body: 'The sea took the old coast. Five islands are all that is left, with open water between them and a swim in every rotation. Line up on the new water arsenal and watch the chests: one in twenty hides a deep pearl, and only a win with it in your boons pays out the whole item shop.',
  link: ''
};
const MOTD_CACHE_KEY = 'stormfall.motd.last';
const MOTD_DISMISS_KEY = 'stormfall.motd.dismissed';

function motdVersionCmp(a, b) {
  // the playtest build signs itself "9.01PT": read the leading digits of each
  // segment so the PT suffix never turns a number into NaN
  const parts = (v) => String(v || '0').split('.').map((s) => parseInt(s, 10) || 0);
  const pa = parts(a);
  const pb = parts(b);
  for (let i = 0; i < 3; i++) {
    const x = pa[i] || 0, y = pb[i] || 0;
    if (x !== y) return x - y;
  }
  return 0;
}

function motdShow(data) {
  const card = document.getElementById('motd');
  if (!card) return;
  if (!data || typeof data !== 'object') return;
  const title = String(data.title || '').slice(0, 90);
  const body = String(data.body || '').slice(0, 600);
  if (!title && !body) { card.classList.add('hide'); return; }
  const running = versionString();
  if (data.minVersion && motdVersionCmp(running, data.minVersion) < 0) { card.classList.add('hide'); return; }
  if (data.maxVersion && motdVersionCmp(running, data.maxVersion) > 0) { card.classList.add('hide'); return; }
  const id = data.id === undefined || data.id === null ? '' : String(data.id);
  if (id) {
    try { if (localStorage.getItem(MOTD_DISMISS_KEY) === id) { card.classList.add('hide'); return; } } catch (e) { /* ignore */ }
  }

  const tagEl = document.getElementById('motdTag');
  const titleEl = document.getElementById('motdTitle');
  const bodyEl = document.getElementById('motdBody');
  const linkEl = document.getElementById('motdLink');
  if (tagEl) tagEl.textContent = String(data.tag || 'MESSAGE OF THE DAY').slice(0, 40);
  if (titleEl) titleEl.textContent = title;
  if (bodyEl) bodyEl.textContent = body;
  if (linkEl) {
    const href = String(data.link || '');
    if (/^https:\/\//i.test(href)) {
      linkEl.href = href;
      linkEl.textContent = String(data.linkText || 'OPEN LINK').slice(0, 40);
      linkEl.classList.remove('hide');
    } else {
      linkEl.classList.add('hide');
      linkEl.removeAttribute('href');
    }
  }
  card.dataset.id = id;
  card.classList.remove('hide');
}

async function loadMotd() {
  if (!MOTD_URL) {
    motdShow(MOTD_DEFAULT);
    return;
  }
  let data = MOTD_DEFAULT;
  try {
    const raw = localStorage.getItem(MOTD_CACHE_KEY);
    if (raw) data = JSON.parse(raw);
  } catch (e) { /* ignore */ }

  try {
    const base = MOTD_URL;
    const res = await fetch(base + (base.indexOf('?') >= 0 ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' });
    if (res.ok) {
      const parsed = JSON.parse(await res.text());
      if (parsed && typeof parsed === 'object') {
        data = parsed;
        try { localStorage.setItem(MOTD_CACHE_KEY, JSON.stringify(parsed)); } catch (e) { /* ignore */ }
      }
    }
  } catch (e) { /* offline: keep the last good message */ }

  motdShow(data);
}

const motdCloseEl = document.getElementById('motdClose');
if (motdCloseEl) motdCloseEl.addEventListener('click', () => {
  const card = document.getElementById('motd');
  if (!card) return;
  const id = card.dataset.id || '';
  if (id) { try { localStorage.setItem(MOTD_DISMISS_KEY, id); } catch (e) { /* ignore */ } }
  card.classList.add('hide');
});

/* ---------------- weapon stats from the shared Gist ----------------
   The Gist's weapons.json overrides only the numbers it names, so a buff or
   nerf is one edit and no new build. Shape: { "rail": { "dmg": 100 }, ... }.
   Each gun also carries its own switches: "disabled": true hides it everywhere,
   "disabled": false releases one that is in no pool, and "startingWeapon": true
   puts it in the spawn loadout (five slots). Missing weapons and fields keep
   the values in WEAPONS. */
const WEAPON_STATS_URL = 'https://gist.githubusercontent.com/cannon164524/53e30ebd0b724394a72dd6729b454936/raw/weapons.json';
const WEAPON_STATS_CACHE = 'stormfall.weapons.remote';
const WEAPON_TUNABLE = {
  dmg: [1, 500],
  rpm: [10, 1200],
  mag: [1, 200],
  reload: [0.2, 12],
  spread: [0, 0.2],
  ads: [0, 0.2],
  pellets: [1, 40],
  hs: [1, 6],
  range: [10, 900],
  bulletSpeed: [50, 2000],
  burst: [1, 12],
  scopedFov: [10, 90],
  siphon: [0, 50],
  knockForce: [0, 40],
  blastR: [0, 10],
  blastDmg: [0, 200],
  chainR: [0, 20],
  chainMul: [0, 1],
  freezeTime: [0, 6],
  ricochetR: [0, 12],
  ricochetMul: [0, 1],
};

function applyWeaponStats(data) {
  if (!data || typeof data !== 'object') return 0;
  let changed = 0;

  WEAPON_FLAGS.disabled = new Set();
  WEAPON_FLAGS.extra = [];
  WEAPON_FLAGS.starting = [];

  /* One boolean per gun, no lists to keep in sync. disabled: true pulls it out
     of every pool; disabled: false on a gun that belongs to no pool puts it in,
     which is how a finished weapon is held back and then released. */
  const known = knownWeaponIds();
  const list = (data.weapons && typeof data.weapons === 'object') ? data.weapons : data;
  for (const type in list) {
    if (!Object.prototype.hasOwnProperty.call(WEAPONS, type)) continue;
    const tune = list[type];
    if (!tune || typeof tune !== 'object') continue;
    if (tune.disabled === true) {
      WEAPON_FLAGS.disabled.add(type);
      changed++;
    } else if (tune.disabled === false && !known.has(type) && WEAPON_FLAGS.extra.indexOf(type) < 0) {
      WEAPON_FLAGS.extra.push(type);
      changed++;
    }
    if (tune.startingWeapon === true) WEAPON_FLAGS.starting.push(type);
    const def = WEAPONS[type];
    for (const key in tune) {
      if (!Object.prototype.hasOwnProperty.call(WEAPON_TUNABLE, key)) continue;
      const v = Number(tune[key]);
      if (!Number.isFinite(v)) continue;
      const [lo, hi] = WEAPON_TUNABLE[key];
      const next = Math.min(hi, Math.max(lo, v));
      if (def[key] !== next) { def[key] = next; changed++; }
    }
  }
  if (Array.isArray(data.rarity)) {
    for (let i = 0; i < data.rarity.length && i < RARITY.length; i++) {
      const m = Number(data.rarity[i]);
      if (!Number.isFinite(m)) continue;
      const next = Math.min(3, Math.max(0.5, m));
      if (RARITY[i].mult !== next) { RARITY[i].mult = next; changed++; }
    }
  }
  // Console only: confirms a Gist release reached the game without naming it on screen.
  if (WEAPON_FLAGS.extra.length) console.log('[weapons] released: ' + WEAPON_FLAGS.extra.join(', '));
  return changed;
}

function loadWeaponStats() {
  try {
    const raw = localStorage.getItem(WEAPON_STATS_CACHE);
    if (raw) applyWeaponStats(JSON.parse(raw));
  } catch (e) { /* ignore */ }

  if (!WEAPON_STATS_URL) return;
  fetch(WEAPON_STATS_URL + '?t=' + Date.now(), { cache: 'no-store' })
    .then((res) => res.ok ? res.text() : null)
    .then((text) => {
      if (!text) return;
      const data = JSON.parse(text);
      if (!data || typeof data !== 'object') return;
      const changed = applyWeaponStats(data);
      try { localStorage.setItem(WEAPON_STATS_CACHE, JSON.stringify(data)); } catch (e) { /* ignore */ }
      if (changed > 0) {
        console.log('[weapons] remote stats applied: ' + changed + ' value' + (changed === 1 ? '' : 's'));
        setTimeout(() => {
          if (typeof toast === 'function') toast(changed + ' WEAPON STATS UPDATED', 'sub');
        }, 2200);
      }
    })
    .catch((e) => {
      // Console only, so a broken Gist does not nag players: this is your hint
      // that the JSON itself failed to parse or fetch.
      console.warn('[weapons] remote stats not applied: ' + (e && e.message ? e.message : e));
    });
}

loadWeaponStats();
boot();
loadMotd();
