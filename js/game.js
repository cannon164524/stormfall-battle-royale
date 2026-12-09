/* Stormfall — Season 10. The game: three.js world, movement, combat, bots,
   modes, meta progression and multiplayer. It was one inline module in a
   single index.html; its sections are separate files in src/game, and this
   is the one module they make. Everything before the first banner is
   src/game/00-preamble.js. */
/* Stormfall — Season 10. The game: three.js world, movement, combat, bots,
   modes, meta progression and multiplayer. It was one inline module in a
   single index.html; it is still one module, now a file of its own. */
import * as THREE from 'three';

/* The guns carried in hand, when assets/models has a real .glb for them:
   tools/make-models.mjs draws the pack, 34-asset-preload parses it, and
   buildWeaponModel in 11-player wears it instead of its primitives. */
const GUN_MODELS = Object.create(null);
const GUN_MODEL_TIP = Object.create(null);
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
  partyDuo: false,     // a party friend is a real fighter in the match
  partyTeam: false,    // ... and, in a team mode, one of your team
  matchSeed: 0,        // one world seed, so both screens build the same match
  netSetup: null,      // the host's setup, carried in the start message
  tourneyId: null,
  tourneyRunId: null,  // the event the run is in, so CONTINUE RUN plays its next game
  timeScale: 1,
  killCam: null,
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
/* The Gun Game ladder: Chapter 2's own set, one rung per elimination. */
const GUN_ORDER = ['emberburst', 'cinder', 'scoria', 'trenchbreaker', 'magma', 'sporecaster', 'pulseblaster', 'revolver', 'sniper', 'scopedar', 'ar', 'shotgun', 'warden_mythic'];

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
    desc: 'No loot. Start on the Tide Pistol and climb the whole ladder, one elimination per rung. Every 30 seconds the die takes a name out of the match.',
    rules: ['<b>13</b> WEAPONS', 'NO LOOT', 'STORM', 'THE ROLL'],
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
  tiderace: {
    name: 'TIDE RACE', short: 'TIDE RACE', kicker: 'THE CALDERA',
    desc: 'No storm at all: the sea comes in for nine metres and does not stop. Take the high ground, hold it, and outlast everyone who did not.',
    rules: ['NO STORM', 'THE TIDE TO <b>9</b> M', 'LAST ONE STANDING'],
    adjustable: true,
    queue: (n) => n + ' OPPONENTS · THE TIDE TO 9 M',
  },
  riptide: {
    name: 'RIPTIDE', short: 'RIPTIDE', kicker: 'ON THE WATER',
    desc: 'No bus: you start on the ground with a hull under you and the sea is the map. More currents than any other mode, at double the push.',
    rules: ['GROUND START', 'A HULL AT SPAWN', 'DOUBLE CURRENTS'],
    adjustable: true,
    queue: (n) => n + ' OPPONENTS · START ON A HULL',
  },
  relic: {
    name: 'RELIC RUN', short: 'RELIC', kicker: 'CARRY IT OUT',
    desc: 'One relic lies on the crown cay. Carry it to an extraction site and bank it for five seconds to take the match — every other hand wants it, and it drops where you fall.',
    rules: ['ONE RELIC', 'BANK IT FOR <b>5s</b>', 'NO STORM'],
    adjustable: true,
    queue: (n) => n + ' OPPONENTS · BANK THE RELIC',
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
/* Gun Game runs the storm too: the ring keeps closing on the arms race and the
   die rolls every minute on top of it. */
function noStorm() { return state.mode === 'rumble' || state.mode === 'sandbox' || state.mode === 'tiderace' || state.mode === 'relic'; }
function groundStart() { return state.mode === 'blitz' || state.mode === 'rumble' || state.mode === 'riptide'; }
/* Modes that open on the battle bus. The labs and Riptide skip it, so you can
   shoot and build the moment they load. */
function usesBus() { return state.mode !== 'aimtest' && state.mode !== 'sandbox' && state.mode !== 'riptide'; }
const SIPHON_AMOUNT = 100;
function siphonActive() { return isRanked() || !!state.tourneyId; }
function mod(key) { return !!state.mods[key]; }
/* A gun can lighten you: the Volcanic Minigun carries its holder on a longer
   arc for as long as it is the gun in their hands. */
function heldLowGrav() {
  const it = currentItem();
  if (!it || it.kind !== 'weapon') return false;
  const w = gunStats(it);
  return !!(w && w.lowGrav);
}
function gravityNow() {
  return GRAVITY * ((mod('lowgrav') || anomaly.type === 'moongrav' || heldLowGrav()) ? 0.45 : 1);
}
/* The storm clock. The big-lobby battle royale stretches every wait and
   every close so a full lobby has room to breathe; Reload and Blitz keep
   their quick tempo, and the faststorm modifier overrides it all. */
function stormScale() {
  let s = mod('faststorm') ? 0.5 : 1;
  if (!mod('faststorm') && !isBlitz() && mapTheme() !== 'og' && !isGunGame()) s *= 1.5;
  return s;
}

/* Ranked: RP ladder, Bronze III up to Eternal. The three ranks above Unreal
   are the long climb: each costs more than any rank before it, and a bad game
   east of Unreal takes a big bite back. */
const RANKS = [
  { name: 'BRONZE', color: '#b4785a' },
  { name: 'SILVER', color: '#b9c6d2' },
  { name: 'GOLD', color: '#ffc844' },
  { name: 'PLATINUM', color: '#7fe3ff' },
  { name: 'DIAMOND', color: '#8fa8ff' },
  { name: 'ELITE', color: '#c58bff' },
  { name: 'CHAMPION', color: '#ff7fd0' },
  { name: 'UNREAL', color: '#ff4d5e' },
  { name: 'ASCENDANT', color: '#e879f9' },
  { name: 'CELESTIAL', color: '#7cf6ff' },
  { name: 'ETERNAL', color: '#ffd23f' },
];
/* Early ranks are cheap: each tier costs less RP low down and more as you climb. */
const RANK_STEPS = [100, 130, 160, 190, 220, 250, 280, 310, 520, 780, 1100];
/* The base eight steps: the lobby tops out where Unreal always did. */
const RANK_BASE_TOTAL = RANK_STEPS.slice(0, 8).reduce((a, b) => a + b, 0);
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
  '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.8c3.4 3.2 6.8 5.6 6.8 10.1a6.8 6.8 0 01-13.6 0c0-4.5 3.4-6.9 6.8-10.1zm0 5.4c-1.8 1.9-3.3 3.3-3.3 5.4a3.3 3.3 0 006.6 0c0-2.1-1.5-3.5-3.3-5.4z"/></svg>',
  /* ASCENDANT — a stack of chevrons, climbing. */
  '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.2l6.6 6.3-2.4 2.3L12 7l-4.2 3.8-2.4-2.3z"/><path d="M12 9.3l6.6 6.3-2.4 2.3L12 14.1l-4.2 3.8-2.4-2.3z"/><rect x="9.5" y="19.2" width="5" height="2.4"/></svg>',
  /* CELESTIAL — a star over its own orbit. */
  '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.9 5.2 5.5.3-4.3 3.4 1.5 5.3L12 13l-4.6 3.2 1.5-5.3L4.6 7.5l5.5-.3z"/><path d="M5.6 17.8a7.2 7.2 0 0012.8 0h-2.4a4.9 4.9 0 01-8 0z"/></svg>',
  /* ETERNAL — the hourglass that never empties. */
  '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5.4 2.6h13.2v3.1c0 2.9-3.1 4.6-4.4 6.3 1.3 1.7 4.4 3.4 4.4 6.3v3.1H5.4v-3.1c0-2.9 3.1-4.6 4.4-6.3-1.3-1.7-4.4-3.4-4.4-6.3z"/><rect x="8.4" y="4.5" width="7.2" height="1.5" fill="#0a0d12"/><rect x="8.4" y="18" width="7.2" height="1.5" fill="#0a0d12"/></svg>',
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

/* The bigger the lobby, the softer the bill and the bigger the gain: a forty
   player drop is worth more than a twenty player one, and costs less. */
function lobbyRankBonus() {
  const players = bots.length + 1;
  return clamp((players - 20) / 20, 0, 1);   // 0 at twenty, 1 at forty
}

/* Bronze and Silver never lose RP; the penalty climbs with the ladder. */
function rankLossFor(tier, reload) {
  if (tier <= 1) return 0;
  if (tier === 2) return reload ? -4 : -6;
  if (tier === 3) return reload ? -6 : -10;
  if (tier === 4) return reload ? -8 : -14;
  // above Unreal the bill grows with the rank: a top-table finish is no
  // longer enough to hold where you are
  if (tier >= 8) return reload ? -22 : -50;
  return reload ? -12 : -18;
}
/* Ranked Reload runs its own ladder; the BR pool is only touched by BR queues. */
function rankedRp() { return isRankedReload() ? (profile.reloadRp || 0) : (profile.rankRp || 0); }
function setRankedRp(v) {
  const n = Math.max(0, Math.round(v || 0));
  if (isRankedReload()) profile.reloadRp = n;
  else profile.rankRp = n;
}
/* The lobby difficulty tops out where Unreal always did: the ranks above it are
   past the old ceiling, so beyond Unreal you simply hold the hardest lobby. */
function rankBotTier() { return clamp((rankedRp() || 0) / RANK_BASE_TOTAL, 0, 1); }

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

const MAPS = { volcanic: calderaHeight, og: ogHeight };
let activeMap = 'volcanic';
function mapOf(name) { return name === 'og' ? 'og' : 'volcanic'; }
function terrainHeightFor(map, x, z) { return MAPS[mapOf(map)](x, z); }
function terrainHeight(x, z) { return MAPS[activeMap](x, z); }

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

/* Chapter 2's palette: black sand at the waterline, ash on the flats, basalt on
   the ridges, and the scorched ochre of the rim standing in for snow. */
const VOLCANIC_COLOR = {
  sandWet: new THREE.Color(0x191817),
  sand: new THREE.Color(0x2c2825),
  grassA: new THREE.Color(0x3b3733),
  grassB: new THREE.Color(0x4d453b),
  grassC: new THREE.Color(0x24242a),
  rock: new THREE.Color(0x3a383c),
  snow: new THREE.Color(0x8a6641),
};

/* Which island a mode gets: the caldera is the chapter's map, and the Reload
   modes went back to the day-one island they were painted for. */
function mapTheme() {
  if (isOG()) return 'og';
  if (isReload() || isReloadDuos()) return 'og';
  return 'volcanic';
}

let siteThemeMode = 'future';
function isClassicSite() { return siteThemeMode === 'classic'; }
function isPirateSite() { return siteThemeMode === 'pirate'; }

/* One gun runs on heat instead of a magazine: the minigun. It never reloads —
   the trigger heats the cells until they lock, and R vents a whole bank in one
   second. Every other gun loads cartridges and draws on the reserve ammo.
   The Volcanic Minigun is its own kind: no magazine and no heat, it only spins
   up, so it is listed beside the heat guns and never draws a reserve. */
const HEAT_WEAPONS = new Set(['minigun']);
const SPIN_WEAPONS = new Set(['vulcanminigun']);

function weaponUsesAmmo(it) {
  if (!it || it.kind !== 'weapon') return false;
  if (HEAT_WEAPONS.has(it.type) || SPIN_WEAPONS.has(it.type)) return false;
  const w = WEAPONS[it.type];
  return !(w && w.melee);
}

/* Ammo is back in every mode. The energy guns run on heat, but a power-hour
   release can put a cartridge gun in the pools at any time, so the boxes always
   exist — just at a lower share in an all-heat lobby, where they would otherwise
   crowd out the guns you actually fire. */
function modeHasAmmoWeapons() {
  return true;
}

function ammoDropChance() {
  return 0.18;
}

let waterMesh = null;
let terrainMesh = null;
let seabedMesh = null;
let lavaMesh = null;
let lavaTex = null;

/* The lava standing in the vent at the summit: a pool set into the top of the
   mountain, not a crater. It scrolls and pulses, and burns whoever stands in
   it. */
const LAVA_Y = 67.98;
const LAVA_R = 30;
const LAVA_TICK = 6;          // damage per half second in the lava
/* 1 on the caldera, 0 on the OG island: the splat shader blends its weights
   with this, so one island material paints both maps. */
const splatMap = { value: 1 };

function buildLava() {
  if (lavaMesh) return;
  lavaMesh = new THREE.Mesh(
    new THREE.CircleGeometry(LAVA_R, 64),
    new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.96 })
  );
  lavaMesh.rotation.x = -Math.PI / 2;
  lavaMesh.position.y = LAVA_Y;
  terrainGroup.add(lavaMesh);
}

/* The one island mesh. Heights and colours are filled per map, so switching
   between the caldera and the OG island rebuilds the same buffer instead of
   leaking a geometry every match. */
function buildTerrain(map) {
  activeMap = mapOf(map);
  splatMap.value = activeMap === 'volcanic' ? 1 : 0;
  const segs = COARSE ? 140 : 200;
  if (!terrainMesh) {
    const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.receiveShadow = true;
    terrainMesh = mesh;
    terrainGroup.add(mesh);
  }
  const geo = terrainMesh.geometry;
  const pos = geo.attributes.position;
  if (!geo.userData.terrainColors) {
    geo.userData.terrainColors = {
      volcanic: new Float32Array(pos.count * 3),
      classic: new Float32Array(pos.count * 3),
      pirate: new Float32Array(pos.count * 3),
      mix: new Float32Array(pos.count * 3),
    };
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3));
  }
  const colors = geo.userData.terrainColors;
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

    samplePalette(VOLCANIC_COLOR, h, slope, n, c);
    samplePalette(CLASSIC_COLOR, h, slope, n, cc);
    samplePalette(PIRATE_COLOR, h, slope, n, cp);

    colors.volcanic[i * 3] = c.r; colors.volcanic[i * 3 + 1] = c.g; colors.volcanic[i * 3 + 2] = c.b;
    colors.classic[i * 3] = cc.r; colors.classic[i * 3 + 1] = cc.g; colors.classic[i * 3 + 2] = cc.b;
    colors.pirate[i * 3] = cp.r; colors.pirate[i * 3 + 1] = cp.g; colors.pirate[i * 3 + 2] = cp.b;

    // A patchwork blend: the west side keeps the old island's colours, the
    // east side runs tropical, with a wavy border between them.
    const futureSide = Math.sin(x * 0.021) + Math.cos(z * 0.017) > 0;
    const mc = futureSide ? cp : cc;
    colors.mix[i * 3] = mc.r; colors.mix[i * 3 + 1] = mc.g; colors.mix[i * 3 + 2] = mc.b;
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  if (!seabedMesh) {
    seabedMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD_SIZE * 3, WORLD_SIZE * 3),
      mat(0x0a242c)
    );
    seabedMesh.rotation.x = -Math.PI / 2;
    seabedMesh.position.y = -36;
    terrainGroup.add(seabedMesh);
  }

  if (!waterMesh) {
    // A ring, not a sheet: the caldera is dry inside its rim, so the sea has to
    // stop at the crater instead of covering the lava with a lake.
    waterMesh = new THREE.Mesh(
      new THREE.RingGeometry(82, WORLD_SIZE * 1.6, 96, 1),
      new THREE.MeshLambertMaterial({ color: 0x11606e, transparent: true, opacity: 0.88 })
    );
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.y = WATER_Y;
    terrainGroup.add(waterMesh);
  }

  buildLava();
  if (lavaMesh) lavaMesh.visible = activeMap === 'volcanic';

  // the active map's colours go on now; paintTerrain() can swap them after
  const arr = colors[activeMap === 'og' ? 'classic' : 'volcanic'];
  const attr = geo.getAttribute('color');
  if (attr && arr) {
    attr.array.set(arr);
    attr.needsUpdate = true;
  }
  return terrainMesh;
}
buildTerrain('volcanic');

/* The lava scrolls and pulses, and standing in it costs health every half
   second. The vent medallion makes you immune. */
function updateLava(dt) {
  if (!lavaMesh || !lavaMesh.visible) return;
  if (lavaTex) {
    lavaTex.offset.x = (lavaTex.offset.x + dt * 0.018) % 1;
    lavaTex.offset.y = (lavaTex.offset.y + dt * 0.011) % 1;
  }
  lavaMesh.material.opacity = 0.9 + Math.sin(state.time * 1.7) * 0.06;
  if (state.phase !== 'play' && state.phase !== 'drop') return;
  if (!player.alive || player.dropping || player.inBus || player.knocked) return;
  const p = player.pos;
  if (Math.hypot(p.x, p.z) > LAVA_R) return;      // not over the vent
  if (terrainHeight(p.x, p.z) > LAVA_Y - 0.35) return;  // on the lip, not in it
  if (p.y > LAVA_Y + 0.9) return;                 // jumped over it
  if (hasBoon('med_vent')) return;
  player.lavaAcc = (player.lavaAcc || 0) + dt;
  if (player.lavaAcc < 0.5) return;
  player.lavaAcc = 0;
  hurtPlayer(LAVA_TICK, 'The Caldera', false, p.clone());
  toast('BURNING · GET OUT OF THE LAVA', 'sub');
}

/* Swap the island's palette without rebuilding the geometry. */
function paintTerrain(theme) {
  if (!terrainMesh) return;
  const palettes = terrainMesh.geometry.userData.terrainColors;
  if (!palettes) return;
  const key = theme === 'og' ? 'classic' : (palettes[theme] ? theme : 'volcanic');
  const arr = palettes[key] || palettes.volcanic;
  const attr = terrainMesh.geometry.getAttribute('color');
  attr.array.set(arr);
  attr.needsUpdate = true;

  if (key === 'classic') {
    scene.fog.color.setHex(0xcfe3f2);
    if (waterMesh) waterMesh.material.color.setHex(0x2f7fa3);
    if (hemi) { hemi.color.setHex(0xffffff); hemi.groundColor.setHex(0x5b7a45); }
    if (sun) sun.color.setHex(0xfff4d8);
    if (skyMat) {
      skyMat.uniforms.uTop.value.setHex(0x5d9bd6);
      skyMat.uniforms.uHor.value.setHex(0xcfe3f2);
      skyMat.uniforms.uLow.value.setHex(0x9fb9c8);
    }
  } else if (key === 'mix') {
    scene.fog.color.setHex(0x8fc9c9);
    if (waterMesh) waterMesh.material.color.setHex(0x1c6f80);
    if (hemi) { hemi.color.setHex(0xd9f5f0); hemi.groundColor.setHex(0x3d6156); }
    if (sun) sun.color.setHex(0xeaf7ff);
    if (skyMat) {
      skyMat.uniforms.uTop.value.setHex(0x2b6b8f);
      skyMat.uniforms.uHor.value.setHex(0x8fc9c9);
      skyMat.uniforms.uLow.value.setHex(0x4f7f84);
    }
  } else if (key === 'pirate') {
    scene.fog.color.setHex(0xd2e8ef);
    if (waterMesh) waterMesh.material.color.setHex(0x2ba7b8);
    if (hemi) { hemi.color.setHex(0xffffff); hemi.groundColor.setHex(0x4c7a3a); }
    if (sun) sun.color.setHex(0xfff3d6);
    if (skyMat) {
      skyMat.uniforms.uTop.value.setHex(0x2f8ad0);
      skyMat.uniforms.uHor.value.setHex(0xd2e8ef);
      skyMat.uniforms.uLow.value.setHex(0x9dc6cf);
    }
  } else if (key === 'volcanic') {
    // the caldera: an ash-grey sky, an iron sea, a low sun through the smoke
    scene.fog.color.setHex(0x6b5a52);
    if (waterMesh) waterMesh.material.color.setHex(0x1d3b40);
    if (hemi) { hemi.color.setHex(0xffd9bb); hemi.groundColor.setHex(0x2a2320); }
    if (sun) sun.color.setHex(0xffd2a1);
    if (skyMat) {
      skyMat.uniforms.uTop.value.setHex(0x2a1c1c);
      skyMat.uniforms.uHor.value.setHex(0x8c6552);
      skyMat.uniforms.uLow.value.setHex(0x392a28);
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
// One id per piece on every screen, carried with the piece: a wall put down or
// broken here is the same wall on the other screen, and a break names it.
let nextSyncId = 1;
const GRID = 10;
const grid = new Map();

function addBox(cx, cy, cz, hx, hy, hz, mesh, opts) {
  opts = opts || {};
  const syncId = opts.syncId || nextSyncId++;
  if (syncId >= nextSyncId) nextSyncId = syncId + 1;
  const c = {
    x0: cx - hx, x1: cx + hx,
    y0: cy - hy, y1: cy + hy,
    z0: cz - hz, z1: cz + hz,
    mesh: mesh || null,
    syncId: syncId,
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

function removeCollider(c, remote) {
  if (!c || c.dead) return;
  c.dead = true;
  // A wall broken here is broken on the other screen too: otherwise the friend
  // watches your body walk through a wall that is still standing on their screen.
  // A bot's own wall is its own business — there are far too many to send.
  if (!remote && net.connected && c.owner === 'player' && c.syncId) {
    netSend({ t: 'wallbreak', syncId: c.syncId });
  }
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
  // the OG island stays as it was; the fleet only ever beached on the coast
  if (theme === 'og' || theme === 'classic') return;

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
const VEND_TYPES = ['emberburst', 'cinder', 'scoria', 'magma', 'trenchbreaker', 'sporecaster', 'pulseblaster', 'ar', 'shotgun', 'smg', 'revolver', 'sniper'];
const VEND_TYPES_CLASSIC = ['pistol', 'ar', 'smg', 'shotgun', 'scopedar', 'revolver', 'sniper', 'doublebarrel', 'heavyar'];

function vendTypesForMode() {
  const t = mapTheme();
  const base = t === 'og' ? VEND_TYPES_CLASSIC : VEND_TYPES;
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

/* A chest on the shore, or a deep one on the sea floor: coral-framed, a size
   up, and opened on a held channel rather than at a touch. */
function addChest(x, z, y, deep) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.7, 0.95), mat(deep ? 0x3a2417 : 0x17242b, true));
  body.position.y = 0.35;
  body.castShadow = true;
  g.add(body);

  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.28, 1.0), mat(deep ? 0x71401f : 0x24444c, true));
  lid.position.set(0, 0.76, 0);
  lid.castShadow = true;
  g.add(lid);

  const glow = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.04, 0.8),
    new THREE.MeshBasicMaterial({ color: deep ? 0xffa45c : 0x6dffd8, transparent: true, opacity: 0.9 })
  );
  glow.position.y = 0.74;
  g.add(glow);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.55, 6, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: deep ? 0xff8a4d : 0x4ff0d0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })
  );
  beam.position.y = 3.2;
  g.add(beam);

  if (deep) g.scale.setScalar(1.4);
  g.position.set(x, y, z);
  propsGroup.add(g);
  chests.push({ x, z, y, deep: !!deep, opened: false, mesh: g, lid, glow, beam });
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
  volcanic: ['CALDERA RIM', 'SLAG WORKS', 'ASH FLATS', 'BASALT SPINE', 'EMBER DOCKS',
    'SMOKE HOLLOW', 'THE KILN', 'OBSIDIAN ROW', 'ANVIL POINT'],
  og: ['OLD TOWN', 'HARBOR ROW', 'BLUE BARN', 'LOW TIDE', 'KELP HOLLOW',
    'MAPLE RIDGE', 'STONE CROSSING', 'WILLOW FARM'],
};

function poiNamesForTheme(theme) {
  return POI_NAMES[theme] || POI_NAMES.volcanic;
}

/* Season 10 · THE DROWNED QUARTER
   The one place on the coast built at the waterline. At the start of a match
   the tide is out and its three chests open; as the sea climbs over the floor
   they refuse until it drops again. It is named on the minimap like the towns,
   so a drop has a place to read from the air. */
const DROWNED_QUARTER_NAMES = {
  volcanic: 'THE LOW QUARTER',
  og: 'LOW TOWN',
};
const drownedQuarter = { x: 0, z: 0, y: 0, built: false };

/* Is the sea over this chest's floor? Everything measures from the live
   surface, so the quarter opens at low tide and closes as the tide climbs. */
function quarterFlooded(c) {
  return !!(c && c.tidal && waterSurfaceAt(c.x, c.z) > c.y + 0.45);
}

function buildDrownedQuarter(theme, rng) {
  // a beach: low enough for the tide to take it, high enough to stand on
  let best = null;
  for (let t = 0; t < 320; t++) {
    const ang = rng() * TAU;
    const dist = 60 + rng() * 190;
    const x = Math.cos(ang) * dist, z = Math.sin(ang) * dist;
    const y = terrainHeight(x, z);
    if (y < 0.6 || y > 2.8) continue;
    if (!siteFreeAt(x, z, 15)) continue;
    // the flattest patch wins: one quarter, not a cliff
    let low = Infinity, high = -Infinity;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const h = terrainHeight(x + Math.cos(a) * 9, z + Math.sin(a) * 9);
      if (h < low) low = h;
      if (h > high) high = h;
    }
    const flat = high - low;
    if (!best || flat < best.flat) best = { x, z, y: y, flat: flat };
  }
  if (!best) return;
  drownedQuarter.x = best.x;
  drownedQuarter.z = best.z;
  drownedQuarter.y = best.y;
  drownedQuarter.built = true;

  // three huts, standing in the sea at high tide
  for (let j = 0; j < 3; j++) {
    const a = (j / 3) * TAU + rng() * 0.5;
    const dist = 6 + rng() * 4;
    const ox = best.x + Math.cos(a) * dist;
    const oz = best.z + Math.sin(a) * dist;
    if (terrainHeight(ox, oz) < 0.5) continue;
    const dims = rollHouseDims(rng);
    const rad2 = houseRadius(dims);
    if (!siteFreeAt(ox, oz, rad2)) continue;
    const rot = Math.floor(rng() * 4) * (Math.PI / 2);
    const swap = Math.abs(Math.sin(rot)) > 0.5;
    siteThemeMode = theme === 'og' ? 'classic' : 'future';
    if (theme === 'og') makeClassicHouse(ox, oz, rot, rng, dims);
    else makeHouse(ox, oz, rot, rng, dims);
    claimSite(ox, oz, rad2, swap ? dims.d / 2 : dims.w / 2, swap ? dims.w / 2 : dims.d / 2);
  }
  // three chests on the floor of the quarter, all of them under the tide line
  for (let j = 0; j < 3; j++) {
    const a = (j / 3) * TAU + rng() * 0.8;
    const dist = 2.4 + rng() * 3.2;
    const ox = best.x + Math.cos(a) * dist;
    const oz = best.z + Math.sin(a) * dist;
    addChest(ox, oz, terrainHeight(ox, oz));
    const c = chests[chests.length - 1];
    if (c) c.tidal = true;
  }
  // a mast over the quarter, so it reads from the air and marks the tide
  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.3, 7.6, 0.3), mat(0x6b4a2a, true));
  mast.position.set(best.x, best.y + 3.8, best.z);
  mast.castShadow = true;
  propsGroup.add(mast);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.62), GLOW.amber);
  lamp.position.set(best.x, best.y + 7.8, best.z);
  propsGroup.add(lamp);
  claimSite(best.x, best.z, 3.4);
  worldPOIs.push({ x: best.x, z: best.z, name: DROWNED_QUARTER_NAMES[theme] || 'THE DROWNED QUARTER', r: 34 });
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
  // a town is a town: the buildings are big enough to fight through, not sheds
  return { w: 11 + Math.floor(rng() * 4) * 2, d: 10 + Math.floor(rng() * 3) * 2 };
}
function houseRadius(dims) { return Math.hypot(dims.w / 2, dims.d / 2) + 0.6; }
const APARTMENT_R = Math.hypot(13 / 2, 12 / 2) + 0.7;
const CONTAINER_R = Math.hypot(6.2 / 2, 2.7 / 2) + 0.4;

/* Chapter 2's places. The caldera's ring the summit on the flank and the ash
   flats, nine of them, each a proper town: a ring of buildings round a square
   with crates and cargo through it. The OG island's eight do the same. */
const CALDERA_POIS = [
  { x: 0, z: 96, ring: 9, spread: 42, crates: 8 },        // CALDERA RIM
  { x: 168, z: 52, ring: 8, spread: 40, crates: 7 },      // SLAG WORKS
  { x: -128, z: -128, ring: 7, spread: 38, crates: 6 },   // ASH FLATS
  { x: -176, z: 44, ring: 7, spread: 32, crates: 6 },     // BASALT SPINE
  { x: 46, z: 206, ring: 6, spread: 32, crates: 5 },      // EMBER DOCKS
  { x: 198, z: -96, ring: 6, spread: 32, crates: 5 },     // SMOKE HOLLOW
  { x: -60, z: -214, ring: 6, spread: 30, crates: 5 },    // THE KILN
  { x: 120, z: 170, ring: 7, spread: 36, crates: 6 },     // OBSIDIAN ROW
  { x: -212, z: -40, ring: 5, spread: 28, crates: 4 },    // ANVIL POINT
];
const OG_POIS = [
  { x: 0, z: 0, ring: 9, spread: 42, crates: 8 },
  { x: 150, z: 110, ring: 8, spread: 40, crates: 7 },
  { x: -140, z: 120, ring: 7, spread: 38, crates: 6 },
  { x: 90, z: -170, ring: 7, spread: 34, crates: 6 },
  { x: -150, z: -120, ring: 6, spread: 32, crates: 5 },
  { x: 0, z: -252, ring: 6, spread: 32, crates: 5 },
  { x: 252, z: 0, ring: 6, spread: 30, crates: 5 },
  { x: -250, z: 60, ring: 5, spread: 28, crates: 4 },
];

function populateWorld() {
  const theme = mapTheme();
  const shrink = isBlitz() ? 0.62 : 1;
  const rng = mulberry32(theme === 'og' ? 20220914 : 20260211);
  worldSites.length = 0;
  worldPOIs.length = 0;
  drownedQuarter.built = false;

  // ---- five named places, one per part of the island, each laid out
  // differently so a drop reads the moment the skyline comes up.
  const townNames = poiNamesForTheme(theme);
  const POIS = theme === 'og' ? OG_POIS : CALDERA_POIS;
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
      siteThemeMode = theme === 'og' ? 'classic' : 'future';
      if (theme === 'og') makeClassicHouse(ox, oz, rot, rng, dims);
      else makeHouse(ox, oz, rot, rng, dims);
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
      siteThemeMode = theme === 'og' ? 'classic' : 'future';
      if (theme === 'og') makeClassicCrate(ox, oz, rng);
      else makeContainer(ox, oz, rng);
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
    if (theme === 'og') makeClassicHouse(x, z, rot, rng, dims);
    else makeHouse(x, z, rot, rng, dims);
    claimSite(x, z, rad2, swap ? dims.d / 2 : dims.w / 2, swap ? dims.w / 2 : dims.d / 2);
  }

  // ---- the drowned quarter: the one place the tide takes, every match
  buildDrownedQuarter(theme, rng);

  // trees (kept out of buildings)
  for (let i = 0; i < 200; i++) {
    const ang = rng() * TAU;
    const rad = Math.sqrt(rng()) * 255 * shrink;
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    if (terrainHeight(x, z) < 1.6) continue;
    if (!siteFreeAt(x, z, 2.4)) continue;
    siteThemeMode = theme === 'og' ? 'classic' : 'future';
    if (isClassicSite()) makeClassicTree(x, z, rng);
    else makeTree(x, z, rng);
  }

  // rocks
  for (let i = 0; i < 80; i++) {
    const ang = rng() * TAU;
    const rad = Math.sqrt(rng()) * 265 * shrink;
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    if (terrainHeight(x, z) < 1.0) continue;
    if (!siteFreeAt(x, z, 1.6)) continue;
    siteThemeMode = theme === 'og' ? 'classic' : 'future';
    if (isClassicSite()) makeClassicRock(x, z, rng);
    else makeRock(x, z, rng);
  }

  // relay beacons — charged landmarks, only on the caldera
  if (theme !== 'og') {
    for (let i = 0; i < 11; i++) {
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

  // Five deep chests on the sea floor, where the water is over three metres:
  // the sea took them with the coast, and they pay for the swim.
  if (!isOG()) {
    for (let i = 0, placed = 0; i < 120 && placed < 5; i++) {
      const ang = rng() * TAU;
      const rad = 45 + rng() * 215;
      const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
      const y = terrainHeight(x, z);
      if (WATER_Y - y < 3) continue;
      if (Math.hypot(x, z) > 300) continue;
      addChest(x, z, y, true);
      placed++;
    }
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
const VEHICLE_HP = 900;        // the sloop's hull: the skiff and the barge carry their own
const VEHICLE_SEATS = 6;       // how many are parked for a match
/* =========================================================================
   SEASON 10 · THREE HULLS
   A light skiff, the sloop everything used to be, and a barge: the faster a
   hull goes the less it takes, so which one you find where you land matters.
   ========================================================================= */
const HULL_TIERS = {
  skiff: { name: 'SKIFF', hp: 520, top: 30, boost: 36, scale: 0.88 },
  sloop: { name: 'SLOOP', hp: 900, top: 25, boost: 31, scale: 1 },
  barge: { name: 'BARGE', hp: 1350, top: 19, boost: 24, scale: 1.16 },
};
const HULL_ROLL = ['skiff', 'skiff', 'sloop', 'sloop', 'sloop', 'barge'];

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

function addVehicle(x, y, z, yaw, hull) {
  const tierKey = HULL_TIERS[hull] ? hull : 'sloop';
  const tier = HULL_TIERS[tierKey];
  const g = buildVehicle();
  g.scale.setScalar(tier.scale);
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

  // the name plate above the wheel: a hull with a bot in it never reads empty
  const plateCv = document.createElement('canvas');
  plateCv.width = 256;
  plateCv.height = 72;
  const plateTex = new THREE.CanvasTexture(plateCv);
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 1.24),
    new THREE.MeshBasicMaterial({ map: plateTex, transparent: true, opacity: 0.96, depthWrite: false })
  );
  plate.visible = false;
  plate.renderOrder = 13;
  dynGroup.add(plate);

  const v = {
    group: g,
    hull: tierKey,
    tier,
    yaw,
    speed: 0,
    dir: new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)),
    hp: tier.hp,
    maxHp: tier.hp,
    top: tier.top,
    boost: tier.boost,
    driver: null,
    rider: null,
    wheels: g.userData.wheels,
    fronts: g.userData.fronts,
    props: g.userData.props,
    bar,
    fill: barFill,
    plate,
    plateCv,
    plateTex,
    plateFor: '',
  };
  vehicles.push(v);
  return v;
}

/* The plate above a hull names the bot at the wheel, so a boat that has been
   taken reads as taken from the shore. Redrawn only when the wheel changes. */
function drawVehiclePlate(v, name) {
  const cv = v.plateCv;
  if (!cv) return;
  const c = cv.getContext('2d');
  if (!c) return;
  const w = cv.width, h = cv.height;
  c.clearRect(0, 0, w, h);
  c.fillStyle = 'rgba(6,16,26,.86)';
  c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(126,226,255,.5)';
  c.fillRect(0, 0, w, 3);
  c.textAlign = 'center';
  c.fillStyle = '#eaf3ff';
  c.font = '700 27px "Barlow Condensed", "Barlow Semi Condensed", Arial, sans-serif';
  c.fillText(String(name || '').toUpperCase().slice(0, 20), w / 2, 42);
  c.fillStyle = 'rgba(194,255,61,.92)';
  c.font = '700 16px "Barlow Condensed", "Barlow Semi Condensed", Arial, sans-serif';
  c.fillText('AT THE WHEEL', w / 2, 63);
  if (v.plateTex) v.plateTex.needsUpdate = true;
  v.plateFor = name || '';
}

/* The bar sits above the hull while the boat is occupied or hurt, and reads the
   health: lime while it holds, amber, then coral just before it goes up. */
function updateVehicleBar(v) {
  const bar = v.bar;
  if (!bar) return;
  const wheel = v.driver && v.driver !== 'player' ? v.driver : null;
  if (v.plate) {
    v.plate.visible = !!wheel;
    if (wheel) {
      const p = v.group.position;
      v.plate.position.set(p.x, p.y + 4.1, p.z);
      v.plate.quaternion.copy(camera.quaternion);
      const name = wheel.name || 'A DRIVER';
      if (v.plateFor !== name) drawVehiclePlate(v, name);
    }
  }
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

function spawnVehicles(rng) {
  rng = rng || Math.random;
  vehicles.length = 0;
  // the day-one build has no boats, and a gun ladder has no room for them
  if (isOG() || isGunGame()) return;
  for (let i = 0; i < 400 && vehicles.length < VEHICLE_SEATS; i++) {
    // both islands are one landmass, so the hulls are moored in the ring of
    // open water past the shore, not between islands
    const ang = rng() * TAU;
    const rad = 285 + rng() * 58;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    if (Math.hypot(x, z) > WORLD_EDGE - 12) continue;
    if (!vehicleSpotFree(x, z)) continue;
    addVehicle(x, WATER_Y - 0.12, z, rng() * TAU, pick(HULL_ROLL));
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
  toast('BOAT · W/S THROTTLE · A/D TO TURN · E TO GET OUT', 'sub');
}

/* A hull with a bot at the wheel, close enough to ask for a ride. */
function nearestRideBoat(pos, range) {
  let best = null, bd = range || 4.6;
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    if (!v.driver || v.driver === 'player' || v.hp <= 0) continue;
    const p = v.group.position;
    const d = Math.hypot(pos.x - p.x, pos.z - p.z);
    if (d < bd && Math.abs(pos.y - p.y) < 3.2) { bd = d; best = v; }
  }
  return best;
}

/* Ride along: the skipper keeps the wheel and you stand in the stern, hands
   free. E gets you out, and stepping off leaves the wheel where it was. */
function boardAsPassenger(v) {
  if (!v || !v.driver || v.driver === 'player') return;
  player.driving = v;
  player.rider = true;
  v.rider = 'player';
  player.dropping = false;
  player.knocked = false;
  player.onGround = false;
  player.vel.set(0, 0, 0);
  player.reloading = false;
  player.using = null;
  player.channel = null;
  player.yaw = v.yaw;
  aimDown = false;
  buildState.active = false;
  if (player.rig) player.rig.group.visible = true;
  camRig.ready = false;
  toast('RIDING ALONG · HANDS FREE · E TO GET OUT', 'sub');
}

/* A passenger stands at the stern, so the skipper's hull carries you. */
function positionRider(v) {
  const bp = v.group.position;
  player.pos.set(bp.x - Math.sin(v.yaw) * 1.7, bp.y + 0.75, bp.z - Math.cos(v.yaw) * 1.7);
  player.vel.set(0, 0, 0);
  player.yaw = v.yaw;
  player.onGround = true;
  if (player.rig) {
    player.rig.group.visible = true;
    player.rig.group.position.copy(player.pos);
    player.rig.group.rotation.y = v.yaw;
  }
}

/* Riptide: the nearest hull is put under you at spawn, because the sea is
   the map in this one. */
function riptideStart() {
  let best = null, bd = 1e9;
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    const d = Math.hypot(v.group.position.x - player.pos.x, v.group.position.z - player.pos.z);
    if (d < bd) { bd = d; best = v; }
  }
  if (!best) return;
  player.pos.set(best.group.position.x, best.group.position.y + 0.6, best.group.position.z);
  player.vel.set(0, 0, 0);
  boardVehicle(best);
}

function exitVehicle() {
  const v = player.driving;
  player.driving = null;
  player.rider = false;
  if (!v) return;
  // stepping off as a passenger leaves the skipper at the wheel
  if (v.rider === 'player') v.rider = null;
  else v.driver = null;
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
    player.pos.y = waterSurfaceAt(player.pos.x, player.pos.z) - 0.35;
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
  pos.y = waterSurfaceAt(pos.x, pos.z) - 0.12 + Math.sin(state.time * 1.4 + v.yaw * 2) * 0.07;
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
  const top = (input.sprint || keyHeld('sprint')) ? (v.boost || VEHICLE_BOOST) : (v.top || VEHICLE_TOP);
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
  stepBoat(v, dt, throttle, steer, (v.top || VEHICLE_TOP) * 0.85);
  if (!v.group.parent) { b.boat = null; return; }
  const bp = v.group.position;
  // the driver stands on the deck, not in the water the hull sits in
  b.pos.set(bp.x, bp.y + 0.9, bp.z);
  b.vel.set(0, 0, 0);
  b.yaw = v.yaw;
  if (b.rig) {
    b.rig.group.visible = true;
    b.rig.group.position.copy(b.pos);
    b.rig.group.rotation.y = v.yaw;
  }
  if (goal && Math.hypot(dx, dz) < 12) botLeaveBoat(b);
}

/* Bots swim to a free hull and take it: a rival skipper will contest one from
   further out than before, and it says so when it takes one near you. */
function botTryBoat(b) {
  if (!b || b.boss || b.boat || !b.alive || b.dropping || b.knocked) return;
  if (waterDepthAt(b.pos.x, b.pos.z) < 1.15) return;
  const v = nearestVehicle(b.pos, 15);
  if (!v || v.driver) return;
  v.driver = b;
  b.boat = v;
  b.pos.set(v.group.position.x, v.group.position.y + 0.9, v.group.position.z);
  b.vel.set(0, 0, 0);
  if (b.rig) {
    b.rig.group.visible = true;
    b.rig.group.position.copy(b.pos);
    b.rig.group.rotation.y = v.yaw;
  }
  const near = Math.hypot(v.group.position.x - player.pos.x, v.group.position.z - player.pos.z);
  if (near < 45) toast('A SKIPPER TOOK A ' + v.tier.name, 'sub');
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
  const mine = v.driver === 'player' || v.rider === 'player';
  if (v.driver && v.driver !== 'player') {
    v.driver.boat = null;
    if (v.driver.rig) v.driver.rig.group.visible = true;
  }
  if (mine) player.driving = null;
  if (v.rider === 'player') { v.rider = null; player.rider = false; }
  if (v.group.parent) v.group.parent.remove(v.group);
  disposeTree(v.group);
  if (v.bar) {
    if (v.bar.parent) v.bar.parent.remove(v.bar);
    disposeTree(v.bar);
  }
  if (v.plate) {
    if (v.plate.parent) v.plate.parent.remove(v.plate);
    disposeTree(v.plate);
  }
  if (v.plateTex) v.plateTex.dispose();
  shockwaveFX(pos, 9);
  impactFX(pos);
  // a hull blowing up across the island is not your kill: only your own blast
  // shakes the frame and plays the death sting at full voice
  if (mine) {
    shake(0.45);
    sfx('death');
  } else {
    sfxBodyfall(pos);
  }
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
      if (v.rider === 'player' && player.rider && player.driving === v) positionRider(v);
      continue;
    }
    v.speed = lerp(v.speed, 0, 1 - Math.exp(-2.4 * dt));
    applyBoatCurrent(v, dt);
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

/* Three authored lines, picked in the lobby: the bus crosses the island on
   the line you asked for instead of one drawn at random. An empty choice
   keeps the old random crossing. */
const BUS_ROUTES = [
  { id: 'north', name: 'NORTHERN LINE', ang: 0.35, off: 62 },
  { id: 'east', name: 'EASTERN LINE', ang: 1.95, off: -74 },
  { id: 'south', name: 'SOUTHERN LINE', ang: 3.72, off: 26 },
];
let busRoute = null;

function setBusRoute(id) {
  busRoute = null;
  for (let i = 0; i < BUS_ROUTES.length; i++) {
    if (BUS_ROUTES[i].id === id) busRoute = BUS_ROUTES[i];
  }
  const chips = document.querySelectorAll('#routeRow .routeChip');
  for (let i = 0; i < chips.length; i++) {
    const on = (chips[i].dataset.route || '') === (busRoute ? busRoute.id : '');
    chips[i].classList.toggle('on', on);
  }
  const row = document.getElementById('routeRow');
  if (row) row.classList.toggle('hide', !usesBus());
}

/* One listener for the whole strip: the chips are drawn in the markup, so a
   single delegated handler covers every one of them. */
const routeRowEl = document.getElementById('routeRow');
if (routeRowEl) {
  routeRowEl.addEventListener('click', (e) => {
    const btn = e.target && e.target.closest ? e.target.closest('.routeChip') : null;
    if (!btn) return;
    setBusRoute(btn.dataset.route || '');
    sfx('switch');
    toast(busRoute ? 'BUS LINE · ' + busRoute.name : 'BUS LINE · ANY LINE', 'sub');
  });
}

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
  // the lobby stands on the island's flank, not down in the crater
  const ang = Math.random() * TAU;
  const rad = 108 + Math.random() * 34;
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
  // a line picked in the lobby, or the old crossing drawn at random
  const ang = busRoute ? busRoute.ang + rand(-0.1, 0.1) : Math.random() * TAU;
  const off = busRoute ? busRoute.off + rand(-16, 16) : rand(-110, 110);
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

  toast('BATTLE BUS', 'SPACE TO JUMP · EVERYONE OFF AT THE END OF THE LINE');
}

function leaveBus(auto) {
  if (!bus || !player.inBus) return;
  const p = bus.group.position;
  player.inBus = false;
  player.pos.set(p.x, p.y - 0.6, p.z);
  player.dropping = true;
  player.glider = false;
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
  const size = 512;
  const cv = document.createElement('canvas');
  cv.width = size; cv.height = size;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(size, size);
  const MAPSPAN = WORLD_SIZE * 0.82;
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
  /* The infinite run's own tier: nothing else in the game can roll it, so it
     only ever comes out of a run that has climbed far enough. */
  { name: 'Infinite', color: '#ff2d55', mult: 1.50 },
];
const R_LEGENDARY = 4;
const R_ASCENDANT = 5;
const R_MYTHIC = 6;
const R_EXOTIC = 7;
const R_INFINITE = 8;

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
  /* Deliberately broken, and deliberately Common: eleven hundred rounds a
     minute with no magazine at all — the cells heat until they lock and R
     vents them, so the belt never runs dry. fixedRarity 0 means the roll can
     never turn it into anything but a Common Minigun. */
  minigun: { name: 'Minigun', ammo: 'light', dmg: 28, rpm: 1100, mag: 150, reload: 4.4, spread: 0.036, ads: 0.020, pellets: 1, hs: 1.9, range: 210, auto: true, sfx: 'lmg', fixedRarity: 0 },
  geyser: { name: 'Geyser Launcher', ammo: 'medium', dmg: 80, rpm: 55, mag: 4, reload: 3.0, spread: 0.030, ads: 0.014, pellets: 1, hs: 1.5, range: 255, auto: false, sfx: 'ar', onHit: 'explode', blastR: 4.2, blastDmg: 58, bulletSpeed: 260 },
  // long range
  floodlance: { name: 'Flood Lance', ammo: 'medium', dmg: 105, rpm: 62, mag: 5, reload: 2.6, spread: 0.016, ads: 0.0001, pellets: 1, hs: 2.0, range: 320, auto: false, sfx: 'hunting', pierce: true, bulletSpeed: 340 },
  squall: { name: 'Squall Marksman', ammo: 'medium', dmg: 46, rpm: 150, mag: 12, reload: 3.0, spread: 0.030, ads: 0.0001, pellets: 1, hs: 2.0, range: 380, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman', bulletSpeed: 520 },
  deepwater: { name: 'Deepwater Rifle', ammo: 'heavy', dmg: 135, rpm: 48, mag: 3, reload: 2.6, spread: 0.030, ads: 0.0001, pellets: 1, hs: 2.6, range: 440, auto: false, sfx: 'sniper', scoped: true, zoom: '6X', scopedFov: 26, scope: 'sniper', bulletSpeed: 560 },
  /* Season 10 — the coast went under, and the flooded arsenal is its own set:
     silt and wreck guns dragged up out of the water. The ranger's shotgun is
     the season's odd one out: a buck that stays tight all the way out and holds
     its full damage at any range, so it is a full-damage gun on the horizon and
     only the pattern decides whether it gets there. */
  silt: { name: 'Silt SMG', ammo: 'light', dmg: 18, rpm: 760, mag: 32, reload: 1.9, spread: 0.052, ads: 0.026, pellets: 1, hs: 1.5, range: 132, auto: true, sfx: 'smg' },
  maelstrom: { name: 'Maelstrom SMG', ammo: 'light', dmg: 16, rpm: 880, mag: 36, reload: 2.1, spread: 0.048, ads: 0.024, pellets: 1, hs: 1.4, range: 112, auto: true, sfx: 'smg' },
  jetsam: { name: 'Jetsam Pistol', ammo: 'light', dmg: 33, rpm: 320, mag: 15, reload: 1.5, spread: 0.015, ads: 0.006, pellets: 1, hs: 2.0, range: 178, auto: false, sfx: 'pistol' },
  gutter: { name: 'Gutter Revolver', ammo: 'light', dmg: 57, rpm: 125, mag: 6, reload: 2.4, spread: 0.016, ads: 0.0001, pellets: 1, hs: 1.9, range: 215, auto: true, sfx: 'pistol', scoped: true, zoom: '2X', scopedFov: 40, scope: 'reddot' },
  sump: { name: 'Sump Shotgun', ammo: 'shells', dmg: 14, rpm: 85, mag: 5, reload: 3.0, spread: 0.056, ads: 0.040, pellets: 10, hs: 1.7, range: 72, auto: false, sfx: 'shotgun' },
  ranger: { name: 'Ranger Shotgun', ammo: 'shells', dmg: 9, rpm: 78, mag: 6, reload: 3.2, spread: 0.026, ads: 0.012, pellets: 10, hs: 1.7, range: 250, auto: false, sfx: 'shotgun', noFalloff: true },
  flotsam: { name: 'Flotsam Rifle', ammo: 'medium', dmg: 32, rpm: 370, mag: 30, reload: 2.4, spread: 0.042, ads: 0.014, pellets: 1, hs: 1.6, range: 252, auto: true, sfx: 'ar' },
  wreck: { name: 'Wreck Assault Rifle', ammo: 'medium', dmg: 35, rpm: 340, mag: 28, reload: 2.6, spread: 0.044, ads: 0.015, pellets: 1, hs: 1.65, range: 262, auto: true, sfx: 'ar' },
  seawall: { name: 'Seawall LMG', ammo: 'medium', dmg: 30, rpm: 470, mag: 60, reload: 3.2, spread: 0.026, ads: 0.014, pellets: 1, hs: 1.65, range: 224, auto: true, sfx: 'lmg' },
  spillway: { name: 'Spillway Shotgun', ammo: 'shells', dmg: 13, rpm: 165, mag: 10, reload: 2.7, spread: 0.046, ads: 0.030, pellets: 11, hs: 1.7, range: 88, auto: true, sfx: 'tacshot' },
  sluice: { name: 'Sluice Rifle', ammo: 'heavy', dmg: 96, rpm: 45, mag: 4, reload: 3.0, spread: 0.028, ads: 0.0001, pellets: 1, hs: 2.3, range: 365, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman', bulletSpeed: 470 },
  beacon: { name: 'Beacon Marksman', ammo: 'medium', dmg: 45, rpm: 160, mag: 12, reload: 2.9, spread: 0.028, ads: 0.0001, pellets: 1, hs: 2.0, range: 352, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman', bulletSpeed: 520 },
  /* Season 10 · forged by the flood, rolled by its own set. */
  mythic_ranger: { name: 'Floodgate Shotgun', ammo: 'shells', dmg: 12, rpm: 88, mag: 8, reload: 2.8, spread: 0.022, ads: 0.010, pellets: 12, hs: 1.8, range: 280, auto: false, sfx: 'shotgun', noFalloff: true },
  mythic_sluice: { name: 'Sluice Rifle', ammo: 'heavy', dmg: 140, rpm: 48, mag: 4, reload: 2.6, spread: 0.024, ads: 0.0001, pellets: 1, hs: 2.7, range: 420, auto: false, sfx: 'sniper', scoped: true, zoom: '6X', scopedFov: 24, scope: 'sniper', bulletSpeed: 520 },
  mythic_silt: { name: 'Siltstorm SMG', ammo: 'light', dmg: 24, rpm: 840, mag: 40, reload: 1.6, spread: 0.046, ads: 0.022, pellets: 1, hs: 1.6, range: 150, auto: true, sfx: 'smg' },
  exotic_maelstrom: { name: 'Maelstrom SMG', ammo: 'light', dmg: 21, rpm: 900, mag: 44, reload: 1.8, spread: 0.044, ads: 0.020, pellets: 1, hs: 1.6, range: 132, auto: true, sfx: 'smg', onHit: 'siphon', siphon: 7 },
  exotic_beacon: { name: 'Beacon Marksman', ammo: 'medium', dmg: 46, rpm: 165, mag: 14, reload: 2.7, spread: 0.026, ads: 0.0001, pellets: 1, hs: 2.1, range: 380, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 28, scope: 'marksman', onHit: 'freeze', freezeTime: 2.6, bulletSpeed: 520 },
  exotic_seawall: { name: 'Seawall LMG', ammo: 'medium', dmg: 34, rpm: 500, mag: 80, reload: 3.4, spread: 0.024, ads: 0.012, pellets: 1, hs: 1.7, range: 240, auto: true, sfx: 'lmg', onHit: 'chain', chainR: 9, chainMul: 0.45 },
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
  /* The infinite run's own hardware: it belongs to no pool, so it only ever
     comes out of a run that has climbed to the Infinite tier. */
  infinite: { name: 'Infinite Lance', ammo: 'heavy', dmg: 170, rpm: 44, mag: 4, reload: 2.5, spread: 0.020, ads: 0.0001, pellets: 1, hs: 2.8, range: 470, auto: false, sfx: 'sniper', scoped: true, zoom: '8X', scopedFov: 22, scope: 'sniper', pierce: true, bulletSpeed: 600 },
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
  /* =======================================================================
     CHAPTER 2 ARSENAL — forged on the ash flats. The caldera's own set: a
     fast rifle, a hard-hitting SMG, a slow rifle with a red-eye optic, a
     burst pistol, the Trench Breaker's one-shell-at-a-time pump, the Pulse
     Blaster's cells, the Sporecaster's lock and the Volcanic Minigun. The
     drowned arsenal stays in this table but in no pool, so old loadouts and
     saved profiles still resolve.
     ======================================================================= */
  scoria: { name: 'Scoria AR', ammo: 'medium', dmg: 23, rpm: 470, mag: 32, reload: 2.2, spread: 0.028, ads: 0.011, pellets: 1, hs: 1.6, range: 240, auto: true, sfx: 'ar' },
  cinder: { name: 'Cinder SMG', ammo: 'light', dmg: 27, rpm: 600, mag: 28, reload: 2.0, spread: 0.050, ads: 0.028, pellets: 1, hs: 1.5, range: 130, auto: true, sfx: 'smg' },
  magma: { name: 'Magma Rifle', ammo: 'medium', dmg: 45, rpm: 190, mag: 20, reload: 2.6, spread: 0.020, ads: 0.0001, pellets: 1, hs: 1.8, range: 300, auto: false, sfx: 'ar', scoped: true, zoom: '1.25X', scopedFov: 46, scope: 'reddot', bulletSpeed: 640 },
  emberburst: { name: 'Ember Burst', ammo: 'light', dmg: 24, rpm: 300, mag: 24, reload: 1.8, spread: 0.026, ads: 0.012, pellets: 1, burst: 3, hs: 1.8, range: 200, auto: true, sfx: 'pistol' },
  /* 92 at Common over five pellets: the number is the whole pattern, so the
     plan's damage is split across the buck. perPellet loads one shell at a
     time, which is the base mechanic the chapter is built on. */
  trenchbreaker: { name: 'Trench Breaker', ammo: 'shells', dmg: 18.4, rpm: 51, mag: 5, reload: 2.6, spread: 0.058, ads: 0.040, pellets: 5, perPellet: true, hs: 1.7, range: 72, auto: false, sfx: 'shotgun' },
  /* Cells, not cartridges: a thirty-shot bank that heats as it is held. The
     first six shots are tight, the cone opens to .060 by the twentieth, and a
     full bank locks the emitter out for 0.9 s. */
  pulseblaster: { name: 'Pulse Blaster', ammo: 'cells', dmg: 18, rpm: 540, mag: 30, reload: 2.1, spread: 0.006, ads: 0.004, pellets: 1, hs: 1.5, range: 220, auto: true, sfx: 'pulse', spreadRamp: { shots: 6, to: 20, max: 0.060 }, overheat: { shots: 30, lock: 0.9 } },
  mythic_pulseblaster: { name: 'Pulse Blaster', ammo: 'cells', dmg: 22, rpm: 560, mag: 34, reload: 1.9, spread: 0.006, ads: 0.004, pellets: 1, hs: 1.6, range: 235, auto: true, sfx: 'pulse', spreadRamp: { shots: 6, to: 20, max: 0.055 }, overheat: { shots: 34, lock: 0.8 } },
  exotic_pulseblaster: { name: 'Siphoning Pulse Blaster', ammo: 'cells', dmg: 24, rpm: 580, mag: 36, reload: 1.8, spread: 0.006, ads: 0.004, pellets: 1, hs: 1.6, range: 245, auto: true, sfx: 'pulse', onHit: 'siphon', siphon: 4, spreadRamp: { shots: 6, to: 20, max: 0.052 }, overheat: { shots: 36, lock: 0.8 } },
  /* The Sporecaster: keep one target in your sights for a second, anywhere
     within the gun's range, and the mushroom locks; the round then steers to
     them. Aim near them, not pinned on them. */
  sporecaster: { name: 'Sporecaster', ammo: 'medium', dmg: 34, rpm: 60, mag: 3, reload: 2.4, spread: 0.020, ads: 0.008, pellets: 1, hs: 1.4, range: 220, auto: false, sfx: 'geyser', bulletSpeed: 78, homing: true, lockTime: 1.0, noFalloff: true },
  /* Exotic: no magazine at all, and it spins up while the trigger is held. */
  vulcanminigun: { name: 'Volcanic Minigun', ammo: 'light', dmg: 15, rpm: 700, mag: 0, reload: 0, spread: 0.045, ads: 0.030, pellets: 1, hs: 1.4, range: 180, auto: true, sfx: 'minigun', spin: true, spinTop: 1400, every: 20, blastR: 3, blastDmg: 30, lowGrav: true, fixedRarity: R_EXOTIC },
  /* Mythic melee: no mods, no ammo, and every elimination with it makes it hit
     harder — up to three times. */
  infiniteedge: { name: 'Infinite Edge', ammo: 'light', dmg: 60, rpm: 110, mag: 0, reload: 0, spread: 0, ads: 0, pellets: 1, hs: 1, range: 3.2, auto: false, sfx: 'throw', melee: true, noMods: true },
};

/* No emitters survived the vault: every gun uses cartridges again. */
/* Season 9's forged set: still defined, but out of every pool since the flood. */
const WATER_MYTHIC_WEAPONS = ['mythic_tidepistol', 'mythic_saltburst', 'mythic_brine', 'mythic_deepwater'];
const WATER_EXOTIC_WEAPONS = ['exotic_undertow', 'exotic_coralgun', 'exotic_geyser', 'exotic_squall'];
/* Season 10's flooded set: vaulted with the coast it came from. */
const FLOOD_MYTHIC_WEAPONS = ['mythic_ranger', 'mythic_sluice', 'mythic_silt'];
const FLOOD_EXOTIC_WEAPONS = ['exotic_maelstrom', 'exotic_beacon', 'exotic_seawall'];
/* CHAPTER 2: the caldera's forged guns, the Reaper back out of the vault, and
   the Infinite Edge — a melee mythic, so it is a rare roll too. */
const MYTHIC_WEAPONS = ['mythic_pulseblaster', 'mythic_reaper', 'infiniteedge'];
const EXOTIC_WEAPONS = ['exotic_pulseblaster'];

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
  minigun: 'lmg',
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
  /* Season 10 flooded guns ride the bodies they came up in */
  silt: 'smg',
  maelstrom: 'smg',
  jetsam: 'pistol',
  gutter: 'revolver',
  sump: 'shotgun',
  ranger: 'shotgun',
  flotsam: 'ar',
  wreck: 'ar',
  seawall: 'lmg',
  spillway: 'tacshot',
  sluice: 'sniper',
  beacon: 'hunting',
  infinite: 'rail',
  mythic_ranger: 'shotgun',
  mythic_sluice: 'sniper',
  mythic_silt: 'smg',
  exotic_maelstrom: 'smg',
  exotic_beacon: 'hunting',
  exotic_seawall: 'lmg',
  /* Chapter 2 rides the bodies the chapter's guns were drawn on */
  scoria: 'ar',
  cinder: 'smg',
  magma: 'redeye',
  emberburst: 'pulsepistol',
  trenchbreaker: 'shotgun',
  pulseblaster: 'pulse',
  mythic_pulseblaster: 'pulse',
  exotic_pulseblaster: 'pulse',
  sporecaster: 'nova',
  vulcanminigun: 'minigun',
  infiniteedge: 'harpoon',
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
  'minigun', 'minigun',
  'geyser',
  // long range
  'squall', 'squall',
  'floodlance',
  'deepwater', 'deepwater',
];

/* Season 10 loot table: it went under, so the flooded guns are the whole of
   it. Silt and the maelstrom up close, the pumps and the ranger's shotgun next,
   then the rifles, and the long guns dragged up for the horizon. */
const FLOOD_WEAPON_POOL = [
  // sidearms and close range
  'jetsam', 'jetsam',
  'silt', 'silt', 'silt',
  'maelstrom', 'maelstrom',
  'gutter',
  'sump', 'sump', 'sump',
  'spillway', 'spillway',
  'ranger', 'ranger',
  // mid range
  'flotsam', 'flotsam',
  'wreck', 'wreck',
  'seawall', 'seawall',
  // long range
  'beacon',
  'sluice', 'sluice',
];

/* CHAPTER 2 loot table: the caldera's own hardware, the Reaper back out of the
   vault, and a curated set of day-one classics. Nothing from the drowned or
   flooded sets is in it — those guns are still in WEAPONS so an old loadout
   still resolves, but no floor, chest, bot or shop hands one out. */
const CHAPTER2_WEAPON_POOL = [
  // sidearms and close range
  'emberburst', 'emberburst',
  'cinder', 'cinder', 'cinder',
  'trenchbreaker', 'trenchbreaker',
  // mid range
  'scoria', 'scoria', 'scoria',
  'magma', 'magma',
  // the Sporecaster is a gun people go looking for: it is a normal roll now,
  // not the one ticket it used to be
  'sporecaster', 'sporecaster', 'sporecaster',
  'pulseblaster', 'pulseblaster',
  // the Volcanic Minigun is not in the pool: it is a rare roll of its own
  // (rollLootItem and rollChestWeapon), so it stays a find and not a habit
  // the curated returning set
  'pistol', 'ar', 'smg', 'shotgun',
  'scopedar', 'sniper', 'revolver', 'doublebarrel',
  'reaper',
];

const LOOT_WEAPON_POOL = CHAPTER2_WEAPON_POOL;

/* Reload runs on the OG island, so it loots the day-one set with the new
   chapter's guns mixed through it: everything released through weapons.json
   lands in both pools. */
const CLASSIC_WEAPON_POOL = ['pistol', 'ar', 'smg', 'shotgun', 'scopedar',
  'sniper', 'revolver', 'doublebarrel', 'heavyar', 'reaper', 'sporecaster', 'scoria'];

const BLITZ_WEAPON_POOL = LOOT_WEAPON_POOL.concat(CLASSIC_WEAPON_POOL);

const CLASSIC_MYTHIC_WEAPONS = ['mythic_reaper', 'mythic_pulseblaster'];
const CLASSIC_EXOTIC_WEAPONS = ['exotic_pulseblaster'];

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
  // Reload runs on the OG island and loots the classic pool with the new set
  // mixed through it; the caldera loots the chapter's own pool.
  const base = t === 'og' ? BLITZ_WEAPON_POOL : LOOT_WEAPON_POOL;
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
  const base = t === 'og' ? CLASSIC_MYTHIC_WEAPONS : MYTHIC_WEAPONS;
  const pool = allowedOnly(base);
  for (const id of weaponExtras()) if (id.indexOf('mythic_') === 0 && pool.indexOf(id) < 0) pool.push(id);
  return pool;
}
function exoticPoolForMode() {
  if (isOG()) return [];   // Season 1 had no exotics
  const t = mapTheme();
  const base = t === 'og' ? CLASSIC_EXOTIC_WEAPONS : EXOTIC_WEAPONS;
  const pool = allowedOnly(base);
  for (const id of weaponExtras()) if (id.indexOf('exotic_') === 0 && pool.indexOf(id) < 0) pool.push(id);
  return pool;
}

/* =========================================================================
   BOSS MYTHICS — the three caldera bosses carry one each. They are the only
   guns in the game marked noMods besides the Infinite Edge: no fitting, no
   scope, nothing bolted on. The Warden's is also the gun a player is handed
   when they wear its medallion and become the boss.
   ========================================================================= */
Object.assign(WEAPONS, {
  warden_mythic: { name: "Warden's Judgement", ammo: 'medium', dmg: 40, rpm: 420, mag: 32, reload: 1.9, spread: 0.020, ads: 0.009, pellets: 1, hs: 1.8, range: 280, auto: true, sfx: 'ar', onHit: 'chain', chainR: 10, chainMul: 0.5, noMods: true },
  ash_mythic: { name: 'Ashfall Cannon', ammo: 'medium', dmg: 70, rpm: 70, mag: 6, reload: 2.6, spread: 0.030, ads: 0.014, pellets: 1, hs: 1.5, range: 240, auto: false, sfx: 'geyser', onHit: 'explode', blastR: 4, blastDmg: 45, bulletSpeed: 220, noMods: true },
  slagmaw_mythic: { name: 'Slagmaw Ripper', ammo: 'shells', dmg: 22, rpm: 90, mag: 8, reload: 2.8, spread: 0.050, ads: 0.036, pellets: 8, hs: 1.8, range: 78, auto: false, sfx: 'shotgun', onHit: 'knock', knockForce: 10, noMods: true },
});
SPECIAL_BASE.warden_mythic = 'ar';
SPECIAL_BASE.ash_mythic = 'nova';
SPECIAL_BASE.slagmaw_mythic = 'shotgun';

/* =========================================================================
   ATTACHMENTS — twelve fittings, a three-slot pouch, and one stat fold.
   Everything that reads a gun's damage, rate, spread, magazine, reload or
   range reads it through gunStats(item): the base numbers when nothing is
   fitted, and the folded numbers when something is. Boss mythics and the
   Infinite Edge refuse all of it — noMods — and the panel says why.
   ========================================================================= */
const ATTACHMENTS = {
  reddot: { name: 'Red Dot', slot: 'optic', set: { scoped: true, scope: 'reddot', zoom: '1.5X', scopedFov: 44 }, colour: '#7fe3ff' },
  scope125x: { name: '1.25x Scope', slot: 'optic', set: { scoped: true, scope: 'chevron', zoom: '1.25X', scopedFov: 47 }, colour: '#7fe3ff' },
  scope2x: { name: '2x Scope', slot: 'optic', set: { scoped: true, scope: 'reddot', zoom: '2X', scopedFov: 40 }, colour: '#7fe3ff' },
  scope3x: { name: '3x Scope', slot: 'optic', set: { scoped: true, scope: 'marksman', zoom: '3X', scopedFov: 36 }, colour: '#7fe3ff' },
  scope4x: { name: '4x Scope', slot: 'optic', set: { scoped: true, scope: 'marksman', zoom: '4X', scopedFov: 30 }, colour: '#7fe3ff' },
  scope6x: { name: '6x Scope', slot: 'optic', set: { scoped: true, scope: 'sniper', zoom: '6X', scopedFov: 24 }, colour: '#7fe3ff' },
  scope8x: { name: '8x Scope', slot: 'optic', set: { scoped: true, scope: 'sniper', zoom: '8X', scopedFov: 20 }, colour: '#c58bff' },
  scope10x: { name: '10x Scope', slot: 'optic', set: { scoped: true, scope: 'sniper', zoom: '10X', scopedFov: 16 }, colour: '#c58bff' },
  suppressor: { name: 'Suppressor', slot: 'muzzle', mul: { spread: 0.88, range: 0.94, dmg: 0.97 }, colour: '#a8b2bd' },
  compensator: { name: 'Compensator', slot: 'muzzle', mul: { spread: 0.82, ads: 0.85 }, colour: '#a8b2bd' },
  longbarrel: { name: 'Long Barrel', slot: 'muzzle', mul: { range: 1.18, bulletSpeed: 1.12 }, colour: '#a8b2bd' },
  quickdraw: { name: 'Quickdraw', slot: 'grip', mul: { reload: 0.86 }, colour: '#5ad63a' },
  verticalgrip: { name: 'Vertical Grip', slot: 'grip', mul: { spread: 0.90, ads: 0.90 }, colour: '#5ad63a' },
  angledgrip: { name: 'Angled Grip', slot: 'grip', mul: { spread: 0.93, reload: 0.94 }, colour: '#5ad63a' },
  extmag: { name: 'Extended Mag', slot: 'mag', add: { mag: 8 }, colour: '#f2a72b' },
  stock: { name: 'Stock', slot: 'stock', mul: { spread: 0.95, ads: 0.88 }, colour: '#b45cf0' },
  laser: { name: 'Laser', slot: 'under', mul: { spread: 0.92 }, colour: '#ff7ae0' },
};
const ATTACH_IDS = Object.keys(ATTACHMENTS);
const ATTACH_MAX = 3;

/* A weighted bag. Optics are the rarest thing in it now — one ticket each, so
   a sight is a find and not the usual drop — and the rest are common. */
const ATTACH_BAG = (function () {
  const bag = [];
  for (const id of ATTACH_IDS) {
    const a = ATTACHMENTS[id];
    let w = 3;
    if (a.slot === 'optic') w = 1;
    else if (a.slot === 'mag') w = 2;
    for (let i = 0; i < w; i++) bag.push(id);
  }
  return bag;
})();
function pickAttachment() { return pick(ATTACH_BAG); }

function makeAttachment(id) {
  const key = ATTACHMENTS[id] ? id : 'reddot';
  return { kind: 'attach', type: key, name: ATTACHMENTS[key].name };
}

/* The numbers a gun actually fires with. The base table is returned untouched
   when nothing is fitted, so the hot path costs one property read. */
function gunStats(it) {
  const w = (it && it.kind === 'weapon' && WEAPONS[it.type]) || null;
  if (!w) return null;
  if (!it.attach || !it.attach.length || w.noMods) return w;
  let out = null;
  for (let i = 0; i < it.attach.length; i++) {
    const a = ATTACHMENTS[it.attach[i]];
    if (!a) continue;
    if (!out) out = Object.assign({}, w);
    if (a.set) for (const k in a.set) out[k] = a.set[k];
    if (a.mul) for (const k in a.mul) out[k] = (out[k] === undefined ? w[k] : out[k]) * a.mul[k];
    if (a.add) for (const k in a.add) out[k] = (out[k] === undefined ? w[k] : out[k]) + a.add[k];
  }
  return out || w;
}
function gunStat(it, key) {
  const s = gunStats(it);
  return s ? s[key] : 0;
}

/* Does this gun take fittings, and what is already on it? */
function gunTakesMods(it) {
  const w = it && WEAPONS[it.type];
  return !!(w && !w.noMods && it.kind === 'weapon' && !w.melee);
}

/* Fit one carried attachment to the held gun: one per slot, three at most. */
function fitAttachment(id) {
  const a = ATTACHMENTS[id];
  const it = currentItem();
  if (!a) return false;
  if (!it || it.kind !== 'weapon') { toast('HOLD A GUN FIRST', 'sub'); sfx('reload'); return false; }
  if (!gunTakesMods(it)) {
    toast('BOSS WEAPONS AND THE EDGE TAKE NO FITTINGS', 'sub');
    sfx('reload');
    return false;
  }
  if (!it.attach) it.attach = [];
  for (let i = 0; i < it.attach.length; i++) {
    const other = ATTACHMENTS[it.attach[i]];
    if (other && other.slot === a.slot) {
      toast('THAT SLOT IS ALREADY FITTED · ' + other.name.toUpperCase(), 'sub');
      sfx('reload');
      return false;
    }
  }
  if (it.attach.length >= ATTACH_MAX) {
    toast('THAT GUN HOLDS THREE FITTINGS', 'sub');
    sfx('reload');
    return false;
  }
  const at = (player.attach || []).indexOf(id);
  if (at < 0) return false;
  const before = gunStats(it);
  player.attach.splice(at, 1);
  it.attach.push(id);
  const after = gunStats(it);
  // the numbers move in front of you, so a fitting is never a mystery
  const n = (v) => String(Math.round(v * 100) / 100);
  const bits = [];
  if (after.dmg !== before.dmg) bits.push('DMG ' + n(before.dmg) + '>' + n(after.dmg));
  if (after.rpm !== before.rpm) bits.push('RPM ' + n(before.rpm) + '>' + n(after.rpm));
  if (after.spread !== before.spread) bits.push('SPREAD ' + n(before.spread * 1000) + '>' + n(after.spread * 1000));
  if (after.mag !== before.mag) bits.push('MAG ' + before.mag + '>' + after.mag);
  if (after.reload !== before.reload) bits.push('RELOAD ' + n(before.reload) + 's>' + n(after.reload) + 's');
  if (after.range !== before.range) bits.push('RANGE ' + n(before.range) + '>' + n(after.range));
  if (after.scoped && !before.scoped) bits.push('SCOPE ' + String(after.zoom || ''));
  // the extended magazine is a count on the gun as well as a number on the table
  if (after.mag > before.mag) it.mag = Math.min(after.mag, (it.mag || 0) + (after.mag - before.mag));
  sfx('unlock');
  toast(a.name.toUpperCase() + ' FITTED' + (bits.length ? ' · ' + bits.join(' · ') : ''), 'sub');
  refreshHotbar();
  renderAttachPouch();
  if (invOpen) renderInventory();
  return true;
}

/* Take every fitting off the held gun and put them back in the pouch. */
function stripAttachments(it) {
  if (!it || !it.attach || !it.attach.length) return;
  const keep = it.attach.slice();
  it.attach.length = 0;
  for (let i = 0; i < keep.length; i++) {
    if ((player.attach || []).length < ATTACH_MAX) player.attach.push(keep[i]);
    else dropLoot([makeAttachment(keep[i])], player.pos.x, player.pos.y + 0.4, player.pos.z);
  }
  it.mag = Math.min(it.mag || 0, gunStat(it, 'mag'));
  sfx('switch');
  refreshHotbar();
  renderAttachPouch();
  if (invOpen) renderInventory();
}

/* =========================================================================
   THE FITTING PICKER
   More than one fitting in the pouch and V opens this card: the match holds
   still while it is up (animate() stops stepping the world) and the pick goes
   straight on the held gun. One fitting carried needs no card — V fits it.
   ========================================================================= */
let fitPickerOpen = false;

function pickerGunName() {
  const it = currentItem();
  const w = it && it.kind === 'weapon' ? WEAPONS[it.type] : null;
  return w ? RARITY[it.rarity].name.toUpperCase() + ' ' + w.name.toUpperCase() : 'NO GUN IN HAND';
}

function renderFitPicker() {
  const list = document.getElementById('fpList');
  if (!list) return;
  const gun = document.getElementById('fpGun');
  if (gun) gun.textContent = pickerGunName();
  const held = currentItem();
  const fitted = (held && held.attach) ? held.attach : [];
  const taken = fitted.map((id) => ATTACHMENTS[id] && ATTACHMENTS[id].slot);
  let html = '';
  for (let i = 0; i < (player.attach || []).length; i++) {
    const id = player.attach[i];
    const a = ATTACHMENTS[id];
    if (!a) continue;
    const blocked = taken.indexOf(a.slot) >= 0;
    html += '<button class="fpItem' + (blocked ? ' off' : '') + '" data-fit="' + id + '" type="button"' +
      (blocked ? ' disabled' : '') + ' style="--c:' + a.colour + '">' +
      '<b>' + a.name.toUpperCase() + '</b><span>' + a.slot.toUpperCase() +
      (blocked ? ' · SLOT FITTED' : '') + '</span></button>';
  }
  list.innerHTML = html || '<div class="fpEmpty">NOTHING IN THE POUCH</div>';
}

function openFitPicker() {
  const it = currentItem();
  if (!it || it.kind !== 'weapon') { toast('HOLD A GUN FIRST', 'sub'); sfx('reload'); return false; }
  if (!gunTakesMods(it)) { toast('BOSS WEAPONS AND THE EDGE TAKE NO FITTINGS', 'sub'); sfx('reload'); return false; }
  if (!player.attach || !player.attach.length) { toast('NO FITTINGS IN THE POUCH', 'sub'); sfx('reload'); return false; }
  const card = document.getElementById('fitPicker');
  if (!card) return false;
  fitPickerOpen = true;
  input.fire = false;
  input.fireJust = false;
  aimDown = false;
  renderFitPicker();
  card.classList.remove('hide');
  if (document.pointerLockElement) document.exitPointerLock();
  sfx('switch');
  return true;
}

function closeFitPicker() {
  if (!fitPickerOpen) return;
  fitPickerOpen = false;
  const card = document.getElementById('fitPicker');
  if (card) card.classList.add('hide');
  if (!COARSE && (state.phase === 'play' || state.phase === 'drop')) lockPointer();
}

function chooseFit(id) {
  // a refusal (slot taken, pouch full) leaves the card up so another can be picked
  if (!fitAttachment(id)) { renderFitPicker(); return; }
  closeFitPicker();
}

function wireFitPicker() {
  const card = document.getElementById('fitPicker');
  if (!card) return;
  card.addEventListener('click', (e) => {
    if (e.target === card) { closeFitPicker(); return; }
    const b = e.target && e.target.closest ? e.target.closest('[data-fit]') : null;
    if (b) chooseFit(b.dataset.fit);
  });
  window.addEventListener('keydown', (e) => {
    if (!fitPickerOpen) return;
    if (e.code === 'Escape' || e.key === 'Escape') { e.preventDefault(); closeFitPicker(); }
  }, true);
}
wireFitPicker();

function collectAttachment(item) {  if (!player.attach) player.attach = [];
  if (player.attach.length >= ATTACH_MAX) {
    toast('POUCH FULL · THREE FITTINGS', 'sub');
    sfx('reload');
    return false;
  }
  if (player.attach.indexOf(item.type) >= 0) return false;
  player.attach.push(item.type);
  renderAttachPouch();
  toast('FITTING · ' + item.name.toUpperCase(), 'sub');
  return true;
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
/* Season 10 flooded guns reuse the day-one bodies they came up in */
GUN_ICONS.silt = GUN_ICONS.smg;
GUN_ICONS.maelstrom = GUN_ICONS.smg;
GUN_ICONS.jetsam = GUN_ICONS.pistol;
GUN_ICONS.gutter = GUN_ICONS.pistol;
GUN_ICONS.sump = GUN_ICONS.shotgun;
GUN_ICONS.ranger = GUN_ICONS.shotgun;
GUN_ICONS.spillway = GUN_ICONS.shotgun;
GUN_ICONS.flotsam = GUN_ICONS.ar;
GUN_ICONS.wreck = GUN_ICONS.ar;
GUN_ICONS.seawall = GUN_ICONS.ar;
GUN_ICONS.sluice = GUN_ICONS.sniper;
GUN_ICONS.beacon = GUN_ICONS.sniper;
GUN_ICONS.infinite = GUN_ICONS.sniper;
GUN_ICONS.mythic_ranger = GUN_ICONS.shotgun;
GUN_ICONS.mythic_sluice = GUN_ICONS.sniper;
GUN_ICONS.mythic_silt = GUN_ICONS.smg;
GUN_ICONS.exotic_maelstrom = GUN_ICONS.smg;
GUN_ICONS.exotic_beacon = GUN_ICONS.sniper;
GUN_ICONS.exotic_seawall = GUN_ICONS.ar;
GUN_ICONS.exotic_pistol = GUN_ICONS.pistol;
GUN_ICONS.exotic_burst = GUN_ICONS.ar;
GUN_ICONS.exotic_sniper = GUN_ICONS.sniper;
GUN_ICONS.exotic_chain = GUN_ICONS.tactical;
GUN_ICONS.exotic_siphonhunt = GUN_ICONS.sniper;
GUN_ICONS.exotic_minigun = GUN_ICONS.ar;
GUN_ICONS.exotic_lever = GUN_ICONS.marksman;
/* Chapter 2 rides the bodies it was drawn on */
GUN_ICONS.scoria = GUN_ICONS.ar;
GUN_ICONS.cinder = GUN_ICONS.smg;
GUN_ICONS.magma = GUN_ICONS.redeye;
GUN_ICONS.emberburst = GUN_ICONS.pulsepistol;
GUN_ICONS.trenchbreaker = GUN_ICONS.shotgun;
GUN_ICONS.pulseblaster = GUN_ICONS.pulse;
GUN_ICONS.mythic_pulseblaster = GUN_ICONS.pulse;
GUN_ICONS.exotic_pulseblaster = GUN_ICONS.pulse;
GUN_ICONS.sporecaster = GUN_ICONS.nova;
GUN_ICONS.vulcanminigun = GUN_ICONS.ar;
GUN_ICONS.infiniteedge = GUN_ICONS.harpoon;
GUN_ICONS.warden_mythic = GUN_ICONS.ar;
GUN_ICONS.ash_mythic = GUN_ICONS.nova;
GUN_ICONS.slagmaw_mythic = GUN_ICONS.shotgun;
GUN_ICONS.attach = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="16" y="24" width="32" height="8" rx="3"/><rect x="22" y="18" width="8" height="6" rx="2"/><rect x="34" y="32" width="8" height="12" rx="2"/><circle cx="48" cy="28" r="5"/></svg>';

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
  saltwind: 'flakgun', undertow: 'musketoon', brine: 'swivelgun', minigun: 'swivelgun',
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
/* A boon names its icon medal_*; the drawn art is keyed med_*. One alias each,
   so a medallion is never a blank chip in the boon row. */
for (const key in MEDAL_ART) GUN_ICONS['medal_' + key.slice(4)] = GUN_ICONS[key];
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
  /* Chapter 2's heal: sixty health over four seconds, interrupted by damage
     like every other channel, and it takes a slot of its own. */
  medkit: { name: 'Med Kit', icon: 'medkit', time: 4.0, hp: 60, color: '#e8e0d0' },
};

const GRENADES = {
  shockwave: { name: 'Shockwave Grenade', icon: 'shockwave', color: '#7fd6ff', radius: 12, force: 54, noFall: true },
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
  // A gun can pin its own rarity: the Minigun is always Common, whatever the
  // floor, a chest or a bot upgrade rolled for it.
  const r = w.fixedRarity === undefined ? rarity : w.fixedRarity;
  return { kind: 'weapon', type, rarity: r, mag: w.mag, name: RARITY[r].name + ' ' + w.name };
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

/* A chest in a hundred holds the deep pearl. Picking it up claims it there and
   then: no win needed, so the reward is never lost to a bad game. */
const DEEP_PEARL_CHANCE = 0.01;
/* One pearl per shop refresh. The cycle is the shop's own local-12:55 day, the
   same key the line uses, so a pearl found this cycle blocks another until the
   next rollover. The last cycle it was found in rides in the profile, so it
   holds across matches and machines. */
function pearlFoundThisCycle() {
  return !!profile && profile.pearlCycle === shopCycle(Date.now());
}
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
  // An evolved sprite learns faster: every gain from here is a quarter again.
  const gain = rec.evolved ? Math.round(amount * 1.25) : amount;
  rec.xp = Math.max(0, (rec.xp || 0) + gain);
  const after = spriteLevel(id);
  if (after >= 5 && !rec.evolved) {
    rec.evolved = true;
    toast(SPRITES[id].name.toUpperCase() + ' EVOLVED · XP GAIN +25%', 'sub');
  } else if (after > before && after === 5) {
    toast(SPRITES[id].name.toUpperCase() + ' MASTERED', 'sub');
  }
  saveProfile();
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
  token: { name: 'Deep Pearl', color: '#ffd451', icon: 'token', desc: 'PICK IT UP TO MAKE TODAY\'S SHOP FREE' },
  // ---- medallions: boss loot, one ability each, worn in a boon slot ----
  med_tide: { name: 'Tideheart Medallion', color: '#5ce1ff', icon: 'medal_tide', medal: true, desc: 'HEALS 2 HP A SECOND WHILE YOU SWIM' },
  med_storm: { name: 'Storm Eye Medallion', color: '#b48cff', icon: 'medal_storm', medal: true, desc: 'HALVES STORM DAMAGE' },
  med_hunt: { name: 'Hunter Medallion', color: '#ffd27a', icon: 'medal_hunt', medal: true, desc: 'EVERY ENEMY ON THE MINIMAP' },
  med_shell: { name: 'Ironshell Medallion', color: '#ff9f6a', icon: 'medal_shell', medal: true, desc: '-25% DAMAGE TAKEN, ON TOP OF A PLATE' },
  // ---- Chapter 2: the caldera's four, one per boss and one for the lava ----
  med_warden: { name: 'Warden Medallion', color: '#ff4d5e', icon: 'medal_shell', medal: true, desc: 'BECOME THE BOSS · HIS GUN, A BIGGER SHIELD, MARKED UNTIL YOU FALL' },
  med_ember: { name: 'Ember Medallion', color: '#ff8c42', icon: 'medal_storm', medal: true, desc: '+12% WEAPON DAMAGE' },
  med_crust: { name: 'Crust Medallion', color: '#9a8f84', icon: 'medal_shell', medal: true, desc: '-20% DAMAGE TAKEN' },
  med_vent: { name: 'Vent Medallion', color: '#ffb04a', icon: 'medal_tide', medal: true, desc: 'THE LAVA DOES NOT BURN YOU' },
};
/* The token never rolls as a random boon — it only comes out of a chest. */
const BOON_TYPES = ['radar', 'regen', 'boots', 'plate', 'scav', 'synth'];
/* Medallions never roll: a boss leaves one behind when it falls. The drowned
   four are kept as data so an old save still resolves, but they are in no
   list, so nothing hands one out any more. */
const MEDALLIONS = ['med_warden', 'med_ember', 'med_crust', 'med_vent'];

/* Two medallions that only pay when you wear both of them. */
const MEDAL_SETS = {
  tide: { name: 'TIDE SET', needs: ['med_tide', 'med_storm'], desc: 'SWIM FASTER · NO UNDERTOW DAMAGE' },
  hunt: { name: 'HUNT SET', needs: ['med_hunt', 'med_shell'], desc: '-10% DAMAGE TAKEN' },
  warden: { name: 'WARDEN SET', needs: ['med_warden', 'med_ember'], desc: 'THE MARKED ONE HITS HARDER' },
  vent: { name: 'VENT SET', needs: ['med_crust', 'med_vent'], desc: 'THE CALDERA CANNOT TOUCH YOU' },
};

function hasSet(id) {
  const s = MEDAL_SETS[id];
  if (!s) return false;
  for (let i = 0; i < s.needs.length; i++) if (!hasBoon(s.needs[i])) return false;
  return true;
}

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
  // the Warden's medallion does more than sit in the row: you become him
  if (key === 'med_warden') becomeBoss();
  renderBoons();
  renderBoonList();
  return true;
}

/* =========================================================================
   BECOME THE BOSS — the Warden's medallion
   Wearing it hands you his gun, a bigger shield, and a mark: every other
   fighter can see where you are until you fall, and the medallion drops with
   your loot when you do.
   ========================================================================= */
function becomeBoss() {
  if (player.marked) return;
  player.marked = true;
  player.maxOvershield = Math.max(player.maxOvershield || 50, 100);
  player.overshield = Math.min(player.maxOvershield, (player.overshield || 0) + 50);
  let slot = -1;
  for (let i = 0; i < player.inv.length; i++) if (!player.inv[i]) { slot = i; break; }
  if (slot < 0) slot = player.slot;
  if (player.inv[slot]) dropItem(player.inv[slot]);
  player.inv[slot] = makeWeapon('warden_mythic', R_MYTHIC);
  player.slot = slot;
  document.body.classList.add('bossMarked');
  refreshHotbar();
  toast('YOU ARE THE BOSS · MARKED ON THE MINIMAP', '');
  announce({
    kind: 'good', kicker: 'THE MEDALLION', title: 'YOU ARE THE BOSS',
    sub: 'HIS GUN, HIS SHIELD, AND EVERY EYE ON YOU', icon: GUN_ICONS.warden_mythic, dur: 3200,
  });
  sfx('unlock');
}

function dropBossMark() {
  if (!player.marked) return;
  player.marked = false;
  document.body.classList.remove('bossMarked');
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
  if (item.kind === 'attach') return GUN_ICONS.attach;
  if (item.kind === 'sprite') return spriteArt(item.spriteId, false);
  if (item.kind === 'token') return GUN_ICONS.token;
  return GUN_ICONS.ammo;
}
/* '#rrggbb' to rgba(). Item colours are always hex, but accept the short form
   too so a hand-written colour cannot silently fail. */
function rgbaOf(hex, alpha) {
  const h = String(hex || '').replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  if (!isFinite(n)) return 'rgba(10,16,26,' + alpha + ')';
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
}

function itemColor(item) {
  if (!item) return '#8a97a5';
  if (item.kind === 'weapon') return RARITY[item.rarity].color;
  if (item.kind === 'heal') return HEALS[item.type].color;
  if (item.kind === 'grenade') return GRENADES[item.type].color;
  if (item.kind === 'grappler') return '#7dffb0';
  if (item.kind === 'gold') return '#ffc844';
  if (item.kind === 'boon') return BOONS[item.type].color;
  if (item.kind === 'attach') return (ATTACHMENTS[item.type] || {}).colour || '#a8b2bd';
  if (item.kind === 'sprite') return SPRITES[item.spriteId].color;
  if (item.kind === 'token') return '#ffd451';
  if (item.kind === 'relic') return '#ffe066';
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
  if (item.kind === 'attach') return (ATTACHMENTS[item.type] || {}).name || 'Fitting';
  if (item.kind === 'sprite') return SPRITES[item.spriteId].name + ' Sprite';
  if (item.kind === 'token') return 'Deep Pearl';
  if (item.kind === 'relic') return 'The Relic';
  return 'Item';
}
function itemMeta(item) {
  if (!item) return '';
  if (item.kind === 'weapon') return WEAPONS[item.type].name + (weaponUsesAmmo(item) ? ' · ' + (item.mag || 0) + ' rds' : ' · ∞ cells');
  if (item.kind === 'gold') return item.amount + ' gold bars';
  if (item.kind === 'heal' || item.kind === 'grenade' || item.kind === 'grappler') return 'x' + item.count;
  if (item.kind === 'boon') return 'BOON · ' + BOONS[item.type].desc;
  if (item.kind === 'attach') return 'FITTING · ' + String((ATTACHMENTS[item.type] || {}).slot || '').toUpperCase();
  if (item.kind === 'sprite') return 'SPRITE · ' + SPRITES[item.spriteId].desc;
  if (item.kind === 'token') return 'PICK IT UP TO MAKE TODAY\'S SHOP FREE';
  if (item.kind === 'relic') return 'BANK IT AT AN EXTRACTION SITE';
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
  breath: 18, drowning: false, drownAcc: 0,
  inv: [null, null, null, null, null],
  boons: [],
  attach: [],
  marked: false,
  lock: null,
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
  dashJust: false, slideHeld: false,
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

/* Season 10 · every outfit is drawn as a person, and no two read the same
   from the neck up: the skin's id seeds its own build, hair, headwear, face,
   coat and kit. Two screens hash the same id the same way, so a friend is
   drawn as who they are, not as a recolour of the same block. */
function hashId(id) {
  let h = 2166136261;
  const s = String(id || 'default');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
const LOOK_HAIR = ['short', 'bun', 'long', 'spike', 'braid', 'crop', 'bald'];
const LOOK_HAT = ['none', 'helmet', 'cap', 'hood', 'bandana', 'crown', 'beanie'];
const LOOK_FACE = ['open', 'visor', 'mask', 'goggles', 'paint'];
const LOOK_COAT = ['sleeved', 'vest', 'poncho', 'jacket', 'plate', 'coat'];
const LOOK_KIT = ['none', 'pack', 'cape', 'shoulders', 'pack-cape'];
const LOOK_BUILD = ['slim', 'broad', 'tall', 'small'];

/* A handful of outfits carry a mark of their own, on top of the look the id
   seeds: the forged set and the coast's named ones. Add an id here for one
   more. */
const LOOK_SPECIAL = {
  mythic_tidepistol: 'halo',
  mythic_saltburst: 'horns',
  mythic_brine: 'bandolier',
  mythic_deepwater: 'eyepatch',
  mythic_ranger: 'horns',
  mythic_sluice: 'halo',
  mythic_silt: 'crest',
  exotic_undertow: 'scarf',
  exotic_coralgun: 'eyepatch',
  exotic_geyser: 'horns',
  exotic_squall: 'scarf',
  exotic_maelstrom: 'bandolier',
  exotic_beacon: 'halo',
  exotic_seawall: 'crest',
  s10_01: 'horns',
  s10_09: 'eyepatch',
  s10_17: 'scarf',
  s10_25: 'bandolier',
  s10_33: 'crest',
  s10_40: 'halo',
};

function lookFor(id) {
  const h = hashId(id);
  const at = (n, shift) => (h >>> shift) % n;
  return {
    hair: LOOK_HAIR[at(LOOK_HAIR.length, 0)],
    hat: LOOK_HAT[at(LOOK_HAT.length, 4)],
    face: LOOK_FACE[at(LOOK_FACE.length, 7)],
    coat: LOOK_COAT[at(LOOK_COAT.length, 10)],
    kit: LOOK_KIT[at(LOOK_KIT.length, 13)],
    build: LOOK_BUILD[at(LOOK_BUILD.length, 16)],
    special: LOOK_SPECIAL[id] || '',
  };
}

function makeRig(shirt, pants, skin, accent, id) {
  if (accent === undefined) accent = 0x1b2430;
  const look = lookFor(id);
  const g = new THREE.Group();
  const body = new THREE.Group();   // torso, head and arms bob as one
  g.add(body);

  const wide = look.build === 'broad' ? 1.12 : look.build === 'tall' ? 0.92 : look.build === 'small' ? 0.9 : 1;
  const tall = look.build === 'tall' ? 1.08 : look.build === 'small' ? 0.9 : 1;
  const sleeve = look.coat === 'vest' ? skin : shirt;

  // ---- the body: a wide chest over a narrower waist, not one column of box
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5 * wide, 0.46 * tall, 0.36), mat(sleeve, true));
  torso.position.y = 0.98 * tall;
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.62 * wide, 0.5 * tall, 0.42), mat(sleeve, true));
  chest.position.y = 1.38 * tall;
  const hip = new THREE.Mesh(new THREE.BoxGeometry(0.54 * wide, 0.2, 0.38), mat(look.coat === 'plate' ? accent : pants, true));
  hip.position.y = 0.74 * tall;
  body.add(torso, chest, hip);

  // ---- the coat: a skirt, a collar, a poncho or a plate strapped on the chest
  if (look.coat === 'coat') {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.56 * wide, 0.42, 0.42), mat(shirt, true));
    skirt.position.y = 0.66 * tall;
    body.add(skirt);
  } else if (look.coat === 'poncho') {
    const poncho = new THREE.Mesh(new THREE.BoxGeometry(0.86 * wide, 0.3, 0.56), mat(shirt, true));
    poncho.position.y = 1.5 * tall;
    body.add(poncho);
  } else if (look.coat === 'jacket') {
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.5 * wide, 0.12, 0.4), mat(accent, true));
    collar.position.y = 1.62 * tall;
    body.add(collar);
  } else if (look.coat === 'plate') {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.6 * wide, 0.4, 0.1), mat(accent, true));
    plate.position.set(0, 1.4 * tall, 0.24);
    body.add(plate);
  }

  // ---- neck and head, so the head sits on the body rather than on the collar
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.2), mat(skin, true));
  neck.position.y = 1.56 * tall;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.42), mat(skin, true));
  head.position.y = 1.84 * tall;
  body.add(neck, head);

  /* The face: eyes and a brow, a visor, a mask, goggles, or warpaint. A helmet
     over a blank box used to be the whole head for every outfit.

     Everything hung on the head is measured from the head's own centre, never
     from the ground: a part parented to the head sat at its absolute height
     again, so every hat, eye and halo rode a whole head too high. */
  const dark = mat(0x14181f, true);
  const eye = (x) => {
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.06, 0.03), dark);
    e.position.set(x * 0.1 * wide, 0.04 * tall, 0.2);
    head.add(e);
  };
  if (look.face === 'open' || look.face === 'paint') {
    eye(-1); eye(1);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.28 * wide, 0.035, 0.03), mat(skin, true));
    brow.position.set(0, 0.14 * tall, 0.2);
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.03), dark);
    mouth.position.set(0, -0.1 * tall, 0.205);
    head.add(brow, mouth);
    if (look.face === 'paint') {
      const paint = new THREE.Mesh(new THREE.BoxGeometry(0.34 * wide, 0.1, 0.02), mat(accent, true));
      paint.position.set(0, 0.02 * tall, 0.212);
      head.add(paint);
    }
  } else if (look.face === 'visor') {
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.04), mat(0x0a0f16, true));
    visor.position.set(0, 0.04 * tall, 0.21);
    head.add(visor);
  } else if (look.face === 'mask') {
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.24, 0.06), mat(accent, true));
    mask.position.set(0, -0.02 * tall, 0.2);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.02), dark);
    slit.position.set(0, 0.06 * tall, 0.24);
    head.add(mask, slit);
  } else if (look.face === 'goggles') {
    for (const x of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.05), mat(0x9fe8ff, true));
      lens.position.set(x * 0.1 * wide, 0.06 * tall, 0.21);
      head.add(lens);
    }
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.46 * wide, 0.06, 0.44), mat(accent, true));
    strap.position.y = 0.06 * tall;
    head.add(strap);
  }

  // ---- hair, sitting on the head: its cap hugs the crown rather than floating
  if (look.hair !== 'bald') {
    const hairMat = mat(accent, true);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 0.44), hairMat);
    cap.position.y = 0.16 * tall;
    head.add(cap);
    if (look.hair === 'long' || look.hair === 'braid') {
      const back = new THREE.Mesh(
        new THREE.BoxGeometry(look.hair === 'braid' ? 0.12 : 0.4, look.hair === 'braid' ? 0.7 : 0.5, 0.12),
        hairMat
      );
      back.position.set(0, -0.06 * tall, -0.24);
      head.add(back);
    } else if (look.hair === 'bun') {
      const bun = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), hairMat);
      bun.position.set(0, 0.1 * tall, -0.24);
      head.add(bun);
    } else if (look.hair === 'spike') {
      for (const x of [-1, 0, 1]) {
        const spike = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.1), hairMat);
        spike.position.set(x * 0.13 * wide, 0.26 * tall, -0.02);
        head.add(spike);
      }
    } else if (look.hair === 'crop') {
      const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.08), hairMat);
      fringe.position.set(0, 0.18 * tall, 0.2);
      head.add(fringe);
    }
  }

  /* ---- headwear, worn on the head rather than floating over it: every hat is
     measured from the crown, so its box sits on the skull. A hat no longer needs
     hair under it — a bald head wears one too. */
  if (look.hat !== 'none') {
    const hatMat = mat(accent, true);
    if (look.hat === 'helmet') {
      const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.48), hatMat);
      helmet.position.y = 0.24 * tall;
      head.add(helmet);
    } else if (look.hat === 'cap') {
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.56), hatMat);
      brim.position.set(0, 0.2 * tall, 0.1);
      head.add(brim);
    } else if (look.hat === 'hood') {
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.26, 0.5), hatMat);
      hood.position.set(0, 0.17 * tall, -0.05);
      head.add(hood);
    } else if (look.hat === 'bandana') {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.46), hatMat);
      band.position.y = 0.18 * tall;
      head.add(band);
    } else if (look.hat === 'beanie') {
      const beanie = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.46), hatMat);
      beanie.position.set(0, 0.22 * tall, -0.02);
      head.add(beanie);
    } else if (look.hat === 'crown') {
      const ring = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.44), hatMat);
      ring.position.y = 0.23 * tall;
      head.add(ring);
    }
  }

  // ---- kit: a backpack, a cape, both, or shoulder plates
  if (look.kit === 'pack' || look.kit === 'pack-cape') {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.58, 0.24), mat(0x3a434f, true));
    pack.position.set(0, 1.3 * tall, -0.3);
    body.add(pack);
  }
  if (look.kit === 'cape' || look.kit === 'pack-cape') {
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.6 * wide, 0.92, 0.06), mat(accent, true));
    cape.position.set(0, 1.1 * tall, -0.33);
    body.add(cape);
  }
  if (look.kit === 'shoulders' || look.kit === 'pack-cape') {
    const shL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.36), mat(accent, true));
    shL.position.set(-0.5 * wide, 1.56 * tall, 0.02);
    const shR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.36), mat(accent, true));
    shR.position.set(0.5 * wide, 1.56 * tall, 0.02);
    body.add(shL, shR);
  }

  /* ---- a mark of their own on a handful of outfits, on top of the look:
     the forged set and the coast's named ones (LOOK_SPECIAL) */
  if (look.special === 'halo') {
    const halo = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.5), mat(accent, true));
    halo.position.y = 0.34 * tall;
    halo.rotation.x = 0.18;
    head.add(halo);
  } else if (look.special === 'horns') {
    for (const x of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.07), mat(0xd8cbb0, true));
      horn.position.set(x * 0.17 * wide, 0.26 * tall, -0.04);
      horn.rotation.z = -x * 0.34;
      head.add(horn);
    }
  } else if (look.special === 'eyepatch') {
    const patch = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.03), mat(0x14181f, true));
    patch.position.set(0.1 * wide, 0.04 * tall, 0.215);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.46 * wide, 0.05, 0.45), mat(0x14181f, true));
    strap.position.set(0, 0.1 * tall, 0.02);
    strap.rotation.z = 0.26;
    head.add(patch, strap);
  } else if (look.special === 'bandolier') {
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 0.08), mat(0x8b6a3a, true));
    belt.position.set(0, 1.36 * tall, 0.22);
    belt.rotation.z = 0.5;
    body.add(belt);
    for (let i = 0; i < 3; i++) {
      const shell = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.07), mat(0xd8b060, true));
      shell.position.set(-0.16 + i * 0.16, 1.26 * tall + i * 0.16, 0.24);
      body.add(shell);
    }
  } else if (look.special === 'crest') {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.34), mat(accent, true));
    fin.position.set(0, 0.26 * tall, -0.02);
    head.add(fin);
  } else if (look.special === 'scarf') {
    const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.34), mat(accent, true));
    scarf.position.y = 1.64 * tall;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.08), mat(accent, true));
    tail.position.set(0.12 * wide, 1.4 * tall, -0.24);
    body.add(scarf, tail);
  }

  const gunArm = buildArm(sleeve, skin, accent, -1);
  const offArm = buildArm(sleeve, skin, accent, 1);
  gunArm.root.rotation.x = POSE.gunRest.sh;
  gunArm.root.rotation.z = 0.14;       // held a little across the chest
  gunArm.elbow.rotation.x = POSE.gunRest.el;
  offArm.root.rotation.x = POSE.offRest.sh;
  offArm.root.rotation.z = -0.18;      // support hand reaches for the gun
  offArm.elbow.rotation.x = POSE.offRest.el;
  body.add(gunArm.root, offArm.root);

  const legW = 0.26 * wide;
  const legL = new THREE.Mesh(new THREE.BoxGeometry(legW, 0.74, 0.28), mat(pants, true));
  legL.position.set(-0.18 * wide, 0.4, 0);
  const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.28 * wide, 0.16, 0.4), mat(accent, true));
  bootL.position.set(0, -0.36, 0.04);
  legL.add(bootL);

  const legR = new THREE.Mesh(new THREE.BoxGeometry(legW, 0.74, 0.28), mat(pants, true));
  legR.position.set(0.18 * wide, 0.4, 0);
  const bootR = new THREE.Mesh(new THREE.BoxGeometry(0.28 * wide, 0.16, 0.4), mat(accent, true));
  bootR.position.set(0, -0.36, 0.04);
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

  g.add(body, legL, legR);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  flash.castShadow = false;

  return {
    group: g, body, legL, legR,
    armGun: gunArm.root, elbowGun: gunArm.elbow, handGun: gunArm.hand,
    armOff: offArm.root, elbowOff: offArm.elbow,
    mount, flash, weaponType: null, muzzleZ: 0.6,
    flashT: 0, kickT: 0, aimBlend: 0, switchT: 0, look: look,
  };
}

/* --- one blocky 3D model per gun, built from primitives. Everything is
   modelled around the bore line (y = 0, z = 0 sits in the grip) and the
   returned tip is the muzzle, which is where the flash and tracer start. --- */
/* The flooded Season 10 arsenal gets its own bodies instead of borrowing the
   old ones. Each entry drives the same primitive builder below with its own
   receiver, barrel, stock, magazine, sight and hardware, so a Silt and a
   Maelstrom are not the same gun in two colours. */
const FLOOD_GUN_3D = {
  silt:       { rw:.085, rh:.13, rl:.32, bl:.24, br:.021, stock:'fold', mag:'box', mh:.2, sight:'reddot', tint:0x3a4652, extra:'vents', tip:.52 },
  maelstrom:  { rw:.105, rh:.17, rl:.36, bl:.18, br:.026, stock:'none', mag:'drumSide', mh:.2, sight:'iron', tint:0x40303c, extra:'vents', tip:.5 },
  jetsam:     { rw:.075, rh:.11, rl:.28, bl:.12, br:.02, stock:'none', mag:'box', mh:.18, sight:'iron', tint:0x4a3d32, extra:'hook', tip:.42 },
  gutter:     { rw:.08, rh:.12, rl:.24, bl:.34, br:.018, stock:'none', mag:'cylinder', mh:.16, sight:'iron', tint:0x3b3b44, extra:'hook', tip:.6 },
  sump:       { rw:.1, rh:.14, rl:.4, bl:.34, br:.028, stock:'solid', mag:'tube', mh:.17, sight:'iron', tint:0x4b3a2c, extra:'pump', tip:.74 },
  ranger:     { rw:.09, rh:.13, rl:.46, bl:.44, br:.024, stock:'solid', mag:'tube', mh:.16, sight:'scope', tint:0x4f3d2b, extra:'pump', tip:.92 },
  flotsam:    { rw:.09, rh:.13, rl:.5, bl:.3, br:.022, stock:'solid', mag:'box', mh:.24, sight:'reddot', tint:0x35414b, extra:'rail', tip:.78 },
  wreck:      { rw:.11, rh:.16, rl:.48, bl:.28, br:.025, stock:'skeleton', mag:'box', mh:.25, sight:'carry', tint:0x413642, extra:'grip', tip:.76 },
  seawall:    { rw:.12, rh:.18, rl:.54, bl:.34, br:.027, stock:'solid', mag:'boxBig', mh:.26, sight:'carry', tint:0x33404a, extra:'bipod', tip:.88 },
  spillway:   { rw:.11, rh:.15, rl:.44, bl:.3, br:.032, stock:'solid', mag:'drumSide', mh:.2, sight:'reddot', tint:0x46383a, extra:'vents', tip:.78 },
  sluice:     { rw:.08, rh:.12, rl:.6, bl:.52, br:.018, stock:'solid', mag:'box', mh:.12, sight:'scopeBig', tint:0x35434a, extra:'bipod', tip:1.1 },
  beacon:     { rw:.08, rh:.12, rl:.54, bl:.46, br:.019, stock:'solid', mag:'box', mh:.16, sight:'scope', tint:0x3d4550, extra:'antenna', tip:.98 },
  /* Chapter 2 — the caldera's arsenal, with bodies of its own: a fast rifle,
     a hard SMG, the long red-eye rifle, the burst pistol, the pump, the cells
     bank, the spore launcher, the minigun and the three boss mythics. */
  scoria:        { rw:.088, rh:.13, rl:.5, bl:.3, br:.021, stock:'solid', mag:'box', mh:.22, sight:'reddot', tint:0x3e3430, extra:'rail', tip:.78 },
  cinder:        { rw:.1, rh:.16, rl:.4, bl:.2, br:.025, stock:'fold', mag:'box', mh:.24, sight:'reddot', tint:0x452f2a, extra:'vents', tip:.56 },
  magma:         { rw:.08, rh:.12, rl:.62, bl:.5, br:.018, stock:'solid', mag:'box', mh:.16, sight:'scope', tint:0x4a352c, extra:'bipod', tip:1.08 },
  emberburst:    { rw:.075, rh:.11, rl:.26, bl:.12, br:.02, stock:'none', mag:'box', mh:.16, sight:'iron', tint:0x4b332c, extra:'hook', tip:.4 },
  trenchbreaker: { rw:.1, rh:.15, rl:.42, bl:.36, br:.03, stock:'solid', mag:'tube', mh:.17, sight:'iron', tint:0x46352a, extra:'pump', tip:.76 },
  pulseblaster:  { rw:.09, rh:.13, rl:.44, bl:.28, br:.022, stock:'skeleton', mag:'box', mh:.2, sight:'reddot', tint:0x2f4a4e, extra:'rail', tip:.7 },
  sporecaster:   { rw:.12, rh:.17, rl:.36, bl:.16, br:.04, stock:'solid', mag:'drumSide', mh:.22, sight:'iron', tint:0x3d4a32, extra:'vents', tip:.56 },
  vulcanminigun: { rw:.14, rh:.2, rl:.5, bl:.36, br:.036, stock:'solid', mag:'drumSide', mh:.28, sight:'carry', tint:0x4a2f2a, extra:'bipod', tip:.9 },
  warden_mythic: { rw:.1, rh:.15, rl:.56, bl:.34, br:.024, stock:'skeleton', mag:'boxBig', mh:.26, sight:'scope', tint:0x3a2f34, extra:'rail', tip:.86 },
  ash_mythic:    { rw:.13, rh:.18, rl:.34, bl:.14, br:.05, stock:'solid', mag:'drumSide', mh:.24, sight:'iron', tint:0x4a2a20, extra:'vents', tip:.54 },
  slagmaw_mythic: { rw:.12, rh:.17, rl:.4, bl:.34, br:.038, stock:'solid', mag:'tube', mh:.19, sight:'reddot', tint:0x502b22, extra:'pump', tip:.76 },
};

function buildWeaponModel(type) {
  const raw = type;
  if (SPECIAL_BASE[type]) type = SPECIAL_BASE[type];
  const gold = raw.indexOf('mythic') === 0;
  const neon = raw.indexOf('exotic') === 0;
  const floodKey = raw.replace(/^(mythic_|exotic_)/, '');
  const floodStyle = FLOOD_GUN_3D[floodKey];

  // A real model file from assets/models, when the pack has this gun: it is the
  // gun carried in hand, not a stack of primitives. A mythic or exotic copy
  // wears the same mesh in its own tint.
  const real = floodStyle ? GUN_MODELS[floodKey] : null;
  if (real) {
    const group = real.clone(true);
    group.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      if (gold || neon) {
        o.material = o.material.clone();
        o.material.color.setHex(gold ? 0xf2c14e : 0x3ff5ff);
      }
    });
    return { group, tip: GUN_MODEL_TIP[floodKey] || floodStyle.tip };
  }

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

  if (floodStyle) {
    /* One parameterised body for the flooded arsenal: same primitives as the
       old guns, arranged per gun so each one reads at a glance. */
    const st = floodStyle;
    const tint = mat(st.tint, true);
    const gripMat = st.stock === 'solid' ? wood : poly;
    const front = st.rl / 2;
    const rear = -st.rl / 2;

    box(st.rw, st.rh, st.rl, tint, 0, 0, 0);                    // receiver
    box(st.rw * 0.82, st.rh * 0.5, st.rl * 0.46, metal, 0, st.rh * 0.34, st.rl * 0.06);
    box(st.rw * 0.55, st.rh * 0.4, st.rl * 0.58, st.stock === 'solid' ? wood : poly,
      0, -st.rh * 0.42, st.rl * 0.1);                           // fore-end
    cyl(st.br, st.br, st.bl, dark, 0, st.rh * 0.08, front + st.bl / 2, 'z');
    cyl(st.br * 1.45, st.br * 1.45, st.bl * 0.13, accent, 0, st.rh * 0.08, front + st.bl * 0.94, 'z');
    if (st.extra === 'vents') {
      for (let i = 0; i < 3; i++) {
        box(st.rw * 1.02, st.rh * 0.1, st.rl * 0.05, dark, 0, st.rh * (0.18 - i * 0.12), st.rl * (0.02 + i * 0.07));
      }
    }
    if (st.extra === 'rail') rail(0, st.rl * 0.18, st.rl * 0.5);

    // stock
    if (st.stock === 'solid') {
      box(st.rw * 0.72, st.rh * 0.78, st.rl * 0.5, gripMat, 0, -st.rh * 0.08, rear - st.rl * 0.22, 0.04);
      box(st.rw * 0.76, st.rh * 0.9, st.rl * 0.06, dark, 0, -st.rh * 0.1, rear - st.rl * 0.46);
    } else if (st.stock === 'skeleton') {
      box(st.rw * 0.5, st.rh * 0.18, st.rl * 0.46, dark, 0, st.rh * 0.12, rear - st.rl * 0.2);
      box(st.rw * 0.5, st.rh * 0.18, st.rl * 0.46, dark, 0, -st.rh * 0.24, rear - st.rl * 0.2);
      box(st.rw * 0.6, st.rh * 0.7, st.rl * 0.05, dark, 0, -st.rh * 0.06, rear - st.rl * 0.42);
    } else if (st.stock === 'fold') {
      box(st.rw * 0.42, st.rh * 0.9, st.rl * 0.06, dark, 0, -st.rh * 0.02, rear - st.rl * 0.04);
      box(st.rw * 0.34, st.rh * 0.16, st.rl * 0.28, dark, 0, st.rh * 0.04, rear - st.rl * 0.16);
    }

    // magazine
    if (st.mag === 'box' || st.mag === 'boxBig') {
      const mw = st.mag === 'boxBig' ? st.rw * 0.9 : st.rw * 0.66;
      box(mw, st.mh, st.rl * 0.2, poly, 0, -st.rh * 0.5 - st.mh / 2, st.rl * 0.12, 0.16);
    } else if (st.mag === 'drumSide') {
      cyl(st.mh * 0.55, st.mh * 0.55, 0.09, dark, st.rw * 0.62, -st.rh * 0.5, st.rl * 0.08, 'x');
      cyl(st.mh * 0.18, st.mh * 0.18, 0.11, accent, st.rw * 0.62, -st.rh * 0.5, st.rl * 0.08, 'x');
    } else if (st.mag === 'tube') {
      cyl(st.br * 1.5, st.br * 1.5, st.bl * 0.86, dark, 0, -st.rh * 0.34, front + st.bl * 0.4, 'z');
    } else if (st.mag === 'cylinder') {
      cyl(st.rh * 0.62, st.rh * 0.62, st.rl * 0.34, dark, 0, -st.rh * 0.1, st.rl * 0.12, 'z');
      cyl(st.rh * 0.2, st.rh * 0.2, st.rl * 0.36, accent, 0, -st.rh * 0.1, st.rl * 0.12, 'z');
    }
    box(st.rw * 0.52, st.rh * 1.35, st.rl * 0.16, gripMat, 0, -st.rh * 0.95, -st.rl * 0.1, 0.2);

    // sight
    if (st.sight === 'scope' || st.sight === 'scopeBig') {
      const big = st.sight === 'scopeBig';
      const sl = big ? 0.3 : 0.22;
      const r = big ? 0.055 : 0.043;
      cyl(r, r, sl, dark, 0, st.rh * 0.5 + 0.075, 0.02, 'z');
      cyl(r * 1.25, r * 1.25, 0.02, glass, 0, st.rh * 0.5 + 0.075, 0.02 + sl / 2, 'z');
      box(0.04, 0.06, 0.05, dark, 0, st.rh * 0.5 + 0.035, 0.02 - sl * 0.28);
      box(0.04, 0.06, 0.05, dark, 0, st.rh * 0.5 + 0.035, 0.02 + sl * 0.28);
      box(0.02, 0.03, 0.02, accent, 0, st.rh * 0.5 + 0.12, 0.02 - sl * 0.3);
    } else if (st.sight === 'reddot') {
      box(st.rw * 0.6, 0.1, 0.13, dark, 0, st.rh * 0.5 + 0.05, st.rl * 0.1);
      box(st.rw * 0.46, 0.055, 0.015, glass, 0, st.rh * 0.5 + 0.06, st.rl * 0.1 + 0.07);
      box(0.02, 0.03, 0.03, accent, 0, st.rh * 0.5 + 0.105, st.rl * 0.1);
    } else if (st.sight === 'carry') {
      box(st.rw * 0.2, 0.06, st.rl * 0.5, dark, 0, st.rh * 0.5 + 0.07, st.rl * 0.06);
      box(0.04, 0.09, 0.04, dark, 0, st.rh * 0.5 + 0.04, st.rl * 0.28);
      box(0.04, 0.09, 0.04, dark, 0, st.rh * 0.5 + 0.04, -st.rl * 0.16);
    } else {
      box(0.02, 0.055, 0.02, accent, 0, st.rh * 0.5 + 0.025, front - 0.04);
      box(0.05, 0.045, 0.02, accent, 0, st.rh * 0.5 + 0.02, rear + 0.02);
    }

    // hardware that gives a gun its silhouette
    if (st.extra === 'pump') {
      box(st.rw * 0.95, st.rh * 0.7, st.rl * 0.34, wood, 0, -st.rh * 0.32, front + st.bl * 0.34);
      box(st.rw * 1.02, 0.025, st.rl * 0.08, dark, 0, st.rh * 0.02, front + st.bl * 0.34);
    } else if (st.extra === 'bipod') {
      box(0.025, 0.28, 0.025, dark, -0.055, -0.18, front + 0.08, 0, 0, -0.42);
      box(0.025, 0.28, 0.025, dark, 0.055, -0.18, front + 0.08, 0, 0, 0.42);
      box(0.1, 0.03, 0.05, dark, 0, -0.02, front + 0.08);
    } else if (st.extra === 'hook') {
      cyl(0.03, 0.03, 0.12, dark, 0, -0.2, -0.02, 'x');
      box(0.02, 0.08, 0.02, accent, 0, -0.26, -0.02);
    } else if (st.extra === 'antenna') {
      cyl(0.008, 0.008, 0.3, accent, -st.rw * 0.4, st.rh * 0.8 + 0.14, rear + 0.06);
      box(0.03, 0.02, 0.03, dark, -st.rw * 0.4, st.rh * 0.8 + 0.29, rear + 0.06);
    } else if (st.extra === 'grip') {
      box(0.045, 0.15, 0.05, dark, 0, -st.rh * 0.62, front - 0.1, -0.35);
    }

    tip = st.tip;
  } else if (type === 'pistol') {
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

/* ---- inventory pictures, drawn from the 3D model itself ----------------
   Every gun's card art is a side-on snapshot of the exact mesh carried in
   hand: the model's primitives are projected onto the z/y plane and filled in
   their own material colours, far parts first. A gun added to WEAPONS gets a
   correct picture with no second art pass, and the picture cannot drift from
   the model. */
const MODEL_ICON_URL = Object.create(null);

function shadeHex(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) + amt, 0, 255);
  const g = clamp(((n >> 8) & 255) + amt, 0, 255);
  const b = clamp((n & 255) + amt, 0, 255);
  return 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ')';
}

function hull2(points) {
  const p = points.slice().sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  lower.pop(); upper.pop();
  return lower.concat(upper);
}

function modelIconImage(type) {
  if (MODEL_ICON_URL[type] !== undefined) return MODEL_ICON_URL[type];
  let built = null;
  try {
    built = buildWeaponModel(type);
    const g = built.group;
    g.updateMatrixWorld(true);
    const parts = [];
    const corners = [];
    g.traverse((o) => {
      if (!o.isMesh || !o.geometry || !o.material || !o.material.color) return;
      o.geometry.computeBoundingBox();
      const bb = o.geometry.boundingBox;
      if (!bb) return;
      corners.length = 0;
      let depth = 0;
      for (let i = 0; i < 8; i++) {
        const v = new THREE.Vector3(
          i & 1 ? bb.max.x : bb.min.x,
          i & 2 ? bb.max.y : bb.min.y,
          i & 4 ? bb.max.z : bb.min.z
        ).applyMatrix4(o.matrixWorld);
        corners.push({ x: v.z, y: -v.y, d: v.x });
        depth += v.x;
      }
      const hull = hull2(corners).map((q) => ({ x: q.x, y: q.y }));
      if (hull.length < 3) return;
      parts.push({ hull, depth: depth / 8, color: '#' + o.material.color.getHexString() });
    });
    if (!parts.length) { MODEL_ICON_URL[type] = ''; return ''; }
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minD = Infinity, maxD = -Infinity;
    for (const p of parts) {
      minD = Math.min(minD, p.depth); maxD = Math.max(maxD, p.depth);
      for (const q of p.hull) {
        minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x);
        minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y);
      }
    }
    const span = Math.max(maxX - minX, maxY - minY) || 1;
    const scale = (GUN_ICON_PX - 16) / span;
    const ox = (GUN_ICON_PX - (maxX - minX) * scale) / 2 - minX * scale;
    const oy = (GUN_ICON_PX - (maxY - minY) * scale) / 2 - minY * scale;
    const cv = document.createElement('canvas');
    cv.width = GUN_ICON_PX;
    cv.height = GUN_ICON_PX;
    const c = cv.getContext('2d');
    if (!c) { MODEL_ICON_URL[type] = ''; return ''; }
    parts.sort((a, b) => a.depth - b.depth);
    const dSpan = Math.max(1, maxD - minD);
    for (const p of parts) {
      const depthT = (p.depth - minD) / dSpan;
      c.beginPath();
      for (let i = 0; i < p.hull.length; i++) {
        const x = p.hull[i].x * scale + ox;
        const y = p.hull[i].y * scale + oy;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.closePath();
      // nearer parts sit a touch brighter; every part gets a dark edge so the
      // silhouette still reads at slot size
      c.fillStyle = shadeHex(p.color, Math.round(depthT * 26) - 4);
      c.fill();
      c.strokeStyle = 'rgba(7,12,18,.62)';
      c.lineWidth = 1.1;
      c.stroke();
    }
    MODEL_ICON_URL[type] = cv.toDataURL('image/png');
  } catch (e) {
    MODEL_ICON_URL[type] = '';
  } finally {
    if (built) {
      // geometry is created per build; materials come from the shared mat()
      // cache, so they must never be disposed here
      built.group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
    }
  }
  return MODEL_ICON_URL[type];
}

/* Point every gun at a picture of its own model, after the earlier fallbacks
   have had their say. */
(function buildModelGunIcons() {
  for (const type in WEAPONS) {
    const url = modelIconImage(type);
    if (url) GUN_ICONS[type] = '<img class="gunIc" alt="" draggable="false" src="' + url + '">';
  }
})();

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
  player.rig = makeRig(sk.shirt, sk.pants, sk.skin, sk.accent, sk.id);
  player.rig.group.position.copy(player.pos);
  dynGroup.add(player.rig.group);
  setRigWeapon(player.rig, 'emberburst');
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
  } else if (item.kind === 'relic') {
    // a cut stone standing on a ring, held up off the ground
    const stone = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 0), mat(0xffe066, true));
    stone.position.y = 0.24;
    g.add(stone);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 8, 24), mat(0xfff3b0, true));
    band.rotation.x = Math.PI / 2;
    g.add(band);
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

  const special = item.kind === 'token' || item.kind === 'relic' ||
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
  loot.push({ x, y, z, item, mesh: g, box: model, ring, beam, halo, special, t: rand(0, 6), age: 0, life: (item.kind === 'token' || item.kind === 'relic' || (item.kind === 'boon' && BOONS[item.type] && BOONS[item.type].medal)) ? 900 : LOOT_LIFE + rand(0, 8), dead: false });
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

/* Something rare that falls out of a body does not pop: it lifts out of the
   corpse with a pulse of light, and only lands — with its card — after a beat.
   A common drop still lands at once. */
const RARE_DROP_DELAY = 1.15;
const pendingDrops = [];

function dropLoot(items, x, y, z, mine) {
  let rare = false;
  for (let i = 0; i < items.length; i++) if (chestDropIsRare(items[i])) rare = true;
  if (!rare) {
    for (let i = 0; i < items.length; i++) {
      spawnLoot(x + rand(-1.3, 1.3), y + 0.3, z + rand(-1.3, 1.3), items[i]);
    }
    return;
  }
  const at = new THREE.Vector3(x, y + 0.8, z);
  impactFX(at);
  shockwaveFX(at, 3.4);
  sfx('unlock');
  // it lifts out of the body: a lit stone climbing through a beam, so the drop
  // reads as one thing coming out rather than a card appearing from nowhere
  const fx = new THREE.Group();
  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.3, 0),
    new THREE.MeshBasicMaterial({ color: 0xffd451, transparent: true, opacity: 0.9, depthWrite: false })
  );
  fx.add(gem);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.36, 3.4, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffd451, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide })
  );
  beam.position.y = 1.6;
  fx.add(beam);
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.3, 0.55, 20),
    new THREE.MeshBasicMaterial({ color: 0xffd451, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })
  );
  halo.rotation.x = -Math.PI / 2;
  fx.add(halo);
  fx.position.set(x, y + 0.4, z);
  dynGroup.add(fx);
  pendingDrops.push({ at: state.time + RARE_DROP_DELAY, items, x, y, z, fx, gem, mine: !!mine });
}

/* Once a frame: a rare drop lifts out of the body it came from. */
function updatePendingDrops() {
  for (let i = pendingDrops.length - 1; i >= 0; i--) {
    const p = pendingDrops[i];
    if (p.fx) {
      const k = clamp(1 - (p.at - state.time) / RARE_DROP_DELAY, 0, 1);
      p.fx.position.y = p.y + 0.4 + k * 1.7;     // it comes up out of the body
      if (p.gem) {
        p.gem.position.y = 0.4 + k * 1.2;
        p.gem.rotation.y += 0.14;
        p.gem.scale.setScalar(1 + Math.sin(state.time * 9) * 0.12);
      }
    }
    if (state.time < p.at) continue;
    pendingDrops.splice(i, 1);
    if (p.fx && p.fx.parent) p.fx.parent.remove(p.fx);
    for (let j = 0; j < p.items.length; j++) {
      spawnLoot(p.x + rand(-1.3, 1.3), p.y + 0.3, p.z + rand(-1.3, 1.3), p.items[j]);
    }
    // the card is yours only: another body's rare find lifts, but it does not
    // tell you what it was
    if (p.mine) {
      for (let j = 0; j < p.items.length; j++) {
        if (!chestDropIsRare(p.items[j])) continue;
        showRareFind(p.items[j], 'RARE DROP', 'IT CAME UP OUT OF THE BODY');
        break;
      }
    }
  }
}

/* ---- Relic Run: one relic on the crown cay, banked at an extraction site ---- */
const RELIC_BANK_TIME = 5;

function makeRelic() {
  return { kind: 'relic', name: 'The Relic' };
}

function spawnRelic() {
  for (let t = 0; t < 80; t++) {
    const a = Math.random() * TAU;
    // anywhere on the island: the caldera has no crown cay to put it on
    const rad = Math.random() * 150;
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
    const y = terrainHeight(x, z);
    if (y < 8) continue;
    spawnLoot(x, y, z, makeRelic());
    return;
  }
}

/* Banking it ends the run: this is the whole win condition of the mode. */
function bankRelic() {
  if (!player.relic) return;
  player.relic = false;
  const hud = document.getElementById('hud');
  if (hud) hud.classList.remove('relic');
  sfx('win');
  toast('RELIC BANKED · THE RUN IS YOURS', '');
  endMatch(true, 'The Relic');
}

function lootWeaponType() {
  if (mod('snipers')) return pick(allowedOnly(['magma', 'sporecaster', 'sniper', 'scopedar', 'magma']));
  if (mod('shotguns')) return pick(allowedOnly(['trenchbreaker', 'shotgun', 'doublebarrel', 'doublebarrel']));
  return pick(lootPoolForMode());
}

/* Ammo the player actually needs: types of the guns they carry, then the driest. */
function ammoTypeForPlayer() {
  const types = ['light', 'medium', 'heavy', 'shells', 'cells'];
  const held = [];
  for (let i = 0; i < player.inv.length; i++) {
    const it = player.inv[i];
    if (it && it.kind === 'weapon') held.push(WEAPONS[it.type].ammo);
  }
  let best = 'medium', bestScore = -1e9;
  for (let i = 0; i < types.length; i++) {
    const k = types[i];
    const score = (held.indexOf(k) >= 0 ? 1000 : 0) - (player.ammo[k] || 0);
    if (score > bestScore) { bestScore = score; best = k; }
  }
  return best;
}

/* The infinite run pays out. Every level above the first tilts the rarity roll
   up, and past INFINITE_LEVEL the run's own tier unlocks: a gun that is in no
   pool at all. Nothing but the spawn loadout hands it over — no loot roll and
   no chest — so a run that has climbed that far drops with it. */
const INFINITE_LEVEL = 10;

function infiniteLevel() {
  return Math.max(1, Math.floor(profile.infiniteLevel || 1));
}

function infiniteLootBonus() {
  return Math.min(0.12, (infiniteLevel() - 1) * 0.02);
}

/* Past level 10, and not before: a run at exactly ten has not earned it. */
function infiniteTierOpen() {
  return !isOG() && infiniteLevel() > INFINITE_LEVEL;
}

/* The gun the run drops with, or '' while the run is not far enough: the
   starting loadout is the only place it ever comes from. */
function infiniteRunGun() {
  return infiniteTierOpen() ? 'infinite' : '';
}

function rollLootItem(rng, bonus) {
  if (isGunGame()) return makeAmmo(pick(['light', 'medium', 'shells', 'heavy']), randInt(40, 90));
  if (!isOG() && Math.random() < 0.03) return makeWeapon(pick(mythicPoolForMode()), R_MYTHIC);
  if (!isOG() && Math.random() < 0.03) return makeWeapon(pick(exoticPoolForMode()), R_EXOTIC);
  // the Volcanic Minigun is its own roll, and a rare one: about one floor drop
  // in ninety, so seeing one still means something
  if (!isOG() && Math.random() < 0.011) return makeWeapon('vulcanminigun', R_EXOTIC);
  // Ascendant sits between Legendary and Mythic: a high roll on an ordinary gun.
  if (!isOG() && Math.random() < 0.05) return makeWeapon(lootWeaponType(), R_ASCENDANT);
  if (!isOG() && Math.random() < 0.06) return makeGrappler();
  // fittings are floor loot like anything else — and common, because they are
  // the chapter's whole build: about one drop in four
  if (!isOG() && Math.random() < 0.24) return makeAttachment(pickAttachment());
  if (Math.random() < ammoDropChance()) return makeAmmo(ammoTypeForPlayer(), randInt(30, 60));
  if (!isOG() && Math.random() < 0.18) return makeBoon(pick(BOON_TYPES));
  if (!isOG() && Math.random() < 0.06) return makeSpritePod(pick(SPRITE_IDS));
  const r = (rng ? rng() : Math.random()) + (bonus || 0);
  if (r < 0.40) {
    return makeWeapon(lootWeaponType(), rarityRoll((bonus || 0) + infiniteLootBonus()));
  }
  // ammo is its own roll above; this ladder is guns, heals, grenades and gold
  if (r < 0.60) return makeHeal(pick(['bandage', 'mini', 'shield', 'medkit']), 1);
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
const SEED_LONG_GUNS = ['magma', 'sporecaster', 'sporecaster', 'scopedar', 'sniper', 'magma', 'sporecaster'];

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
  const type = pick(allowedOnly(['magma', 'sporecaster', 'sporecaster', 'scopedar']));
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

/* One fitting lands with you: the chapter's build should be in your hands from
   the first minute, not hidden in a chest across the island. */
function seedLandingFitting(pos) {
  for (let t = 0; t < 40; t++) {
    const ang = Math.random() * TAU;
    const rad = 2.5 + Math.random() * 4;
    const x = pos.x + Math.cos(ang) * rad;
    const z = pos.z + Math.sin(ang) * rad;
    const y = terrainHeight(x, z);
    if (y < 2) continue;
    spawnLoot(x, y, z, makeAttachment(pickAttachment()));
    return;
  }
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

/* The nearest gun lying on the ground, for breaking down rather than taking. */
function nearestGunLoot(radius) {
  let best = null, bd = radius;
  for (const l of loot) {
    if (l.dead || !l.item || l.item.kind !== 'weapon') continue;
    const d = Math.hypot(l.x - player.pos.x, l.z - player.pos.z);
    if (d < bd && Math.abs(l.y - player.pos.y) < 3.5) { bd = d; best = l; }
  }
  return best;
}

/* X over a gun on the ground breaks it down: more wood the rarer it is, and
   one in eight gives up a boon instead of a plank. */
function salvageGun() {
  if (state.phase !== 'play' || !player.alive) return;
  if (player.dropping || player.knocked || player.driving || player.inBus) return;
  const l = nearestGunLoot(3.2);
  if (!l) { toast('NO GUN TO SALVAGE', 'sub'); sfx('reload'); return; }
  const wood = Math.round((12 + (l.item.rarity || 0) * 14) * (hasBoon('scav') ? 1.5 : 1));
  player.wood = Math.min(999, player.wood + wood);
  let boon = '';
  if (Math.random() < 0.12) {
    const type = pick(BOON_TYPES);
    if (addBoon(type)) boon = BOONS[type].name;
  }
  l.dead = true;
  if (l.mesh && l.mesh.parent) l.mesh.parent.remove(l.mesh);
  sfx('build');
  toast('SALVAGED · +' + wood + ' WOOD' + (boon ? ' · ' + boon.toUpperCase() : ''), 'sub');
  refreshHotbar();
}

function pickupLoot(l) {
  if (!l || l.dead) return;
  if (l.item.kind === 'relic') {
    // one relic a match: it goes on your back, not in the bag
    l.dead = true;
    if (l.mesh.parent) l.mesh.parent.remove(l.mesh);
    if (player.relic) { toast('YOU ALREADY CARRY THE RELIC', 'sub'); return; }
    player.relic = true;
    sfx('unlock');
    toast('THE RELIC IS YOURS · BANK IT AT AN EXTRACTION SITE', '');
    document.getElementById('hud').classList.add('relic');
    return;
  }
  if (l.item.kind === 'token') {
    // a pearl that cannot be claimed yet stays on the ground rather than
    // being picked up and thrown away
    if (!account.signedIn) {
      toast('DEEP PEARL · SIGN IN TO CLAIM TODAY\'S SHOP', 'sub');
      sfx('reload');
      return;
    }
    l.dead = true;
    if (l.mesh.parent) l.mesh.parent.remove(l.mesh);
    // the pearl is held on the account, and the store asks how to spend it
    claimDeepPearl();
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
  if (l.item.kind === 'attach') {
    if (!collectAttachment(l.item)) return;   // pouch full or already carried
    l.dead = true;
    if (l.mesh.parent) l.mesh.parent.remove(l.mesh);
    sfx('pickup');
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
  // a chest in fifty holds the minigun; it is a find, not a guarantee
  if (!isOG() && Math.random() < 0.02) return makeWeapon('vulcanminigun', R_EXOTIC);
  if (Math.random() < 0.05) return makeWeapon(lootWeaponType(), R_ASCENDANT);
  return makeWeapon(lootWeaponType(), rarityRoll(0.18 + infiniteLootBonus()));
}

/* A chest holding something rare does not just pop open: the lid grinds up
   while the whole chest shakes, and only once it is open does the find land on
   screen. A common chest still opens at a touch. */
const RARE_OPEN_TIME = 2.6;

function chestDropIsRare(d) {
  return d.kind === 'token' ||
    (d.kind === 'boon' && BOONS[d.type] && BOONS[d.type].medal) ||
    (d.kind === 'weapon' && d.rarity >= R_ASCENDANT);
}

function openChest(c, extra) {
  if (!c || c.opened) return;
  if (quarterFlooded(c)) {
    // the drowned quarter: the sea is over its floor, so the lid stays shut
    toast('THE DROWNED QUARTER IS UNDER THE TIDE · WAIT FOR IT TO DROP', 'sub');
    sfx('reload');
    return;
  }
  c.opened = true;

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
    drops.push(makeHeal(pick(['bandage', 'mini', 'shield', 'medkit']), 1));
  } else {
    drops.push(makeBoon(pick(BOON_TYPES)));
  }
  // a chest in two carries a fitting for whatever you are holding
  if (!isOG() && Math.random() < 0.55) drops.push(makeAttachment(pickAttachment()));
  if (!isOG() && Math.random() < 0.25) drops.push(makeGrappler());
  if (!isOG()) drops.push(makeGold(Math.round(50 * anomalyGoldMul())));
  // One chest in a hundred hides the season's deep pearl — but only if one has
  // not already been found since the last shop refresh.
  if (!isOG() && !pearlFoundThisCycle() && Math.random() < DEEP_PEARL_CHANCE) drops.push(makeToken());
  if (extra) for (let i = 0; i < extra.length; i++) drops.push(extra[i]);

  let rare = false;
  for (let i = 0; i < drops.length; i++) if (chestDropIsRare(drops[i])) rare = true;
  if (!rare) { finishChestOpen(c, drops, gun); return; }

  // the lid stays shut for now: updateChests grinds it open while the whole
  // chest shakes, and the find only lands once it is fully open
  c.opening = { t: 0, drops, gun };
  if (c.beam) c.beam.material.opacity = 0.4;
  if (c.glow) c.glow.material.opacity = 1;
  sfx('reload');
  toast('SOMETHING IS IN THE CHEST…', 'sub');
}

/* What is inside lands here, however the chest got open. */
function finishChestOpen(c, drops, gun) {
  const a0 = Math.random() * TAU;
  for (let i = 0; i < drops.length; i++) {
    const a = a0 + (i * TAU) / drops.length;
    const r = 1.0 + (i % 2) * 0.25;
    spawnLoot(c.x + Math.cos(a) * r, c.y + 0.6, c.z + Math.sin(a) * r, drops[i]);
  }

  // the lid is fully up, the glow is out and the chest sits straight again
  if (c.lid) {
    c.lid.rotation.x = -1.1;
    c.lid.position.z = -0.42;
    c.lid.position.y = 0.86;
  }
  if (c.mesh) {
    c.mesh.position.set(c.x, c.y, c.z);
    c.mesh.rotation.z = 0;
  }
  if (c.glow) c.glow.material.opacity = 0.12;
  if (c.beam) c.beam.material.opacity = 0.03;

  if (c.deep) {
    showRareFind(drops[drops.length - 1], 'DEEP CHEST', 'A MEDALLION OUT OF THE SEA FLOOR');
    toast('DEEP CHEST OPENED · THE SEA PAYS', 'sub');
  } else {
    if (gun.rarity >= R_ASCENDANT) {
      showRareFind(gun, 'RARE CHEST FIND', 'GRAB IT BEFORE IT VANISHES');
    }
    for (let i = 0; i < drops.length; i++) {
      if (drops[i].kind === 'token') {
        showRareFind(drops[i], 'DEEP PEARL', 'PICK IT UP TO MAKE TODAY\'S SHOP FREE');
        break;
      }
    }
    toast('CHEST OPENED', 'sub');
  }

  const woodMul = hasBoon('scav') ? 1.5 : 1;
  player.wood = Math.min(999, player.wood + Math.round(randInt(30, 60) * woodMul));
  sfx('chest');
  refreshHotbar();
}

/* Once a frame: a rare chest shakes itself open, and the lid only gives way in
   the second half, so the pop-up never lands before the lid is up. */
function updateChests(dt) {
  for (let i = 0; i < chests.length; i++) {
    const c = chests[i];
    const o = c.opening;
    if (!o) continue;
    o.t += dt;
    const p = clamp(o.t / RARE_OPEN_TIME, 0, 1);
    const lid = clamp((p - 0.5) / 0.5, 0, 1);
    const e = lid * lid * (3 - 2 * lid);
    if (c.lid) {
      c.lid.rotation.x = -1.1 * e;
      c.lid.position.z = -0.42 * e;
      c.lid.position.y = 0.76 + 0.1 * e;
    }
    const amt = 0.055 * (1 - p) + 0.02;
    if (c.mesh) {
      c.mesh.position.set(
        c.x + Math.sin(state.time * 47) * amt,
        c.y + Math.abs(Math.sin(state.time * 33)) * amt * 0.8,
        c.z + Math.cos(state.time * 41) * amt
      );
      c.mesh.rotation.z = Math.sin(state.time * 51) * amt * 0.5;
    }
    if (c.beam) c.beam.material.opacity = 0.16 + 0.4 * (1 - p);
    if (c.glow) c.glow.material.opacity = 0.85 + Math.sin(state.time * 40) * 0.15;
    if (p >= 1) {
      c.opening = null;
      finishChestOpen(c, o.drops, o.gun);
    }
  }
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

  if (shooter && player.alive && !player.dropping && !player.inBus &&
      !(state.teamMode && shooterTeam !== undefined && shooterTeam !== null && player.team === shooterTeam)) {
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
const SHOTGUN_FAMILY = ['saltburst', 'coralgun', 'saltwind', 'driftwood', 'doublebarrel', 'whirlpool', 'shotgun', 'sump', 'ranger', 'spillway'];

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
  if (player.driving && !player.rider) return;   // both hands on the wheel: a passenger keeps theirs
  if (!player.alive || player.dropping || player.knocked) return;
  if (player.using) return;
  // A one-shell-at-a-time reload is interrupted by the trigger: that is the
  // point of loading a pump shell by shell.
  if (player.reloading) {
    const rl = player.reloadItem;
    const pump = !!(rl && rl.kind === 'weapon' && WEAPONS[rl.type] && WEAPONS[rl.type].perPellet);
    if (!pump) return;
    player.reloading = false;
    player.reloadItem = null;
    player.reloadEnd = 0;
  }
  const it = currentItem();
  if (!it || it.kind !== 'weapon') return;
  if (state.time < player.nextFire) return;
  // the gun as it actually fires: base numbers plus whatever is fitted
  const w = gunStats(it);
  const wt = SPECIAL_BASE[it.type] || it.type;
  // a melee weapon swings instead of firing: an arc in front, no rounds
  if (w.melee) { swingMelee(it, w); return; }
  const usesAmmo = weaponUsesAmmo(it);
  if (usesAmmo) {
    if ((it.mag || 0) <= 0) { startReload(); return; }
  } else if (w.spin) {
    // the Volcanic Minigun: no magazine and no heat, it only spins up
    if (player.ventEnd && state.time < player.ventEnd) return;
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
        toast('OVERHEATED · R TO VENT', 'sub');
      }
    }
  }
  // The Pulse Blaster runs a bank of cells: the shot counter opens the cone and
  // locks the emitter out when the bank is empty.
  if (w.overheat) {
    it.rampShots = (it.rampShots || 0) + 1;
    if (!adminOn('infAmmo') && it.rampShots >= w.overheat.shots) {
      it.rampShots = 0;
      it.overheated = true;
      player.overheated = true;
      player.ventEnd = state.time + (w.overheat.lock || 0.9);
      player.overheatWarnAt = state.time;
      toast('OVERHEATED · THE BANK IS DRY', 'sub');
    }
  }
  if (usesAmmo && !adminOn('infAmmo')) it.mag = Math.max(0, (it.mag || 0) - 1);
  // The minigun spins up while it is held, so the same trigger gets faster.
  let rpm = w.rpm;
  if (w.spin) {
    it.spin = clamp((it.spin || 0) + 0.05, 0, 1);
    rpm = lerp(w.rpm, w.spinTop || w.rpm * 2, it.spin);
    it.spinCount = (it.spinCount || 0) + 1;
  }
  player.nextFire = state.time + 60 / (rpm * (hasSpritePower('rpm') ? 1.15 : 1));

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
    // the medallions and the sets are damage, not defence
    const champion = (hasBoon('med_ember') ? 1.12 : 1) * (hasSet('warden') ? 1.1 : 1);
    const dmg = w.dmg * RARITY[it.rarity].mult * (adminOn('oneShot') ? 100 : 1) * spriteMul * champion;
    // a locked Sporecaster round steers to the target it was locked on
    const seek = (w.homing && player.lock && player.lock.ready) ? player.lock.target : null;
    const land = (resolved) => {
      // A travelling round re-traces the line on arrival; a hitscan shot uses
      // the hit it already had.
      const h = resolved || hit;
      if (net.connected && !net.isHost) {
        // What this screen's bullet hit, by the index both screens share: the
        // host takes the friend's hit even when its own copy has that body
        // somewhere else, which is the whole point of shooting on this screen.
        const targetAt = (h.kind === 'bot' && h.bot) ? bots.indexOf(h.bot) : -1;
        netSend({
          t: 'shot',
          o: [origin.x, origin.y, origin.z],
          d: [dir.x, dir.y, dir.z],
          dmg: dmg,
          range: w.range,
          at: net.lastSnapAt,
          bi: targetAt,
          hd: (targetAt >= 0 && h.head) ? 1 : 0,
        });
        if (targetAt >= 0) {
          // the hit reads here at once, where this screen's bullet landed
          damageNumber(h.point.clone(), dmg, { head: h.head, shield: true, dx: -0.2 });
          hitmarker(false, true);
        }
      } else if (seek) {
        // the locked round lands on the one it was locked to, wherever they ran
        const point = seek.pos.clone().setY(seek.pos.y + 1.0);
        applyShotDamage({ kind: 'bot', bot: seek, head: false, point, dist: 0 }, dmg, w.hs, 'You', 0, false);
        weaponSpecial(w, { kind: 'bot', bot: seek, point, head: false }, dir, dmg);
        hitmarker(false);
      } else {
        applyShotDamage(h, dmg, w.hs, 'You', h.dist, SHOTGUN_FAMILY.indexOf(wt) >= 0 && !w.noFalloff);
        weaponSpecial(w, h, dir, dmg);
        // the Volcanic Minigun: every twentieth round in the belt detonates
        if (w.every && it.spinCount && it.spinCount % w.every === 0 && h.point) {
          blastDamage(h.point, w.blastR || 3, w.blastDmg || 30, h.bot);
        }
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
        () => hitTest(origin, dir, w.range, null, player.team),
        seek ? { ref: seek, range: w.range, speed: speed } : null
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

/* Out of reserve ammo: the first dry gun hands you an ammo synth — unless you
   already carry one, in which case its refill is already running. Nothing is
   granted twice, and the card only shows for the one you did not have. */
function dryWeapon() {
  const it = currentItem();
  const need = (it && it.kind === 'weapon') ? WEAPONS[it.type].ammo : 'ammo';
  if (!hasBoon('synth') && addBoon('synth')) {
    player.ammo[need] = Math.min(300, (player.ammo[need] || 0) + 60);
    updateAmmoReadout();
    sfx('unlock');
    // It has to be a card of the match itself: the unlock reveal defers until
    // the match is over, so the synth only ever arrived at the end screen.
    announce({
      kind: 'good', kicker: 'OUT OF AMMO', title: 'AMMO SYNTH',
      sub: 'THE RESERVE REFILLS FROM HERE', icon: GUN_ICONS.synth, dur: 2800,
    });
    if (it && it.kind === 'weapon') startReload();
    return;
  }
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
    // the gun's own numbers, with whatever is fitted folded in
    const def = gunStats(it);
    if ((it.mag || 0) >= def.mag) return;
    const at = def.ammo;
    // a noAmmo gun (the Endless Pistol) tops itself up for free: it must never
    // quietly eat the reserve of the ammo type it happens to name
    if (!def.noAmmo && (player.ammo[at] || 0) <= 0) {
      toast('NO ' + at.toUpperCase() + ' AMMO', 'sub');
      dryWeapon();
      return;
    }
    player.reloading = true;
    player.ventEnd = 0;
    player.reloadItem = it;    // the gun this reload belongs to
    player.reloadStart = state.time;
    // A pump loads one shell at a time: this cycle is one shell, and the next
    // starts itself the moment this one lands.
    player.shellLoad = !!def.perPellet;
    player.reloadEnd = state.time + (def.perPellet
      ? Math.max(0.28, (def.reload || 2) / Math.max(1, def.mag))
      : (def.reload || 2));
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
  sfx('reload');
  refreshHotbar();
}

function finishReload() {
  player.reloading = false;
  player.ventEnd = 0;
  const it = currentItem();
  // A gun picked up or swapped into the held slot mid-reload must not have its
  // reserve spent finishing someone else's reload.
  if (player.reloadItem && it !== player.reloadItem) {
    player.reloadItem = null;
    player.shellLoad = false;
    return;
  }
  player.reloadItem = null;

  if (it && it.kind === 'weapon' && weaponUsesAmmo(it)) {
    const def = gunStats(it);
    const at = def.ammo;
    if (def.perPellet) {
      // one shell in — the click is the reload sound — and the next one starts
      // by itself until the tube is full or the reserve runs out
      if (def.noAmmo) {
        it.mag = Math.min(def.mag, (it.mag || 0) + 1);
      } else if ((player.ammo[at] || 0) > 0) {
        it.mag = Math.min(def.mag, (it.mag || 0) + 1);
        player.ammo[at] = Math.max(0, (player.ammo[at] || 0) - 1);
      }
      const full = (it.mag || 0) >= def.mag;
      const dry = !def.noAmmo && (player.ammo[at] || 0) <= 0;
      if (!full && !dry) {
        player.reloading = true;
        player.reloadItem = it;
        player.reloadStart = state.time;
        player.shellLoad = true;
        player.reloadEnd = state.time + Math.max(0.28, (def.reload || 2) / Math.max(1, def.mag));
        sfx('reload');
        refreshHotbar();
        updateAmmoReadout();
        return;
      }
      player.shellLoad = false;
      player.heat = 0;
      player.overheated = false;
      refreshHotbar();
      updateAmmoReadout();
      updateAmmoDial();
      return;
    }
    player.shellLoad = false;
    const need = Math.max(0, def.mag - (it.mag || 0));
    if (def.noAmmo) {
      it.mag = def.mag;                 // its own supply: the reserve is untouched
    } else {
      const take = Math.min(need, player.ammo[at] || 0);
      it.mag = (it.mag || 0) + take;
      player.ammo[at] = Math.max(0, (player.ammo[at] || 0) - take);
    }
    player.heat = 0;
    player.overheated = false;
    it.overheated = false;
    it.rampShots = 0;
    refreshHotbar();
    updateAmmoReadout();
    updateAmmoDial();
    return;
  }
  player.shellLoad = false;
  if (it && it.kind === 'weapon') { it.heat = 0; it.overheated = false; }
  player.heat = 0;
  player.overheated = false;
  refreshHotbar();
  updateAmmoReadout();
  updateAmmoDial();
}

/* =========================================================================
   MELEE — the Infinite Edge
   A swing, not a shot: an arc in front of you, no reserve, and a blade that
   bites harder with every elimination it takes. It never takes a fitting.
   ========================================================================= */
function swingMelee(it, w) {
  player.nextFire = state.time + 60 / (w.rpm || 110);
  it.lastShotAt = state.time;
  player.lastShotAt = state.time;
  player.bloom = 0;
  sfx(w.sfx || 'throw');
  camRig.recoil += 0.06;
  flashMuzzle(player.rig);
  const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
  const origin = new THREE.Vector3(player.pos.x, player.pos.y + 1.2, player.pos.z);
  let hitAny = false;
  let killed = false;
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || b.out || b.dropping) continue;
    if (state.teamMode && b.team === player.team) continue;
    const dx = b.pos.x - player.pos.x, dz = b.pos.z - player.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > w.range + (b.boss ? 1.2 : 0.45)) continue;
    const dot = (dx / (d || 1)) * fx + (dz / (d || 1)) * fz;
    if (dot < 0.45) continue;                       // roughly in front of you
    const scale = 1 + Math.min(2, it.edgeKills || 0) * 0.18;
    const dmg = w.dmg * RARITY[it.rarity].mult * scale * anomalyDamageMul();
    damageBot(b, dmg, 'You', false, b.pos.clone().setY(b.pos.y + 1.1));
    tracerFX(origin, b.pos.clone().setY(b.pos.y + 1.1), 0xffe070);
    hitAny = true;
    if (!b.alive) killed = true;
  }
  if (killed) {
    it.edgeKills = Math.min(11, (it.edgeKills || 0) + 1);
    toast('THE EDGE BITES DEEPER · +18%', 'sub');
  }
  if (hitAny) {
    hitmarker(false);
    sfx('hit');
  }
  shake(0.05);
  updateAmmoReadout();
}

/* =========================================================================
   LOCK-ON — the Sporecaster
   Keep one target in your sights for a second — just in the gun's range and
   roughly in front of you, not pinned under the dot — and the mushroom locks:
   the reticle fills, the target gets a bracket, and the next round steers.
   ========================================================================= */
const LOCK_CONE = 0.19;   // about 11° either side: aim near them, not on them
function lockTargetUnderReticle(w) {
  if (!w || !w.homing) return null;
  if (!player.alive || player.dropping || player.knocked) return null;
  const origin = camera.position.clone();
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const to = new THREE.Vector3();
  let best = null;
  let bestDist = Infinity;
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || b.out || b.dropping || b.knocked) continue;
    if (state.teamMode && b.team === player.team) continue;
    to.set(b.pos.x - origin.x, b.pos.y + 1.0 - origin.y, b.pos.z - origin.z);
    const dist = to.length();
    if (dist < 0.5 || dist > w.range) continue;
    const dot = to.normalize().dot(dir);
    if (dot <= 0) continue;
    // Their own width at this range, plus the slack: the reticle has to be in
    // their direction, not exactly on their chest.
    const slack = Math.atan2(b.boss ? 1.7 : 1.15, Math.max(1, dist)) + LOCK_CONE;
    if (Math.acos(clamp(dot, -1, 1)) > slack) continue;
    if (dist < bestDist) { bestDist = dist; best = b; }
  }
  return best;
}

function updateAimLock(dt) {
  const it = currentItem();
  const w = it && it.kind === 'weapon' ? gunStats(it) : null;
  if (!player.lock) player.lock = { target: null, t: 0, time: 1, ready: false };
  const lock = player.lock;
  if (!w || !w.homing) {
    lock.target = null;
    lock.t = 0;
    lock.ready = false;
    return;
  }
  const seen = lockTargetUnderReticle(w);
  if (!seen) {
    lock.target = null;
    lock.t = 0;
    lock.ready = false;
    return;
  }
  if (lock.target !== seen) {
    lock.target = seen;
    lock.t = 0;
    lock.time = w.lockTime || 1;
    lock.ready = false;
    sfx('switch');
  }
  if (lock.ready) return;
  lock.t += dt;
  if (lock.t >= (w.lockTime || 1)) {
    lock.ready = true;
    sfx('unlock');
    toast('LOCKED · THE SPORE WILL FIND THEM', 'sub');
  }
}

/* The bracket on a locked target: a ring that closes as the lock fills. */
let lockMark = null;
function updateLockMark() {
  const lock = player.lock;
  if (!lock || !lock.target || !lock.target.alive || lock.target.out) {
    if (lockMark) { lockMark.visible = false; }
    return;
  }
  if (!lockMark) {
    lockMark = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.7, 24),
      new THREE.MeshBasicMaterial({ color: 0xffd451, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false })
    );
    lockMark.renderOrder = 15;
    fxGroup.add(lockMark);
  }
  const t = lock.target;
  lockMark.visible = true;
  lockMark.position.set(t.pos.x, t.pos.y + 1.4, t.pos.z);
  lockMark.quaternion.copy(camera.quaternion);
  const frac = lock.ready ? 1 : clamp(lock.t / (lock.time || 1), 0, 1);
  lockMark.scale.setScalar(1.9 - frac * 0.9);
  lockMark.material.color.setHex(lock.ready ? 0x7dffb0 : 0xffd451);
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
  if (!fromStorm && hasBoon('med_crust')) d *= 0.8;
  // the caldera's own set pays on top of either medallion alone
  if (!fromStorm && hasSet('vent')) d *= 0.9;
  // both halves of the hunt pay together on top of each medallion alone
  if (!fromStorm && hasSet('hunt')) d *= 0.9;
  if (fromStorm && hasBoon('med_storm')) d *= 0.5;
  // a hit taken while a deep chest is coming open loses it
  if (player.channel && player.channel.type === 'deep') {
    player.channel = null;
    toast('DEEP CHEST LOST', 'sub');
  }
  let shieldPart = 0;
  let healthPart = 0;
  // A fall is the ground, not a bullet: it takes health only and never shield,
  // so a full shield bar does not save you from a long drop.
  const fall = sourceName === 'The Fall';
  player.lastDamage = state.time;
  if (!fromStorm && !fall) {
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
  if (!fromStorm) {
    // the archetype of whoever hit you, so the incoming-hit arc names it
    let atkRole = '';
    const sn = String(sourceName || '');
    if (sn && sn !== 'Storm' && sn !== 'The Fall') {
      for (let i = 0; i < bots.length; i++) {
        if (bots[i].name === sn) { atkRole = roleName(bots[i]); break; }
      }
    }
    hurtFeedback(shieldPart, healthPart, fromPos, atkRole);
  }
  if (player.hp <= 0) {
    player.hp = 0;
    if (!fromStorm && canKnockPlayer()) knockPlayer(sourceName || 'Storm');
    else playerDie(sourceName || 'Storm');
  }
}

/* ---------------- death animation ---------------- */
const corpses = [];

function spawnCorpse(rig, mode) {
  if (!rig || !rig.group) return;
  const g = rig.group.clone(true);
  g.position.copy(rig.group.position);
  g.rotation.copy(rig.group.rotation);
  g.visible = true;
  dynGroup.add(g);
  corpses.push({
    g,
    t: 0,
    mode: mode || 'topple',
    dir: Math.random() < 0.5 ? 1 : -1,
    twist: rand(-0.45, 0.45),
    baseY: g.position.y,
    baseScale: g.scale.clone(),
  });
}

function updateCorpses(dt) {
  for (let i = corpses.length - 1; i >= 0; i--) {
    const c = corpses[i];
    c.t += dt;
    const t = c.t;
    // a fall is not a topple: the body hits face down, spreads out flat, and
    // goes through the ground in half the time a shot body takes
    if (c.mode === 'fall') {
      if (t < 0.16) {
        const p = t / 0.16;
        const e = 1 - Math.pow(1 - p, 3);
        c.g.rotation.x = c.dir * e * 1.57;
        c.g.rotation.z = c.twist * e * 0.35;
        c.g.position.y = c.baseY - e * 0.44;
        c.g.scale.set(
          c.baseScale.x * (1 + e * 0.6),
          c.baseScale.y * (1 - e * 0.82),
          c.baseScale.z * (1 + e * 0.6)
        );
      } else {
        const p = clamp((t - 0.16) / 0.62, 0, 1);
        c.g.position.y = c.baseY - 0.44 - p * 0.7;
        if (p >= 1) {
          if (c.g.parent) c.g.parent.remove(c.g);
          corpses.splice(i, 1);
        }
      }
      continue;
    }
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

/* =========================================================================
   THE GULAG
   In battle royale and ranked battle royale the first death is not the end. The
   screen goes black the millisecond it happens, you wake in a small room above the
   island and fight one bot called the GULAG. Win and you slam back down into the
   same match; lose and you are eliminated as usual — in ranked, with the recap and
   the RP it would have cost. It happens once per match.
   ========================================================================= */
const GULAG_Y = 1200;        // the room floats far above the island, out of its sight
const GULAG_HALF = 9;        // half the width of the room
const gulag = {
  active: false, spent: false, phase: '', t: 0, said: false,
  saved: null, foe: null, group: null, cols: [], deathPos: null,
};
let gulagSayTimer = 0;

function gulagEligible() {
  // battle royale and ranked battle royale: the first death is the room
  const m = state.mode;
  return (m === 'br' || m === 'ranked') && !gulag.spent && !state.ended && !partyInParty();
}

function gulagSetPhase(p) {
  gulag.phase = p;
  gulag.t = 0;
}

function gulagBlackout(on) {
  document.body.classList.toggle('gulag-black', !!on);
  const veil = document.getElementById('gulagVeil');
  if (veil) veil.style.opacity = on ? '1' : '0';
  if (!on) {
    const cap = document.getElementById('gulagCap');
    if (cap) cap.classList.add('hide');
  }
}

/* The line is spoken and captioned. The voice is the device's own, so on a phone
   without one the caption still carries the line. */
function gulagSay(line) {
  const cap = document.getElementById('gulagCap');
  const txt = document.getElementById('gulagLine');
  if (cap && txt) {
    txt.textContent = line;
    cap.classList.remove('hide');
  }
  clearTimeout(gulagSayTimer);
  gulagSayTimer = setTimeout(() => { if (cap) cap.classList.add('hide'); }, 3200);
  if (!('speechSynthesis' in window) || !window.SpeechSynthesisUtterance) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(line);
    u.rate = 0.95;
    u.pitch = 0.85;
    const voices = speechSynthesis.getVoices();
    const v = voices.find((x) => /^en/i.test(x.lang) && !/female/i.test(x.name) &&
      /daniel|aaron|fred|alex|david|tom|male/i.test(x.name)) ||
      voices.find((x) => /^en/i.test(x.lang));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch (e) { /* no speech here: the caption carries the line */ }
}

/* iOS only speaks after a tap: the Play tap that starts every match unlocks it. */
function gulagPrime() {
  if (!('speechSynthesis' in window) || !window.SpeechSynthesisUtterance) return;
  try {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    speechSynthesis.speak(u);
  } catch (e) { /* ignore */ }
}

function gulagReset() {
  if (gulag.saved) gulagRestore();
  else gulagBlackout(false);
  gulag.active = false;
  gulag.spent = false;
  gulagPrime();
}

/* The room is built above the island, with its own floor, walls and ceiling. */
function buildGulagRoom() {
  const g = new THREE.Group();
  dynGroup.add(g);
  gulag.group = g;
  const H = GULAG_HALF;
  const floorMat = mat(0x2d3138, true);
  const wallMat = mat(0x4a4f57, true);
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffe2b0 });
  const piece = (w, h, d, x, y, z, m) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    g.add(mesh);
  };
  piece(H * 2, 1, H * 2, 0, GULAG_Y - 0.5, 0, floorMat);
  piece(H * 2, 0.6, H * 2, 0, GULAG_Y + 5.5, 0, wallMat);
  piece(4, 0.1, 4, 0, GULAG_Y + 5.2, 0, lampMat);
  piece(H * 2, 5, 0.6, 0, GULAG_Y + 2.5, -H, wallMat);
  piece(H * 2, 5, 0.6, 0, GULAG_Y + 2.5, H, wallMat);
  piece(0.6, 5, H * 2, -H, GULAG_Y + 2.5, 0, wallMat);
  piece(0.6, 5, H * 2, H, GULAG_Y + 2.5, 0, wallMat);
  // the same room as colliders: the floor stands, the walls and ceiling hold
  const cols = [
    addBox(0, GULAG_Y - 0.5, 0, H, 0.5, H, null),
    addBox(0, GULAG_Y + 5.5, 0, H, 0.3, H, null, { noStand: true }),
    addBox(0, GULAG_Y + 2.5, -H, H, 2.5, 0.3, null, { noStand: true }),
    addBox(0, GULAG_Y + 2.5, H, H, 2.5, 0.3, null, { noStand: true }),
    addBox(-H, GULAG_Y + 2.5, 0, 0.3, 2.5, H, null, { noStand: true }),
    addBox(H, GULAG_Y + 2.5, 0, 0.3, 2.5, H, null, { noStand: true }),
  ];
  for (let i = 0; i < cols.length; i++) gridInsert(cols[i]);
  gulag.cols = cols;
}

function gulagSpawnFoe() {
  const rig = makeRig(pick(SHIRTS), pick(PANTS), pick(SKIN_TONES), undefined, 'gulag');
  const w = makeWeapon(botWeaponType(1), 0);
  setRigWeapon(rig, w.type);
  // The opponent is drawn from the first frame in the room: the rig is shown
  // explicitly, and it stands on a ring so a dark room cannot hide it.
  rig.group.visible = true;
  const mark = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 0.94, 24),
    new THREE.MeshBasicMaterial({ color: 0xff4d5e, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false })
  );
  mark.rotation.x = -Math.PI / 2;
  mark.position.y = 0.03;
  rig.group.add(mark);
  const b = {
    name: 'GULAG', gulag: true, skill: 0.55, rig, role: '', team: 1, mate: false, remote: false,
    boss: false, out: false, alive: true, dropping: false, knocked: false,
    pos: new THREE.Vector3(0, GULAG_Y + 0.12, -4), vel: new THREE.Vector3(),
    yaw: 0, hp: 100, shield: 0, overshield: 0, lastHit: -99,
    weapon: w, mag: WEAPONS[w.type].mag, loadout: [w], activeSlot: 0,
    heat: 0, heatLock: 0, nextFire: 0, reloadEnd: 0, swapUntil: 0, swapCd: 0,
    comboUntil: 0, flinchUntil: 0, strafe: 1, strafeT: 0,
  };
  rig.group.position.copy(b.pos);
  gulag.group.add(rig.group);
  gulag.foe = b;
  bots.push(b);
}

/* Puts the island aside, and the room in its place: the match's bots, storm,
   sky, fog and draw distance are saved and come back exactly as they were. */
function gulagStart(killer) {
  if (!gulagEligible()) return false;
  gulag.spent = true;
  gulag.active = true;
  gulag.said = false;
  gulag.deathPos = player.pos.clone();
  toggleInventory(false);
  hideVending();
  closeReport();
  if (player.driving) {
    player.driving.driver = null;
    player.driving.speed = 0;
    player.driving = null;
  }
  player.rider = false;
  player.inBus = false;
  player.using = null;
  player.channel = null;
  player.reloading = false;
  player.knocked = false;
  gulag.saved = {
    bots: bots.splice(0),
    storm: storm.active,
    fog: [scene.fog.color.clone(), scene.fog.near, scene.fog.far],
    sky: skyMat ? [skyMat.uniforms.uTop.value.clone(), skyMat.uniforms.uHor.value.clone(),
      skyMat.uniforms.uLow.value.clone()] : null,
  };
  storm.active = false;
  if (storm.visual) storm.visual.visible = false;
  if (storm.ring) storm.ring.visible = false;
  scene.fog.color.setHex(0x05060a);
  scene.fog.near = 14;
  scene.fog.far = 42;
  if (skyMat) {
    skyMat.uniforms.uTop.value.setHex(0x010203);
    skyMat.uniforms.uHor.value.setHex(0x040507);
    skyMat.uniforms.uLow.value.setHex(0x020304);
  }
  buildGulagRoom();
  gulagSpawnFoe();
  // the body comes back at full health with nothing to lose but the fight
  player.alive = true;
  player.hp = player.maxHp;
  player.shield = 0;
  player.overshield = 0;
  player.vel.set(0, 0, 0);
  player.onGround = true;
  player.dropping = false;
  player.yaw = Math.PI;
  player.pitch = -0.1;
  if (player.rig) {
    player.rig.group.visible = true;
    player.rig.group.rotation.x = 1.45;   // lying on the floor until it wakes
  }
  camRig.ready = false;
  gulagBlackout(true);
  gulagSetPhase('black');
  return true;
}

/* Puts the island back exactly as it was. */
function gulagRestore() {
  const s = gulag.saved;
  for (let i = 0; i < gulag.cols.length; i++) removeCollider(gulag.cols[i], true);
  gulag.cols = [];
  if (gulag.group && gulag.group.parent) gulag.group.parent.remove(gulag.group);
  gulag.group = null;
  gulag.foe = null;
  gulag.phase = '';
  if (s) {
    bots.length = 0;
    for (let i = 0; i < s.bots.length; i++) bots.push(s.bots[i]);
    storm.active = s.storm;
    scene.fog.color.copy(s.fog[0]);
    scene.fog.near = s.fog[1];
    scene.fog.far = s.fog[2];
    if (s.sky && skyMat) {
      skyMat.uniforms.uTop.value.copy(s.sky[0]);
      skyMat.uniforms.uHor.value.copy(s.sky[1]);
      skyMat.uniforms.uLow.value.copy(s.sky[2]);
    }
    gulag.saved = null;
  }
  gulagBlackout(false);
}

/* The player lost the room: the match goes on to its ordinary end. */
function gulagLose() {
  const spot = gulag.deathPos;
  gulagRestore();
  gulag.active = false;
  if (spot) player.pos.copy(spot);
}

/* The player won the room: slam back down onto the spot they fell from. */
function gulagReturn() {
  const spot = gulag.deathPos || player.pos;
  gulagRestore();
  gulag.active = false;
  const ground = Math.max(terrainHeight(spot.x, spot.z), TERRAIN_FLOOR);
  player.pos.set(spot.x, ground + 170, spot.z);
  player.vel.set(0, 0, 0);
  player.onGround = false;
  player.dropping = false;
  player.gulagDrop = true;   // the slam is not a fall: no damage for it
  if (player.rig) player.rig.group.rotation.x = 0;
  camRig.ready = false;
  toast('BACK IN THE MATCH', 'sub');
}

function gulagLanded() {
  player.gulagDrop = false;
  groundBurst(player.pos.clone(), 1.2);
  shockwaveFX(player.pos.clone(), 4.2);
  impactFX(player.pos.clone());
  shake(0.5);
  camRig.landDip = Math.max(camRig.landDip || 0, 0.55);
  sfx('crash');
}

/* The room's clock: black, the fade in, the wake-up line, the fight, the win. */
function updateGulag(dt) {
  gulag.t += dt;
  const t = gulag.t;
  const rig = player.rig;
  if (gulag.phase === 'black') {
    // the body is held in the room while the screen is still black
    player.pos.set(0, GULAG_Y + 0.12, 4);
    player.vel.set(0, 0, 0);
    if (t >= 0.9) gulagSetPhase('fade');
  } else if (gulag.phase === 'fade') {
    const k = clamp(t / 2.6, 0, 1);
    const veil = document.getElementById('gulagVeil');
    if (veil) veil.style.opacity = String(1 - k);
    if (k >= 1) {
      gulagBlackout(false);
      gulagSetPhase('wake');
    }
  } else if (gulag.phase === 'wake') {
    if (!gulag.said && t >= 0.5) {
      gulag.said = true;
      gulagSay('What happened?');
    }
    if (rig) rig.group.rotation.x = 1.45 * (1 - clamp(t / 1.8, 0, 1));
    if (t >= 2.8) {
      if (rig) rig.group.rotation.x = 0;
      gulagSetPhase('fight');
      toast('GULAG · 1V1 · WIN TO GET OUT', 'sub');
    }
  } else if (gulag.phase === 'won') {
    if (t >= 1.4) {
      gulagReturn();
      return;
    }
  }
  if (gulag.foe) updateGulagFoe(gulag.foe, dt);
  if (rig) rig.group.position.copy(player.pos);
}

/* The GULAG holds its ground in the room, closes to a fighting range and fires. */
function updateGulagFoe(b, dt) {
  const dx = player.pos.x - b.pos.x, dz = player.pos.z - b.pos.z;
  const d = Math.hypot(dx, dz) || 1;
  b.yaw = Math.atan2(dx, dz);
  if (gulag.phase === 'fight' && b.alive) {
    b.strafeT -= dt;
    if (b.strafeT <= 0) {
      b.strafeT = 0.9 + Math.random() * 1.2;
      b.strafe = Math.random() < 0.5 ? 1 : -1;
    }
    let mx = (-dz / d) * b.strafe, mz = (dx / d) * b.strafe, sp = 3.4;
    if (d > 11) { mx = dx / d; mz = dz / d; sp = 4.6; }
    else if (d < 6) { mx = -dx / d; mz = -dz / d; sp = 3.0; }
    const lim = GULAG_HALF - 1.2;
    b.pos.x = clamp(b.pos.x + mx * sp * dt, -lim, lim);
    b.pos.z = clamp(b.pos.z + mz * sp * dt, -lim, lim);
  }
  // the body is put in the room before it fires: the opponent is shown every
  // frame whatever the weapon does, so nothing can leave it off the screen
  b.pos.y = GULAG_Y + 0.12;
  b.rig.group.visible = true;
  b.rig.group.position.copy(b.pos);
  b.rig.group.rotation.y = b.yaw;
  if (gulag.phase === 'fight' && b.alive) botFire(b, player);
}

/* The GULAG takes damage straight away: the room has no shield to chew through. */
function gulagHit(b, amount, attackerName, head, point) {
  if (gulag.phase !== 'fight' || !b.alive) return;
  b.hp -= amount;
  b.lastHit = state.time;
  if (attackerName === 'You') {
    damageNumber(point || b.pos, amount, { head: !!head, ref: b });
    hitmarker(b.hp <= 0);
    sfx(b.hp <= 0 ? 'elim' : 'hit');
  }
  if (b.hp > 0) return;
  b.hp = 0;
  b.alive = false;
  spawnCorpse(b.rig);
  b.rig.group.visible = false;
  player.kills++;
  addFeed('You', b.name, true);
  sfx('elim');
  gulagSetPhase('won');
  toast('GULAG CLEARED · BACK TO THE MAP', 'sub');
}

function playerDie(killer) {
  if (!player.alive) return;
  // the boss mark dies with the body: the medallion drops with the loot
  dropBossMark();
  // ... and it is put back on the floor, so the next hand can take it
  if (hasBoon('med_warden')) {
    const bi = (player.boons || []).indexOf('med_warden');
    if (bi >= 0) player.boons.splice(bi, 1);
    spawnLoot(player.pos.x + rand(-0.8, 0.8), player.pos.y + 0.5, player.pos.z + rand(-0.8, 0.8), makeBoon('med_warden'));
    renderBoons();
    renderBoonList();
  }
  // a death the first time round is the GULAG, not the end
  if (gulag.active) gulagLose();
  else if (gulagStart(killer)) return;
  player.alive = false;
  player.knocked = false;
  // The host keeps the match: tell it the mate slot is out, and the match
  // carries on for whoever is still standing on the team.
  if (state.netGuest && net.connected) netSend({ t: 'mdead', by: String(killer || 'Storm') });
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
  // The relic is carried, not banked: it drops where the carrier does.
  if (player.relic) {
    player.relic = false;
    const hudEl = document.getElementById('hud');
    if (hudEl) hudEl.classList.remove('relic');
    dropLoot([makeRelic()], player.pos.x, player.pos.y + 0.6, player.pos.z);
  }
  // A Sprite you never banked falls out of your bag where you died.
  if (player.spriteId && !player.spriteExtracted) {
    dropLoot([makeSpritePod(player.spriteId)], player.pos.x, player.pos.y + 0.6, player.pos.z);
    player.spriteId = '';
    player.spriteExtracted = false;
  }
  player.reloading = false;
  const fell = killer === 'The Fall';
  player.glider = false;
  hideGliderCanopy();
  if (player.rig) {
    player.rig.group.rotation.x = 0;
    spawnCorpse(player.rig, fell ? 'fall' : 'topple');
    player.rig.group.visible = false;
  }
  addFeed(killer, 'You', false);
  if (fell) {
    // a fall reads as a landing, not as a shot: dust off the ground, a thud
    // instead of the death sting, and the body left flat behind it
    impactFX(new THREE.Vector3(player.pos.x, player.pos.y + 0.15, player.pos.z));
    shockwaveFX(player.pos.clone(), 2.4);
    sfx('crash');
  } else {
    sfx('death');
  }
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
    // a waiting player is not standing there dead: the lens can follow the one
    // still in it while the reboot counts down
    player.rebooting = true;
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
  // out and watching, in any party: whoever is left on your side stays in view
  if ((isDuos() || state.partyDuo) && mateAlive()) {
    player.out = true;
    player.respawnAt = 0;
    document.getElementById('respawn').classList.add('hide');
    toast(state.netGuest ? 'SPECTATING THE HOST' : 'SPECTATING YOUR FRIEND', 'sub');
    refreshHotbar();
    return;
  }
  endMatch(false, killer);
}

function killBot(b, killerName, weaponType) {
  if (!b.alive) return;
  // BOUNTY MARK: the marked bot pays out wherever it falls, then a new
  // bounty is marked while the event runs.
  if (anomaly.type === 'bounty' && b === bountyBot) {
    spawnLoot(b.pos.x, b.pos.y + 0.6, b.pos.z, makeWeapon(pick(mythicPoolForMode()), R_MYTHIC));
    spawnLoot(b.pos.x + rand(-0.8, 0.8), b.pos.y + 0.5, b.pos.z + rand(-0.8, 0.8), makeGold(200));
    bountyBot = null;
    // the card and the toast belong to the player who cashed it, not to whoever
    // else on the island happened to put the marked bot down
    if (killerName === 'You') {
      toast('BOUNTY CASHED · MYTHIC + GOLD', 'sub');
      showEventBanner('BOUNTY CASHED', 'THE VAULT-GRADE DROP IS ON THE GROUND', GUN_ICONS.token);
    }
    pickBounty();
  }
  b.alive = false;
  b.knocked = false;
  if (b.rig) {
    b.rig.group.rotation.x = 0;
    spawnCorpse(b.rig);
    b.rig.group.visible = false;
  }
  sfxBodyfall(b.pos);
  addFeed(killerName, b.name, killerName === 'You', weaponType);
  // The friend's screen cannot see a bot fall here: the row goes over the
  // relay as well, so the guest's feed carries every kill. Its own kills come
  // back through 'mkill', so those are never sent twice.
  if (net.isHost && net.connected) {
    const kb = bots.find((o) => o.name === killerName);
    if (!(kb && kb.remote)) {
      netSend({ t: 'feed', k: killerName, v: b.name, w: weaponType || '' });
    }
  }
  if (killerName === 'You') {
    player.kills++;
    hitmarker(true);
    // the winning kill goes straight to the victory screen: no elimination
    // card and no jackpot card coming up over the top of it
    const lastOpponent = state.teamMode
      ? !bots.some((x) => x.team !== player.team && !x.out && !x.boss)
      : !bots.some((x) => x.alive && !x.boss);
    if (!lastOpponent) showResultCard('kill', b.name.toUpperCase());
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
  dropBotLoot(b, killerName === 'You');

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
  if (state.partyDuo && !state.partyTeam) {
    // A free-for-all party: this screen wins once every bot AND the other player
    // are out. Before this the block returned before the win, so a party in a
    // solo mode could never end — the last one left got no card at all.
    const others = bots.filter((x) => x.alive && !x.boss);
    if (others.length === 0 && (net.isHost || !net.hostAlive)) {
      endMatch(player.alive);
      return;
    }
    return;
  }
  if (state.partyDuo) {
    // whoever is out keeps watching until the last of them is out: their own
    // match only ends then, not when the one they are watching falls
    const others = bots.filter((x) => x.alive && !x.boss);
    if (others.length === 0 && (net.isHost || !net.hostAlive)) {
      endMatch(player.alive);
      return;
    }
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
    // never inside the caldera: a respawn in the lava is a death sentence
    if (activeMap === 'volcanic' && Math.hypot(x, z) < 92) continue;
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
  player.glider = false;
  // Reload drops you back in from the sky: the glider is already open, so a
  // respawn is not a fall to your death
  if (isReload()) player.glider = true;
  player.onGround = false;
  player.respawnAt = 0;
  player.rebooting = false;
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
  player.rebooting = false;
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
  b.activeSlot = 0;
  b.swapUntil = 0;
  b.swapCd = 0;
  b.comboUntil = 0;
  b.flinchUntil = 0;
  b.flinchYaw = 0;
  b.weapon = b.loadout && b.loadout.length ? b.loadout[0] : b.weapon;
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
  // A solo reboot dims the screen behind the ring; with a friend to watch the
  // match stays in view, and the ring alone carries the clock.
  respawnEl.classList.toggle('watching', !!spectateTarget());
  const t = document.getElementById('respTitle');
  if (t) t.textContent = title || 'ELIMINATED';
  const s = respawnEl.querySelector('.respSub');
  if (s) s.textContent = sub || 'GET READY';
  respLivesEl.innerHTML = '';
  // in a party the one waiting to reboot is watching the other player: say so,
  // so the countdown is not mistaken for a dead body standing still
  const watch = document.getElementById('respWatch');
  if (watch) {
    const shown = state.partyDuo && (isReload() || isReloadDuos());
    watch.classList.toggle('hide', !shown);
    if (shown) watch.textContent = state.netGuest
      ? 'SPECTATING THE HOST · YOU REBOOT AFTER'
      : 'SPECTATING YOUR FRIEND · YOU REBOOT AFTER';
  }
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
    // whenever a reboot is counting down the clock shows itself: one path that
    // forgot the overlay left no clock at all, so it is raised here as well
    if (respawnEl && respawnEl.classList.contains('hide')) {
      showRespawnOverlay('ELIMINATED', 'RESPAWNING IN THE SAFE ZONE');
    }
    const left = Math.max(0, player.respawnAt - state.time);
    const secs = String(Math.ceil(left));
    // the number beats once a second, so the countdown reads at a glance
    if (respCountEl && respCountEl.textContent !== secs) {
      respCountEl.textContent = secs;
      respCountEl.classList.remove('beat');
      void respCountEl.offsetWidth;
      respCountEl.classList.add('beat');
    }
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
  // in a party the mate is the host, the other side of the relay
  if (state.netGuest) return !!(net.connected && net.hostAlive);
  const m = mateOf();
  return !!(m && m.alive && !m.out && !m.knocked);
}
function mateGone() {
  if (state.netGuest) return !(net.connected && net.hostAlive);
  const m = mateOf();
  return !m || !m.alive || m.out;
}
function mateNeedsReboot() {
  if (!isKnockMode()) return false;
  // a party friend is out for good: their own screen owns their revival
  if (state.netGuest) return false;
  const m = mateOf();
  if (m && m.remote) return false;
  return !!(m && m.out);
}

/* A teammate is a body on your team, and never the hidden copy of the other
   player: on the friend's screen the first mate slot is their own body, and a
   free-for-all party has no teammates at all. */
function isTeammate(b) {
  if (!b || b === player || b.boss) return false;
  if (b.remoteHide || b.noRevive) return false;
  return b.team === player.team;
}
function partyHasNoMates() {
  return !!(state.partyDuo && !state.partyTeam);
}

/* In a team party the host IS the friend's teammate, and the host is drawn as a
   rig rather than a bot: this stands in for them in the team panel and the
   nameplates, with the health the snapshot carries. */
function partyHostMate() {
  if (!state.netGuest || !state.partyDuo || !state.partyTeam || !net.connected) return null;
  return {
    name: net.friendName || 'HOST',
    pos: net.hostPos,
    hp: net.hostHp || 0,
    shield: net.hostShield || 0,
    overshield: 0,
    alive: !!net.hostAlive,
    out: !net.hostAlive,
    knocked: !!net.hostKnocked,
    bleed: 0,
    reviveT: 0,
    boss: false,
    remote: true,
    hostMate: true,
  };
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
  sfxBodyfall(b.pos);}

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
    if (o.remoteHide || o.noRevive) continue;
    // Only a mate slot picks someone up. Two bots reviving each other in turn
    // never finished: the last pair got up again every 3.4 seconds, so a match
    // with them left in it could not be won.
    if (!o.mate) continue;
    if (state.teamMode && o.team !== e.team) continue;
    if (o.pos.distanceTo(e.pos) < REVIVE_RANGE) return o;
  }
  if (e !== player && player.alive && !player.knocked && !player.out &&
      (!state.teamMode || player.team === e.team) &&
      player.pos.distanceTo(e.pos) < REVIVE_RANGE) return player;
  // In a party the host is the other body on your team: walking up to each
  // other picks the knocked one up, exactly as the bot mate does.
  if (e === player && state.netGuest) {
    if (net.hostAlive && !net.hostKnocked &&
        net.hostPos.distanceTo(player.pos) < REVIVE_RANGE) return { remote: true };
  }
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
  player.rebooting = false;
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
    // a party friend's knock belongs to their own screen, not to this one
    if (b.remote) continue;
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
  if (isDuos() && !state.netGuest && !player.alive && player.out) {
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

/* The gun the shot came from: the attacker's own, when the hit carried it, and
   the killer's carried gun when it did not. */
function killWeaponTypeFor(attackerName, attacker) {
  if (attacker && attacker.weapon && attacker.weapon.type) return attacker.weapon.type;
  return feedWeaponType(attackerName);
}

function damageBot(b, amount, attackerName, head, point, attacker) {
  if (b.gulag) { gulagHit(b, amount, attackerName, head, point); return; }
  if (!b.alive) return;
  // A party friend's own screen owns their health: the hit goes over the relay
  // and their hp, shield and knock state come back in their next input. The
  // mate slot here is a body to hit, never a second copy of their state.
  if (b.remote) {
    if (!state.partyDuo || !net.isHost) return;
    netSend({
      t: 'mhurt',
      dmg: Math.max(1, Math.round(amount)),
      by: String(attackerName || 'Storm'),
      head: !!head,
      // where the shot came from, so the friend's screen shows which way it hit
      p: attacker && attacker.pos
        ? [+attacker.pos.x.toFixed(1), +attacker.pos.y.toFixed(1), +attacker.pos.z.toFixed(1)]
        : null,
    });
    if (attackerName === 'You' && point) {
      damageNumber(point, amount, { head: !!head, shield: b.shield > 0, ref: b });
      hitmarker(false, b.shield > 0);
      sfx(b.shield > 0 ? 'shieldHit' : 'hit');
    }
    return;
  }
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
  // Slice 2 · headshot flinch: a headshot staggers the bot — it breaks its aim
  // for a beat, snaps its view up and loses its firing window, so precision
  // buys you a real opening instead of just a bigger number. Bosses resist it.
  if (head && !b.boss) {
    b.flinchUntil = state.time + (0.32 + Math.random() * 0.18) * (1 - (b.skill || 0) * 0.4);
    b.nextFire = Math.max(b.nextFire || 0, b.flinchUntil);
    b.flinchYaw = (Math.random() - 0.5) * 1.6;
  }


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
    else killBot(b, attackerName || 'Storm', killWeaponTypeFor(attackerName, attacker));
  } else if (state.phase !== 'staging' && b.skill > 0.45 && !mod('nobuild') && Math.random() < 0.4) botBuild(b);
}

function dropBotLoot(b, mine) {
  const w = b.weapon;
  // A dropped gun arrives loaded: whatever the bot burned through is refilled
  // to the magazine the weapon ships with, so a pickup never lands half empty
  // and forces a reload the moment you take it.
  if (w && w.kind === 'weapon' && weaponUsesAmmo(w)) w.mag = WEAPONS[w.type].mag;
  const items = [w, makeGold(Math.round(50 * anomalyGoldMul()))];
  // the second gun in the loadout drops too, unless the boss (which carries a
  // single mythic by design) — you loot the loadout the bot actually fought with
  if (!b.boss && b.loadout && b.loadout.length > 1) {
    for (let i = 0; i < b.loadout.length; i++) {
      const alt = b.loadout[i];
      if (alt !== w && alt && alt.kind === 'weapon') {
        if (weaponUsesAmmo(alt)) alt.mag = WEAPONS[alt.type].mag;
        items.push(alt);
      }
    }
  }
  if (b.boss) {
    // a boss leaves exactly what it carried: one mythic, and its own medallion
    const med = makeBoon(BOSS_MEDALS[b.bossIndex || 0] || pick(MEDALLIONS));
    spawnLoot(b.pos.x + rand(-0.7, 0.7), b.pos.y + 0.6, b.pos.z + rand(-0.7, 0.7), med);
    if (mine) showRareFind(med, 'MEDALLION', 'BOSS DROP · ' + BOONS[med.type].name.toUpperCase());
    items.push(makeGold(250));
    toast('BOSS DOWN · ' + b.name, 'sub');
  } else if (Math.random() < 0.6) {
    items.push(makeHeal(pick(['bandage', 'mini', 'shield', 'slurp']), 1));
  }
  // a bot carries a fitting now and then, so the floor is not the only place
  // they come from
  if (!b.boss && !isOG() && Math.random() < 0.22) {
    items.push(makeAttachment(pickAttachment()));
  }
  // a body holding something rare lifts it out over a beat instead of popping it
  dropLoot(items, b.pos.x, b.pos.y, b.pos.z, !!mine);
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
  // The Pulse Blaster's cone opens as the bank empties: tight for the first
  // few shots, wide by the twentieth, and the reticle reads the same number.
  if (w.spreadRamp) {
    const held = currentItem();
    const shots = (held && held.rampShots) || 0;
    if (shots > w.spreadRamp.shots) {
      const t = clamp((shots - w.spreadRamp.shots) /
        Math.max(1, w.spreadRamp.to - w.spreadRamp.shots), 0, 1);
      s = lerp(s, w.spreadRamp.max, t);
    }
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
  // the grappler is a movement tool, not a fall: the drop off the hook is free
  player.noFallUntil = state.time + 8;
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
      // shockwaves carry you: no fall damage for the next few seconds. An
      // impulse launches you just as hard and keeps its bill.
      if (def.noFall) player.noFallUntil = state.time + 8;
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
  if (mod('snipers')) return pick(allowedOnly(['magma', 'sporecaster', 'scopedar', 'magma']));
  if (mod('shotguns')) return pick(allowedOnly(['trenchbreaker', 'shotgun', 'doublebarrel', 'doublebarrel']));
  if (isGunGame()) return GUN_ORDER[Math.min(GUN_ORDER.length - 1, level || 0)];
  // a bot never picks up a blade: it only knows how to shoot
  return pick(lootPoolForMode().filter((t) => !WEAPONS[t].melee));
}

function botDmgMul() { return 0.42 + state.botTier * 0.3; }

/* Bots on the big island hit each other more gently, so the lobby thins at a
   steady pace instead of collapsing in the first minutes. The bigger the
   lobby, the softer each hit lands — 40 players means twice the fights going
   at once, so each fight lasts longer and the match keeps its length.
   A harder lobby is dangerous enough without also being short: the higher the
   skill, the slower their own fights resolve, so a ranked or tournament match
   does not collapse into a duel in its first minute. Reload, Blitz and Gun Game
   keep their quick tempo. */
function botFightMul() {
  if (isBlitz() || isGunGame()) return 1;
  const n = Math.max(1, state.botsWanted || 20);
  const pace = mapTheme() === 'pirate' ? clamp(0.7 * Math.sqrt(20 / n), 0.42, 0.7) : 0.7;
  const tier = clamp(state.botTier || 0, 0, 1);
  return pace * (1 - tier * 0.45);
}

/* ==================== OPPONENT ARCHETYPES ====================
   The match loop's combat used to be one behaviour for everyone: close past
   30 m, back off under 9 m, strafe in between, fire. That is why every season
   felt the same. These five roles change how a bot actually fights — its gun,
   its preferred range, how it moves and when it breaks — so two encounters
   never play the same. The role rides on the bot and shows on the hit readout
   and the death card, so you learn to read and counter each one. */
const botRoles = ['rusher', 'sniper', 'builder', 'flanker', 'scout'];
let roleSpawnRng = Math.random;

const ROLE_LABEL = {
  rusher: 'RUSHER', sniper: 'SNIPER', builder: 'BUILDER', flanker: 'FLANKER', scout: 'SCOUT',
};
function roleName(b) { return b && b.role ? (ROLE_LABEL[b.role] || '') : ''; }

/* Roles only run where bots loot and fight for real. The labs and OG fix their
   own spawn rules, a mate follows its partner logic, and a boss holds its
   ground — none of those take a role. */
function rolePlaying() {
  return !(isOG() || isGunGame() || isAimTest() || isSandbox());
}
function roleBehaves(b) {
  return !!b.role && !b.mate && !b.boss && !b.remote;
}

/* Each role draws from the live pool, classified by the gun's own stats, so a
   vaulted gun never rolls in and any new release classifies itself. Long guns
   for the sniper, pumps and spray for the rusher, mid rifles for the builder
   and flanker, anything light for the scout. */
function gunRoleClass(t) {
  const d = WEAPONS[t];
  if (!d) return '';
  if (d.onHit === 'explode') return 'launcher';
  if ((d.pellets || 1) > 1) return 'shotgun';
  if (d.scoped || d.range >= 300) return 'long';
  if (d.auto && d.rpm >= 700) return 'spray';
  if (d.range <= 190 && d.rpm >= 260) return 'sidearm';
  return 'rifle';
}
/* What each archetype carries. The role owns both guns — the primary it fights
   at its range with, and a backup for the range it does not want. A rusher is
   a pump and an SMG, a sniper is a long gun and a pistol, a builder is a rifle
   and a shotgun for whoever pushes in. The class never changes with the lobby's
   difficulty: only the rarity and the mythic/exotic chance do. */
const ROLE_LOADOUT = {
  rusher: ['shotgun', 'spray'],
  sniper: ['long', 'sidearm'],
  builder: ['rifle', 'shotgun'],
  flanker: ['spray', 'rifle'],
  scout: ['sidearm', 'spray'],
};

/* Every gun of a class in the live pool. Filtered from the actual loot table,
   so a vaulted or disabled gun never rolls in. */
function roleClassPool(cls) {
  return lootPoolForMode().filter((t) => !WEAPONS[t].melee && gunRoleClass(t) === cls);
}

/* One gun of a class at the current tier. A role's special weapon stays inside
   its own class — a sniper can pull a mythic long gun, never a shotgun — so the
   archetype you read on the hit marker is still the archetype you are fighting.
   The roll comes from the seeded stream, so both party screens agree. */
function roleGunForClass(cls, tier) {
  const roll = () => roleSpawnRng();
  const special = 0.04 + (tier || 0) * 0.16;
  if (roll() < special) {
    const specials = mythicPoolForMode().concat(exoticPoolForMode())
      .filter((t) => gunRoleClass(t) === cls);
    if (specials.length) {
      const t = specials[Math.floor(roll() * specials.length)];
      const mythic = mythicPoolForMode().indexOf(t) >= 0;
      return makeWeapon(t, mythic ? R_MYTHIC : R_EXOTIC);
    }
  }
  let pool = roleClassPool(cls);
  if (!pool.length) pool = lootPoolForMode();
  const t = pool[Math.floor(roll() * pool.length)] || pool[0];
  return makeWeapon(t, rarityRoll(0.05 + (tier || 0) * 0.12));
}

function spawnBot(i) {
  const name = botNamePool[i % botNamePool.length] || ('Bot' + i);
  // out on the flanks, never down in the crater: the lava is the player's
  // problem, but a bot that spawns in it can never be reached
  const ang = Math.random() * TAU;
  const rad = 80 + Math.sqrt(Math.random()) * 140;
  const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
  const y = 160 + Math.random() * 90;
  const tier = state.botTier || 0;
  const skill = clamp(0.36 + tier * 0.58 + (Math.random() - 0.5) * 0.14, 0.2, 0.98);

  const rig = makeRig(pick(SHIRTS), pick(PANTS), pick(SKIN_TONES), undefined, 'bot' + bots.length);
  rig.group.position.set(x, y, z);
  dynGroup.add(rig.group);

  const gunLevel = isGunGame() ? randInt(0, 2) : 0;

  /* Opponent archetypes. Every bot on a standard looted mode gets a role from
     the seeded stream, and the role decides both the gun it carries and, in
     updateBot, how it fights — so two bots are never the same encounter. Roles
     are rolled from the match seed, so the host and the guest agree on every
     one. Labs, OG, Gun Game, mates and bosses keep their fixed spawn rules. */
  const role = rolePlaying() ? botRoles[Math.floor(roleSpawnRng() * botRoles.length)] : '';
  const specialChance = isGunGame() || isOG() ? 0 : 0.06 + tier * 0.2;
  let w;
  let sidearm = null;
  if (role && ROLE_LOADOUT[role]) {
    // the archetype's own pair: its primary and the gun for the range it does
    // not want to fight at
    const pair = ROLE_LOADOUT[role];
    w = roleGunForClass(pair[0], tier);
    sidearm = roleGunForClass(pair[1], tier);
  } else if (Math.random() < specialChance) {
    w = Math.random() < 0.5 ? makeWeapon(pick(mythicPoolForMode()), R_MYTHIC) : makeWeapon(pick(exoticPoolForMode()), R_EXOTIC);
  } else {
    w = makeWeapon(botWeaponType(gunLevel), rarityRoll(0.05 + tier * 0.12));
  }

  /* A real loadout, not one gun. A bot carries a second weapon in a class the
     first does not cover — a pump with an SMG behind it, a long rifle with a
     spray for what gets close — and swaps between them. Each weapon keeps its
     own magazine, so a swap never refunds ammo. The active gun is mirrored
     onto b.weapon, which every firing, feed and loot path already reads. */
  if (!sidearm && rolePlaying() && !isGunGame()) {
    const aCls = gunRoleClass(w.type);
    // pick a second class the primary lacks: long pairs with spray, close
    // pairs with spray or a longer poke, rifles pair with a shotgun or spray
    const fix = { long: ['spray', 'sidearm'], shotgun: ['spray', 'sidearm'],
      spray: ['shotgun', 'long'], sidearm: ['spray', 'shotgun'],
      rifle: ['shotgun', 'spray'], launcher: ['spray'] }[aCls] || ['spray'];
    const pool = lootPoolForMode().filter((t) => t !== w.type && fix.indexOf(gunRoleClass(t)) >= 0);
    if (pool.length) sidearm = makeWeapon(pick(pool), rarityRoll(0.05 + tier * 0.1));
  }
  // Gun Game and the labs carry no real loadout: the ladder owns the gun, so
  // the loadout stays empty and respawn leaves the ladder's gun alone.
  const loadout = isGunGame() ? [] : (sidearm ? [w, sidearm] : [w]);
  if (!state.remoteJoin) setRigWeapon(rig, w.type);

  bots.push({
    name, skill, rig, role,
    morale: 0.35 + Math.random() * 0.3,   // scout/opportunist nerve; when it breaks, they break off
    repositionAt: 0,                       // sniper flank / flanker arc clock
    flankSign: Math.random() < 0.5 ? 1 : -1,
    builtAt: -99,                          // builder's last turtle
    disengageUntil: 0,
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
    loadout, activeSlot: 0, swapUntil: 0, swapCd: 0, comboUntil: 0,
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
  // the same names in the same order on both screens, so an index means the
  // same fighter to the host and to the friend
  const rng = mulberry32((state.matchSeed >>> 0) ^ 0x9e3779b9);
  // a second seeded stream, just for roles, so adding roles never reshuffles
  // the names the two screens already agree on
  roleSpawnRng = mulberry32((state.matchSeed >>> 0) ^ 0x51ed270b);
  botNamePool = BOT_NAMES.slice();
  for (let i = botNamePool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = botNamePool[i];
    botNamePool[i] = botNamePool[j];
    botNamePool[j] = t;
  }
  for (let i = 0; i < n; i++) spawnBot(i);
}

/* =========================================================================
   BOSSES — the caldera's three, each holding a named place. They are bots
   underneath, so every system already knows how to hit them, but they carry
   nine hundred health, never get knocked down, wear a noMods mythic of their
   own, and leave a medallion behind when they fall.
   ========================================================================= */
const BOSS_NAMES = ['CALDERA WARDEN', 'ASH TYRANT', 'SLAGMAW'];
const BOSS_GUNS = ['warden_mythic', 'ash_mythic', 'slagmaw_mythic'];
const BOSS_MEDALS = ['med_warden', 'med_ember', 'med_crust'];

/* A boss soaks five hundred and fifty points of damage, so it pays for that in
   the fight: a quarter of the damage of a normal bot, and three times the spray.
   Both are applied on top of whatever botFire would do for an ordinary bot. */
const BOSS_DMG_MUL = 0.25;
const BOSS_AIM_ERR_MUL = 3;

function spawnBosses(rng) {
  rng = rng || Math.random;
  if (isOG() || isGunGame() || isAimTest() || isSandbox()) return;
  const spots = worldPOIs.slice();
  const want = Math.min(BOSS_NAMES.length, spots.length);
  for (let i = 0; i < want && spots.length; i++) {
    const poi = spots.splice(Math.floor(rng() * spots.length), 1)[0];
    const before = bots.length;
    spawnBot(before);
    const b = bots[before];
    if (!b) continue;
    const x = poi.x + (rng() * 16 - 8);
    const z = poi.z + (rng() * 16 - 8);
    b.pos.set(x, Math.max(terrainHeight(x, z), TERRAIN_FLOOR) + 0.12, z);
    b.vel.set(0, 0, 0);
    b.dropping = false;
    b.boss = true;
    // which of the three it is decides its gun, its medallion and its name
    b.bossIndex = i;
    b.role = '';   // a boss holds its ground; it never reads as an archetype
    b.name = BOSS_NAMES[i] || BOSS_NAMES[0];
    b.skill = 0.95;
    b.hp = 550;
    b.shield = 50;
    b.overshield = 50;
    b.team = 1;
    b.mate = false;
    b.weapon = makeWeapon(BOSS_GUNS[i] || 'warden_mythic', R_MYTHIC);
    b.mag = WEAPONS[b.weapon.type].mag;
    // a boss carries only the mythic it was given: no role pair, no second gun
    b.loadout = [b.weapon];
    b.activeSlot = 0;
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
  if (state.partyDuo && !state.partyTeam) {
    // a free-for-all party: the friend is their own team, so the bots still
    // fight one another and both of you fight everyone
    if (bots[0]) { bots[0].team = 2; bots[0].mate = false; }
    return;
  }
  if (!state.teamMode) return;
  if (isRumble()) {
    const mates = Math.min(RUMBLE_TEAMMATES, bots.length);
    for (let i = 0; i < mates; i++) bots[i].team = 0;
  } else if (isDuos()) {
    if (bots[0]) { bots[0].team = 0; bots[0].mate = true; bots[0].role = ''; }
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

  // A marked player is the boss: the whole lobby knows where they are, and the
  // nearest fighters come for them instead of trading with each other.
  if (playerOk && player.marked && b.pos.distanceTo(player.pos) < 140) return player;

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

/* ---------------- bot loadouts ----------------
   A bot knows its own guns. It picks the slot that fits the range, fires the
   close gun once and swaps to spray for the follow-up, keeps an automatic on
   target through its whole magazine, and reaches for the second gun instead of
   standing through a long reload. Swapping costs a short raise time and a
   cooldown, so it is a decision, not a flicker. b.weapon always mirrors the
   active slot, so firing, the kill feed and the loot drop read one gun as
   before. */
function botActiveWeapon(b) {
  if (!b.loadout || !b.loadout.length) return b.weapon;
  return b.loadout[b.activeSlot || 0] || b.loadout[0];
}

function botSwapTo(b, slot, quick) {
  if (!b.loadout || slot === (b.activeSlot || 0)) return;
  const w = b.loadout[slot];
  if (!w) return;
  b.activeSlot = slot;
  b.weapon = w;
  b.mag = w.mag;
  // a combo swap (pump into spray) is quicker than a cold re-range
  const raise = quick ? 0.22 : 0.42;
  b.swapUntil = state.time + raise * (1.1 - (b.skill || 0) * 0.4);
  b.swapCd = state.time + (quick ? 1.1 : 2.0);
  b.reloadEnd = 0;   // putting one gun away does not finish the other's reload
  setRigWeapon(b.rig, w.type);
}

/* Which gun should be out at this range. Returns a slot index, or -1 to keep
   the current one. */
function botBestSlot(b, dist) {
  if (!b.loadout || b.loadout.length < 2) return -1;
  let best = -1, bestScore = -Infinity;
  for (let i = 0; i < b.loadout.length; i++) {
    const w = b.loadout[i];
    const d = WEAPONS[w.type];
    if (!d) continue;
    // a dry gun with a long reload is the worst choice; a fresh mag is the best
    const ammo = weaponUsesAmmo(w) ? (w.mag || 0) : 1;
    const reach = d.range;
    // fit: how well the gun's reach suits the distance, with a close bonus for
    // shotguns and spray up close and for long guns at range
    const cls = gunRoleClass(w.type);
    let fit = 1 - Math.abs(dist - reach * 0.55) / (reach * 0.55 + dist + 1);
    if ((cls === 'shotgun' || cls === 'spray') && dist < 16) fit += 0.5;
    if (cls === 'long' && dist > 40) fit += 0.5;
    if (cls === 'shotgun' && dist > 45) fit -= 0.6;
    if (cls === 'long' && dist < 12) fit -= 0.7;
    const score = fit + (ammo > 0 ? 0.4 : -1.2) + (i === (b.activeSlot || 0) ? 0.08 : 0);
    if (score > bestScore) { bestScore = score; best = i; }
  }
  return best;
}

function botFire(b, target) {
  if (state.time < b.nextFire || state.time < b.reloadEnd) return;
  if (state.time < (b.swapUntil || 0)) return;   // raising the other gun
  if (state.time < (b.flinchUntil || 0)) return; // staggered by a headshot
  const def = WEAPONS[b.weapon.type];
  // A boss hits for half. Everything this shot does reads from here.
  const shot = def.dmg * (b.boss ? BOSS_DMG_MUL : 1);
  if (state.time < (b.heatLock || 0)) return;
  const d = b.pos.distanceTo(target.pos);
  const reach = def.range;
  if (d > reach) return;

  b.lastShotAt = state.time;
  const usesAmmo = weaponUsesAmmo(b.weapon);
  if (usesAmmo) {
    if ((b.weapon.mag || 0) <= 0) {
      const w = WEAPONS[b.weapon.type];
      // rather than stand through a long reload, reach for the second gun if
      // it is loaded and suits this range
      if ((b.loadout || []).length > 1 && state.time >= (b.swapCd || 0)) {
        const alt = botBestSlot(b, d);
        if (alt >= 0 && alt !== (b.activeSlot || 0) &&
            (b.loadout[alt].mag || 0) > 0 && (w.reload || 2) > 1.2) {
          botSwapTo(b, alt, true);
          return;
        }
      }
      b.weapon.mag = w.mag;
      b.mag = w.mag;
      b.reloadEnd = state.time + (w.reload || 2);
      return;
    }
    b.weapon.mag = Math.max(0, (b.weapon.mag || 0) - 1);
    b.mag = b.weapon.mag;
  } else {
    b.heat = (b.heat || 0) + heatPerShot(def) * (def.burst || 1);
    if (b.heat >= 1) { b.heat = 0.5; b.heatLock = state.time + 1.8; }
  }
  b.nextFire = state.time + (60 / def.rpm) * (1 + rand(0, 0.35));
  if (def.auto && Math.random() < 0.05) b.nextFire = state.time + 0.45 + Math.random() * 0.8;

  /* The combo. A slow, single-shot gun — a pump, a bolt, a lever — is one good
     hit and then a long recovery, so a smart bot swaps straight to its spray
     for the follow-up instead of waiting out the pump. An automatic keeps
     spraying: no swap while there is still a magazine to empty and the range
     fits. */
  const clsNow = gunRoleClass(b.weapon.type);
  const slowShot = !def.auto || clsNow === 'long';
  if (slowShot && (b.loadout || []).length > 1 && state.time >= (b.swapCd || 0)) {
    const alt = botBestSlot(b, d);
    if (alt >= 0 && alt !== (b.activeSlot || 0)) {
      const altCls = gunRoleClass(b.loadout[alt].type);
      const altDef = WEAPONS[b.loadout[alt].type];
      // only swap into something that can actually follow up fast here
      if (altDef && altDef.auto && (b.loadout[alt].mag || 0) > 0 &&
          (altCls === 'spray' || altCls === 'shotgun' || d < 30)) {
        b.comboUntil = state.time + 2.2;
        botSwapTo(b, alt, true);
      }
    }
  }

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
  // A bot is at its best against you, not against its own kind: the wider
  // spread between them keeps the lobby alive instead of thinning it in a minute.
  const err = ((1 - b.skill) * 0.17 + 0.03) * (b.boss ? BOSS_AIM_ERR_MUL : 1) *
    (target === player ? 1 : 1.5);
  aimPoint.x += (Math.random() - 0.5) * err * d;
  aimPoint.y += (Math.random() - 0.5) * err * d * 0.6;
  aimPoint.z += (Math.random() - 0.5) * err * d;

  const dir = aimPoint.clone().sub(eye).normalize();
  const hit = hitTest(eye, dir, reach, b, b.team);
  // the friend's screen would otherwise see no muzzle flash and hear no shot:
  // the snapshot carries one short entry per shot it can draw
  if (net.isHost && net.connected && hit.point && net.botShots.length < 48) {
    net.botShots.push([
      +eye.x.toFixed(1), +eye.y.toFixed(1), +eye.z.toFixed(1),
      +hit.point.x.toFixed(1), +hit.point.y.toFixed(1), +hit.point.z.toFixed(1),
      def.sfx || 'ar',
    ]);
  }
  flashMuzzle(b.rig);
  const land = (resolved) => {
    const h = resolved || hit;
    if (h.kind === 'player') {
      const m = RARITY[b.weapon.rarity].mult;
      hurtPlayer(shot * m * botDmgMul() * anomalyDamageMul() * (h.head ? def.hs * 0.7 : 1), b.name, false, eye);
    } else if (h.kind === 'bot' && h.bot) {
      const m = RARITY[b.weapon.rarity].mult;
      damageBot(h.bot, shot * m * botDmgMul() * botFightMul() * anomalyDamageMul() * (h.head ? def.hs : 1), b.name, h.head, h.point, b);
    } else if (h.kind === 'world' && h.col) {
      damageCollider(h.col, shot * 0.55 * anomalyDamageMul());
    } else if (h.kind === 'vehicle') {
      const m = RARITY[b.weapon.rarity].mult;
      damageVehicle(h.vehicle, shot * m * botDmgMul() * anomalyDamageMul(), b.name, h.point);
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
  // a party friend has no AI: their own screen moves them, so only the body
  // on this screen follows what it is told
  if (b.remote) {
    if (b.rig) {
      b.rig.group.position.copy(b.pos);
      b.rig.group.rotation.y = b.yaw;
      b.rig.group.rotation.x = b.knocked ? 1.25 : 0;
    }
    return;
  }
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
    // Re-range: on a think tick, if the live target's distance suits the other
    // gun better, swap to it — but never mid-combo (that swap already handled
    // in botFire), and respect the raise cooldown so it is a real decision.
    if (tgt && (b.loadout || []).length > 1 && state.time >= (b.swapCd || 0) &&
        state.time >= (b.swapUntil || 0) && state.time >= (b.comboUntil || 0)) {
      const dist = b.pos.distanceTo(tgt.pos);
      const want = botBestSlot(b, dist);
      if (want >= 0 && want !== (b.activeSlot || 0)) botSwapTo(b, want, false);
    } else if (!tgt && (b.loadout || []).length > 1 && (b.activeSlot || 0) !== 0 &&
               state.time >= (b.swapCd || 0)) {
      botSwapTo(b, 0, false);   // out of contact: the primary comes back out
    }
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

    // Strafe in place — the baseline weave, shared by every role that is not
    // repositioning this frame.
    const weave = (sp) => {
      b.strafeT -= dt;
      if (b.strafeT <= 0) { b.strafeT = 0.9 + Math.random() * 1.8; b.strafe = Math.random() < 0.5 ? 1 : -1; }
      moveX = (-dz / d) * b.strafe;
      moveZ = (dx / d) * b.strafe;
      speed = sp;
    };
    // Off-bearings a bot runs to when it gives ground or works an angle. It
    // keeps the storm's safe side when the fight is near the edge.
    const retreat = (sp, side) => {
      const nx = dx / d, nz = dz / d;
      moveX = -nx * 0.82 + (-nz) * 0.57 * side;
      moveZ = -nz * 0.82 + nx * 0.57 * side;
      speed = sp;
    };
    const hurt = b.hp + b.shield + (b.overshield || 0);

    if (!roleBehaves(b)) {
      // the day-one behaviour: mates, bosses and the labs keep it
      if (d > 30) { moveX = dx / d; moveZ = dz / d; speed = 6.6; }
      else if (d < 9) { moveX = -dx / d; moveZ = -dz / d; speed = 4.6; }
      else weave(4.4);

    } else if (b.role === 'rusher') {
      /* Closes and stays closed. No back-off band at all: the whole threat is
         the pump in your face. Only breaks off when nearly dead. */
      if (hurt < 22) retreat(6.8, b.flankSign);
      else if (d > 9) { moveX = dx / d; moveZ = dz / d; speed = 7.4; }
      else weave(4.0);

    } else if (b.role === 'sniper') {
      /* Wants the horizon. Too close, or freshly shot, and it breaks off to a
         new vantage before it will fire again. */
      const pushed = d < 26 || state.time - (b.lastHit || -99) < 1.6;
      if (pushed) {
        if (state.time > (b.repositionAt || 0)) {
          b.repositionAt = state.time + 4;
          b.goal = chooseBotGoal(b);
          b.goalTime = state.time + 5;
          b.flankSign = -b.flankSign;
        }
        retreat(7.2, b.flankSign);
      } else if (d < 40) { moveX = -dx / d; moveZ = -dz / d; speed = 5.2; }
      else if (d > 78) { moveX = dx / d; moveZ = dz / d; speed = 5.6; }
      else { speed = 0; }   // set: holds the angle and shoots

    } else if (b.role === 'builder') {
      /* Turtles. Throws a wall toward the threat the moment it is pressed and
         holds behind it, peeking to fire; it never chases. */
      const recentHit = state.time - (b.lastHit || -99) < 2.2;
      if (recentHit && state.time - (b.builtAt || -99) > 6 && !mod('nobuild')) {
        buildBox(b, target.pos);
        b.builtAt = state.time;
      }
      if (d > 42) { /* out of its band: holds the ground rather than push */ speed = 0; }
      else if (d < 10) { moveX = -dx / d; moveZ = -dz / d; speed = 3.6; }
      else weave(recentHit ? 1.6 : 3.4);

    } else if (b.role === 'flanker') {
      /* Does not trade down the middle. Commits to a wide arc off the target
         bearing, then fires as it comes around the side. */
      if (state.time > (b.repositionAt || 0)) {
        b.repositionAt = state.time + 2.6;
        b.flankSign = Math.random() < 0.5 ? 1 : -1;
      }
      if (d > 46) { moveX = dx / d; moveZ = dz / d; speed = 6.8; }
      else if (d < 8) { moveX = -dx / d; moveZ = -dz / d; speed = 5.2; }
      else {
        // arc in: mostly sideways, a little forward, so it gains the angle
        const nx = dx / d, nz = dz / d;
        moveX = (-nz) * b.flankSign + nx * 0.35;
        moveZ = nx * b.flankSign + nz * 0.35;
        speed = 6.6;
      }

    } else {
      /* Scout / opportunist: the baseline weave, but with a nerve that breaks.
         Below its morale it disengages, relocates, then comes back on a new
         bearing instead of dying where it stands. */
      if (state.time < (b.disengageUntil || 0)) retreat(7.2, b.flankSign);
      else {
        if (hurt < 45 * b.morale + 20 && Math.random() < 0.05) {
          b.disengageUntil = state.time + 3.2;
          b.flankSign = -b.flankSign;
          b.goal = chooseBotGoal(b);
          b.goalTime = state.time + 6;
        }
        if (d > 30) { moveX = dx / d; moveZ = dz / d; speed = 6.6; }
        else if (d < 9) { moveX = -dx / d; moveZ = -dz / d; speed = 4.6; }
        else weave(4.6);
      }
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
  const staggerAmnt = Math.max(0, (b.flinchUntil || 0) - state.time) * 2.5;
  b.rig.group.rotation.y = b.yaw + (b.flinchYaw || 0) * staggerAmnt;
  b.rig.group.rotation.x = staggerAmnt > 0.5 ? (1.15 * (staggerAmnt || 0.5)) : 0;
  b.rig.group.rotation.z = staggerAmnt > 0 ? Math.sin(state.time * 31) * 0.14 * staggerAmnt : 0;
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

function placeWall(spec, color, isBot, syncId) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(0.24, spec.hx * 2), spec.hy * 2, Math.max(0.24, spec.hz * 2)),
    mat(color, true)
  );
  mesh.position.set(spec.x, spec.y, spec.z);
  buildGroup.add(mesh);
  const c = addBox(spec.x, spec.y, spec.z, spec.hx, spec.hy, spec.hz, mesh, { hp: 200, kind: 'build', syncId: syncId });
  c.owner = isBot ? 'bot' : 'player';
  registerPiece(c);
  return c;
}

function placeFloor(spec, color, syncId) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(4, 0.3, 4), mat(color, true));
  mesh.position.set(spec.x, spec.y, spec.z);
  buildGroup.add(mesh);
  const c = addBox(spec.x, spec.y, spec.z, spec.hx, spec.hy, spec.hz, mesh, { hp: 200, kind: 'build', syncId: syncId });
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
  let piece = null;
  if (spec.kind === 'wall') piece = placeWall(spec, 0xb98a53, false);
  else if (spec.kind === 'floor') piece = placeFloor(spec, 0xb98a53);
  else placeRamp(spec);
  // every wall put down here goes up on the other screen too, or the friend
  // watches your body walk through a wall that is only there on your side
  if (piece && net.connected) netSend({ t: 'wall', spec: spec, syncId: piece.syncId });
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
  storm.pulled = false;
  storm.active = false;
  if (storm.visual) storm.visual.visible = false;
  if (storm.ring) storm.ring.visible = false;
}

function nextStormPhase() {
  const p = STORM_PHASES[storm.phase];
  if (!p) { storm.state = 'done'; return; }
  const nr = storm.radius * p.radius;
  // A truly random circle: uniform over the whole area of the old one, not the
  // line to its middle, and clipped by nothing. The next eye can sit anywhere
  // inside the ring — over open water, off a coast, far from the island's heart
  // — as long as the circle itself stays inside the one it is closing from.
  const room = Math.max(0, storm.radius - nr);
  const ang = Math.random() * TAU;
  const mv = room * Math.sqrt(Math.random());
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

  // The last fight is a duel in the ring, not a death in the weather: when one
  // opponent is left and they are out in the storm, they are pulled into the
  // circle so the final kill is a shot and not the storm.
  if (!storm.pulled && player.alive && !isGunGame()) {
    let foes = 0, lastFoe = null;
    for (let i = 0; i < bots.length; i++) {
      const b = bots[i];
      if (!b.alive || b.out || b.boss) continue;
      foes++;
      lastFoe = b;
    }
    if (foes <= 1 && lastFoe && outsideStorm(lastFoe.pos.x, lastFoe.pos.z)) {
      storm.pulled = true;
      const a = Math.random() * TAU;
      const r = Math.max(2.5, storm.radius * 0.5);
      const px = storm.center.x + Math.cos(a) * r;
      const pz = storm.center.z + Math.sin(a) * r;
      lastFoe.pos.set(px, Math.max(terrainHeight(px, pz), TERRAIN_FLOOR) + 0.12, pz);
      lastFoe.vel.set(0, 0, 0);
      lastFoe.dropping = false;
      lastFoe.goal = null;
      if (lastFoe.rig) {
        lastFoe.rig.group.visible = true;
        lastFoe.rig.group.position.copy(lastFoe.pos);
      }
      shockwaveFX(lastFoe.pos.clone(), 3.4);
      toast('THE LAST ONE IS PULLED INTO THE CIRCLE', 'sub');
      sfx('unlock');
    }
  }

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
    if (player.alive && !player.out && !player.dropping && outsideStorm(player.pos.x, player.pos.z)) {
      hurtPlayer(storm.dps, 'Storm', true);
      flashHurt(false);
    }
    for (const b of bots) {
      if (b.alive && !b.dropping && outsideStorm(b.pos.x, b.pos.z)) damageBot(b, storm.dps, 'Storm', false, null);
    }
  }
}

/* =========================================================================
   GUN GAME · THE ROLL
   Half a minute into the arms race the match rolls a die and takes one fighter
   out of it, and the whole match reads the face and the name. Time is the only
   defence: every roll is another chance to be the one, so the sooner you reach
   the top of the gun order the fewer rolls you are still sitting in. You are a
   name in the die like anyone else, so the roll can take you out mid-race.
   ========================================================================= */
const ROLL_EVERY = 30;      // seconds between rolls
const ROLL_SPIN = 2.4;      // seconds the die rattles before it settles
const ROLL_HOLD = 3;        // seconds the result stays on the card
const DIE_PIPS = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
const DIE_ICON = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"><rect x="9" y="9" width="30" height="30" rx="3"/><circle cx="17" cy="17" r="2.4" fill="currentColor"/><circle cx="24" cy="24" r="2.4" fill="currentColor"/><circle cx="31" cy="31" r="2.4" fill="currentColor"/></svg>';
const roll = { next: ROLL_EVERY, phase: 'idle', t: 0, face: 1, step: -1, shown: -1 };

/* The die face is nine cells; a face lights the pips it carries. */
function renderRollDie(face) {
  const die = document.getElementById('rollDie');
  if (!die) return;
  const pips = DIE_PIPS[clamp(face, 1, 6) - 1] || DIE_PIPS[0];
  let html = '';
  for (let i = 0; i < 9; i++) html += '<i' + (pips.indexOf(i) >= 0 ? ' class="on"' : '') + '></i>';
  die.innerHTML = html;
}

/* Everything the die can take: you and every fighter still in the match. */
function rollFighters() {
  const list = [];
  if (player.alive && !player.out) list.push({ name: 'YOU', me: true });
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (b.boss || b.out || !b.alive) continue;
    list.push({ name: b.name, bot: b });
  }
  return list;
}

function resetRoll() {
  roll.next = ROLL_EVERY;
  roll.phase = 'idle';
  roll.t = 0;
  roll.face = 1;
  roll.step = -1;
  roll.shown = -1;
  renderRollDie(1);
  const card = document.getElementById('rollCard');
  if (card) card.classList.remove('on');
  const nextEl = document.getElementById('rollNext');
  if (nextEl) nextEl.classList.add('hide');
}

function beginRoll() {
  const fighters = rollFighters();
  // one name inside the die is a race that is already decided
  if (fighters.length < 2) { roll.next = ROLL_EVERY; return; }
  roll.phase = 'spin';
  roll.t = 0;
  roll.step = -1;
  roll.shown = -1;
  const card = document.getElementById('rollCard');
  if (card) card.classList.add('on');
  const kick = document.getElementById('rollKicker');
  if (kick) kick.textContent = 'THE ROLL · ' + fighters.length + ' NAMES IN';
  const name = document.getElementById('rollName');
  if (name) name.textContent = 'ROLLING';
  const sub = document.getElementById('rollSub');
  // your name is in the die with everyone else's, and it says so
  if (sub) sub.textContent = 'ONE OF ' + fighters.length + ' LEAVES · YOURS IS IN THE DIE';
  sfx('unlock');
}

function resolveRoll() {
  const fighters = rollFighters();
  roll.face = randInt(1, 6);
  roll.t = 0;
  roll.shown = -1;
  renderRollDie(roll.face);
  if (!fighters.length) { roll.phase = 'idle'; roll.next = ROLL_EVERY; return; }
  roll.phase = 'show';
  const chosen = fighters[randInt(0, fighters.length - 1)];
  const card = document.getElementById('rollCard');
  if (card) card.classList.add('on');
  const name = document.getElementById('rollName');
  if (name) name.textContent = chosen.me ? 'YOU ARE OUT' : chosen.name + ' IS OUT';
  const sub = document.getElementById('rollSub');
  if (sub) sub.textContent = 'ROLLED A ' + roll.face + ' · OUT OF THE MATCH';
  addFeed('THE ROLL', chosen.me ? 'you' : chosen.name);
  showEventBanner('THE ROLL · ' + roll.face, chosen.me
    ? 'YOU ARE TAKEN OUT OF THE MATCH'
    : chosen.name + ' IS TAKEN OUT OF THE MATCH', DIE_ICON);
  sfx('storm');

  if (chosen.me) {
    // taken out by the die, not by a gun: the card first, then the end
    player.out = true;
    setTimeout(() => { if (!state.ended) endMatch(false, 'The Roll'); }, 1400);
    return;
  }
  const b = chosen.bot;
  b.alive = false;
  b.out = true;
  b.respawnAt = 0;
  b.knocked = false;
  b.channel = null;
  impactFX(new THREE.Vector3(b.pos.x, b.pos.y + 1.1, b.pos.z));
  shockwaveFX(b.pos.clone(), 3.2);
  sfxBodyfall(b.pos);  if (b.rig) b.rig.group.visible = false;
  const left = rollFighters();
  // the die has emptied the field: the arms race is yours
  if (left.length <= 1 && left[0] && left[0].me) {
    toast('EVERY OTHER NAME IS OUT', 'sub');
    setTimeout(() => { if (!state.ended) endMatch(true); }, 900);
  }
}

function updateGunRoll(dt) {
  const nextEl = document.getElementById('rollNext');
  const card = document.getElementById('rollCard');
  // the roll stops with the match, and with you: picked by the die, the card
  // that took you out is the last one drawn
  if (!isGunGame() || state.ended || player.out) {
    if (nextEl) nextEl.classList.add('hide');
    if (card) card.classList.remove('on');
    roll.phase = 'idle';
    roll.next = ROLL_EVERY;
    roll.shown = -1;
    return;
  }
  // the clock only runs once the drop is over and the race has started
  if (state.phase !== 'play') {
    if (nextEl) nextEl.classList.add('hide');
    return;
  }
  if (roll.phase === 'idle') {
    if (nextEl) nextEl.classList.remove('hide');
    roll.next = Math.max(0, roll.next - dt);
    const secs = Math.ceil(roll.next);
    if (secs !== roll.shown) {
      roll.shown = secs;
      if (nextEl) nextEl.innerHTML = 'ROLL IN <b>' + fmtTime(secs) + '</b> · <b>' + rollFighters().length + '</b> IN';
    }
    if (roll.next <= 0) beginRoll();
    return;
  }
  roll.t += dt;
  if (roll.phase === 'spin') {
    // the die rattles: a new face every tenth of a second and no tell in it
    const step = Math.floor(roll.t / 0.1);
    if (step !== roll.step) { roll.step = step; renderRollDie(randInt(1, 6)); }
    if (roll.t >= ROLL_SPIN) resolveRoll();
    return;
  }
  if (roll.t >= ROLL_HOLD) {
    if (card) card.classList.remove('on');
    roll.phase = 'idle';
    roll.next = ROLL_EVERY;
    roll.shown = -1;
    renderRollDie(1);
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
  // the death or win card is the only thing on screen while it is up
  if (state.deathCine) { el.classList.remove('on'); return; }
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

/* A body falling is only heard where it fell: a boss dying on the far side of
   the island, or a pair being wiped out of sight, stays silent. Every other
   panned sound keeps its own reach. */
function sfxBodyfall(pos) {
  if (!actx) return;
  const d = player.pos.distanceTo(pos);
  if (d > 26) return;
  if (actx.currentTime - lastPanned < 0.045) return;
  lastPanned = actx.currentTime;
  playSound('bodyfall', 0.5 * (1 - d / 26));
}

const lastSoundAt = {};

/* Every sound in the game is synthesised, by playSound() below: one recipe per
   body for the guns, and a case for every other kind. No WAV is fetched and no
   recording is played — the pack's files are the launcher's UI clicks, not the
   game's sound. */

function playSound(kind, vol) {
  if (!actx || !noiseBuf) return;
  // a mythic or an exotic gun fires the shot of the gun it is made from
  kind = kind.replace(/^(mythic_|exotic_)/, '');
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
    case 'dash': noiseLayer({ type: 'highpass', f1: 2400, q: 1.2, dur: 0.18, gain: 0.24 }); thump({ f1: 180, f2: 40, dur: 0.16, gain: 0.2 }); break;
    case 'slide': noiseLayer({ type: 'bandpass', f1: 600, f2: 200, q: 1.2, dur: 0.22, gain: 0.22 }); break;
    case 'mantle': noiseLayer({ type: 'bandpass', f1: 800, f2: 2000, q: 1.5, dur: 0.14, gain: 0.20 }); thump({ f1: 400, f2: 750, dur: 0.12, gain: 0.15 }); break;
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
function spawnTravelBullet(from, to, speed, onLand, color, resolve, homing) {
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
  bullets.push({
    mesh: bolt, dir, half: 1.6, from: from.clone(), to: to.clone(), t: 0,
    travel: Math.max(0.02, dist / Math.max(1, speed)), onLand: settle,
    speed: speed, homing: homing || null, travelled: 0,
  });
}

/* A landing burst for the infinite run: light, dust and a ring, no damage. */
function groundBurst(pos, scale) {
  const p = pos.clone();
  p.y = Math.max(terrainHeight(p.x, p.z), TERRAIN_FLOOR) + 0.18;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.6, 1.2, 40),
    new THREE.MeshBasicMaterial({ color: 0xbff6ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.copy(p);
  fxGroup.add(ring);
  fx.push({ mesh: ring, life: 0.7, max: 0.7, grow: 14 * (scale || 1), flat: true });
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.6 * (scale || 1), 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xeafcff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  core.position.copy(p).setY(p.y + 0.35);
  fxGroup.add(core);
  fx.push({ mesh: core, life: 0.3, max: 0.3, grow: 3.2 });
  for (let i = 0; i < 14; i++) {
    const dust = new THREE.Mesh(
      new THREE.SphereGeometry(0.18 + Math.random() * 0.22, 6, 4),
      new THREE.MeshBasicMaterial({ color: 0xdcefff, transparent: true, opacity: 0.65, depthWrite: false })
    );
    const a = Math.random() * TAU;
    const rr = 1.2 + Math.random() * 5.2 * (scale || 1);
    dust.position.set(p.x + Math.cos(a) * rr, p.y + 0.2 + Math.random() * 1.2, p.z + Math.sin(a) * rr);
    dust.scale.setScalar(Math.max(0.9, 2.6 * (scale || 1)));
    fxGroup.add(dust);
    fx.push({ mesh: dust, life: 0.55 + Math.random() * 0.4, max: 0.95, rise: 1.4 });
  }
  shake(0.18 * (scale || 1));
  sfx('crash');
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
    if (b.homing) {
      /* A locked round steers: it flies itself along its own heading and bends
         toward the target each frame, so a dodge has to be a real one. */
      const ref = b.homing.ref;
      const target = (ref && ref.alive && !ref.out && !ref.dropping) ? ref.pos : null;
      let close = false;
      if (target) {
        const want = new THREE.Vector3(target.x, target.y + 1.0, target.z);
        const to = want.clone().sub(b.mesh.position);
        const dist = to.length();
        if (dist > 0.001) {
          const turn = 1 - Math.exp(-2.8 * dt);
          b.dir.lerp(to.normalize(), turn).normalize();
        }
        close = dist < 1.6;
      }
      const step = (b.homing.speed || b.speed || 78) * dt;
      b.mesh.position.addScaledVector(b.dir, step);
      b.travelled += step;
      b.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.dir);
      if (close || b.travelled >= (b.homing.range || 220) || b.t > 8) {
        if (b.mesh.parent) b.mesh.parent.remove(b.mesh);
        if (b.mesh.geometry) b.mesh.geometry.dispose();
        if (b.mesh.material) b.mesh.material.dispose();
        bullets.splice(i, 1);
        if (b.onLand) b.onLand(null);
      }
      continue;
    }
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
      if (f.rise) f.mesh.position.y += f.rise * dt;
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
  if (!settingOn('dmg')) return;    // the combat readout can be turned off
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
    el.appendChild(document.createTextNode('0'));   // the amount, updated in place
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
  // the opponent's archetype rides under the number, so a hit teaches you what
  // you are fighting; it is a child node, never clobbered by the amount text
  if (!a.tag && opts.ref && opts.ref.role && roleBehaves(opts.ref)) {
    const tag = document.createElement('span');
    tag.className = 'dmgRole';
    tag.textContent = roleName(opts.ref);
    a.el.appendChild(tag);
    a.tag = tag;
  }
  a.el.className = 'dmg' + (a.shield ? ' shield' : '') + (a.head && !a.shield ? ' head' : '');
  a.el.firstChild.nodeValue = Math.round(a.amount);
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
function damageDirection(src, shielded, role) {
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
  el.innerHTML = '<svg viewBox="0 0 300 300"><path d="M 90 46.1 A 120 120 0 0 1 210 46.1"/></svg>' +
    (role ? '<span class="dmgDirRole">' + role + '</span>' : '');
  dmgDirsEl.appendChild(el);
  while (dmgDirsEl.childElementCount > 4) dmgDirsEl.firstElementChild.remove();
  setTimeout(() => { if (el.parentNode) el.remove(); }, 1000);
}

function flashHurt(shieldOnly, alpha, ms) {
  if (!hurtVigEl) return;
  hurtVigEl.classList.toggle('shield', !!shieldOnly);
  hurtVigEl.classList.add('on');
  // the wash is as strong as the hit was, and as low as the health is
  hurtVigEl.style.opacity = String(clamp(alpha === undefined ? 1 : alpha, 0, 1));
  clearTimeout(hurtVigT);
  hurtVigT = setTimeout(() => {
    hurtVigEl.classList.remove('on');
    hurtVigEl.style.opacity = '';
  }, ms || 130);
}

function hurtFeedback(shieldPart, healthPart, fromPos, attackerRole) {
  const tookHealth = healthPart > 0.5;
  const tookShield = shieldPart > 0.5;

  if (state.time - lastHurtSfx > 0.045) {
    lastHurtSfx = state.time;
    if (tookShield) sfx('shieldHit');
    else if (tookHealth) sfx('hurt');
    else sfx('hit');
  }

  /* Red wash and shake scale with both numbers: how much of the bar this shot
     took, and how little health is left after it. Low health dominates — a hit
     at 20 hp goes almost fully red — while even a graze at full health stays
     clearly visible. */
  const max = Math.max(1, player.maxHp || 100);
  const dmgFrac = clamp((shieldPart + healthPart) / max, 0, 1);
  const low = clamp(1 - player.hp / max, 0, 1);
  const severity = clamp(dmgFrac * 0.75 + low * 0.9, 0, 1.25);
  // every hit turns the screen red, shield or health: the wash is the hurt
  flashHurt(false, clamp(0.45 + severity * 0.65, 0.45, 1), 200 + severity * 450);
  shake(clamp(0.03 + dmgFrac * 0.38 + low * 0.28, 0.03, 0.7));
  if (fromPos) damageDirection(fromPos, !tookHealth && tookShield, attackerRole);
}

const feedEl = document.getElementById('feed');

/* The feed says how it happened, not just that it did: every gun has a line of
   its own, and the storm, a fall, a dropped connection and The Roll read as
   themselves instead of as a shot.

   Both names in a row are a player, so both are bold: the killer is written
   around the line, and %V stands in for the victim inside it. */
const FEED_SPECIAL = {
  storm: 'swallowed %V',
  'the storm': 'swallowed %V',
  'the fall': 'dropped %V',
  disconnected: 'cut %V from the match',
  'the roll': 'rolled %V out',
};

/* Who was holding what: your own slot, or the gun the bot carries. A killer
   whose gun is not known here simply reads as a plain elimination. */
function feedWeaponType(killerName) {
  const name = String(killerName || '');
  if (/^you$/i.test(name)) {
    const w = player.inv && player.inv[player.slot];
    return w && w.type && WEAPONS[w.type] ? w.type : '';
  }
  const b = bots.find((o) => o.name === name);
  return b && b.weapon && b.weapon.type ? b.weapon.type : '';
}

/* The line itself, with %V left where the victim's name goes. */
function feedPhrase(type, victim) {
  const w = type ? WEAPONS[type] : null;
  if (!w) return 'eliminated %V';
  const you = /^you$/i.test(String(victim));
  // the victim is your own body: "blew your head off", never "You's"
  if (w.onHit === 'explode') return 'blew %V up';
  if ((w.pellets || 1) > 1) return 'blew ' + (you ? 'your' : "%V's") + ' head off';
  if (w.sfx === 'rail') return 'vaporised %V';
  if (w.sfx === 'smg') return 'gunned down %V';
  if (w.sfx === 'lmg') return 'mowed down %V';
  if (w.sfx === 'ar') return 'lasered %V';
  if (w.sfx === 'sniper' || w.sfx === 'hunting' || w.sfx === 'lever') {
    return (w.scope === 'sniper' ? 'sniped ' : 'picked off ') + '%V';
  }
  if (w.sfx === 'pistol') return 'glocked down %V';
  return 'eliminated %V';
}

function addFeed(killer, victim, mine, weaponType) {
  const row = document.createElement('div');
  row.className = 'feedRow' + (mine ? ' you' : '');
  const name = String(killer || 'Storm');
  const victimName = String(victim);
  const phrase = FEED_SPECIAL[name.toLowerCase()] ||
    feedPhrase(weaponType || feedWeaponType(name), victimName);
  // every name in the feed is a player: both ends of the line are bold
  row.innerHTML = '<b>' + name + '</b> ' +
    phrase.replace('%V', '<b>' + victimName + '</b>');
  feedEl.appendChild(row);
  while (feedEl.childElementCount > 5) feedEl.firstElementChild.remove();
  setTimeout(() => { if (row.parentNode) row.remove(); }, 7000);
}

const toastsEl = document.getElementById('toasts');
function toast(text, cls) {
  // nothing but the card belongs on screen while the death or win card is up
  if (state.deathCine) return;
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
  if (state.deathCine) return;   // the card is the only thing on screen then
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
const GLIDE_FALL = 14;      // the descent an open glider holds, in m/s

/* The canopy that opens over the player: a bowed plane, visible only while the
   glider is out. It is never opened for you — SPACE does that. */
let gliderCanopy = null;
function gliderCanopyMesh() {
  if (gliderCanopy) return gliderCanopy;
  const geo = new THREE.PlaneGeometry(3.8, 1.7, 8, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, -Math.abs(x) * 0.16);
    pos.setY(i, y - Math.abs(x) * 0.06);
  }
  geo.computeVertexNormals();
  gliderCanopy = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({ color: 0xc2ff3d, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
  );
  gliderCanopy.visible = false;
  dynGroup.add(gliderCanopy);
  return gliderCanopy;
}
function drawGliderCanopy(p) {
  const m = gliderCanopyMesh();
  m.visible = !!player.glider;
  if (!m.visible) return;
  m.position.set(p.x, p.y + 2.9, p.z);
  m.rotation.set(-0.18, player.yaw, 0, 'YXZ');
}
function hideGliderCanopy() {
  if (gliderCanopy) gliderCanopy.visible = false;
}

function updateDrop(dt) {
  const p = player.pos;
  const fx2 = Math.sin(player.yaw), fz2 = Math.cos(player.yaw);
  const rx = -Math.cos(player.yaw), rz = Math.sin(player.yaw);
  let mx = fx2 * input.fwd + rx * input.right;
  let mz = fz2 * input.fwd + rz * input.right;
  const len = Math.hypot(mx, mz);
  if (len > 1) { mx /= len; mz /= len; }

  // The glider is never pulled for you: SPACE opens it, SPACE again cuts it,
  // and a body that reaches the ground without one pays for it in health.
  if (input.jump) {
    input.jump = false;
    player.glider = !player.glider;
    if (player.glider) {
      player.vel.y = Math.max(player.vel.y, -GLIDE_FALL);
      toast('GLIDER OUT', 'sub');
      sfx('switch');
    } else {
      toast('GLIDER CUT', 'sub');
      sfx('reload');
    }
  }
  const glide = !!player.glider;
  const hSpeed = glide ? 17 : 32;
  const k = 1 - Math.exp(-2.6 * dt);
  player.vel.x = lerp(player.vel.x, mx * hSpeed, k);
  player.vel.z = lerp(player.vel.z, mz * hSpeed, k);
  player.vel.y = glide
    ? Math.max(-GLIDE_FALL, player.vel.y - 26 * dt)
    : Math.max(-58, player.vel.y - 42 * (gravityNow() / GRAVITY) * dt);

  p.x += player.vel.x * dt;
  p.z += player.vel.z * dt;
  p.y += player.vel.y * dt;

  const r = Math.hypot(p.x, p.z);
  if (r > 305) { p.x *= 305 / r; p.z *= 305 / r; }

  drawGliderCanopy(p);

  /* The canopy opens by itself a few metres over the ground or the water. A
     drop that ended the match before it began was a body arriving at 58 m/s with
     no glider out — SPACE still cuts it, or opens it early. */
  if (!player.glider && player.vel.y < -6) {
    const surface = Math.min(waterSurfaceAt(p.x, p.z), groundHeightAt(p.x, p.z, p.y, 2.5));
    if (p.y - surface < 18) {
      player.glider = true;
      player.vel.y = Math.max(player.vel.y, -GLIDE_FALL);
      toast('GLIDER OUT · AUTO', 'sub');
      sfx('switch');
    }
  }

  // water breaks the fall: you splash and swim, you do not stand on the floor —
  // but it is hard water: arrive without a glider and it hurts just the same
  if (p.y <= waterSurfaceAt(p.x, p.z) - 0.45 && waterDepthAt(p.x, p.z) > 1.2) {
    const impact = Math.max(0, -player.vel.y);
    p.y = waterSurfaceAt(p.x, p.z) - 0.35;
    player.vel.set(0, 0, 0);
    player.dropping = false;
    player.glider = false;
    hideGliderCanopy();
    player.onGround = false;
    player.swimming = true;
    if (impact > GLIDE_FALL + 4 && state.time >= (player.noFallUntil || 0)) {
      const fall = Math.min(40, (impact - (GLIDE_FALL + 4)) * 2.4);
      shake(clamp(impact / 110, 0.12, 0.45));
      toast('NO GLIDER · HARD SPLASH', 'sub');
      sfx('crash');
      hurtPlayer(fall, 'The Fall', false, p.clone());
      return;
    }
    toast('SPLASH', 'sub');
    sfx('land');
    return;
  }

  const g = groundHeightAt(p.x, p.z, p.y, Math.max(STEP_UP, -player.vel.y * dt + 0.05));
  if (p.y <= g) {
    // The impact is read before the velocity is cleared: an open glider touches
    // down at 14, a body with no glider arrives at up to 58.
    const impact = Math.max(0, -player.vel.y);
    p.y = g;
    player.vel.set(0, 0, 0);
    player.dropping = false;
    player.glider = false;
    hideGliderCanopy();
    player.onGround = true;
    if (impact > GLIDE_FALL + 4 && state.time >= (player.noFallUntil || 0)) {
      // a drop landing costs health, never the match: the first one is capped
      const fall = Math.min(100, (impact - (GLIDE_FALL + 4)) * 2.4);
      camRig.landDip = clamp(impact * 0.05, 0, 0.8);
      shake(clamp(impact / 110, 0.12, 0.45));
      impactFX(new THREE.Vector3(p.x, p.y + 0.2, p.z));
      toast('NO GLIDER · HARD LANDING', 'sub');
      sfx('crash');
      hurtPlayer(fall, 'The Fall', false, p.clone());
      if (!player.alive) return;
    } else {
      toast('LANDED', 'sub');
      sfx('land');
    }
    // one long gun waiting near the landing spot, once per match
    if (!state.landGunSeeded && !isGunGame()) {
      state.landGunSeeded = true;
      seedLongGunNear(p);
      if (!isOG()) seedLandingFitting(p);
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

/* ===================== SLICE 2 · MOVEMENT TECH =====================
   Dash (L-ALT): a sharp burst in the direction you are already moving — or
   forward if you are standing still — with a short cooldown and a clear HUD
   chip. Works on the ground and in the air, so you can dash out of a fight or
   across a gap. Slide (L-CTRL, sprinting): you drop low and keep your momentum,
   trading steering for speed. Mantle (L-CTRL / JUMP at a low wall): you climb a
   chest-high wall, crate or build piece instead of being stopped by it. Opt-in
   for modes only where building is allowed — Zero Build still gets dash and
   slide (movement is the whole point there); the movement itself is never
   gated by a mod. Reset on respawn with everything else. */
const DASH_CD = 3.2;
const DASH_POWER = 17;
const DASH_UP = 1.2;
const SLIDE_SPEED = 11;
const MANTLE_MAX_HEIGHT = 2.0;

player.stamina = 100;
player.dashCd = 0;
player.dashingUntil = 0;
player.slidingUntil = 0;
player.mantlingUntil = 0;

function tryDash() {
  if (!player.alive || player.knocked || player.dropping || player.inBus || player.driving) return;
  if (player.swimming) return;
  if (state.time < player.dashCd) return;
  if (player.channel) return;   // never break a channel open
  let dx = input.fwd * Math.sin(player.yaw) + input.right * -Math.cos(player.yaw);
  let dz = input.fwd * Math.cos(player.yaw) + input.right * Math.sin(player.yaw);
  const len = Math.hypot(dx, dz);
  if (len < 0.01) { dx = Math.sin(player.yaw); dz = Math.cos(player.yaw); }
  else { dx /= len; dz /= len; }
  player.vel.x = dx * DASH_POWER;
  player.vel.z = dz * DASH_POWER;
  player.vel.y = player.onGround ? DASH_UP : Math.max(player.vel.y, 0) + DASH_UP * 0.6;
  player.dashCd = state.time + DASH_CD;
  player.dashingUntil = state.time + 0.22;
  player.onGround = false;
  input.dashJust = false;
  shake(0.10);
  sfx('dash');
  toast('DASH', 'sub');
}

function trySlide() {
  if (!player.alive || player.knocked || player.onGround === false || player.swimming) return;
  if (player.slidingUntil > state.time) return;
  const sp = Math.hypot(player.vel.x, player.vel.z);
  if (sp < 4) return;   // not moving: slide is a momentum move, not a crouch toggle
  player.slidingUntil = state.time + 0.85;
  const boost = Math.min(sp * 1.25, SLIDE_SPEED) / Math.max(sp, 0.01);
  player.vel.x *= boost;
  player.vel.z *= boost;
  sfx('slide');
}

function tryMantle() {
  if (!player.alive || player.knocked || player.dropping || player.inBus || player.swimming) return;
  if (state.time < (player.mantlingUntil || 0)) return;
  const ox = player.pos.x, oz = player.pos.z;
  const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
  // a wall within a short step in front that tops out chest-high or less
  const probeX = ox + fx * 1.1, probeZ = oz + fz * 1.1;
  const list = typeof queryNear === 'function' ? queryNear(probeX, probeZ, 2.6) : [];
  let top = -Infinity;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (!c.stand || c.dead) continue;
    if (probeX < c.x0 - 0.15 || probeX > c.x1 + 0.15 || probeZ < c.z0 - 0.15 || probeZ > c.z1 + 0.15) continue;
    const h = c.y1 - player.pos.y;
    if (h < 0.15 || h > MANTLE_MAX_HEIGHT) continue;
    top = Math.max(top, c.y1);
  }
  if (top === -Infinity) return;
  player.mantlingUntil = state.time + 0.45;
  player.pos.x = probeX;
  player.pos.z = probeZ;
  player.vel.y = 9.5;
  player.pos.y = Math.max(player.pos.y, top) + 0.1;
  player.onGround = false;
  input.jump = false;
  sfx('mantle');
  toast('MANTLED', 'sub');
}


function updatePlayer(dt) {
  if (spaceWorld.active) return;
  if (!player.alive) return;
  // the room holds the body still until it is awake and the fight has begun
  if (gulag.active && gulag.phase !== 'fight') return;

  if (input.lookDX || input.lookDY) {
    player.yaw -= input.lookDX * LOOK_SENS * lookScale();
    player.pitch = clamp(player.pitch - input.lookDY * LOOK_SENS * lookScale(), -1.15, 0.95);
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
    // a deep chest is opened where it lies: stepping away further than its
    // own reach loses it
    const range = c.type === 'deep' ? 1.7 : 4.5;
    const away = c.van ? Math.hypot(player.pos.x - c.van.x, player.pos.z - c.van.z) : 0;
    if (input.fwd || input.right || input.jump || away > range) {
      player.channel = null;
      toast(c.type === 'deep' ? 'DEEP CHEST LOST' : 'REBOOT CANCELLED', 'sub');
    } else if (state.time >= c.end) {
      finishChannel();
    }
  }

  player.pocketCd = Math.max(0, (player.pocketCd || 0) - dt);

  // Emitter heat is per weapon: only the held gun cools, every other one keeps
  // the charge it was put away with. A cells bank that overheated stays locked
  // until its own vent ends, and the minigun's spin winds down when it is holstered.
  const heldIt = currentItem();
  const heldW = (heldIt && heldIt.kind === 'weapon') ? gunStats(heldIt) : null;
  if (!heldW || weaponUsesAmmo(heldIt)) {
    player.heat = 0;
    if (heldW && heldW.overheat) {
      const lockEnd = player.ventEnd || 0;
      if (state.time >= lockEnd) {
        player.overheated = false;
        heldIt.overheated = false;
      }
      // the cone closes again a beat after the trigger comes off
      if (state.time - (player.lastShotAt || -99) > 0.55) heldIt.rampShots = 0;
    } else {
      player.overheated = false;
    }
    if (heldW && heldW.spin && state.time - (player.lastShotAt || -99) > 0.7) {
      heldIt.spin = Math.max(0, (heldIt.spin || 0) - dt * 0.9);
    }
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
  player.swimming = player.pos.y < waterSurfaceAt(player.pos.x, player.pos.z) + 0.15 && waterDepthAt(player.pos.x, player.pos.z) > 1.15;
  if (player.swimming) speed = 5.2 * (hasSet('tide') ? 1.3 : 1);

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
    const slidingNow = player.slidingUntil > state.time;
    const dashingNow = player.dashingUntil > state.time;
    // Slice 2: a slide or a burst lets the momentum ride with much less damping
    // than the walk/run blend, so the move actually goes somewhere instead of
    // being smoothed straight back to walking speed on the same frame.
    const effK = slidingNow ? k * 0.08 : dashingNow ? k * 0.18 : k;
    player.vel.x += (mx * speed - player.vel.x) * effK;
    player.vel.z += (mz * speed - player.vel.z) * effK;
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
    // long one is most of a health bar. A shockwave or the grappler carries the
    // drop for a few seconds; an impulse does not.
    if (!player.onGround && player.vel.y < -14 && !player.gulagDrop &&
        state.time >= (player.noFallUntil || 0)) {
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

  // Slice 2 movement: while a slide is live the ground carries you with far
  // less friction, so a sprint slide keeps its speed instead of being damped
  // out; a dash or a wall stops it. The slide's low height also lets you get
  // under things you would otherwise hit standing.
  if (player.slidingUntil > state.time) {
    if (!input.slideHeld || !player.onGround || player.swimming) {
      player.slidingUntil = 0;
    } else {
      const fr = Math.exp(-0.9 * dt);   // low friction: keeps the burst
      player.vel.x *= fr;
      player.vel.z *= fr;
      if (Math.hypot(player.vel.x, player.vel.z) < 2) player.slidingUntil = 0;
    }
  }
  if (player.dashingUntil <= state.time) player.coyote = player.onGround ? 0.12 : player.coyote;

  // deep water floats you at the surface instead of the sea floor: measured
  // against the live surface, or the tide alone would turn swimming off
  const swimDepth = waterDepthAt(player.pos.x, player.pos.z);
  player.swimming = swimDepth > 1.15 && player.pos.y < waterSurfaceAt(player.pos.x, player.pos.z) + 0.1;
  if (player.swimming) {
    const surf = waterSurfaceAt(player.pos.x, player.pos.z) - 0.35;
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
  if (c.type === 'deep') openDeepChest(c.van);
  if (c.type === 'relic') bankRelic();
}

const DEEP_CHANNEL_TIME = 4.5;

function startChannel(type, van) {
  if (player.channel) return;
  const dur = type === 'extract' ? EXTRACT_TIME
    : type === 'deep' ? DEEP_CHANNEL_TIME
    : type === 'relic' ? RELIC_BANK_TIME : REBOOT_TIME;
  player.channel = { type, van: van || null, start: state.time, end: state.time + dur };
  sfx('reload');
  toast(type === 'extract' ? 'EXTRACTING SPRITE…'
    : type === 'deep' ? 'OPENING A DEEP CHEST…'
    : type === 'relic' ? 'BANKING THE RELIC…' : 'REBOOTING MATE…', 'sub');
}

/* The sea pays more than the shore: the ordinary table, two vault guns and a
   medallion, all out of the same chest. The medallion makes it a rare chest,
   so the lid grinds open before anything lands. */
function openDeepChest(c) {
  if (!c || c.opened) return;
  const extra = [];
  for (let i = 0; i < 2; i++) extra.push(makeWeapon(lootWeaponType(), R_ASCENDANT));
  extra.push(makeBoon(pick(MEDALLIONS)));
  openChest(c, extra);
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
  if (settingOn('motion')) return;   // the calm switch takes the shake out
  camRig.shake = Math.max(camRig.shake, a);
}

function angLerp(a, b, t) {
  const d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI;
  return a + d * t;
}

/* Kill cam: the lens leaves your body and settles behind whoever got you, a
   slow push-in on the angle the shot came from. With no killer (the storm, a
   fall, drowning) it holds your last view while the world slows. */
function updateKillCam(dt) {
  const kc = state.killCam;
  if (!kc) return;
  kc.t = (kc.t || 0) + dt;
  scopeAmount = 0;
  camFov = lerp(camFov, 58, 1 - Math.exp(-4 * dt));
  if (Math.abs(camera.fov - camFov) > 0.01) {
    camera.fov = camFov;
    camera.updateProjectionMatrix();
  }
  const b = kc.bot;
  // the lens holds the last good framing if the killer goes down before the
  // card does: an empty sea behind the card is worse than the same shot
  if (b && b.alive && !b.out) {
    if (!kc.lastPos) kc.lastPos = new THREE.Vector3();
    kc.lastPos.copy(b.pos);
    kc.lastYaw = b.yaw;
  }
  const p = kc.lastPos;
  if (!p) return;
  const yaw = kc.lastYaw || 0;
  const ease = 1 - Math.pow(1 - clamp(kc.t / 1.1, 0, 1), 3);
  const back = 7.6 - ease * 2.6;                   // push in as it settles
  const want = new THREE.Vector3(
    p.x - Math.sin(yaw) * back,
    p.y + 2.8 - ease * 1.0,
    p.z - Math.cos(yaw) * back
  );
  const floorY = Math.max(terrainHeight(want.x, want.z), TERRAIN_FLOOR) + 1.5;
  if (want.y < floorY) want.y = floorY;
  // the tide climbs in this build, so the lens also stays clear of the surface:
  // a kill cam under the sea shows nothing but water
  const seaY = waterSurfaceAt(want.x, want.z) + 1.3;
  if (want.y < seaY) want.y = seaY;
  if (!camRig.ready) { camRig.pos.copy(want); camRig.ready = true; }
  else camRig.pos.lerp(want, 1 - Math.exp(-6 * dt));
  camera.position.copy(camRig.pos);
  camera.lookAt(p.x, p.y + 1.5, p.z);
}

/* The friend who is out watches the one still playing: the same shot the kill cam
   holds, kept on the body that is still in it rather than on the one that got
   them. In a team party that is the mate; in a free-for-all it is the host. */
function spectateTarget() {
  // a waiting player is still watching: the reboot clock is not a body in the match
  if (player.alive || (!player.out && !player.rebooting)) return null;
  if (state.phase !== 'play' && state.phase !== 'drop') return null;
  if (isDuos()) return mateOf();
  if (!state.partyDuo) return null;
  if (state.netGuest) {
    return net.hostAlive ? { pos: net.hostPos, yaw: net.hostYaw || 0 } : null;
  }
  const m = bots[0];
  return (m && m.remote && m.alive && !m.out) ? m : null;
}

function updateSpectateCam(dt, m) {
  scopeAmount = 0;
  camFov = lerp(camFov, 62, 1 - Math.exp(-4 * dt));
  if (Math.abs(camera.fov - camFov) > 0.01) {
    camera.fov = camFov;
    camera.updateProjectionMatrix();
  }
  const yaw = m.yaw || 0;
  const want = new THREE.Vector3(
    m.pos.x - Math.sin(yaw) * 6.4,
    m.pos.y + 3.2,
    m.pos.z - Math.cos(yaw) * 6.4
  );
  const floorY = Math.max(terrainHeight(want.x, want.z), TERRAIN_FLOOR) + 1.5;
  if (want.y < floorY) want.y = floorY;
  // the tide climbs in this build, so the lens also stays clear of the surface
  const seaY = waterSurfaceAt(want.x, want.z) + 1.3;
  if (want.y < seaY) want.y = seaY;
  if (!camRig.ready) { camRig.pos.copy(want); camRig.ready = true; }
  else camRig.pos.lerp(want, 1 - Math.exp(-5 * dt));
  camera.position.copy(camRig.pos);
  camera.lookAt(m.pos.x, m.pos.y + 1.4, m.pos.z);
}

function updateCamera(dt) {
  if (spaceWorld.active) { updateSpaceCamera(dt); return; }
  if (state.killCam) {
    // the death card gets its beat first, then the lens lets go of whoever got
    // you and follows the one still in it instead
    updateKillCam(dt);
    if (state.killCam.t < 2.2 || !spectateTarget()) return;
    state.killCam = null;
  }
  // a friend who is out watches the one still in it, in any party
  const watched = spectateTarget();
  if (watched) { updateSpectateCam(dt, watched); return; }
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
    const wd = gunStats(item);
    if (wd && wd.scopedFov) adsFov = wd.scopedFov;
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
  const scopedNow = !!(!dropping && ads && item && item.kind === 'weapon' && gunStats(item).scoped);
  scopeAmount = lerp(scopeAmount, scopedNow ? 1 : 0, 1 - Math.exp(-14 * dt));
  if (scopeLabelEl && scopedNow) {
    const wNow = gunStats(item);
    scopeLabelEl.textContent = wNow.scope === 'reddot'
      ? 'RED DOT · ' + (wNow.zoom || '2X')
      : wNow.scope === 'chevron'
        ? (wNow.zoom || '2X') + ' CHEVRON'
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
  // Slice 2 · the slide dips the camera low and a dash adds a quick FOV kick,
  // which camFov consumers (camera.fov = camFov) pick up every frame — so both
  // reads in run+ in the sneak, on a foot moving or not.
  const slideDip = player.slidingUntil > state.time ? 0.16 : 0;
  const dip = Math.max(camRig.landDip * camRig.landDip * 1.1, slideDip);
  if (player.dashingUntil > state.time) camFov = 82;
  else if (camFov === 82) camFov = 76;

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
      el.style.background = '';
    } else {
      el.classList.remove('empty');
      ic.innerHTML = itemIconHTML(it);
      const col = itemColor(it);
      ic.style.color = col;
      rar.style.background = col;
      // the in-match slot wears the item too: a gun its rarity, anything else
      // its own colour, fading to the dark plate at the bottom
      el.style.background = 'linear-gradient(180deg, ' + rgbaOf(col, 0.44) + ', ' +
        rgbaOf(col, 0.16) + ' 58%, rgba(6,11,18,.92))';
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
    const w = gunStats(it) || WEAPONS[it.type];
    if (weaponUsesAmmo(it)) {
      ammoMagEl.textContent = String(it.mag || 0);
      ammoResEl.textContent = player.reloading ? ' | RELOADING' : ' / ' + ((player.ammo[w.ammo] || 0));
    } else if (w.melee) {
      ammoMagEl.textContent = '∞';
      ammoResEl.textContent = ' | BLADE';
    } else if (w.spin) {
      ammoMagEl.textContent = '∞';
      ammoResEl.textContent = ' | ' + Math.round(lerp(w.rpm, w.spinTop || w.rpm * 2, it.spin || 0)) + ' RPM';
    } else {
      ammoMagEl.textContent = player.reloading ? '—' : '∞';
      ammoResEl.textContent = player.overheated ? ' | OVERHEATED' : ' | HEAT ' + Math.round(clamp(player.heat || 0, 0, 1) * 100) + '%';
    }
    weaponNameEl.textContent = RARITY[it.rarity].name + ' ' + WEAPONS[it.type].name;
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
  renderAttachPouch();
}

/* ---- fittings: what the held gun wears, and what is in the pouch ----------
   The strip under the hotbar: the fitted chips are lit, the carried ones are
   clickable and go on the held gun. The line under them is the gun as it
   actually fires, with every fitting folded in. */
function renderAttachPouch() {
  const el = document.getElementById('attachPouch');
  if (!el) return;
  const held = currentItem();
  const gun = (held && held.kind === 'weapon') ? held : null;
  const fitted = (gun && gun.attach) ? gun.attach : [];
  const carried = player.attach || [];
  if (!gun && !carried.length) {
    el.classList.add('hide');
    el.innerHTML = '';
    return;
  }
  el.classList.remove('hide');
  let html = '';
  for (let i = 0; i < fitted.length; i++) {
    const a = ATTACHMENTS[fitted[i]];
    if (!a) continue;
    html += '<span class="fit on" data-strip="1" title="Click to take it off" style="--c:' + a.colour + '">' + a.name.toUpperCase() + '</span>';
  }
  for (let i = 0; i < carried.length; i++) {
    const a = ATTACHMENTS[carried[i]];
    if (!a) continue;
    html += '<span class="fit" data-fit="' + carried[i] + '" title="Click to fit it to the held gun" style="--c:' + a.colour + '">' + a.name.toUpperCase() + '</span>';
  }
  // the gun as it actually fires, fitting by fitting, every time you hold one
  const w = gun ? WEAPONS[gun.type] : null;
  if (gun && w) {
    const s = gunStats(gun) || w;
    html += '<span class="fitStats">';
    if (w.melee) {
      html += 'DMG <b>' + Math.round(s.dmg * RARITY[gun.rarity].mult) + '</b> · BLADE · <b>NO FITTINGS</b>';
    } else {
      html += 'DMG <b>' + Math.round(s.dmg * RARITY[gun.rarity].mult) +
        '</b> · RPM <b>' + Math.round(s.rpm) +
        '</b> · SPREAD <b>' + (s.spread * 1000).toFixed(1) +
        '</b> · MAG <b>' + s.mag +
        '</b> · RLD <b>' + s.reload.toFixed(1) + 's</b>';
      if (w.noMods) html += ' · <b>NO FITTINGS</b>';
      else if (carried.length) html += ' · <b>V</b> OR CLICK ONE TO FIT';
    }
    html += '</span>';
  }
  el.innerHTML = html;
}

(function wireAttachPouch() {
  const el = document.getElementById('attachPouch');
  if (el) {
    el.addEventListener('click', (e) => {
      const on = e.target && e.target.closest ? e.target.closest('.fit[data-strip]') : null;
      if (on) { stripAttachments(currentItem()); return; }
      const chip = e.target && e.target.closest ? e.target.closest('.fit[data-fit]') : null;
      if (!chip) return;
      fitAttachment(chip.dataset.fit);
    });
  }
  // a key as well as a click, so a fitting is never stuck in the pouch
  window.addEventListener('keydown', (e) => {
    if (invOpen || fitPickerOpen) return;
    if (state.phase !== 'play' && state.phase !== 'drop') return;
    if (e.code !== 'KeyV' && e.key !== 'v' && e.key !== 'V') return;
    if (!player.attach || !player.attach.length) return;
    e.preventDefault();
    // more than one fitting carried: the card asks which, and the match holds
    if (player.attach.length > 1) { openFitPicker(); return; }
    fitAttachment(player.attach[0]);
  });
})();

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
    const sw = gunStats(it) || WEAPONS[it.type];
    if (ammoMagEl) ammoMagEl.textContent = player.reloading ? '—' : '∞';
    if (ammoResEl) {
      if (sw && sw.melee) ammoResEl.textContent = ' | BLADE';
      else if (sw && sw.spin) {
        ammoResEl.textContent = ' | ' + Math.round(lerp(sw.rpm, sw.spinTop || sw.rpm * 2, it.spin || 0)) + ' RPM';
      } else {
        ammoResEl.textContent = player.overheated ? ' | OVERHEATED' : ' | HEAT ' + Math.round(clamp(player.heat || 0, 0, 1) * 100) + '%';
      }
    }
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
  // a free-for-all party has nobody on your team, so there is no panel to show
  const on = state.teamMode && !partyHasNoMates() && state.phase !== 'menu';
  teamPanelEl.classList.toggle('hide', !on);
  if (!on) return;
  const mates = [];
  for (let i = 0; i < bots.length; i++) if (isTeammate(bots[i])) mates.push(bots[i]);
  // the host is the friend's teammate, and is not a bot on their screen
  const hostMate = partyHostMate();
  if (hostMate) mates.unshift(hostMate);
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
        : (m.hostMate ? 'KNOCKED' : 'KNOCKED ' + Math.max(0, Math.ceil(m.bleed)) + 's');
    } else if (down) {
      st.textContent = m.hostMate ? 'OUT' : (isDuos() ? 'OUT · REBOOT' : 'ELIMINATED');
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
  // a free-for-all party has nobody on your team, so there are no plates
  const on = state.teamMode && !partyHasNoMates() &&
    state.phase !== 'menu' && state.phase !== 'staging' && !state.ended;
  platesEl.classList.toggle('hide', !on);
  const mates = on ? bots.filter(isTeammate) : [];
  // the host is the friend's teammate, and is not a bot on their screen
  const hostMate = on ? partyHostMate() : null;
  if (hostMate) mates.unshift(hostMate);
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

const lastFoeEl = document.getElementById('lastFoe');
const lastFoeEls = [];
let lastFoeKey = '';

/* Which modes end with one foe left, and who that is. Rumble, Gun Game,
   Sandbox, the OG build and the aim test never come down to a duel. In Duos
   the count is of enemy teams, so the last pair is marked mate by mate. */
function lastFoeTargets() {
  if (!player.alive || player.inBus || state.ended) return null;
  if (state.phase !== 'play' && state.phase !== 'drop') return null;
  if (isRumble() || isSandbox() || isGunGame() || isOG() || isAimTest()) return null;
  const foes = bots.filter((b) => !b.boss && b.team !== player.team);
  if (isDuos()) {
    const teams = new Set();
    for (const b of foes) if (!b.out) teams.add(b.team);
    if (teams.size !== 1) return null;
    const team = teams.values().next().value;
    return foes.filter((b) => b.team === team && !b.out);
  }
  // Reload counts who is alive now: a foe waiting to respawn does not hold
  // the arrow on screen, and it comes back with them.
  const live = foes.filter((b) => b.alive);
  return live.length === 1 ? live : null;
}

/* The last foe is never lost: off screen the chevron clamps to the edge and
   turns to point at them; in view it hangs over them with the distance. */
function updateLastFoe() {
  if (!lastFoeEl) return;
  const foes = lastFoeTargets();
  if (!foes || !foes.length) {
    // the markers are torn down with the duel: a new match reuses the same
    // rival names, and a stale bot would leave the arrow on a body that is gone
    if (lastFoeEls.length) {
      for (let i = 0; i < lastFoeEls.length; i++) lastFoeEls[i].el.remove();
      lastFoeEls.length = 0;
    }
    lastFoeKey = '';
    if (!lastFoeEl.classList.contains('hide')) lastFoeEl.classList.add('hide');
    return;
  }
  lastFoeEl.classList.remove('hide');
  const key = foes.map((f) => f.name).join('|');
  if (key !== lastFoeKey) {
    lastFoeKey = key;
    for (let i = 0; i < lastFoeEls.length; i++) lastFoeEls[i].el.remove();
    lastFoeEls.length = 0;
    for (let i = 0; i < foes.length; i++) {
      const el = document.createElement('div');
      el.className = 'lf';
      el.innerHTML = '<i class="lfArrow"></i><span class="lfText">' +
        '<span class="lfName"></span><span class="lfDist"></span></span>';
      lastFoeEl.appendChild(el);
      lastFoeEls.push({
        m: foes[i], el, arrow: el.querySelector('.lfArrow'),
        name: el.querySelector('.lfName'), dist: el.querySelector('.lfDist'),
      });
    }
  }
  // rebind every frame: the name can outlive the bot it belonged to
  for (let i = 0; i < lastFoeEls.length; i++) {
    if (lastFoeEls[i].m !== foes[i]) lastFoeEls[i].m = foes[i];
  }

  const W = window.innerWidth, H = window.innerHeight;
  const cx = W / 2, cy = H / 2;
  // the pointer rides the edge of the screen, not a box around the crosshair:
  // that box sat on the reticle and covered what it was pointing at
  const hx = Math.max(40, cx - Math.max(56, W * 0.14));
  const hy = Math.max(40, cy - Math.max(56, H * 0.18));

  for (let i = 0; i < lastFoeEls.length; i++) {
    const t = lastFoeEls[i], m = t.m;
    if (!m) continue;
    const head = new THREE.Vector3(m.pos.x, m.pos.y + 2.12, m.pos.z);
    const v = head.clone().project(camera);
    const vs = head.clone().applyMatrix4(camera.matrixWorldInverse);
    const dist = Math.round(player.pos.distanceTo(m.pos));
    let off = false, px, py, ang = 0;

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
      ang = Math.atan2(dy, dx) * 180 / Math.PI;
    }

    t.el.style.left = px.toFixed(1) + 'px';
    t.el.style.top = py.toFixed(1) + 'px';
    t.el.className = 'lf' + (off ? ' off' : ' in') + (off && px > cx ? ' left' : '');
    // the turn belongs to the edge marker only: left on an in-view marker it
    // tilted the downward chevron at whatever angle it last pointed
    t.arrow.style.transform = off ? 'rotate(' + ang.toFixed(1) + 'deg)' : '';
    t.name.textContent = (m.knocked ? m.name + ' · DOWN' : m.name).toUpperCase();
    t.dist.textContent = Math.min(999, dist) + 'M';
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

/* Chapter 2's grid: the caldera's own place names, so a bearing reads even
   between the five towns. */
const CALDERA_SECTOR_NAMES = [
  'CALDERA RIM', 'BASALT SPINE', 'ASH FLATS', 'SLAG WORKS', 'EMBER DOCKS', 'OBSIDIAN ROW',
  'BLACK SANDS', 'SCORIA SHELF', 'MAGMA CUT', 'CINDER PEAK', 'THE VENT', 'SMOKE HOLLOW',
  'LAVA SHORE', 'IRON FLANK', 'SOOT RIDGE', 'FUMAROLE', 'TEPHRA WALK', 'THE CRUST',
  'QUARRY NINE', 'BOILER DECK', 'RED HILL', 'GLASS FIELD', 'PUMICE RUN', 'THE KILN',
  'ANVIL POINT', 'SLAG HEAP', 'BLACK RIDGE', 'THE FORGE', 'DUST BOWL', 'ASHEN GATE',
  'MOLTEN STEP', 'THE CALDERA', 'SMOULDER BAY', 'IRONCAPE', 'LAST EMBER', 'SOUTH VENT',
];

let MIXED_SECTOR_NAMES = null;

function sectorNamesForMode() {
  const t = mapTheme();
  if (t === 'og') return CLASSIC_SECTOR_NAMES;
  return CALDERA_SECTOR_NAMES;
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
  updateShopTimer();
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

  // the mode badge carries live numbers (tide, relic, blitz level, players
  // left), so it is repainted here instead of only when the match starts
  const badgeEl = document.getElementById('modeBadge');
  if (badgeEl) {
    const txt = badgeText();
    if (badgeEl.dataset.t !== txt) {
      badgeEl.dataset.t = txt;
      badgeEl.innerHTML = txt;
    }
  }

  // the breath meter shows while you are in the sea or getting it back, read
  // from the water itself so it cannot blink with player.swimming
  const breathBarEl = document.getElementById('breathBar');
  if (breathBarEl) {
    const breath = player.breath === undefined ? BREATH_MAX : player.breath;
    const frac = clamp(breath / BREATH_MAX, 0, 1);
    breathBarEl.classList.toggle('hide', !playerInSea() && frac >= 0.999);
    const bFill = document.getElementById('breathFill');
    if (bFill) bFill.style.width = (frac * 100).toFixed(1) + '%';
    const bNum = document.getElementById('breathNum');
    if (bNum) bNum.textContent = String(Math.ceil(breath));
    breathBarEl.classList.toggle('low', frac < 0.34);
  }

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
  // a hull a bot is driving: ask for a ride rather than take the wheel
  const rideNear = (!player.driving && !carNear && player.alive && !player.dropping && !player.knocked)
    ? nearestRideBoat(player.pos, 4.6) : null;
  if (state.phase === 'staging') {
    promptText = '<b>BUS IN ' + Math.max(0, Math.ceil((state.stageEnd || 0) - state.time)) + 's</b>';
  } else if (player.inBus) {
    promptText = (bus && state.time < bus.lockEnd)
      ? '<b>HOLD ON</b> · DOORS IN ' + Math.max(0, Math.ceil(bus.lockEnd - state.time)) + 's'
      : '<b>SPACE</b> JUMP';
  } else if (player.dropping) {
    const alt = Math.max(0, Math.round(player.pos.y - terrainHeight(player.pos.x, player.pos.z)));
    promptText = player.glider
      ? '<b>SPACE</b> CUT GLIDER · <b>' + alt + '</b> M'
      : '<b>SPACE</b> PULL GLIDER · <b>' + alt + '</b> M';
  } else if (player.driving) {
    // a car has no ammo counter, so the prompt line carries the speed instead
    promptText = '<b>' + Math.round(Math.abs(player.driving.speed) * 1.94) + '</b> KN · <b>E</b> TO GET OUT';
  } else if (carNear) {
    interactTarget = { type: 'vehicle', obj: carNear };
    promptText = '<b>E</b> BOARD';
  } else if (rideNear) {
    interactTarget = { type: 'ride', obj: rideNear };
    promptText = '<b>E</b> RIDE ALONG · HANDS FREE';
  } else if (player.alive && !player.dropping && !player.knocked) {
    // execute-or-revive: the knocked enemy closest to you, if any, offers a finish
    const downedEnemy = nearestKnockedEnemy(3.6);
    const relicSite = (player.relic && state.mode === 'relic') ? nearestExtractSite(player.pos, EXTRACT_RANGE) : null;
    const site = relicSite ? null : ((player.spriteId && !player.spriteExtracted) ? nearestExtractSite(player.pos, EXTRACT_RANGE) : null);
    const van = (relicSite || site) ? null : (mateNeedsReboot() ? nearestVan(player.pos, 3.6) : null);
    if (downedEnemy) {
      interactTarget = { type: 'finish', obj: downedEnemy };
      promptText = '<b>E</b> FINISH ' + String(downedEnemy.name || '').toUpperCase() + ' · <span style="opacity:.7">DENY THE REVIVE</span>';
    } else if (relicSite) {
      interactTarget = { type: 'relicbank', obj: relicSite };
      const pctR = (player.channel && player.channel.type === 'relic')
        ? Math.round(clamp((player.channel.end - state.time) / RELIC_BANK_TIME, 0, 1) * 100) + '%'
        : '';
      promptText = pctR ? '<b>BANKING THE RELIC…</b> ' + pctR : '<b>E</b> BANK THE RELIC';
    } else if (site) {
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
      const shore = chest ? null : nearestLeveeSpot();
      if (chest) {
        interactTarget = { type: chest.deep ? 'deep' : 'chest', obj: chest };
        if (chest.deep) {
          const pct = (player.channel && player.channel.type === 'deep')
            ? Math.round(clamp((player.channel.end - state.time) / DEEP_CHANNEL_TIME, 0, 1) * 100) + '%'
            : '';
          promptText = pct ? '<b>OPENING DEEP CHEST…</b> ' + pct : '<b>HOLD E</b> DEEP CHEST';
        } else {
          promptText = quarterFlooded(chest)
            ? 'UNDER THE TIDE · WAIT FOR IT TO DROP'
            : '<b>E</b> OPEN CHEST';
        }
      } else if (shore) {
        interactTarget = { type: 'levee', obj: shore };
        promptText = player.wood >= LEVEE_COST
          ? '<b>E</b> RAISE LEVEE · <b>' + LEVEE_COST + '</b> WOOD'
          : 'NEED <b>' + LEVEE_COST + '</b> WOOD FOR A LEVEE';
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
/* How much closer the map reads on the ground than the whole island: the arrow
   sits in the middle of it and the island turns under it, so the picture is of
   the ground around you — the whole island only on the bus and in the lobby. */
const MAP_ZOOM = 3;
const mapView = { cx: 0, cz: 0, world: MAP_WORLD };

/* Tap the map to pull back to the whole island and back in again: your own
   ground while you fight, the island when you are picking a drop. */
mapCanvas.addEventListener('click', () => {
  profile.mapWide = !profile.mapWide;
  saveProfile();
  sfx('switch');
  toast(profile.mapWide ? 'MAP · THE WHOLE ISLAND' : 'MAP · THE GROUND AROUND YOU', 'sub');
});

function w2m(x, z) {
  const span = mapView.world || MAP_WORLD;
  return [((x - mapView.cx) / span + 0.5) * MAP_SIZE,
    ((z - mapView.cz) / span + 0.5) * MAP_SIZE];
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

let fpsClock = 0;
let fpsFrames = 0;

let mapFrame = 0;
function drawMinimap() {
  mapFrame++;
  if (mapFrame % 2) return;
  const ctx = mapCtx;

  /* The arrow (or your mate's, while spectating) is what the map is built
     around: it sits in the middle and the island turns under it. On the bus and
     in the pre-game lobby the whole island is shown instead, so the drop has a
     destination and the arrow travels. */
  const mapMate = (!player.alive && player.out && isDuos()) ? mateOf() : null;
  const arrowX = mapMate ? mapMate.pos.x : player.pos.x;
  const arrowZ = mapMate ? mapMate.pos.z : player.pos.z;
  const arrowYaw = mapMate ? mapMate.yaw : player.yaw;
  const wide = !!profile.mapWide || state.phase === 'staging' || player.inBus;
  const span = wide ? MAP_WORLD : MAP_WORLD / MAP_ZOOM;
  mapView.world = span;
  mapView.cx = wide ? 0 : arrowX;
  mapView.cz = wide ? 0 : arrowZ;

  ctx.clearRect(0, 0, MAP_SIZE, MAP_SIZE);
  // the deep water out past the edge of the island, so a zoomed map is not blank
  ctx.fillStyle = '#0b2630';
  ctx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);
  if (mapBaseCanvas) {
    // crop the relief to what this view covers, and stretch it over the map
    const bw = mapBaseCanvas.width;
    const crop = (span / MAP_WORLD) * bw;
    const sx = (mapView.cx / MAP_WORLD + 0.5) * bw - crop / 2;
    const sy = (mapView.cz / MAP_WORLD + 0.5) * bw - crop / 2;
    ctx.drawImage(mapBaseCanvas, sx, sy, crop, crop, 0, 0, MAP_SIZE, MAP_SIZE);
  }

  // a grid, so a closer map reads distance instead of a blur
  ctx.save();
  ctx.strokeStyle = 'rgba(150,235,255,.10)';
  ctx.lineWidth = 1;
  const gStep = 40;
  const gx0 = Math.floor((mapView.cx - span / 2) / gStep) * gStep;
  for (let gx = gx0; gx <= mapView.cx + span / 2; gx += gStep) {
    const mx = w2m(gx, 0)[0];
    ctx.beginPath(); ctx.moveTo(mx, 0); ctx.lineTo(mx, MAP_SIZE); ctx.stroke();
  }
  const gz0 = Math.floor((mapView.cz - span / 2) / gStep) * gStep;
  for (let gz = gz0; gz <= mapView.cz + span / 2; gz += gStep) {
    const my = w2m(0, gz)[1];
    ctx.beginPath(); ctx.moveTo(0, my); ctx.lineTo(MAP_SIZE, my); ctx.stroke();
  }
  ctx.restore();

  // the towns: a soft footprint ringed on the ground, so a drop has a target
  if (worldPOIs.length) {
    ctx.save();
    for (let i = 0; i < worldPOIs.length; i++) {
      const poi = worldPOIs[i];
      const [ox, oy] = w2m(poi.x, poi.z);
      const orr = Math.max(5, (poi.r || 34) * (MAP_SIZE / span));
      if (ox < -orr || ox > MAP_SIZE + orr || oy < -orr || oy > MAP_SIZE + orr) continue;
      ctx.beginPath();
      ctx.arc(ox, oy, orr, 0, TAU);
      ctx.fillStyle = 'rgba(255,236,190,.10)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,236,190,.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  const [scx, scy] = w2m(storm.center.x, storm.center.z);
  const sr = storm.radius * (MAP_SIZE / span);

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
    const tr = storm.targetRadius * (MAP_SIZE / span);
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

  /* Relic Run: the relic is on the map for everyone, wherever it is and
     whoever is holding it — a gold stone on the ground, and the same stone on
     the carrier once it has been picked up. Off this zoomed view it is pinned
     to the rim with a ring, so the map still says which way it is. */
  if (state.mode === 'relic') {
    let rx = 0, rz = 0, have = false;
    if (player.relic) {
      rx = player.pos.x; rz = player.pos.z; have = true;
    } else {
      for (let i = 0; i < loot.length; i++) {
        const l = loot[i];
        if (l.dead || !l.item || l.item.kind !== 'relic') continue;
        rx = l.x; rz = l.z; have = true;
        break;
      }
    }
    if (have) {
      const at = w2m(rx, rz);
      const pad = 9;
      const mx = clamp(at[0], pad, MAP_SIZE - pad);
      const my = clamp(at[1], pad, MAP_SIZE - pad);
      const pinned = mx !== at[0] || my !== at[1];
      ctx.save();
      ctx.translate(mx, my);
      if (pinned) {
        ctx.beginPath();
        ctx.arc(0, 0, 8.6, 0, TAU);
        ctx.strokeStyle = 'rgba(255,212,81,.85)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0, -6.4);
      ctx.lineTo(5.4, 0);
      ctx.lineTo(0, 6.4);
      ctx.lineTo(-5.4, 0);
      ctx.closePath();
      ctx.fillStyle = '#ffd451';
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,12,3,.85)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // the heart of the stone is pale on the ground, dark in a carrier's fist
      ctx.beginPath();
      ctx.moveTo(0, -2.7);
      ctx.lineTo(2.3, 0);
      ctx.lineTo(0, 2.7);
      ctx.lineTo(-2.3, 0);
      ctx.closePath();
      ctx.fillStyle = player.relic ? '#10243a' : '#fff6c4';
      ctx.fill();
      ctx.restore();
    }
  }

  // the arrow, in the middle of its own map: white, with the nose on your yaw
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

  // the boss mark: a ring round your own arrow while the Warden's medallion is on
  if (player.marked) {
    ctx.beginPath();
    ctx.arc(px, py, 14, 0, TAU);
    ctx.strokeStyle = 'rgba(255,77,94,.92)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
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
  { id: 'dash', label: 'DASH', def: 'AltLeft' },
  { id: 'slide', label: 'SLIDE / MANTLE', def: 'ControlLeft' },
  { id: 'jump', label: 'JUMP', def: 'Space' },
  { id: 'fire', label: 'FIRE / GRAPPLE', def: 'Mouse0' },
  { id: 'aim', label: 'AIM DOWN SIGHTS', def: 'Mouse2' },
  { id: 'reload', label: 'RELOAD', def: 'KeyR' },
  { id: 'interact', label: 'INTERACT', def: 'KeyE' },
  { id: 'build', label: 'BUILD MODE', def: 'KeyQ' },
  { id: 'pocket', label: 'POCKET ITEM', def: 'KeyF' },
  { id: 'heal', label: 'QUICK HEAL', def: 'KeyH' },
  { id: 'drop', label: 'DROP ITEM', def: 'KeyG' },
  { id: 'salvage', label: 'SALVAGE A GUN', def: 'KeyX' },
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
  input.slideHeld = keyHeld('slide');
}

function interact() {
  if (state.phase === 'staging' || player.inBus) return;
  if (player.driving) { exitVehicle(); return; }
  if (!player.alive || player.dropping || player.knocked) return;
  // a knocked enemy: the finish option beats a chest or a van; reviving keeps running
  const downed = nearestKnockedEnemy(3.6);
  if (downed) { finishKnocked(downed); return; }
  const car = nearestVehicle(player.pos, 4.6);
  if (car) { boardVehicle(car); return; }
  const ride = nearestRideBoat(player.pos, 4.6);
  if (ride) { boardAsPassenger(ride); return; }
  if (vendOpen) { closeVending(); return; }
  if (interactTarget) {
    if (interactTarget.type === 'finish') finishKnocked(interactTarget.obj);
    else if (interactTarget.type === 'chest') openChest(interactTarget.obj);
    else if (interactTarget.type === 'deep') startChannel('deep', interactTarget.obj);
    else if (interactTarget.type === 'levee') raiseLevee(interactTarget.obj);
    else if (interactTarget.type === 'ride') boardAsPassenger(interactTarget.obj);
    else if (interactTarget.type === 'loot') pickupLoot(interactTarget.obj);
    else if (interactTarget.type === 'dig') digSprite(interactTarget.obj);
    else if (interactTarget.type === 'van') startChannel('reboot', interactTarget.obj);
    else if (interactTarget.type === 'extract') interactWithSite(interactTarget.obj);
    else if (interactTarget.type === 'relicbank') startChannel('relic', interactTarget.obj);
    else if (interactTarget.type === 'vending') openVending(interactTarget.obj);
    return;
  }
  const relicSite = (player.relic && state.mode === 'relic') ? nearestExtractSite(player.pos, EXTRACT_RANGE) : null;
  if (relicSite) { startChannel('relic', relicSite); return; }
  const site = (player.spriteId && !player.spriteExtracted) ? nearestExtractSite(player.pos, EXTRACT_RANGE) : null;
  if (site) { interactWithSite(site); return; }
  const van = mateNeedsReboot() ? nearestVan(player.pos, 3.6) : null;
  if (van) { startChannel('reboot', van); return; }
  const chest = nearestChest(3.2);
  if (chest) {
    if (chest.deep) startChannel('deep', chest); else openChest(chest);
    return;
  }
  const shore = nearestLeveeSpot();
  if (shore) { raiseLevee(shore); return; }
  const vm = nearestVending(player.pos, 3.4);
  if (vm) { buyVending(vm); return; }
  const l = nearestLoot(3.2);
  if (l) pickupLoot(l);
}

/* Execute-or-revive: walk up to a knocked opponent and finish them off
   (alternatively let the revive chain tick as before). Now you can take the
   kill even in a knock mode, or risk the revive to deny a reboot. Player-side
   control is the same interact key — finishing is instant, reviving isn't: you
   deliberately interrupt the other team's revive to force a reboot that they
   may not be able to deliver. */
function nearestKnockedEnemy(range) {
  let best = null, bd = range;
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || !b.knocked) continue;
    if (state.teamMode && b.team === player.team) continue;
    const d = player.pos.distanceTo(b.pos);
    if (d < bd) { best = b; bd = d; }
  }
  return best;
}

function finishKnocked(b) {
  if (!b || !b.alive || !b.knocked) return;
  b.knocked = false;
  b.bleed = 0;
  damageBot(b, 500, 'You', false, b.pos.clone(), player);
  toast('FINISHED ' + String(b.name || '').toUpperCase(), 'sub');
  shake(0.22);
  hitmarker(true);
  sfx('death');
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

  if (act === 'dash') { e.preventDefault(); tryDash(); }
  if (act === 'slide') { e.preventDefault(); trySlide(); }
  if (act === 'jump') { input.jump = true; tryMantle(); }
  input.slideHeld = keyHeld('slide');
  if (act === 'pocket') usePocket();
  if (act === 'reload') startReload();
  if (act === 'interact') interact();
  if (act === 'build') toggleBuild();
  if (act === 'salvage') salvageGun();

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
  if (act === 'slide') input.slideHeld = false;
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

/* A held trigger must not survive losing the window. Alt-tab, Esc, clicking
   outside the page or the browser dropping pointer lock can all swallow the
   mouseup, which left input.fire stuck true: an automatic gun then kept firing
   and reloading by itself, so the reserve drained with nobody pulling the
   trigger. Clear every combat input whenever focus or lock is lost. */
function clearCombatInput() {
  input.fire = false;
  input.fireJust = false;
  input.jump = false;
  input.slideHeld = false;
  aimDown = false;
}
window.addEventListener('blur', clearCombatInput);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearCombatInput();
});
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement) clearCombatInput();
});
window.addEventListener('pointerup', (e) => {
  if (e.pointerType === 'mouse' && e.button === 0) input.fire = false;
});
window.addEventListener('pointercancel', clearCombatInput);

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
    else if (act === 'dash') tryDash();
    else if (act === 'slide') { input.slideHeld = true; trySlide(); }
  });
  btn.addEventListener('pointerup', (e) => {
    e.preventDefault();
    if (act === 'fire') input.fire = false;
    if (act === 'jump') input.jump = false;
    if (act === 'slide') input.slideHeld = false;
  });
});

/* =========================================================================
   MATCH FLOW
   ========================================================================= */
const menuScatterDone = false;

function resetPlayerForMatch() {
  // out past the crater: a ground start in the caldera must not be a lava bath
  const ang = Math.random() * TAU;
  const rad = 82 + Math.sqrt(Math.random()) * 100;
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
  player.glider = false;
  player.driving = null;
  player.rider = false;
  player.inBus = false;
  player.swimming = false;
  player.breath = BREATH_MAX;
  player.drowning = false;
  player.drownAcc = 0;
  player.team = 0;
  player.knocked = false;
  player.bleed = 0;
  player.reviveT = 0;
  player.out = false;
  player.rebooting = false;
  player.channel = null;
  player.relic = false;
  player.slot = 0;
  player.gunLevel = 0;
  player.inv = makeStartingInventory();
  const sw = player.inv[0] ? player.inv[0].type : defaultStartWeapon();
  player.boons = [];
  player.attach = [];
  player.lock = { target: null, t: 0, ready: false };
  player.marked = false;
  player.noFallUntil = 0;
  document.body.classList.remove('bossMarked');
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
  // slice 2 movement tech, reset with everything else
  player.stamina = 100;
  player.dashCd = 0;
  player.dashingUntil = 0;
  player.slidingUntil = 0;
  player.mantlingUntil = 0;
  input.dashJust = false;
  input.slideHeld = false;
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
  if (mod('snipers')) return 'magma';
  if (mod('shotguns')) return 'trenchbreaker';
  return 'emberburst';
}

/* The spawn loadout: every weapon flagged startingWeapon in weapons.json, in
   file order, capped at five slots. Falls back to the mode's default pistol. */
function startingLoadout() {
  if (isGunGame()) return [GUN_ORDER[0]];
  const chosen = WEAPON_FLAGS.starting.filter((t) => WEAPONS[t] && weaponAllowed(t));
  const list = chosen.length ? chosen : allowedOnly([defaultStartWeapon()]);
  const out = [];
  // The run's own gun, once the run is past level 10: the spawn loadout is
  // the only place it is ever handed out, so no loot roll and no chest has it.
  const runGun = infiniteRunGun();
  if (runGun) out.push(runGun);
  for (const t of list) {
    if (t === runGun) continue;
    if (weaponAllowed(t) && out.indexOf(t) < 0) out.push(t);
    if (out.length >= 5) break;
  }
  return out.length ? out : [defaultStartWeapon()];
}

function startWeaponType() { return isOG() ? 'pistol' : startingLoadout()[0]; }

/* A starting gun keeps its own class: an Exotic leaves the box Exotic, not a
   plain Common copy of itself. Ordinary guns still start at Common. */
function startingRarity(type) {
  // the run's own gun arrives as itself: no other rarity is ever rolled for it
  if (type === 'infinite') return R_INFINITE;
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
  if (state.mode === 'tiderace') return 'TIDE RACE · <b>' + tide.offset.toFixed(1) + '</b> M';
  if (state.mode === 'riptide') return 'RIPTIDE · <b>ON THE WATER</b>';
  if (state.mode === 'relic') return 'RELIC RUN · <b>' + (player.relic ? 'CARRY IT OUT' : 'FIND THE RELIC') + '</b>';
  if (isBlitz()) return 'BLITZ · LV <b>' + (state.blitzLvl || 1) + '</b> · ' + (state.blitzXp || 0) + '/' + blitzNeed();
  return 'SOLO · <b>' + (bots.filter((b) => b.alive && !b.boss && !b.out).length + 1) + '</b> ALIVE';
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
  if (seasonIsClosed()) { showSeasonClosed(); return; }
  audioInit();
  gulagReset();
  state.ended = false;
  state.time = 0;
  state.paused = false;
  closeFitPicker();
  net.remoteRig = null;
  state.netGuest = false;
  // the lag badge starts from this moment, not from the lobby's last packet.
  // lastSnapAt stays 0: it is the host's clock, so only a snapshot can set it
  net.guestAt = Date.now();
  net.snapArrivedAt = Date.now();

  const def = modeDef();
  state.teamMode = !!def.toggle;
  // The host's setup is the match's setup: one seed, the same modifiers and the
  // same lobby size, so both screens build the same loot, hulls, bosses and
  // currents instead of two versions of the same island.
  const setup = state.netSetup;
  state.matchSeed = setup && setup.seed ? (setup.seed >>> 0) : ((Math.random() * 0x7fffffff) | 0);
  state.mods = setup && setup.mods ? Object.assign({}, setup.mods) : Object.assign({}, profile.mods || {});
  if (setup && setup.bots) state.botsWanted = clamp(Math.round(setup.bots), 10, 40);
  // A party is a party on the guest too: the start message set these flags, and
  // rebuilding them here would switch the friend's own body back on.
  if (net.isHost || !net.connected) {
    state.partyDuo = !!(net.connected && net.isHost && partyInParty());
    state.partyTeam = !!(state.partyDuo && state.teamMode);
  }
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
  // every seeded piece of the world draws from this one stream, in the same
  // order on both screens, so positions line up
  const worldRng = mulberry32(state.matchSeed >>> 0);

  bullets.length = 0;
  tracerPool.length = 0;
  fx.length = 0;
  pendingDrops.length = 0;
  net.botShots.length = 0;
  clearWorld();
  resetDeathCine();
  // The island this mode plays on: the mesh, the map art, the collision grid
  // and every spawn read the same height field.
  buildTerrain(mapTheme());
  paintTerrain(mapTheme());
  buildMinimapBase(mapTheme());
  populateWorld();
  setTideForMatch();
  // the drowned quarter sits at the waterline: every match starts with it dry
  if (drownedQuarter.built && tide.live) toast('THE DROWNED QUARTER IS OPEN · THE TIDE WILL TAKE IT', 'sub');
  setSeaMotionForMatch(worldRng);
  scatterLoot(worldRng);
  if (!isGunGame()) seedLongGunLoot();
  // Relic Run plants the one relic the match is played for
  if (state.mode === 'relic') spawnRelic();
  resetStorm();
  resetRoll();
  resetPlayerForMatch();
  player.pocketType = profile.pocket || 'shock';
  player.pocketCd = 0;
  createPlayerRig();
  // A party friend is a real fighter in the match. In a team mode they are on
  // your team, and in every other mode they are their own team — the same mate
  // slot is their body either way, driven by their own screen's input.
  spawnBots(botCount);
  assignTeams();
  if (state.partyDuo) {
    const m = bots[0];
    if (m) {
      m.remote = true;
      m.mate = state.partyTeam;
      m.team = state.partyTeam ? 0 : 2;
      m.name = net.friendName || 'FRIEND';
      m.alive = true;
      m.out = false;
      m.dropping = false;
      m.knocked = false;
      m.hp = 100;
      m.shield = 100;
      m.overshield = 0;
      m.maxHp = 100;
      if (m.rig) m.rig.group.visible = false;
    }
  }
  positionFighters();
  spawnVehicles(worldRng);
  spawnBosses(worldRng);
  // Riptide puts the nearest hull under you: no bus, no drop
  if (state.mode === 'riptide') riptideStart();
  // A drop seeds its long gun when the player lands; a ground start seeds it here.
  state.landGunSeeded = false;
  if (!player.dropping && !isGunGame()) {
    seedLongGunNear(player.pos);
    if (!isOG()) seedLandingFitting(player.pos);
    state.landGunSeeded = true;
  }
  state.alive = bots.filter((b) => !b.boss).length + 1;

  if (net.connected) {
    netEnsureRemoteRig();
    if (net.isHost) {
      netSend({
        t: 'start', bots: botCount, mode: state.mode, party: state.partyDuo ? 1 : 0,
        seed: state.matchSeed, mods: state.mods,
      });
    }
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
    : isGunGame() ? 'THE DIE ROLLS EVERY 30S · YOUR NAME IS IN IT'
    : isBlitz() ? 'THE STORM IS ALREADY CLOSING'
    : isRankedReload() ? 'RELOAD RP · YOUR BR RANK IS SAFE'
    : isRanked() ? 'EARN RP FOR ELIMS AND PLACEMENT'
    : 'LOOT UP · SURVIVE THE STORM';
  toast(startToast, '');
  setTimeout(() => toast(hint, 'sub'), 1200);
  if (state.partyDuo) {
    setTimeout(() => toast(state.partyTeam
      ? 'YOUR FRIEND IS ON YOUR TEAM'
      : 'YOUR FRIEND IS IN THIS MATCH · NOT ON YOUR TEAM', 'sub'), 2400);
  }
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

/* How many are in the match at all: a boss stands on the island as a bonus and
   is not a placement, so bosses stay out of this count — the lobby card, the
   alive badge and the death card all read the same number. */
function matchTotal() {
  let n = 1;
  for (let i = 0; i < bots.length; i++) if (!bots[i].boss) n++;
  return n;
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

/* ---- daily contracts: three, keyed to the day, counted as you play ----
   They pay battle-pass XP, so the pass climbs without the shop. */
const CONTRACT_DEFS = [
  { id: 'kills', name: 'ELIMINATE', goal: 6, stat: 'kills', pay: 120 },
  { id: 'matches', name: 'PLAY MATCHES', goal: 3, stat: 'matches', pay: 80 },
  { id: 'wins', name: 'WIN A MATCH', goal: 1, stat: 'wins', pay: 200 },
];

function contractDay() { return Math.floor(Date.now() / 86400000); }

function ensureContracts() {
  const day = contractDay();
  const c = profile.contracts;
  if (!c || c.day !== day) {
    profile.contracts = { day, kills: 0, matches: 0, wins: 0, paid: [] };
    saveProfile();
  }
}

function contractAdd(stat, n) {
  if (!n) return;
  ensureContracts();
  const c = profile.contracts;
  c[stat] = (c[stat] || 0) + n;
  for (let i = 0; i < CONTRACT_DEFS.length; i++) {
    const d = CONTRACT_DEFS[i];
    if (d.stat !== stat) continue;
    if (c[stat] < d.goal || c.paid.indexOf(d.id) >= 0) continue;
    c.paid.push(d.id);
    profile.bpXp = (profile.bpXp || 0) + d.pay;
    toast('CONTRACT DONE · ' + d.name + ' · +' + d.pay + ' BP XP', 'sub');
    setTimeout(claimBpTiers, 400);
  }
  saveProfile();
  renderContracts();
}

function renderContracts() {
  const el = document.getElementById('contractList');
  if (!el) return;
  ensureContracts();
  const c = profile.contracts;
  el.innerHTML = '';
  for (let i = 0; i < CONTRACT_DEFS.length; i++) {
    const d = CONTRACT_DEFS[i];
    const have = Math.min(d.goal, c[d.stat] || 0);
    const done = have >= d.goal;
    const row = document.createElement('div');
    row.className = 'ctRow' + (done ? ' done' : '');
    row.innerHTML = '<span>' + d.name + '</span><b>' + have + '/' + d.goal + '</b>' +
      '<span class="ctBar"><i style="width:' + Math.round((have / d.goal) * 100) + '%"></i></span>';
    el.appendChild(row);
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
    // The run remembers which event it was in: a win with a game left asks
    // CONTINUE RUN for the next game of that same tournament, and a win with
    // none left ends the run rather than dropping into a plain match.
    state.tourneyRunId = state.tourneyId;
    state.tourneyId = null;
  } else {
    state.tourneyRunId = null;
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
      ' — PLACED #' + placement + ' OF ' + matchTotal();
  }

  let rankRecap = null;
  if (isRanked()) {
    syncRankPlacement(placement);
    const reload = isRankedReload();
    const perKill = reload ? 10 : 12;
    const beforeRp = rankedRp();
    const cutoff = reload ? 8 : 5;
    const lossRp = Math.round(rankLossFor(rankInfo(beforeRp).tier, reload) *
      (1 - 0.5 * lobbyRankBonus()));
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
    // A win is a level: the infinite run climbs once per victory and is kept on
    // the profile, so it follows the account rather than the session.
    profile.infiniteLevel = Math.max(0, Math.floor(profile.infiniteLevel || 0)) + 1;
    saveProfile();
    state.timeScale = 0.35;
    announce({
      kind: 'good', kicker: 'VICTORY', title: 'STORM CLEARED',
      sub: 'INFINITE LEVEL ' + profile.infiniteLevel, icon: CREST_CROWN, dur: 3200,
    });
    // The old victory card is replaced by the ascent: ten seconds into space,
    // then the run menu asks whether to continue.
    setTimeout(() => startSpaceCine(profile.infiniteLevel), 900);
  } else if (isOG()) {
    // the day-one build ended on the end screen itself, not in a cinematic
    showEndScreen(false);
  } else {
    startDeathCine(String(killerName || 'The Storm'), placement, matchTotal(), rankRecap);
  }
  document.getElementById('respawn').classList.add('hide');
  toggleInventory(false);
  hideVending();
  document.getElementById('touch').classList.add('hide');
  if (document.pointerLockElement) document.exitPointerLock();
  if (win) {
    awardBpXp(500);
    victoryFanfare();
  }
  if (player.spriteId && (player.spriteExtracted || win)) {
    if (!ownsSprite(player.spriteId)) {
      profile.sprites = profile.sprites || {};
      profile.sprites[player.spriteId] = { xp: 0 };
    }
    spriteGainXP(player.spriteId, player.kills * 40 + (win ? 150 : 0) + (placement <= 5 ? 60 : 0));
  }
  // the day's contracts count what the match did, and pay the pass for it
  contractAdd('matches', 1);
  contractAdd('kills', player.kills || 0);
  if (win) contractAdd('wins', 1);
  if (net.isHost && net.connected) {
    // In a free-for-all party each screen ends for itself: this one says the
    // host's body is out, and the friend's screen takes its own win or loss.
    if (state.partyDuo && !state.partyTeam) netSend({ t: 'hostOut', by: String(killerName || 'The Storm') });
    else netSend({ t: 'end', win: !!win, killer: killerName || 'The Storm' });
  }
  // The ranked recap now lives inside the cinematic — only the unlock reveals
  // wait for the controls to settle.
  setTimeout(processRevealQueue, state.deathCine ? 2600 : 750);
}

/* The death cinematic: a second of the kill itself, a red gradient wash,
   then the controls slide in at the edges while the middle of the screen
   stays open on the lobby still fighting around your body. The win runs the
   same shape in gold — crown, confetti and a slow count-up. */
let dcTimers = [];

function beginCine(win) {
  const cine = document.getElementById('deathCine');
  if (!cine) return false;
  cine.classList.remove('on', 'controls', 'win', 'slam', 'dock', 'by');
  void cine.offsetWidth;
  cine.classList.add('on');
  document.body.classList.add('death-ui');
  const veil = document.getElementById('deathVeil');

  // The kill and the win land the same way: the word blown in over the middle
  // of the screen with a burst, a flash and a shock ring and the frame jolting,
  // over an island that blurs out. Then it rides up to the top where the title
  // sits and the island comes back into focus, the line under it drops in, and
  // the usual menu slides in last. Only the colour differs: red, or gold.
  if (win) cine.classList.add('win');
  cine.classList.add('slam');
  shake(win ? 0.4 : 0.85);
  dcTimers.push(setTimeout(() => veil.classList.add('on'), 60));
  dcTimers.push(setTimeout(() => cine.classList.remove('slam'), 200));
  dcTimers.push(setTimeout(() => {
    cine.classList.add('dock');     // the word rides up to the top
    veil.classList.add('clear');    // and the island comes back into focus
  }, 1700));
  dcTimers.push(setTimeout(() => cine.classList.add('by'), 2700));
  dcTimers.push(setTimeout(() => {
    veil.classList.add('soft');
    cine.classList.add('controls');
  }, 3350));
  return true;
}

function startDeathCine(killerName, placement, total, rankRecap) {
  state.deathCine = true;
  // kill cam: the world drops to a third speed, and the lens follows whoever
  // got you instead of holding your own last view
  state.timeScale = 0.3;
  let killer = null;
  const nm = String(killerName || '');
  for (let i = 0; i < bots.length; i++) {
    if (bots[i].name === nm) { killer = bots[i]; break; }
  }
  state.killCam = { bot: killer, t: 0 };
  camRig.ready = false;
  document.getElementById('dcTitle').textContent = 'ELIMINATED';
  document.getElementById('dcCrest').innerHTML = '';
  document.getElementById('dcConfetti').innerHTML = '';
  document.getElementById('dcHint').textContent = killer
    ? 'KILL CAM · THE SHOT THAT GOT YOU'
    : 'WATCHING THE LOBBY · BOTS KEEP FIGHTING';
  document.getElementById('dcKiller').textContent =
    'BY ' + killerName.toUpperCase() + (killer && killer.role ? ' · ' + roleName(killer) : '') +
    ' — PLACED #' + placement + ' OF ' + total;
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
  if (!beginCine(true)) { showEndScreen(true); return; }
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
  state.killCam = null;
  state.timeScale = 1;
  camRig.ready = false;
  dcTimers.forEach(clearTimeout);
  dcTimers = [];
  document.getElementById('deathCine').classList.remove('on', 'controls', 'win', 'slam', 'dock', 'by');
  document.getElementById('deathVeil').classList.remove('on', 'soft', 'gold', 'clear');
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
document.getElementById('runContinue').addEventListener('click', continueInfiniteRun);
document.getElementById('runEnd').addEventListener('click', endInfiniteRun);

function backToMenu() {
  gulagReset();
  resetDeathCine();
  hideSpaceCine();
  // The guest flag belongs to the finished match: cleared here, the next start
  // message from the host is accepted instead of ignored as a duplicate.
  state.netGuest = false;
  state.partyDuo = false;
  state.partyTeam = false;
  // a finished match leaves nobody ready: both players press again
  party.hostReady = false;
  party.guestReady = false;
  if (partyInParty()) {
    if (net.isHost) partySendState();
    else netSend({ t: 'ready', ready: false });   // the host must see the guest drop ready
  }
  renderParty();
  renderTokenOffer();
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
  hideSpaceCine();
  switchTab('play');
  if (state.tourneyReturn) {
    state.tourneyReturn = false;
    switchTab('comp');
  }
  refreshWallet();
  setVersionUI();
  state.phase = 'menu';
  state.ended = false;
  state.time = 0;
  state.tourneyId = null;
  state.tourneyRunId = null;

  clearWorld();
  populateWorld();
  resetStorm();
  resetRoll();
  player.rig = null;
  player.grappleTo = null;
  player.grappleUntil = 0;
  if (document.pointerLockElement) document.exitPointerLock();
  setTimeout(processRevealQueue, 420);
}

/* ------------------------------------------------------------------------ */
const botRangeEl = document.getElementById('botRange');
const botCountEl = document.getElementById('botCount');
let lobbySaveT = null;

function setBotCount(n) {
  state.botsWanted = clamp(Math.round(n), 10, 40);
  botRangeEl.value = String(state.botsWanted);
  botCountEl.textContent = state.botsWanted;
  // the size you queued is remembered, saved once the slider settles
  profile.botsWanted = state.botsWanted;
  clearTimeout(lobbySaveT);
  lobbySaveT = setTimeout(saveProfile, 500);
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
/* ---------------- a party in the lobby ----------------
   A party is this player and one friend, connected over the room relay. The
   host picks the mode, both players ready up, and the host can start only when
   both are ready. Modes that need state the relay does not carry are locked
   while a party is together: ranked ladders, gun game's per-player tiers, the
   aim lab, sandbox builds and the shared relic all desync or break. */
/* A party is two players in the same match, whatever the mode. In Duos, Reload
   Duos and Rumble they are one team; in every other mode they are each their
   own team, so they fight each other as well as the bots. Only the modes whose
   per-player state cannot cross the relay stay locked. */
const PARTY_MODES = ['br', 'duos', 'reload', 'reloadduos', 'blitz', 'rumble', 'og', 'tiderace', 'riptide'];

const party = {
  hostReady: false,
  guestReady: false,
  applying: false,
};

function partyInParty() { return !!(typeof net !== 'undefined' && net && net.connected); }
function partyModeOk(m) { return PARTY_MODES.indexOf(m) >= 0; }

function partyModeName(m) {
  const def = MODE_DEFS[m];
  return def ? def.name.toUpperCase() : String(m || 'BR').toUpperCase();
}

/* The bar, both pips, the mode cards and the deploy button all read from here. */
function renderParty() {
  const on = partyInParty();
  const iAmHost = !!(on && net.isHost);
  const bar = document.getElementById('partyBar');
  if (bar) bar.classList.toggle('hide', !on);

  const aWho = document.getElementById('partyAWho');
  const bWho = document.getElementById('partyBWho');
  const aReady = document.getElementById('partyAReady');
  const bReady = document.getElementById('partyBReady');
  const modeEl = document.getElementById('partyMode');
  const modeLabel = document.getElementById('partyModeLabel');
  const readyBtn = document.getElementById('partyReadyBtn');
  const btn = document.getElementById('playBtn');

  if (aWho) aWho.textContent = iAmHost ? 'YOU · HOST' : 'HOST';
  if (bWho) bWho.textContent = iAmHost ? 'FRIEND' : 'YOU';
  if (aReady) {
    aReady.textContent = party.hostReady ? 'READY' : 'NOT READY';
    aReady.classList.toggle('on', party.hostReady);
  }
  if (bReady) {
    bReady.textContent = party.guestReady ? 'READY' : 'NOT READY';
    bReady.classList.toggle('on', party.guestReady);
  }
  if (modeEl) modeEl.textContent = partyModeName(state.mode);
  if (modeLabel) modeLabel.textContent = iAmHost ? 'MODE · YOU PICK' : 'MODE · HOST PICKS';

  if (readyBtn) {
    const mine = iAmHost ? party.hostReady : party.guestReady;
    readyBtn.textContent = mine ? 'CANCEL READY' : 'READY UP';
    readyBtn.classList.toggle('on', mine);
  }

  // The mode cards are split by what the party becomes: the modes that put the
  // two of you on one team, and the ones that make you rivals in the match.
  const teamNow = !!(MODE_DEFS[state.mode] && MODE_DEFS[state.mode].toggle);
  const rule = document.getElementById('partyRule');
  if (rule) {
    rule.textContent = teamNow ? 'ONE TEAM · BOTS ARE THE ENEMY' : 'RIVALS · BOTS AND EACH OTHER';
    rule.classList.toggle('team', teamNow);
  }
  document.querySelectorAll('.modeBtn').forEach((b) => {
    const pickable = on && iAmHost && partyModeOk(b.dataset.mode);
    b.classList.toggle('locked', on && !pickable);
    b.disabled = on && !pickable;
    const def = MODE_DEFS[b.dataset.mode];
    const teamMode = !!(def && def.toggle);
    const active = b.dataset.mode === state.mode;
    const show = on && (iAmHost ? pickable : active);
    let tag = b.querySelector('.partyTag');
    if (!show) {
      if (tag) tag.remove();
      return;
    }
    if (!tag) {
      tag = document.createElement('span');
      tag.className = 'partyTag';
      b.appendChild(tag);
    }
    const want = teamMode ? 'ON YOUR TEAM' : 'VS BOTS + FRIEND';
    if (tag.textContent !== want) tag.textContent = want;
    tag.classList.toggle('team', teamMode);
    tag.classList.toggle('rivals', !teamMode);
  });

  if (btn) {
    if (!on) {
      btn.disabled = false;
      btn.textContent = 'DEPLOY';
    } else if (iAmHost) {
      const both = party.hostReady && party.guestReady;
      btn.disabled = !both;
      btn.textContent = both ? 'START MATCH' : 'WAITING FOR READY';
    } else {
      btn.disabled = true;
      btn.textContent = 'HOST STARTS';
    }
  }

  const q = document.getElementById('queueMode');
  if (q && on) q.textContent = 'PARTY · ' + partyModeName(state.mode) + ' — ' + plannedBotCount() + ' OPPONENTS';
}

function partyToggleReady() {
  if (!partyInParty()) return;
  if (net.isHost) {
    party.hostReady = !party.hostReady;
    partySendState();
  } else {
    party.guestReady = !party.guestReady;
    netSend({ t: 'ready', ready: party.guestReady });
  }
  renderParty();
  sfx('switch');
}

/* The host tells the guest the mode and whether it is ready. */
function partySendState() {
  if (!partyInParty() || !net.isHost) return;
  netSend({ t: 'party', mode: state.mode, hostReady: party.hostReady });
}

function partyReset() {
  party.hostReady = false;
  party.guestReady = false;
  party.applying = false;
  renderParty();
}

function setMode(m) {
  // In a party the host picks from the co-op modes, and the guest is only
  // following the host. Anything else would put the two players in a match
  // the relay cannot keep together.
  if (partyInParty() && !party.applying) {
    if (!net.isHost) {
      toast('THE HOST PICKS THE MODE', 'sub');
      sfx('reload');
      return;
    }
    if (!partyModeOk(m)) {
      toast('NOT IN A PARTY · THAT MODE BREAKS CO-OP', 'sub');
      sfx('reload');
      return;
    }
  }
  state.mode = MODE_KEYS.indexOf(m) >= 0 ? m : 'br';
  // the lobby opens on the mode you queued last time
  if (profile.lastMode !== state.mode) {
    profile.lastMode = state.mode;
    saveProfile();
  }
  // OG mode reskins the whole interface to the navy day-one build.
  document.body.classList.toggle('og-ui', state.mode === 'og');
  const tag = document.querySelector('.tagline');
  if (tag) tag.innerHTML = state.mode === 'og' ? 'OG BUILD · <b>v1.0.0</b>' : 'CHAPTER <b>' + CHAPTER + '</b>';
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
  // the bus lines are only worth picking in a mode that opens on the bus
  setBusRoute(busRoute ? busRoute.id : '');
  refreshRank();
  // tell the friend what the host just picked
  if (partyInParty() && net.isHost) partySendState();
}

/* ---------------- versioning ----------------
   SEASON . RELEASE PT — this is a playtest build, not the official one.
   - season is the season number: everything Season 10 ships reads 10.x
   - release moves on EVERY change, major or minor, padded to two digits, and
     counts past 9.99 rather than rolling over: 10.09PT is followed by 10.10PT.
   A build carrying the PT suffix is never gated: seasonIsClosed() returns
   false for it, so the playtest is playable while the official build waits.
   VERSION_PREV is always the version string this build replaced, and the
   notes card is rewritten with every release so it shows only that update.
   ------------------------------------------------- */
const VERSION = { season: 11, release: 10 };
const VERSION_PREV = '11.09PT';
/* The chapter's own number: everything on screen reads CHAPTER 2, while the
   version stays 11.x so a 10.x copy still sees an update it can take. */
const CHAPTER = 2;
const IS_PLAYTEST = true;   // the playtest branch is never gated, whatever the gate says

function releaseString() {
  return VERSION.release < 10 ? '0' + VERSION.release : String(VERSION.release);
}

function versionString() {
  // a playtest build is season.release PT; a launch build is season.release.0
  if (!IS_PLAYTEST) return VERSION.season + '.' + VERSION.release + '.0';
  return VERSION.season + '.' + releaseString() + 'PT';
}

function setVersionUI() {
  const v = 'v' + versionString();
  document.querySelectorAll('#verTag, #wnVersion').forEach((el) => {
    el.textContent = v;
  });
  const hist = document.getElementById('wnHist');
  if (hist) hist.textContent = 'FROM v' + VERSION_PREV;
  const lvl = document.getElementById('wnLevel');
  if (lvl) {
    lvl.textContent = IS_PLAYTEST
      ? (VERSION.release === 1 ? 'PLAYTEST OPEN' : 'PLAYTEST UPDATE')
      : 'SEASON LAUNCH';
  }
  const kicker = document.getElementById('heroKicker');
  if (kicker) {
    kicker.textContent = 'CHAPTER ' + CHAPTER + (IS_PLAYTEST ? ' · PLAYTEST' : '');
  }
  // the playtest chips only belong on a playtest build
  document.body.classList.toggle('playtest', IS_PLAYTEST);
  // the season tag on the in-game mode badge reads the chapter
  document.body.style.setProperty('--seasonTag', '"C' + CHAPTER + '"');
  // the infinite run level is a life-time count of wins
  const inf = document.getElementById('infLevelTag');
  if (inf) {
    inf.textContent = 'INFINITE LVL ' + Math.max(0, Math.floor(profile.infiniteLevel || 0));
    inf.classList.toggle('hide', !(profile.infiniteLevel > 0));
  }
}

/* ---------------- tester accounts ----------------
   Accounts that hold the developer panel without the password, listed by
   username in lower case. This file is the whole client, so the list is a
   testing convenience and never real security: it opens the panel, the
   time-locked tools and the season gate for those names, and only those. */
const ADMIN_ACCOUNTS = ['cannon164'];
let adminAccountActive = false;

function isAdminAccount(name) {
  const n = String(name || '').trim().toLowerCase();
  return !!n && ADMIN_ACCOUNTS.indexOf(n) >= 0;
}

/* ---------------- launch gate ----------------
   Season 10 opens at 08:30 PST on Monday 7 December 2026. The close stands
   far out — the next season's date — so the gate never takes the game down
   again in the middle of a running season. Both are fixed instants, so every
   clock agrees. Before the open the gate is the only thing on screen and lifts
   by itself; after the close it comes back for good. The playtest branch runs
   the same build with IS_PLAYTEST on, so it is never gated. */
const LAUNCH_AT = new Date('2026-12-07T08:30:00-08:00').getTime();
const CLOSE_AT = new Date('2027-03-06T10:00:00-08:00').getTime();

function launchMsLeft() { return LAUNCH_AT - Date.now(); }
function closeMsLeft() { return CLOSE_AT - Date.now(); }
function seasonEnded() { return closeMsLeft() <= 0; }        // shut after the close
/* A tester account is never shut out of the season: the gate is for everyone
   else, so the panels behind it can be tested while it is up. */
function seasonIsClosed() { return !adminAccountActive && !IS_PLAYTEST && (launchMsLeft() > 0 || seasonEnded()); }

function fmtCountdown(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => (n < 10 ? '0' + n : String(n));
  return d + 'D ' + pad(h) + 'H ' + pad(m) + 'M ' + pad(s) + 'S';
}

/* The lobby line counts down in minutes, so it only repaints once a minute. */
function fmtShort(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const pad = (n) => (n < 10 ? '0' + n : String(n));
  return d + 'D ' + pad(h) + 'H ' + pad(m) + 'M';
}

function updateSeasonTimer() {
  // A playtest build is never gated, so the line over DEPLOY names the build
  // rather than counting down to a launch that has already happened.
  if (IS_PLAYTEST) {
    const line = document.getElementById('seasonTimer');
    if (line) {
      const text = 'CHAPTER ' + CHAPTER + ' PLAYTEST · <b>v' + versionString() + '</b>';
      if (line.dataset.t !== text) {
        line.dataset.t = text;
        line.innerHTML = text;
      }
    }
    return;
  }
  const opens = launchMsLeft();
  const closes = closeMsLeft();
  const ended = closes <= 0;
  const clock = document.getElementById('scClock');
  if (clock) {
    clock.textContent = ended ? 'CLOSED'
      : opens > 0 ? fmtCountdown(opens)
      : 'CLOSES IN ' + fmtCountdown(closes);
  }
  const el = document.getElementById('seasonTimer');
  if (!el) return;
  let text;
  if (ended) {
    text = 'SEASON ' + VERSION.season + ' · CLOSED';
  } else if (opens > 0) {
    const totalH = Math.floor(opens / 3600000);
    text = 'SEASON ' + VERSION.season + ' OPENS IN <b>' + Math.floor(totalH / 24) + 'D ' + (totalH % 24) + 'H</b>';
  } else {
    text = 'SEASON ' + VERSION.season + ' CLOSES IN <b>' + fmtShort(closes) + '</b>';
  }
  if (el.dataset.t !== text) {
    el.dataset.t = text;
    el.innerHTML = text;
  }
}

function showSeasonClosed() {
  const ended = seasonEnded();
  const kicker = document.getElementById('scKicker');
  if (kicker) kicker.textContent = ended ? 'SEASON ' + VERSION.season + ' · CLOSED' : 'SEASON ' + VERSION.season;
  const title = document.getElementById('scTitle');
  if (title) {
    title.textContent = ended ? 'THE SEASON IS OVER.' : "IT'S TIME FOR A NEW ERA OF STORMFALL.";
  }
  const note = document.getElementById('scNote');
  if (note) {
    note.innerHTML = ended
      ? 'THE NEXT SEASON LANDS ON THIS SCREEN FIRST'
      : 'DOORS OPEN MONDAY 7 DECEMBER<br>8:30 AM PST';
  }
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

/* One tick a second drives both clocks, lifts the gate when the open passes,
   and raises it again for good when the close lands — even mid-match. */
function tickLaunchGate() {
  updateSeasonTimer();
  const el = document.getElementById('seasonClosed');
  if (seasonIsClosed()) {
    if (!el || !el.classList.contains('hide')) return;
    if (state.phase === 'play' || state.phase === 'drop') {
      try { backToMenu(); } catch (e) { /* the card covers whatever is left */ }
    }
    showSeasonClosed();
    return;
  }
  if (el && !el.classList.contains('hide')) {
    el.classList.add('hide');
    const menu = document.getElementById('menu');
    if (menu) menu.classList.remove('hide');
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
  // Season 10 · DROWNED COAST — seventy-five new outfits, sold five at a time
  { id: 's10_01', name: 'Wreck Diver', shirt: 0x2b4a5e, pants: 0x101c24, skin: 0xd8a878, accent: 0x4ff0d0, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_02', name: 'Tide Warden', shirt: 0x2f8f9a, pants: 0x123236, skin: 0xf0c9a0, accent: 0x5ce1ff, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_03', name: 'Salt Ranger', shirt: 0x9fd8f0, pants: 0x1d3a4a, skin: 0xe8b98a, accent: 0x2a5a6a, rarity: 2, price: 800, newDrop: true },
  { id: 's10_04', name: 'Beacon Keeper', shirt: 0xffc844, pants: 0x3a2a08, skin: 0xb07a4a, accent: 0xff8a3d, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_05', name: 'Deep Mariner', shirt: 0x1f3a5e, pants: 0x0b1420, skin: 0xd8a878, accent: 0x7fe3ff, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_06', name: 'Coral King', shirt: 0xff8fa3, pants: 0x3a1a26, skin: 0xf0c9a0, accent: 0xffd451, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_07', name: 'Lantern Wraith', shirt: 0x3a3a52, pants: 0x14141e, skin: 0xd8cbb0, accent: 0xffb03d, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_08', name: 'Riptide', shirt: 0x39c6c0, pants: 0x0f2a2a, skin: 0xe8b98a, accent: 0xc6ff4a, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_09', name: 'Low Road', shirt: 0x4a3a2a, pants: 0x1a140e, skin: 0xb07a4a, accent: 0x8dff5a, rarity: 2, price: 800, newDrop: true },
  { id: 's10_10', name: 'Flood Watch', shirt: 0x2a6f9e, pants: 0x0f2438, skin: 0xf0c9a0, accent: 0xff5a6e, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_11', name: 'Causeway', shirt: 0x6b7a8a, pants: 0x22262e, skin: 0xd8a878, accent: 0xffc844, rarity: 2, price: 800, newDrop: true },
  { id: 's10_12', name: 'Kelp Shade', shirt: 0x2f5e3a, pants: 0x102018, skin: 0x9fd8a0, accent: 0x9fe8ff, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_13', name: 'Anchor Hand', shirt: 0x3a3a44, pants: 0x16161c, skin: 0xd8a878, accent: 0x5ce1ff, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_14', name: 'Brass Diver', shirt: 0xb08a3a, pants: 0x3a2a10, skin: 0xf0c9a0, accent: 0xfff0b0, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_15', name: 'Undertow', shirt: 0x1f2a3a, pants: 0x0b0f16, skin: 0xd8a878, accent: 0x6dffd8, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_16', name: 'Night Ferry', shirt: 0x2b2f5a, pants: 0x0f1120, skin: 0xb07a4a, accent: 0xffd23f, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_17', name: 'Dock Rat', shirt: 0x8a6a4a, pants: 0x2b2016, skin: 0xb07a4a, accent: 0xffc844, rarity: 2, price: 800, newDrop: true },
  { id: 's10_18', name: 'Bell Buoy', shirt: 0xff7a3d, pants: 0x3a1a08, skin: 0xe8b98a, accent: 0xfff0b0, rarity: 2, price: 800, newDrop: true },
  { id: 's10_19', name: 'Squall Line', shirt: 0x5b7cff, pants: 0x141a2e, skin: 0xd8a878, accent: 0x9fe8ff, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_20', name: 'Sea Glass', shirt: 0x9fe8d8, pants: 0x1d3a34, skin: 0xf0c9a0, accent: 0xff8fa3, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_21', name: 'Driftwood', shirt: 0x8a7a62, pants: 0x2b261e, skin: 0xd8a878, accent: 0xc6ff4a, rarity: 2, price: 800, newDrop: true },
  { id: 's10_22', name: 'Cabin Hand', shirt: 0x2f4a6a, pants: 0x101a24, skin: 0xe8b98a, accent: 0xffc844, rarity: 2, price: 800, newDrop: true },
  { id: 's10_23', name: 'Grog Master', shirt: 0xa04a2e, pants: 0x2b1408, skin: 0xd8a878, accent: 0xffd451, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_24', name: 'Spar Deck', shirt: 0x3a4a3e, pants: 0x141a16, skin: 0xf0c9a0, accent: 0x8dff5a, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_25', name: 'Powder Ghost', shirt: 0x2e3440, pants: 0x15181e, skin: 0xd8cbb0, accent: 0xff9f6a, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_26', name: 'Stern Watch', shirt: 0x1f4b5e, pants: 0x0d2028, skin: 0xd8a878, accent: 0x7fe3ff, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_27', name: 'Tidesman', shirt: 0x7f9fbf, pants: 0x222c38, skin: 0xe8b98a, accent: 0x5ce1ff, rarity: 2, price: 800, newDrop: true },
  { id: 's10_28', name: 'Wharf Cat', shirt: 0x4a4a2e, pants: 0x1a1a10, skin: 0xb07a4a, accent: 0xffd23f, rarity: 2, price: 800, newDrop: true },
  { id: 's10_29', name: 'Deep Six', shirt: 0x14181c, pants: 0x0a0c0f, skin: 0xd8cbb0, accent: 0xff5a6e, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_30', name: 'Silt Walker', shirt: 0x5e5242, pants: 0x201a14, skin: 0x9fd8c0, accent: 0x9fe8ff, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_31', name: 'Moon Shoal', shirt: 0x3a3a5e, pants: 0x14142a, skin: 0xf0c9a0, accent: 0xd8f4ff, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_32', name: 'Saltmarsh', shirt: 0x6a7a4a, pants: 0x242a18, skin: 0xd8a878, accent: 0xffc844, rarity: 2, price: 800, newDrop: true },
  { id: 's10_33', name: 'Galleon Hand', shirt: 0x6b4a2e, pants: 0x2b1c10, skin: 0xf0c9a0, accent: 0xe8dcc0, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_34', name: 'Bilge Rat', shirt: 0x3a4a5e, pants: 0x141a24, skin: 0xb07a4a, accent: 0x8dff5a, rarity: 2, price: 800, newDrop: true },
  { id: 's10_35', name: 'Highwater', shirt: 0x2f7fd8, pants: 0x10203a, skin: 0xe8b98a, accent: 0x4ff0d0, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_36', name: 'Wrack Line', shirt: 0x8a94a6, pants: 0x1c2028, skin: 0xd8a878, accent: 0xff8fa3, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_37', name: 'Reef Warden', shirt: 0x1fa08a, pants: 0x0d2a24, skin: 0x9fd8c0, accent: 0xc6ff4a, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_38', name: 'Blue Peter', shirt: 0x3a6ed8, pants: 0x121e2e, skin: 0xf0c9a0, accent: 0xfff0b0, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_39', name: 'Shackle', shirt: 0x2b2f3a, pants: 0x0f1116, skin: 0xd8a878, accent: 0xff5a6e, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_40', name: 'Long Watch', shirt: 0x4a5a68, pants: 0x161a20, skin: 0xb07a4a, accent: 0x7fe3ff, rarity: 4, price: 1500, newDrop: true },
  /* second wave: another thirty-five, so the daily line keeps dealing new
     outfits for fifteen days before anything has to come back around */
  { id: 's10_41', name: 'Slack Water', shirt: 0x6f8a96, pants: 0x1a262c, skin: 0xe8b98a, accent: 0x9fe8ff, rarity: 2, price: 800, newDrop: true },
  { id: 's10_42', name: 'Flood Tide', shirt: 0x2a5e8a, pants: 0x0f1c2a, skin: 0xd8a878, accent: 0x4ff0d0, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_43', name: 'Mainmast', shirt: 0x7a6a4e, pants: 0x24201a, skin: 0xb07a4a, accent: 0xffc844, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_44', name: 'Deck Hand', shirt: 0x4a6a7a, pants: 0x18242a, skin: 0xf0c9a0, accent: 0xff8fa3, rarity: 2, price: 800, newDrop: true },
  { id: 's10_45', name: 'Grey Reef', shirt: 0x5a6f78, pants: 0x1c2428, skin: 0x9fd8c0, accent: 0xc6ff4a, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_46', name: 'Barrel House', shirt: 0x8a5e3a, pants: 0x2b1c10, skin: 0xd8a878, accent: 0xfff0b0, rarity: 2, price: 800, newDrop: true },
  { id: 's10_47', name: 'Salt Bell', shirt: 0xd8b04a, pants: 0x3a2c10, skin: 0xe8b98a, accent: 0xffffff, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_48', name: 'Mud Lark', shirt: 0x6a5e42, pants: 0x22201a, skin: 0xb07a4a, accent: 0x8dff5a, rarity: 2, price: 800, newDrop: true },
  { id: 's10_49', name: 'Gulf Wraith', shirt: 0x1f2a3e, pants: 0x0b1018, skin: 0xd8cbb0, accent: 0x9fe8ff, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_50', name: 'Jetty Runner', shirt: 0x2f7a6a, pants: 0x0f2622, skin: 0xd8a878, accent: 0xffd451, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_51', name: 'Scuttle', shirt: 0x3a3a3a, pants: 0x141414, skin: 0xb07a4a, accent: 0xff5a6e, rarity: 2, price: 800, newDrop: true },
  { id: 's10_52', name: 'Channel Buoy', shirt: 0xff8f3d, pants: 0x3a1e08, skin: 0xf0c9a0, accent: 0xd8f4ff, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_53', name: 'Rope Walk', shirt: 0x9a8a6a, pants: 0x2b261a, skin: 0xe8b98a, accent: 0xffc844, rarity: 2, price: 800, newDrop: true },
  { id: 's10_54', name: 'Drowned Priest', shirt: 0x1a1e2e, pants: 0x0a0c14, skin: 0xd8cbb0, accent: 0xffd451, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_55', name: 'Shanty Man', shirt: 0x5a4a7a, pants: 0x1c1628, skin: 0xd8a878, accent: 0xc6ff4a, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_56', name: 'Squall Coat', shirt: 0x3a5a8a, pants: 0x121c2c, skin: 0xf0c9a0, accent: 0x5ce1ff, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_57', name: 'Black Shoal', shirt: 0x101418, pants: 0x07090b, skin: 0x9fd8c0, accent: 0x6dffd8, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_58', name: 'Keel Haul', shirt: 0x4a3a2e, pants: 0x1a1208, skin: 0xb07a4a, accent: 0xff9f6a, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_59', name: 'Brine Hound', shirt: 0x7a8a9a, pants: 0x242a30, skin: 0xd8a878, accent: 0x9fe8ff, rarity: 2, price: 800, newDrop: true },
  { id: 's10_60', name: 'Coral Debt', shirt: 0xff6f8a, pants: 0x3a1420, skin: 0xf0c9a0, accent: 0xffd451, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_61', name: 'Low Tide Lurk', shirt: 0x2f4a3a, pants: 0x0f1a14, skin: 0x9fd8a0, accent: 0x8dff5a, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_62', name: 'Stern Light', shirt: 0x3a3a5e, pants: 0x141420, skin: 0xe8b98a, accent: 0xffd23f, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_63', name: 'Salt Wife', shirt: 0xb8c4cc, pants: 0x2a3038, skin: 0xf0c9a0, accent: 0x7fe3ff, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_64', name: 'Weather Gauge', shirt: 0x6a7a6a, pants: 0x202820, skin: 0xd8a878, accent: 0xfff0b0, rarity: 2, price: 800, newDrop: true },
  { id: 's10_65', name: 'Chum', shirt: 0x8a3a3a, pants: 0x2b1010, skin: 0xb07a4a, accent: 0xff5a6e, rarity: 2, price: 800, newDrop: true },
  { id: 's10_66', name: 'Still Water', shirt: 0x4a6a8a, pants: 0x16202c, skin: 0xf0c9a0, accent: 0xd8f4ff, rarity: 2, price: 800, newDrop: true },
  { id: 's10_67', name: 'Trawler', shirt: 0x2f5e4a, pants: 0x0f2018, skin: 0xd8a878, accent: 0xffc844, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_68', name: 'Fog Signal', shirt: 0x9a9a8a, pants: 0x2a2a24, skin: 0xe8b98a, accent: 0xff8a3d, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_69', name: 'Reef Break', shirt: 0x1fa0a8, pants: 0x0d2a2c, skin: 0x9fd8c0, accent: 0xc6ff4a, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_70', name: 'Bitter Salt', shirt: 0x5e5e4a, pants: 0x1e1e16, skin: 0xb07a4a, accent: 0xffd451, rarity: 2, price: 800, newDrop: true },
  { id: 's10_71', name: 'Ferryman', shirt: 0x22262e, pants: 0x0c0e12, skin: 0xd8cbb0, accent: 0xffd23f, rarity: 4, price: 1500, newDrop: true },
  { id: 's10_72', name: 'Hull Breach', shirt: 0x3a4a5e, pants: 0x141a22, skin: 0xd8a878, accent: 0xff5a6e, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_73', name: 'Gale Watch', shirt: 0x5b7cff, pants: 0x141a2e, skin: 0xf0c9a0, accent: 0xd8f4ff, rarity: 3, price: 1200, newDrop: true },
  { id: 's10_74', name: 'Sinker', shirt: 0x2a3a3a, pants: 0x0e1414, skin: 0x9fd8c0, accent: 0x6dffd8, rarity: 2, price: 800, newDrop: true },
  { id: 's10_75', name: 'Final Depth', shirt: 0x121820, pants: 0x080a0e, skin: 0xd8a878, accent: 0x4ff0d0, rarity: 4, price: 1500, newDrop: true },
  /* the Season 10 pass: five outfits with no price, so the only way to hold
     one is to earn its tier — they never reach the item shop */
  { id: 's10b1', name: 'Castaway', shirt: 0x8a7a5a, pants: 0x2a2418, skin: 0xe8b98a, accent: 0xd8ff7a, rarity: 4 },
  { id: 's10b2', name: 'Tar Hand', shirt: 0x4a3a2a, pants: 0x1a1410, skin: 0xb07a4a, accent: 0xffb06a, rarity: 4 },
  { id: 's10b3', name: 'Neap Tide', shirt: 0x5fd0ff, pants: 0x123040, skin: 0xf0c9a0, accent: 0xffffff, rarity: 4 },
  { id: 's10b4', name: 'Fresh Wreck', shirt: 0x2f6a58, pants: 0x0f2620, skin: 0xd8a878, accent: 0xc6ff4a, rarity: 5 },
  { id: 's10b5', name: 'Grey Gull', shirt: 0xb8c4cc, pants: 0x2a3038, skin: 0xf0c9a0, accent: 0x7fe3ff, rarity: 5 },
];

/* ---- the item shop line ----
   Only five outfits are on sale at a time. The seventy-five new ones come up in
   order, five a day for fifteen days; once they are out the older ones return in
   a mix that is reshuffled every day. The line changes at 12:55 on the device's
   own clock — local time, never UTC and never a fixed Pacific hour. */
const SHOP_SLOTS = 5;
const SHOP_REFRESH_HOUR = 12;
const SHOP_REFRESH_MIN = 55;

/* The next local 12:55 as a real instant. Built from local calendar fields, so
   the browser applies the device's timezone and its daylight-saving rules; a
   device with no timezone is simply treated as UTC by the platform, which is
   still its own local time. */
function shopRefreshAt(now) {
  const d = new Date(now);
  const target = new Date(
    d.getFullYear(), d.getMonth(), d.getDate(),
    SHOP_REFRESH_HOUR, SHOP_REFRESH_MIN, 0, 0
  ).getTime();
  if (now < target) return target;
  return new Date(
    d.getFullYear(), d.getMonth(), d.getDate() + 1,
    SHOP_REFRESH_HOUR, SHOP_REFRESH_MIN, 0, 0
  ).getTime();
}

/* The local calendar day of an instant, as a stable integer. Using local year,
   month and day means one line per local day regardless of timezone offset or a
   23/25-hour daylight-saving day. */
function shopDayIndex(now) {
  const d = new Date(now);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}

/* The line in force now: the local day of the most recent 12:55 that passed. */
function shopCycle(now) {
  return shopDayIndex(shopRefreshAt(now - 86400000));
}

function shopLine(now) {
  const newOnes = SKINS.filter((s) => s.price && s.newDrop);
  const returns = SKINS.filter((s) => s.price && !s.newDrop);
  const day = shopCycle(now);
  // The first 12:55 a profile ever sees is its day one, so the new line starts
  // from the top for everyone instead of from wherever a fixed epoch left it.
  if (!profile.shopEpoch) { profile.shopEpoch = day; saveProfile(); }
  const rel = ((day - profile.shopEpoch) % 200 + 200) % 200;
  const newDays = Math.ceil(newOnes.length / SHOP_SLOTS);
  const line = [];
  if (rel < newDays) {
    // the new outfits, five a day in order
    for (let i = 0; i < SHOP_SLOTS; i++) {
      const s = newOnes[rel * SHOP_SLOTS + i];
      if (s) line.push(s);
    }
    if (line.length >= SHOP_SLOTS) return line;
    // the last of the new ones: the rest of the row is filled from the returns
    const filler = returns.slice();
    const rng = mulberry32(9000 + day);
    for (let i = filler.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = filler[i]; filler[i] = filler[j]; filler[j] = t;
    }
    for (let i = 0; i < filler.length && line.length < SHOP_SLOTS; i++) {
      if (line.indexOf(filler[i]) < 0) line.push(filler[i]);
    }
    return line;
  }
  // out of new ones: the older outfits come back, reshuffled daily
  const pool = returns.slice();
  const rng = mulberry32(7000 + rel);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = pool[i]; pool[i] = pool[j]; pool[j] = t;
  }
  return pool.slice(0, SHOP_SLOTS);
}

/* The Season 10 pass: ten tiers, five of them V-Bucks and five of them the
   season's own outfits. It pays back the 1000 it costs across the V-Bucks
   tiers, under the same 3000 ceiling as the wallet. */
const BP_TIERS = [
  { xp: 250, type: 'vb', amount: 100, name: '100 V-BUCKS' },
  { xp: 500, type: 'skin', id: 's10b1', name: 'Castaway' },
  { xp: 800, type: 'vb', amount: 150, name: '150 V-BUCKS' },
  { xp: 1100, type: 'skin', id: 's10b2', name: 'Tar Hand' },
  { xp: 1450, type: 'vb', amount: 200, name: '200 V-BUCKS' },
  { xp: 1800, type: 'skin', id: 's10b3', name: 'Neap Tide' },
  { xp: 2200, type: 'vb', amount: 250, name: '250 V-BUCKS' },
  { xp: 2600, type: 'skin', id: 's10b4', name: 'Fresh Wreck' },
  { xp: 3000, type: 'vb', amount: 300, name: '300 V-BUCKS' },
  { xp: 3500, type: 'skin', id: 's10b5', name: 'Grey Gull' },
];
const BP_COST = 1000;
const PROFILE_KEY = 'stormfall.profile.v1';

/* The pass and the ranks are per-season: this is the season the profile is
   saved against, so a new one renews the pass (unbought, tier 0) and wipes the
   two ladders. It reads VERSION, so a season cannot ship under an old key. */
const SEASON = VERSION.season;

/* The two ladders only soft-reset when this is bumped on purpose, so a season
   change renews the pass without taking anybody's rank with it. */
const RANK_SEASON = 'season-10';

const TOURNEY_GAMES = 3;

/* Easier modes pay less: the prize is the tournament's base times this. */
const TOURNEY_MODE_MULT = { br: 1, reload: 0.85, blitz: 0.7, gungame: 0.8, duos: 1.15 };

const TOURNAMENTS = [
  { id: 'rookie', name: 'ROOKIE CUP', modes: ['br', 'blitz', 'reload'], tier: 0, prize: 750, qualify: 8, field: 12 },
  { id: 'blitzbrawl', name: 'BLITZ BRAWL', modes: ['blitz', 'gungame'], tier: 0, prize: 1200, qualify: 6, field: 10 },
  { id: 'reloadrush', name: 'RELOAD RUSH', modes: ['reload', 'br'], tier: 1, prize: 2000, qualify: 5, field: 10 },
  { id: 'duoduel', name: 'DUO DUEL', modes: ['duos', 'reload'], tier: 2, prize: 3000, qualify: 4, field: 8 },
  { id: 'gunguantlet', name: 'GUN GAUNTLET', modes: ['gungame', 'duos'], tier: 3, prize: 4500, qualify: 3, field: 8 },
  { id: 'diamondinvite', name: 'DIAMOND INVITATIONAL', modes: ['br', 'reload'], tier: 4, prize: 6000, qualify: 2, field: 8 },
  { id: 'eliteseries', name: 'ELITE SERIES', modes: ['br', 'duos', 'gungame'], tier: 5, prize: 8000, qualify: 2, field: 8 },
  { id: 'championcircuit', name: 'CHAMPION CIRCUIT', modes: ['br', 'duos'], tier: 6, prize: 12000, qualify: 1, field: 8 },
  { id: 'unrealmasters', name: 'UNREAL MASTERS', modes: ['br', 'duos'], tier: 7, prize: 20000, qualify: 1, field: 8 },
  { id: 'ascendantseries', name: 'ASCENDANT SERIES', modes: ['br', 'duos'], tier: 8, prize: 40000, qualify: 1, field: 8 },
  { id: 'celestialcup', name: 'CELESTIAL CUP', modes: ['br', 'duos'], tier: 9, prize: 65000, qualify: 1, field: 8 },
  { id: 'eternalchampionship', name: 'ETERNAL CHAMPIONSHIP', modes: ['br', 'duos', 'reload'], tier: 10, prize: 100000, qualify: 1, field: 8 },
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
/* The wallet holds three thousand and no more: the chip reads CAP at the top. */
const VB_CAP = 3000;
/* Set when a saved profile is loaded from another season: the pass and the
   ranks were just renewed, and the boot says so once. */
let passRenewedThisLoad = false;

function defaultProfile() {
  return {
    vbucks: 0, vbReset: VB_RESET_ID, owned: ['default'], equipped: 'default',
    battlePass: false, bpXp: 0, claimed: [], deepPearl: false,
    tokenPending: false, tokenOfferMin: false,
    pearlCycle: 0,
    infiniteLevel: 0,
    freeShop: null,
    sprites: {}, sprite: '', spritePicked: false,
    pocket: 'shock',
    rankRp: 0,
    reloadRp: 0,
    cash: 0,
    tourney: null,
    tourneyModes: {},
    mods: {},
    season: SEASON,
    rankSeason: RANK_SEASON,
    banUntil: 0,
    keys: {},
    settings: { sens: 1, fps: false, dmg: true, autoSprint: false, perf: false, motion: false },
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
        // the wallet holds three thousand wherever a profile is loaded from,
        // the account's included, so a balance over the cap lands at the cap
        base.vbucks = clamp(Math.floor(p.vbucks || 0), 0, VB_CAP);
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
        base.settings = Object.assign({ sens: 1, fps: false, dmg: true, autoSprint: false, motion: false }, p.settings || {});
        base.keys = (p.keys && typeof p.keys === 'object') ? p.keys : {};
        base.sprites = (p.sprites && typeof p.sprites === 'object') ? p.sprites : {};
        base.sprite = typeof p.sprite === 'string' ? p.sprite : '';
        base.spritePicked = !!p.spritePicked;
        base.deepPearl = !!(p.deepPearl || p.pirateToken);
        // which shop cycle the last pearl was found in: one pearl per refresh,
        // and the record follows the account
        base.pearlCycle = Math.max(0, Math.floor(p.pearlCycle || 0));
        // wins in the infinite run: it only ever climbs, and it follows the account
        base.infiniteLevel = Math.max(0, Math.floor(p.infiniteLevel || 0));
        // a pearl held on the account waits on every machine, not just this one
        base.tokenPending = !!p.tokenPending;
        base.tokenOfferMin = !!p.tokenOfferMin;
        // the pearl's free line is kept only while its 12:55 still holds
        base.freeShop = normalizeFreeShop(p.freeShop);
        if (p.season === SEASON) {
          base.battlePass = !!p.battlePass;
          base.bpXp = Math.max(0, p.bpXp || 0);
          base.claimed = Array.isArray(p.claimed) ? p.claimed : [];
        } else {
          // the pass renews with the season; the ranks do not
          if (p.season !== undefined) passRenewedThisLoad = true;
        }
        // The two ladders soft-reset only when RANK_SEASON is bumped on
        // purpose. A save with no key yet, or with the current one, keeps
        // its RP: a season change on its own never took a rank.
        if (p.rankSeason && p.rankSeason !== RANK_SEASON) {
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
if (profile.vbucks > VB_CAP) profile.vbucks = VB_CAP;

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
  renderTokenOffer();
  const el = document.getElementById('vbAmount');
  if (el) el.textContent = String(profile.vbucks);
  const capEl = document.getElementById('vbCap');
  if (capEl) capEl.classList.toggle('hide', profile.vbucks < VB_CAP);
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
  const switches = {
    perfSwitch: 'perf', sprintSwitch: 'autoSprint',
    fpsSwitch: 'fps', dmgSwitch: 'dmg', motionSwitch: 'motion',
  };
  Object.keys(switches).forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.setAttribute('aria-checked', settingOn(switches[id]) ? 'true' : 'false');
  });
  // the sensitivity slider reads and writes the same multiplier the look uses
  const range = document.getElementById('sensRange');
  const val = document.getElementById('sensVal');
  const s = lookScale();
  if (range) range.value = String(Math.round(s * 100));
  if (val) val.textContent = s.toFixed(2) + '×';
  const fpsTag = document.getElementById('fpsTag');
  if (fpsTag) fpsTag.classList.toggle('hide', !settingOn('fps'));
  const stateEl = document.getElementById('settingsState');
  if (stateEl) stateEl.textContent = settingOn('perf') ? 'GRAPHICS: PERFORMANCE' : 'GRAPHICS: STANDARD';
}

/* The look multiplier: one number for the mouse and the thumb alike. */
function lookScale() {
  const s = profile.settings && profile.settings.sens;
  return s ? clamp(s, 0.5, 2) : 1;
}

function applyOpts() {
  document.body.classList.toggle('perf', settingOn('perf'));
  document.body.classList.toggle('less-motion', settingOn('motion'));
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
const fpsSwitchEl = document.getElementById('fpsSwitch');
if (fpsSwitchEl) fpsSwitchEl.addEventListener('click', () => setSetting('fps', !settingOn('fps')));
const dmgSwitchEl = document.getElementById('dmgSwitch');
if (dmgSwitchEl) dmgSwitchEl.addEventListener('click', () => setSetting('dmg', !settingOn('dmg')));
const motionSwitchEl = document.getElementById('motionSwitch');
if (motionSwitchEl) motionSwitchEl.addEventListener('click', () => setSetting('motion', !settingOn('motion')));

const sensRangeEl = document.getElementById('sensRange');
if (sensRangeEl) {
  sensRangeEl.addEventListener('input', () => {
    profile.settings = profile.settings || {};
    profile.settings.sens = clamp(parseInt(sensRangeEl.value, 10) / 100, 0.5, 2);
    const val = document.getElementById('sensVal');
    if (val) val.textContent = lookScale().toFixed(2) + '×';
  });
  sensRangeEl.addEventListener('change', () => { saveProfile(); sfx('switch'); });
}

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
  // a full lobby pays more per kill: half again at forty players, a fifth at
  // thirty, nothing extra at twenty
  const gain = Math.max(1, Math.round(n * (1 + 0.5 * lobbyRankBonus())));
  state.rpPoints += gain;
  showPointsCard(gain, label, detail, 'rp');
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
  const bonus = 1 + 0.5 * lobbyRankBonus();
  if (isRankedReload()) return Math.round((place === 1 ? 60 : place <= 5 ? 20 : 0) * bonus);
  return Math.round((place === 1 ? 75 : place <= 5 ? 20 : 0) * bonus);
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
  profile.vbucks = Math.min(VB_CAP, profile.vbucks + o.vb);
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
/* The card is drawn from the same seeded look the 3D rig is built from: the
   id decides the hair, the headwear, the face, the kit and the mark, so a card
   in the locker, the shop, the podium or the crash screen is the outfit you
   will actually be seen wearing — not three colours. */
function miniHTML(sk) {
  const look = lookFor(sk && sk.id);
  const hex = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0');
  const skinCss = hex(sk && sk.skin != null ? sk.skin : 0xe8b98a);
  const shirtCss = hex(sk && sk.shirt != null ? sk.shirt : 0x2f7fd8);
  const pantsCss = hex(sk && sk.pants != null ? sk.pants : 0x2a3342);
  const accentCss = hex(sk && sk.accent != null ? sk.accent : 0x1b2a40);

  // ---- kit: the pack and the cape hang behind the body, the plates on the shoulders
  let kit = '';
  if (look.kit === 'pack' || look.kit === 'pack-cape') kit += '<i class="mPack"></i>';
  if (look.kit === 'cape' || look.kit === 'pack-cape') {
    kit += '<i class="mCape" style="background:' + accentCss + '"></i>';
  }
  if (look.kit === 'shoulders' || look.kit === 'pack-cape') {
    kit += '<i class="mPad l" style="background:' + accentCss + '"></i>' +
      '<i class="mPad r" style="background:' + accentCss + '"></i>';
  }

  // ---- hair: a cap over the crown, and what falls past it at the back
  let back = '';
  let hair = '';
  if (look.hair !== 'bald') {
    if (look.hair === 'long' || look.hair === 'braid' || look.hair === 'bun') {
      back = '<i class="mBack"></i>';
    }
    hair = '<i class="mHair" style="background:' + accentCss + '"></i>';
  }
  const hat = look.hat === 'none'
    ? ''
    : '<i class="mHat" style="background:' + accentCss + '"></i>';

  // ---- the face, worn the way the rig wears it
  let face;
  if (look.face === 'paint') {
    face = '<i class="mFace" style="background:#14181f"></i>' +
      '<i class="mPaint" style="background:' + accentCss + '"></i>';
  } else if (look.face === 'visor') {
    face = '<i class="mFace" style="background:#0a0f16"></i>';
  } else if (look.face === 'mask') {
    face = '<i class="mFace" style="background:' + accentCss + '"></i>';
  } else if (look.face === 'goggles') {
    face = '<i class="mFace" style="background:#9fe8ff"></i>';
  } else {
    face = '<i class="mFace" style="background:#14181f"></i>';
  }

  // ---- the mark a handful of outfits carry
  let mark = '';
  if (look.special === 'halo') mark = '<i class="mHalo" style="background:' + accentCss + '"></i>';
  else if (look.special === 'horns') mark = '<i class="mHorns" style="background:#d8cbb0"></i>';
  else if (look.special === 'eyepatch') mark = '<i class="mPatch"></i>';
  else if (look.special === 'crest') mark = '<i class="mCrest" style="background:' + accentCss + '"></i>';
  else if (look.special === 'scarf') mark = '<i class="mScarf" style="background:' + accentCss + '"></i>';
  else if (look.special === 'bandolier') mark = '<i class="mBelt"></i>';

  return '<div class="mini b-' + look.build + '">' + kit +
    '<i class="mLegs" style="background:' + pantsCss + '"></i>' +
    '<i class="mBody" style="background:' + shirtCss + '"></i>' +
    back +
    '<i class="mHead" style="background:' + skinCss + '"></i>' +
    face + hair + hat + mark +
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

/* The clock under the shop head, and the swap when the line runs out. */
let shopCycleShown = null;

function updateShopTimer() {
  const now = Date.now();
  const left = Math.max(0, shopRefreshAt(now) - now);
  const el = document.getElementById('shopTimer');
  if (el) {
    const total = Math.floor(left / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const pad = (n) => (n < 10 ? '0' + n : String(n));
    const txt = (h > 0 ? h + 'H ' : '') + pad(m) + 'M ' + pad(s) + 'S';
    if (el.textContent !== txt) el.textContent = txt;
  }
  const c = shopCycle(now);
  if (shopCycleShown === null) { shopCycleShown = c; return; }
  if (shopCycleShown === c) return;
  // 12:55 has passed: the next five are on sale, and the pearl's free line
  // died with the old one — what was not taken then costs its price again
  shopCycleShown = c;
  const hadFree = !!profile.freeShop;
  if (hadFree) {
    profile.freeShop = null;
    saveProfile();
  }
  renderShop();
  sfx('reload');
  toast(hadFree ? 'ITEM SHOP · A NEW LINE IS IN · THE FREE ONE HAS ENDED' : 'ITEM SHOP · A NEW LINE IS IN', 'sub');
}

/* The shop clock runs on the lobby as well as in a match, so the line turns
   over while the menus are open and the countdown is never a frozen dash. */
setInterval(updateShopTimer, 500);

function renderShop() {
  const grid = document.getElementById('shopGrid');
  renderTokenOffer();
  if (!grid) return;
  grid.innerHTML = '';
  const pool = shopLine(Date.now());
  for (let i = 0; i < pool.length; i++) {
    const sk = pool[i];
    const owned = ownsSkin(sk.id);
    const free = skinIsFree(sk.id);
    const d = document.createElement('div');
    d.className = 'card' + (owned ? ' equipped' : '');
    d.innerHTML =
      '<div class="rarBar" style="background:' + RARITY[sk.rarity].color + '"></div>' +
      miniHTML(sk) +
      '<div class="cName">' + sk.name + '</div>' +
      '<div class="cType">' + (sk.newDrop ? '<span class="cNew">NEW</span>' : '') + RARITY[sk.rarity].name + ' OUTFIT</div>' +
      '<div class="cFoot"><button class="cardBtn ' + (owned ? '' : 'buy') + '"' +
      (owned ? ' disabled' : '') + '>' +
      (owned ? 'OWNED' : free ? 'REDEEM · FREE' : 'BUY · ' + sk.price) + '</button></div>';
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
  // The pearl's gift: no V-Bucks, but each one is redeemed in a click of its
  // own, and the right to it dies at the next 12:55. Once taken it is yours.
  if (skinIsFree(id)) {
    profile.owned.push(id);
    const f = freeShopRight();
    if (f) {
      f.ids = f.ids.filter((t) => t !== id);
      if (!f.ids.length) profile.freeShop = null;
    }
    saveProfile();
    refreshWallet();
    renderShop();
    renderLocker();
    sfx('purchase');
    playReveal({
      kicker: 'DEEP PEARL · TODAY',
      title: 'REDEEMED',
      name: sk.name,
      sub: RARITY[sk.rarity].name + ' OUTFIT · FREE, AND YOURS FOR GOOD',
      art: miniHTML(sk),
    });
    return;
  }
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
    kicker: 'SEASON ' + VERSION.season,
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
      profile.vbucks = Math.min(VB_CAP, profile.vbucks + t.amount);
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
   The chest find: one chest in a hundred. Picked up it sits in your boon slots
   and only pays out on a win, so it has to be earned. A win makes the five on
   sale that day free to redeem — each one still has to be taken from the shop
   in a click of its own, and each one taken is yours for good. The offer dies
   with the line at 12:55: what was not taken by then costs its price again.
   Kept in the profile with the pearl flag, so the find is remembered. */
function freeShopRight() {
  const f = profile.freeShop;
  if (!f || !Array.isArray(f.ids) || !f.ids.length) return null;
  if (Date.now() >= (f.until || 0)) return null;
  return f;
}

/* Is this outfit on today's line, and free to take before the next 12:55? */
function skinIsFree(id) {
  const f = freeShopRight();
  return !!(f && f.ids.indexOf(id) >= 0 && !ownsSkin(id));
}

/* What a pearl would make free right now: today's line, and only today's. */
function freeShopNow() {
  const ids = [];
  const line = shopLine(Date.now());
  for (let i = 0; i < line.length; i++) {
    const sk = line[i];
    if (!sk.price || ownsSkin(sk.id)) continue;
    if (ids.indexOf(sk.id) < 0) ids.push(sk.id);
  }
  return ids;
}

/* The pearl is held on the account, not spent where it is found: picking it up
   keeps it, and the store asks what to do with it. "Later" parks the offer in
   the corner of the menu until it is spent, so a find is never lost to a panel
   that was closed. Both flags live in the profile, so the offer follows the
   account onto any machine. */
function tokenHeld() {
  return !!profile.tokenPending;
}

function renderTokenOffer() {
  const card = document.getElementById('tokenOffer');
  const chip = document.getElementById('tokenChip');
  if (!card || !chip) return;
  const held = tokenHeld();
  const parked = held && !!profile.tokenOfferMin;
  card.classList.toggle('hide', !held || parked);
  chip.classList.toggle('hide', !held || !parked);
  if (parked) {
    const icon = document.getElementById('tcIcon');
    if (icon && !icon.innerHTML) icon.innerHTML = GUN_ICONS.token;
  }
}

/* Picked out of a chest: the pearl is yours, and the store will ask. */
function claimDeepPearl() {
  profile.deepPearl = true;
  profile.tokenPending = true;
  profile.tokenOfferMin = false;
  // stamp the shop cycle this pearl belongs to, so the next chest in this cycle
  // cannot hide a second one
  profile.pearlCycle = shopCycle(Date.now());
  saveProfile();
  refreshWallet();
  renderShop();
  renderTokenOffer();
  sfx('bpBuy');
  shake(0.3);
  playReveal({
    kicker: 'DEEP PEARL · FOUND',
    title: 'IT IS YOURS TO SPEND',
    name: 'HOLD ON TO IT',
    sub: 'ACTIVATE IT IN THE STORE · OR LATER, FROM THE CORNER',
    art: GUN_ICONS.token,
  });
  toast('DEEP PEARL · ACTIVATE IT IN THE STORE', 'sub');
}

/* Spend it: today's line goes free to redeem, until the next 12:55. */
function activateDeepPearl() {
  if (!account.signedIn) { toast('SIGN IN TO ACTIVATE THE PEARL', 'sub'); return; }
  const ids = freeShopNow();
  if (!ids.length) {
    // nothing on today's line is left to take: the pearl keeps for the next one
    toast('TODAY\'S LINE IS ALREADY YOURS · KEEP IT', 'sub');
    return;
  }
  profile.deepPearl = true;
  profile.tokenPending = false;
  profile.tokenOfferMin = false;
  profile.freeShop = { until: shopRefreshAt(Date.now()), ids: ids };
  saveProfile();
  refreshWallet();
  renderShop();
  renderLocker();
  renderTokenOffer();
  sfx('bpBuy');
  shake(0.3);
  playReveal({
    kicker: 'DEEP PEARL · ACTIVATED',
    title: 'TODAY IS FREE',
    name: ids.length + (ids.length === 1 ? ' OUTFIT' : ' OUTFITS'),
    sub: 'REDEEM THEM BEFORE 12:55 · WHAT YOU TAKE IS YOURS',
    art: GUN_ICONS.token,
  });
  toast('DEEP PEARL · TODAY\'S SHOP IS FREE TO REDEEM', 'sub');
}

/* Park it: the card folds away and the offer waits in the corner. */
function parkDeepPearl() {
  if (!tokenHeld() || profile.tokenOfferMin) return;
  profile.tokenOfferMin = true;
  saveProfile();
  renderTokenOffer();
  sfx('switch');
  toast('DEEP PEARL · KEPT FOR LATER, IN THE CORNER', 'sub');
}

/* The offer comes back out of the corner when it is tapped. */
function unparkDeepPearl() {
  if (!tokenHeld() || !profile.tokenOfferMin) return;
  profile.tokenOfferMin = false;
  saveProfile();
  renderTokenOffer();
  sfx('switch');
}

/* Kept in place of the old instant redeem, so an older call site still works. */
function redeemDeepPearl() {
  claimDeepPearl();
}
document.getElementById('toNow').addEventListener('click', activateDeepPearl);
document.getElementById('toLater').addEventListener('click', parkDeepPearl);
document.getElementById('toMin').addEventListener('click', parkDeepPearl);
document.getElementById('tokenChip').addEventListener('click', unparkDeepPearl);

/* A saved gift: only ids that exist, and only while the line still holds. */
function normalizeFreeShop(f) {
  if (!f || typeof f !== 'object') return null;
  const until = Math.max(0, Math.floor(f.until || 0));
  if (until <= Date.now()) return null;
  const ids = [];
  const list = Array.isArray(f.ids) ? f.ids : [];
  for (let i = 0; i < list.length; i++) {
    const id = list[i];
    if (typeof id !== 'string') continue;
    const sk = skinById(id);
    if (!sk || sk.id !== id) continue;
    if (ids.indexOf(id) < 0) ids.push(id);
  }
  if (!ids.length) return null;
  return { until: until, ids: ids };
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
  if (tab === 'mp') mpRoomsRefresh();
  if (tab === 'admin') renderAdmin();
  refreshWallet();
  if (tab !== 'play') sfx('switch');
}

document.querySelectorAll('.tab').forEach((t) => {
  t.addEventListener('click', () => switchTab(t.dataset.tab));
});
document.querySelectorAll('[data-back]').forEach((b) => {
  b.addEventListener('click', () => {
    // the launcher's Store page is this page in an iframe: BACK goes back to
    // the launcher instead of the lobby
    if (document.body.classList.contains('launcherShell')) { backToLauncher(); return; }
    switchTab('play');
  });
});

/* The launcher's Store page: this page in an iframe, trimmed to the panel —
   the class is set before boot() runs, and the panel it opens is picked in
   boot, after the lobby's switchTab('play'). */
if (/launcher=1/.test(location.search)) document.body.classList.add('launcherShell');

function backToLauncher() {
  try {
    if (window.parent && window.parent !== window) window.parent.postMessage('stormfall:launcher-back', '*');
  } catch (err) { /* not in a frame */ }
}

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
    const col = it ? itemColor(it) : 'transparent';
    d.style.setProperty('--rar', col);
    if (it) {
      // the plate is the item's own colour: a gun wears its rarity, a heal or
      // a grenade its tint, so the grid reads before a single label does
      d.style.setProperty('--rarBg',
        'linear-gradient(180deg, ' + rgbaOf(col, 0.42) + ', ' + rgbaOf(col, 0.16) +
        ' 58%, rgba(6,11,18,.94))');
    }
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

/* ---------------- safety notice ----------------
   Every cold start opens on this before the gate or the lobby. The button is
   dead for five full seconds, so the notice cannot be skipped unseen. */
function showSafetyNotice(done) {
  const el = document.getElementById('safetyNotice');
  const btn = document.getElementById('snContinue');
  if (!el || !btn) { if (done) done(); return; }
  el.classList.remove('hide');
  el.scrollTop = 0;
  btn.disabled = true;
  let t = 5;
  btn.textContent = 'CONTINUE IN ' + t;
  const note = el.querySelector('.snCount');
  if (note) note.textContent = 'THE BUTTON OPENS IN 5 SECONDS';
  const iv = setInterval(() => {
    t--;
    if (t <= 0) {
      clearInterval(iv);
      btn.disabled = false;
      btn.textContent = 'CONTINUE — I UNDERSTAND';
      // the count is over: the line under the button says what is true now
      if (note) note.textContent = 'THIS NOTICE CANNOT BE SKIPPED';
    } else {
      btn.textContent = 'CONTINUE IN ' + t;
      if (note) note.textContent = 'THE BUTTON OPENS IN ' + t + ' SECOND' + (t === 1 ? '' : 'S');
    }
  }, 1000);
  btn.onclick = () => {
    if (btn.disabled) return;
    clearInterval(iv);
    el.classList.add('hide');
    if (done) done();
  };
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
  if (seasonIsClosed()) { showSeasonClosed(); return; }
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
  // in a party only the host starts, and only once both players are ready
  if (partyInParty()) {
    if (!net.isHost) {
      toast('THE HOST STARTS THE MATCH', 'sub');
      sfx('reload');
      return;
    }
    if (!party.hostReady || !party.guestReady) {
      toast('BOTH PLAYERS MUST BE READY', 'sub');
      sfx('reload');
      return;
    }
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
const partyReadyEl = document.getElementById('partyReadyBtn');
if (partyReadyEl) partyReadyEl.addEventListener('click', partyToggleReady);

document.getElementById('againBtn').addEventListener('click', () => backToMenu());
/* ---- the hold ----
   Escape releases the mouse and offers the way out. A match cannot pause (a
   friend is in the same world), so the island keeps running behind the card
   and comes back the moment it is dismissed. */
function holdInMatch() {
  return state.phase === 'play' || state.phase === 'drop' ||
    state.phase === 'staging' || state.phase === 'bus';
}

function openHold() {
  const card = document.getElementById('holdCard');
  if (!card || !holdInMatch()) return;
  document.getElementById('holdAsk').classList.add('hide');
  document.getElementById('holdMain').classList.remove('hide');
  card.classList.remove('hide');
  input.fire = false;
  aimDown = false;
  input.fwd = 0;
  input.right = 0;
  if (document.pointerLockElement) document.exitPointerLock();
}

function closeHold() {
  const card = document.getElementById('holdCard');
  if (card) card.classList.add('hide');
}

document.getElementById('quitBtn').addEventListener('click', () => {
  openHold();
});

document.getElementById('holdResume').addEventListener('click', () => {
  closeHold();
  audioInit();
  lockPointer();
});

document.getElementById('holdLeave').addEventListener('click', () => {
  const ask = document.getElementById('holdAsk');
  const main = document.getElementById('holdMain');
  if (ask) ask.classList.remove('hide');
  if (main) main.classList.add('hide');
});

document.getElementById('holdStay').addEventListener('click', () => {
  const ask = document.getElementById('holdAsk');
  const main = document.getElementById('holdMain');
  if (ask) ask.classList.add('hide');
  if (main) main.classList.remove('hide');
});

document.getElementById('holdGo').addEventListener('click', () => {
  closeHold();
  backToMenu();
});

/* Escape: whatever overlay is up takes the key, and the bare match opens the
   hold instead. */
window.addEventListener('keydown', (e) => {
  if (e.code !== 'Escape') return;
  const showing = (id) => {
    const el = document.getElementById(id);
    return !!el && !el.classList.contains('hide');
  };
  if (showing('holdCard')) {
    const ask = document.getElementById('holdAsk');
    if (ask && !ask.classList.contains('hide')) {
      ask.classList.add('hide');
      document.getElementById('holdMain').classList.remove('hide');
      return;
    }
    closeHold();
    return;
  }
  if (!holdInMatch() || state.deathCine || state.ended) return;
  if (showing('inv') || showing('vend') || showing('report') || showing('rankRecap') ||
      showing('accountGate') || showing('adminGate') || showing('whatsNew') ||
      showing('seasonClosed') || showing('safetyNotice') || showing('rareFind')) return;
  openHold();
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
  if (!player.alive || player.dropping || player.knocked || (player.driving && !player.rider) || player.inBus ||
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
  // the kill cam holds its slow speed for a moment before the world runs again
  if (state.timeScale < 1) {
    const ramp = (state.killCam && state.killCam.t < 1.9) ? 0 : dtBase * 0.5;
    state.timeScale = Math.min(1, state.timeScale + ramp);
  }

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
    updateLava(dt);
    updateAntiCheat(dtBase);
    renderer.render(scene, camera);
    return;
  }

  // The fitting picker holds the match: nothing steps while the card is up, so
  // choosing a fitting is not done with a bot shooting at you.
  if (fitPickerOpen) {
    updateHUD();
    renderer.render(scene, camera);
    return;
  }

  state.time += dt;

  // THE GULAG: the room is its own small fight, so the island's own updates sit
  // this frame out while it runs
  if (gulag.active) {
    updateGulag(dt);
    updatePlayer(dt);
    if (gulag.phase === 'fight') handleCombatInput();
    else input.fireJust = false;
    updateCamera(dt);
    updateNameplates();
    updateFX(dt);
    updateDamageNumbers();
    updateCorpses(dt);
    updateCrosshair(dt);
    updateSun();
    updateHUD();
    renderer.render(scene, camera);
    return;
  }

  if (state.phase === 'staging' && state.time >= state.stageEnd) startBus();
  if (bus) updateBus(dt);
  if (state.phase === 'drop' && !player.dropping) state.phase = 'play';

  updatePlayer(dt);
  if (player.gulagDrop && player.onGround) gulagLanded();
  updateSpaceCine(dt);
  updateKnock(dt);
  updateCamera(dt);
  updateNameplates();
  updateLastFoe();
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
  updateGunRoll(dt);
  updateTide(dt);
  updateSeaMotion(dt);
  updateBreath(dt);
  updateAnomaly(dt);
  updateVehicles(dt);
  updateLava(dt);
  updateAimLock(dt);
  updateLockMark();
  updateBossBars();
  updateChests(dt);
  updatePendingDrops(dt);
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
  // the frame chip, twice a second, only while it is switched on
  fpsClock += dt;
  fpsFrames++;
  if (fpsClock >= 0.5) {
    const chip = document.getElementById('fpsTag');
    if (chip && !chip.classList.contains('hide')) {
      chip.textContent = Math.round(fpsFrames / fpsClock) + ' FPS';
    }
    fpsClock = 0;
    fpsFrames = 0;
  }
  updateAntiCheat(dtBase);

  if (state.phase === 'play' && !player.alive && !state.ended && !playerWaiting()) {
    endMatch(false, player.lastHitBy || 'The Storm');
  }

  updateNetLink();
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
  friendName: '',
  hostAlive: false,
  hostKnocked: false,
  hostYaw: 0,
  hostHp: 0,
  hostShield: 0,
  hostPos: new THREE.Vector3(),
  botShots: [],       // shots fired by the host's bots, for the friend to draw
  lastSnapAt: 0,      // the host's clock on the last snapshot, for lag comp
  guestAt: 0,         // when the friend's own screen last sent its state
  snapArrivedAt: 0,    // when the last snapshot arrived here, on this clock
};

function netSend(obj) {
  if (!net.conn) return;
  try {
    const s = JSON.stringify(obj);
    net.conn.send(s);
  } catch (e) { /* ignore */ }
}

function mpStatus(t) {
  const el = document.getElementById('mpStatus');
  if (el) el.textContent = t;
}

function netWireChannel(channel, mode) {
  net.mode = mode;
  net.conn = channel;
  // the relay calls these itself: onopen once a friend is in, onmessage for
  // each message, onclose when the room is gone
  channel.onopen = () => netOnOpen();
  channel.onmessage = (d) => netOnData(d);
  channel.onclose = () => netDisconnected();
  channel.onpeerleft = () => { if (net.isHost) hostPeerLeft(); else netDisconnected(); };
}

function applyNetQuality() {
  applyGraphics();
}

function netOnOpen() {
  if (net.connected) return;
  net.connected = true;
  applyNetQuality(true);
  mpStatus(net.isHost ? 'HOST · FRIEND CONNECTED' : 'JOINED · CONNECTED');
  // the directory shows the room as full while a friend is in it
  if (net.isHost) mpRoomTouch(2);
  netSend({ t: 'hello', skin: profile.equipped, name: account.signedIn ? account.name : '' });
  toast(net.isHost ? 'FRIEND CONNECTED' : 'CONNECTED TO HOST', 'sub');
  sfx('unlock');
  // a fresh party starts unready, and the host cannot sit on a broken mode
  party.hostReady = false;
  party.guestReady = false;
  if (net.isHost) {
    if (!partyModeOk(state.mode)) setMode('br');
    partySendState();
  } else {
    netSend({ t: 'ready', ready: false });
  }
  renderParty();
}

function netDisconnected() {
  // a host whose socket is gone must not leave a dead room in the directory
  if (net.isHost) mpRoomClose();
  // a friend who drops mid-match goes out of it rather than standing still
  if (state.partyDuo && (state.phase === 'play' || state.phase === 'drop')) {
    const m = bots[0];
    if (m && m.remote && m.alive) killBot(m, 'DISCONNECTED');
  }
  net.connected = false;
  net.conn = null;
  net.guest = null;
  // no friend, no party: a match started now is a solo one
  state.partyDuo = false;
  state.partyTeam = false;
  net.hostAlive = false;
  net.hostKnocked = false;
  applyNetQuality(false);
  mpStatus('DISCONNECTED');
  const btn = document.getElementById('playBtn');
  if (btn) btn.disabled = false;
  if (net.remoteRig) net.remoteRig.group.visible = false;
  partyReset();
}

function netOnData(raw) {
  let msg = raw;
  if (typeof raw === 'string') {
    try { msg = JSON.parse(raw); } catch (e) { return; }
  }
  if (!msg || !msg.t) return;
  // Anything from the other side is a beat: the lag is silence from them, not a
  // particular kind of message, so every kind stamps the clock.
  if (net.isHost) net.guestAt = Date.now();
  else net.snapArrivedAt = Date.now();
  switch (msg.t) {
    case 'hello':
      net.remoteSkin = msg.skin || 'default';
      net.friendName = String(msg.name || '').slice(0, 16);
      mpStatus(net.isHost ? 'HOST · FRIEND READY' : 'JOINED');
      break;
    case 'ready':
      // the friend's own ready switch
      party.guestReady = !!msg.ready;
      renderParty();
      break;
    case 'party':
      // the host's mode and its ready switch
      if (!net.isHost) {
        party.hostReady = !!msg.hostReady;
        if (typeof msg.mode === 'string' && partyModeOk(msg.mode) && msg.mode !== state.mode) {
          party.applying = true;
          setMode(msg.mode);
          party.applying = false;
        }
        renderParty();
      }
      break;
    case 'start': startGuestMatch(msg); break;
    case 'in': net.guest = msg; net.guestAt = Date.now(); break;
    case 'mhurt': {
      // the host's bots hit you: their numbers, your own armour and boons, and
      // the direction the shot came from for the hit indicator
      const from = Array.isArray(msg.p) ? new THREE.Vector3(msg.p[0], msg.p[1], msg.p[2]) : null;
      hurtPlayer(Math.max(1, Math.round(msg.dmg || 1)), String(msg.by || 'Friend'), false, from);
      break;
    }
    case 'mdead': {
      // the friend is out: the mate slot on this screen goes with them
      const m = bots[0];
      if (state.partyDuo && net.isHost && m && m.remote && m.alive) killBot(m, String(msg.by || 'Storm'));
      break;
    }
    case 'hostOut':
      // the host is out of a free-for-all party: their body leaves this
      // screen, and this one plays on for its own placement
      net.hostAlive = false;
      net.hostKnocked = false;
      if (net.remoteRig) net.remoteRig.group.visible = false;
      checkMatchEnd();
      break;
    case 'snap': netApplySnapshot(msg); break;
    case 'shot': hostResolveShot(msg); break;
    case 'shotres': guestShotResult(msg); break;
    case 'wall':
      // a wall the friend put down: the same piece in the same place
      if (msg.spec && msg.spec.kind === 'wall') placeWall(msg.spec, 0xb98a53, false, msg.syncId);
      else if (msg.spec && msg.spec.kind === 'floor') placeFloor(msg.spec, 0xb98a53, msg.syncId);
      else if (msg.spec && msg.spec.kind === 'ramp') placeRamp(msg.spec);
      break;
    case 'wallbreak': {
      // a wall the friend broke here: without this their body walks through a
      // wall that is still standing on this screen
      for (let i = 0; i < colliders.length; i++) {
        if (colliders[i].syncId === msg.syncId) {
          removeCollider(colliders[i], true);
          break;
        }
      }
      break;
    }
    case 'feed': addFeed(msg.k, msg.v, false, msg.w || ''); break;
    case 'end': endMatch(!!msg.win, msg.killer || 'Friend'); break;
    default: break;
  }
}

/* ---------------- the other player's character ---------------- */
function netEnsureRemoteRig() {
  if (net.remoteRig) return net.remoteRig;
  const sk = skinById(net.remoteSkin || 'default');
  const rig = makeRig(sk.shirt, sk.pants, sk.skin, sk.accent, sk.id);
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
/* Where each body was at the moment the friend's screen showed it. Their shot is
   resolved against that, not against where the body has moved since: at ten
   snapshots a second the difference was a body's width, so a shot that was on the
   body went through empty air and the body then appeared to jump to where it
   really was. */
function withTrackAt(at, run) {
  const saved = [];
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    saved.push(b.pos.clone());
    const h = b.track;
    if (!h || !h.length) continue;
    let pick = h[0];
    for (let j = 1; j < h.length; j++) {
      if (h[j][0] <= at) pick = h[j];
      else break;
    }
    if (pick) b.pos.set(pick[1], pick[2], pick[3]);
  }
  const out = run();
  for (let i = 0; i < bots.length; i++) bots[i].pos.copy(saved[i]);
  return out;
}

function hostResolveShot(msg) {
  /* The friend's screen already hit a body — by the index both screens share.
     Their bullet landed where they saw it, so the damage lands here too even
     when this screen has that body somewhere else: the shot is theirs to call,
     and the ray below only answers a shot that hit nothing there. */
  const claimed = (typeof msg.bi === 'number' && msg.bi >= 0) ? bots[msg.bi] : null;
  if (claimed && claimed.alive && !claimed.out && !claimed.dropping &&
      !claimed.remoteHide && !(state.partyTeam && claimed.team === 0)) {
    const dmg = msg.dmg || 20;
    const point = claimed.pos.clone().setY(claimed.pos.y + 1.0);
    const res = { t: 'shotres', hit: true, dmg: dmg, head: !!msg.hd, claim: 1 };
    damageBot(claimed, dmg, 'Friend', !!msg.hd, point);
    if (!claimed.alive || claimed.knocked) {
      res.kill = 1;
      res.name = claimed.name;
      res.knock = (claimed.alive && claimed.knocked) ? 1 : 0;
    }
    netSend(res);
    return;
  }
  const o = new THREE.Vector3(msg.o[0], msg.o[1], msg.o[2]);
  const d = new THREE.Vector3(msg.d[0], msg.d[1], msg.d[2]).normalize();
  // the friend shoots as the other player in the match: their own body is
  // skipped, and in a team mode so is yours
  const self = state.partyDuo ? bots[0] : null;
  const shoot = () => hitTest(o, d, msg.range || 220, self || { remote: true }, state.partyTeam ? 0 : null);
  const hit = msg.at ? withTrackAt(msg.at, shoot) : shoot();
  const res = { t: 'shotres', hit: false };
  if (hit.kind === 'bot' && hit.bot) {
    const dmg = msg.dmg || 20;
    res.hit = true;
    res.dmg = dmg;
    res.head = !!hit.head;
    res.pt = [hit.point.x, hit.point.y, hit.point.z];
    damageBot(hit.bot, dmg, 'Friend', hit.head, hit.point);
    // a knock counts as an elimination here too: the friend's screen was only
    // credited when the body went all the way out, so in Duos, Reload Duos and
    // Rumble — where every body is knocked before it falls — it never was
    if (!hit.bot.alive || hit.bot.knocked) {
      res.kill = 1;
      res.name = hit.bot.name;
      // which card the friend's screen shows: a knock is not an elimination
      res.knock = (hit.bot.alive && hit.bot.knocked) ? 1 : 0;
    }
  }
  netSend(res);
}

function guestShotResult(m) {
  if (!m.hit) return;
  if (m.pt) {
    damageNumber(new THREE.Vector3(m.pt[0], m.pt[1], m.pt[2]), m.dmg, { head: m.head, shield: true, dx: -0.2 });
  }
  if (m.kill) {
    // the host confirms the elimination: it counts here, and the feed says it
    player.kills++;
    addFeed('You', String(m.name || 'THEM').toUpperCase(), true);
    hitmarker(true);
    sfx('elim');
    // the same elimination card the host's own screen shows on a kill, or the
    // same knock card on a knock — the host's screen had them, this one had
    // only the feed line
    const dead = String(m.name || '').toUpperCase();
    if (m.knock) {
      showResultCard('knock', dead || 'THEM');
    } else {
      // the last body goes straight to the victory screen: no card over it.
      // This condition was inverted, so the card only ever drew on the winning
      // kill — which it is then told to skip — and never on any other.
      const othersLeft = bots.some((x) => x && !x.remoteHide && !x.boss && x.alive &&
        String(x.name || '').toUpperCase() !== dead);
      if (othersLeft && !state.ended) showResultCard('kill', dead || 'THEM');
    }
    return;
  }
  // a claimed hit already drew its number where the friend's bullet landed
  if (m.claim) return;
  hitmarker(false, true);
  sfx('shieldHit');
}

/* ---------------- guest: apply host snapshot ---------------- */
function netApplySnapshot(msg) {
  if (!state.netGuest) return;
  // two clocks: the host's stamp is for lag compensation, the arrival is this
  // screen's own and is what the lag badge measures
  net.lastSnapAt = msg.at || net.lastSnapAt;
  net.snapArrivedAt = Date.now();
  const list = msg.bots || [];
  for (let i = 0; i < list.length; i++) {
    const b = bots[i];
    if (!b) continue;
    if (b.remoteHide) continue;   // the hidden mate slot is your own body
    const e = list[i];
    b.netTarget = {
      x: e[0], y: e[1], z: e[2], yaw: e[3], alive: !!e[4], hp: e[5],
      vx: e[6] || 0, vz: e[7] || 0, at: net.lastSnapAt,
    };
  }
  // the host's bots' shots, drawn and heard here: without them the friend only
  // ever saw bodies move with no muzzle flash and no sound
  const shots = msg.shots || [];
  for (let i = 0; i < shots.length; i++) {
    const s = shots[i];
    const from = new THREE.Vector3(s[0], s[1], s[2]);
    const to = new THREE.Vector3(s[3], s[4], s[5]);
    tracerFX(from, to, 0xffb060);
    sfxPanned(s[6] || 'ar', from);
  }
  if (msg.storm) {
    storm.center.x = msg.storm[0];
    storm.center.z = msg.storm[1];
    storm.radius = msg.storm[2];
  }
  if (msg.host) {
    net.hostPos.set(msg.host[0], msg.host[1], msg.host[2]);
    net.hostYaw = msg.host[3] || 0;
    netUpdateRemoteRig(net.hostPos, msg.host[3]);
  }
  // the host's own state, so the friend knows who can pick them up and when
  // the party is over
  net.hostAlive = !!msg.hostAlive;
  net.hostKnocked = !!msg.hostKnocked;
  net.hostHp = Math.max(0, msg.hostHp || 0);
  net.hostShield = Math.max(0, msg.hostShield || 0);
}

/* The friend's body on the host's screen: placed from what their own screen
   sends, with the health they report back. Their screen owns their health, so a
   hit is forwarded to them and copied back, never decided here. */
function netDriveMate(msg) {
  if (!state.partyDuo || !net.isHost) return;
  const m = bots[0];
  if (!m || !m.remote) return;
  m.pos.x = msg.x;
  m.pos.y = msg.y;
  m.pos.z = msg.z;
  m.yaw = msg.yaw || 0;
  m.alive = !!msg.alive;
  m.out = !!msg.out;
  m.knocked = !!msg.knocked;
  m.hp = Math.max(0, Math.round(msg.hp || 0));
  m.shield = Math.max(0, Math.round(msg.shield || 0));
  m.overshield = 0;
  m.dropping = false;
  m.name = net.friendName || 'FRIEND';
  if (m.rig) {
    m.rig.group.visible = m.alive && !m.out;
    m.rig.group.position.copy(m.pos);
    m.rig.group.rotation.y = m.yaw;
    m.rig.group.rotation.x = m.knocked ? 1.25 : 0;
    if (m.alive && !m.knocked) animateRig(m.rig, 2, state.time);
  }
}

/* The link badge: under lag the friend's bodies stop moving (their screen's
   packets are late), so the symbol says the link is behind instead of leaving
   you to guess at a frozen body. */
const lagBadgeEl = document.getElementById('lagBadge');
const lagTextEl = document.getElementById('lagText');
let lagShown = false;

function updateNetLink() {
  if (!lagBadgeEl) return;
  const now = Date.now();
  let stale = 0;
  let label = 'LINK LAG';
  // the drop and the bus count too: a friend can lag before the first shot
  if (net.connected && state.phase !== 'menu') {
    if (state.netGuest) {
      // both on this screen's own clock: the host's stamp is its clock, not this
      stale = net.snapArrivedAt ? now - net.snapArrivedAt : 0;
      label = 'HOST LAG';
    } else if (net.isHost) {
      stale = net.guestAt ? now - net.guestAt : 0;
      label = 'FRIEND LAG';
    }
  }
  const on = stale > 400;
  if (on && lagTextEl) {
    lagTextEl.textContent = label + ' · ' + Math.min(999, Math.round(stale)) + ' MS';
  }
  if (on !== lagShown) {
    lagShown = on;
    lagBadgeEl.classList.toggle('on', on);
  }
}

function updateGuestBots(dt) {
  const k = 1 - Math.exp(-16 * dt);
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b) continue;
    // the first mate slot is a picture of you on the host's screen: that slot
    // is hidden here, not a copy of yourself standing where you stand
    if (b.remoteHide) {
      if (b.rig) b.rig.group.visible = false;
      continue;
    }
    const t = b.netTarget;
    if (!t) continue;
    // lead the last snapshot by its velocity: the friend is shown where the body
    // is now, so a shot aimed at what they see lands on the body
    const since = clamp((Date.now() - (t.at || 0)) / 1000, 0, 0.14);
    const tx = t.x + (t.vx || 0) * since;
    const tz = t.z + (t.vz || 0) * since;
    b.pos.x += (tx - b.pos.x) * k;
    b.pos.y += (t.y - b.pos.y) * k;
    b.pos.z += (tz - b.pos.z) * k;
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
    // Twenty a second: at ten, the friend's screen ran a tenth of a second
    // behind and a shot aimed at what they saw went through empty air.
    if (net.lastSnap >= 0.05) {
      net.lastSnap = 0;
      const now = Date.now();
      const arr = [];
      for (let i = 0; i < bots.length; i++) {
        const b = bots[i];
        arr.push([
          +b.pos.x.toFixed(1), +b.pos.y.toFixed(1), +b.pos.z.toFixed(1),
          +b.yaw.toFixed(2), b.alive ? 1 : 0, Math.round(b.hp),
          +b.vel.x.toFixed(1), +b.vel.z.toFixed(1),
        ]);
        // a short trail of where this body has been, so the friend's shot can be
        // resolved against what their screen showed them, not where it is now
        if (!b.track) b.track = [];
        b.track.push([now, +b.pos.x.toFixed(1), +b.pos.y.toFixed(1), +b.pos.z.toFixed(1)]);
        while (b.track.length > 24) b.track.shift();
      }
      netSend({
        t: 'snap',
        at: now,
        bots: arr,
        shots: net.botShots.splice(0, 24),
        storm: [+storm.center.x.toFixed(1), +storm.center.z.toFixed(1), +storm.radius.toFixed(1)],
        host: [+player.pos.x.toFixed(1), +player.pos.y.toFixed(1), +player.pos.z.toFixed(1), +player.yaw.toFixed(2)],
        hostAlive: player.alive ? 1 : 0,
        hostKnocked: player.knocked ? 1 : 0,
        hostHp: Math.max(0, Math.round(player.hp)),
        hostShield: Math.max(0, Math.round(player.shield + player.overshield)),
      });
    }
    if (net.guest && state.partyDuo) {
      // the friend is a real body on the team: their own input drives the
      // mate slot, so no floating copy of them is drawn as well
      netDriveMate(net.guest);
    } else if (net.guest) {
      netUpdateRemoteRig(new THREE.Vector3(net.guest.x, net.guest.y, net.guest.z), net.guest.yaw || 0);
    }
  } else {
    net.lastInput += dt;
    if (net.lastInput >= 0.1) {
      const li = net.lastIn;
      const hp = Math.max(0, Math.round(player.hp));
      const shield = Math.max(0, Math.round(player.shield));
      const changed = !li
        || Math.abs(li.x - player.pos.x) > 0.04
        || Math.abs(li.y - player.pos.y) > 0.04
        || Math.abs(li.z - player.pos.z) > 0.04
        || Math.abs(li.yaw - player.yaw) > 0.02
        || Math.abs((li.hp || 0) - hp) > 0.5
        || Math.abs((li.shield || 0) - shield) > 0.5
        || li.knocked !== !!player.knocked
        || li.out !== !!player.out
        || li.alive !== player.alive
        || net.lastInput >= 0.3;
      if (changed) {
        net.lastInput = 0;
        net.lastIn = {
          x: player.pos.x, y: player.pos.y, z: player.pos.z, yaw: player.yaw,
          alive: player.alive, hp: hp, shield: shield,
          knocked: !!player.knocked, out: !!player.out,
        };
        netSend({
          t: 'in',
          x: +player.pos.x.toFixed(1),
          y: +player.pos.y.toFixed(1),
          z: +player.pos.z.toFixed(1),
          yaw: +player.yaw.toFixed(2),
          alive: player.alive,
          hp: hp,
          shield: shield,
          knocked: !!player.knocked,
          out: !!player.out,
        });
      }
    }
    storm.active = false;
    if (storm.visual) storm.visual.visible = true;
    if (storm.ring) storm.ring.visible = true;
    net.stormTick += dt;
    if (net.stormTick >= 1) {
      net.stormTick -= 1;
      // a party friend's storm comes from the host, which bills the mate slot:
      // billing it here as well would take it twice
      if (!state.partyDuo && player.alive && !player.dropping && outsideStorm(player.pos.x, player.pos.z)) {
        hurtPlayer(2, 'Storm', true);
      }
    }
  }
}

/* ---------------- connection UI ---------------- */
/* ---------------- online rooms: a WebSocket relay ----------------
   Two players meet in a room named for the six-digit code. Supabase Realtime
   is the default transport; a personal relay on your PC can be selected in
   MULTIPLAYER. Either forwards messages only: the host still runs the match
   and the guest still sends its position. The host's browser decides hits;
   Supabase and the personal relay do not simulate bots. */
const RELAY_PING_MS = 1000;
const RELAY_BEAT_MS = 25000;
// a room is idle for a minute before it counts as gone: a quiet lobby is not a
// friend leaving, and a slow beat or a backgrounded tab cannot kick them out
const RELAY_SILENCE_MS = 60000;
const RELAY_JOIN_MS = 8000;
// neither screen says anything in a quiet lobby, so both send a keepalive: the
// other side only has to hear one of these to know the room is still live
const RELAY_KEEP_MS = 15000;

/* Your own always-on relay, optional. Empty means Supabase Realtime. It lives
   on the device, never in a shared profile, so every player that wants to use
   it pastes the same address on their own phone. */
const PARTY_SERVER_KEY = 'stormfall.party.server.v1';
function partyServerUrl() {
  try {
    const url = String(localStorage.getItem(PARTY_SERVER_KEY) || '').trim();
    return /^wss?:\/\/[^\s]+$/i.test(url) ? url : '';
  } catch (e) { return ''; }
}
function usePartyServer() { return !!partyServerUrl(); }

/* A pasted address can be a tunnel's https link, a bare host, or a full
   wss://host/party: all three land on the same WebSocket path. */
function normalisePartyServer(raw) {
  let v = String(raw || '').trim();
  if (!v) return '';
  if (/^https:\/\//i.test(v)) v = 'wss://' + v.slice(8);
  else if (/^http:\/\//i.test(v)) v = 'ws://' + v.slice(7);
  else if (!/^wss?:\/\//i.test(v)) v = 'wss://' + v;
  const m = /^(wss?:\/\/[^\/\s]+)(\/\S*)?$/i.exec(v);
  if (!m) return '';
  const path = (m[2] || '').replace(/\/+$/, '') || '/party';
  return m[1] + path;
}

/* One ping of the relay: join a throwaway room, wait for the server's wait
   frame, then leave. Nothing is published and no seat is kept. */
function testPartyServer() {
  const url = partyServerUrl();
  if (!url) { mpStatus('SAVE A SERVER ADDRESS FIRST'); sfx('reload'); return; }
  const state = document.getElementById('mpServerState');
  if (state) state.textContent = 'TESTING…';
  mpStatus('TESTING YOUR SERVER…');
  let done = false;
  let ws = null;
  let timer = 0;
  const finish = (text, ok) => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    try { if (ws) ws.close(); } catch (e) { /* ignore */ }
    if (state) state.textContent = ok ? 'YOUR SERVER · OK' : 'NO ANSWER';
    mpStatus(text);
    sfx(ok ? 'switch' : 'reload');
  };
  try { ws = new WebSocket(url); } catch (e) { finish('THAT ADDRESS CANNOT OPEN', false); return; }
  timer = setTimeout(() => finish('NO ANSWER · IS THE SERVER RUNNING?', false), 5000);
  ws.onopen = () => {
    try { ws.send(JSON.stringify({ t: 'join', code: '000000', host: true, name: 'TEST' })); } catch (e) { /* ignore */ }
  };
  ws.onmessage = (e) => {
    let f = null;
    try { f = JSON.parse(e.data); } catch (err) { return; }
    if (f && f.t === 'wait') finish('YOUR SERVER ANSWERED · OK', true);
  };
  ws.onerror = () => finish('NO ANSWER · IS THE SERVER RUNNING?', false);
  ws.onclose = () => { if (!done) finish('THE SERVER CLOSED THE TEST', false); };
}

function refreshPartyServerUI() {
  const url = partyServerUrl();
  const input = document.getElementById('mpServerInput');
  if (input && document.activeElement !== input) input.value = url;
  const state = document.getElementById('mpServerState');
  if (state) state.textContent = url ? 'YOUR SERVER' : 'SUPABASE';
  refreshMpDirectoryUI();
}

function refreshMpDirectoryUI() {
  const custom = usePartyServer();
  const list = document.getElementById('mpRooms');
  const refresh = document.getElementById('mpRoomsRefresh');
  if (list) list.classList.toggle('hide', custom);
  if (refresh) refresh.classList.toggle('hide', custom);
  if (custom) mpRoomsState('CODES ONLY · YOUR SERVER');
}

function setPartyServer(url) {
  const raw = String(url || '').trim();
  const value = raw ? normalisePartyServer(raw) : '';
  if (raw && !value) {
    mpStatus('THAT IS NOT A SERVER ADDRESS');
    sfx('reload');
    return false;
  }
  if (net.conn || net.connected) mpDisconnect();
  try {
    if (value) localStorage.setItem(PARTY_SERVER_KEY, value);
    else localStorage.removeItem(PARTY_SERVER_KEY);
  } catch (e) { /* ignore */ }
  refreshPartyServerUI();
  mpRoomClose();
  mpStatus(value ? 'YOUR SERVER · READY' : 'SUPABASE · READY');
  toast(value ? 'PARTY SERVER SAVED' : 'SUPABASE RELAY SELECTED', 'sub');
  sfx('switch');
  return true;
}

function createRelay(code, isHost) {
  const relay = {
    code: code,
    isHost: isHost,
    local: usePartyServer(),
    myId: Math.random().toString(36).slice(2, 10),
    peerId: '',
    topic: 'realtime:sf-room-' + code,
    ws: null,
    ref: 0,
    joined: false,
    opened: false,
    closed: false,
    lastSeen: 0,
    joinTimer: 0,
    pingTimer: 0,
    beatTimer: 0,
    watchTimer: 0,
    keepTimer: 0,
    lastServerSeen: 0,
    onjoin: null,
    onfail: null,
    onopen: null,
    onmessage: null,
    onclose: null,
    onpeerleft: null,
  };

  const nextRef = () => String(++relay.ref);

  const teardown = () => {
    relay.closed = true;
    clearTimeout(relay.joinTimer);
    clearInterval(relay.pingTimer);
    clearInterval(relay.beatTimer);
    clearInterval(relay.watchTimer);
    clearInterval(relay.keepTimer);
    if (relay.ws) {
      const ws = relay.ws;
      relay.ws = null;
      ws.onopen = null;
      ws.onmessage = null;
      ws.onclose = null;
      ws.onerror = null;
      try { ws.close(); } catch (e) { /* ignore */ }
    }
  };

  const sendFrame = (event, payload) => {
    if (!relay.ws || relay.ws.readyState !== 1) return;
    try {
      relay.ws.send(JSON.stringify({ topic: relay.topic, event: event, payload: payload, ref: nextRef() }));
    } catch (e) { /* ignore */ }
  };

  /* The party server and Supabase accept different envelopes. Everything above
     this point is transport-neutral: the game always uses send/onmessage. */
  relay.write = (obj) => {
    if (!relay.ws || relay.ws.readyState !== 1) return;
    try { relay.ws.send(JSON.stringify(obj)); } catch (e) { /* ignore */ }
  };

  /* Every message is tagged with who sent it, so a stranger on the code is dropped. */
  relay.send = (text) => {
    if (!relay.joined || relay.closed) return;
    if (relay.local) {
      relay.write({ t: 'msg', data: text });
    } else {
      sendFrame('broadcast', { type: 'broadcast', event: 'sf', payload: { from: relay.myId, msg: text } });
    }
  };

  /* Hello goes out once a second until the other player answers. */
  const startPing = () => {
    clearInterval(relay.pingTimer);
    relay.pingTimer = setInterval(() => {
      if (relay.peerId || relay.closed) { clearInterval(relay.pingTimer); return; }
      relay.send(JSON.stringify({ t: 'hello', skin: profile.equipped }));
    }, RELAY_PING_MS);
  };

  /* Once both sides are in, a quiet lobby still beats both ways, so silence
     only ever means a friend who has really gone. */
  const startKeep = () => {
    clearInterval(relay.keepTimer);
    relay.keepTimer = setInterval(() => {
      if (relay.closed || !relay.peerId) return;
      relay.send(JSON.stringify({ t: 'keep' }));
    }, RELAY_KEEP_MS);
  };

  const fail = () => {
    if (relay.closed) return;
    teardown();
    if (relay.onfail) relay.onfail();
  };

  const drop = () => {
    if (relay.closed) return;
    if (!relay.joined) { fail(); return; }
    teardown();
    if (relay.onclose) relay.onclose();
  };

  /* The other player has gone, by a bye or by silence. A host keeps the room
     open for the next friend; a guest has nothing left to join. */
  const peerGone = () => {
    if (relay.closed || !relay.peerId) return;
    relay.peerId = '';
    relay.opened = false;
    relay.lastSeen = 0;
    clearInterval(relay.keepTimer);
    if (relay.isHost) {
      startPing();
      if (relay.onpeerleft) relay.onpeerleft();
    } else {
      teardown();
      if (relay.onclose) relay.onclose();
    }
  };

  const beat = () => {
    if (!relay.ws || relay.ws.readyState !== 1) return;
    try {
      relay.ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: nextRef() }));
    } catch (e) { /* ignore */ }
  };

  const watch = () => {
    if (relay.peerId && Date.now() - relay.lastSeen > RELAY_SILENCE_MS) peerGone();
    // The server itself must beat too; with a live socket but a hard-crashed
    // process a browser close cannot arrive. This is not the friend's idle.
    if (relay.local && relay.joined && !relay.closed &&
        Date.now() - relay.lastServerSeen > RELAY_SILENCE_MS + 10000) {
      drop();
    }
  };

  /* An accept is the other player's id under both transports. The local server
     doesn't use ids, so a fixed string is enough there. */
  const acceptPeer = (from) => {
    relay.peerId = from;
    relay.opened = true;
    relay.lastSeen = Date.now();
    clearInterval(relay.pingTimer);
    clearTimeout(relay.joinTimer);
    startKeep();
    if (relay.onopen) relay.onopen();
  };

  /* The local relay has seats, which removes the Supabase full-room problem:
     a second guest is rejected by the server instead of silently ignored. */
  const localFrame = (frame) => {
    if (!frame || typeof frame.t !== 'string') return;

    if (frame.t === 'wait') {
      if (relay.joined || relay.closed) return;
      relay.joined = true;
      relay.lastServerSeen = Date.now();
      clearTimeout(relay.joinTimer);
      relay.watchTimer = setInterval(watch, 1000);
      startPing();
      if (relay.onjoin) relay.onjoin();
      return;
    }
    if (frame.t === 'full' || frame.t === 'noroom' || frame.t === 'bad') {
      net.serverError = frame.t;
      if (relay.onfail) {
        teardown();
        relay.onfail();
      }
      return;
    }
    if (frame.t === 'beat') {
      relay.lastServerSeen = Date.now();
      return;
    }
    if (!relay.joined) return;
    relay.lastServerSeen = Date.now();

    if (frame.t === 'peer') {
      if (frame.state === 'in') {
        if (relay.peerId) return;
        // the server's hello is below, but the peer is here now: a host with no
        // hello yet still sends its own hello in reply to the friend's first.
        relay.send(JSON.stringify({ t: 'hello', skin: profile.equipped }));
      } else if (frame.state === 'out') {
        // a host that closed before the first hello never was our peer: there
        // is no peerId to clear, but the room has still ended
        if (!relay.peerId && !relay.isHost) drop();
        else peerGone();
      }
      return;
    }
    if (frame.t !== 'msg' || typeof frame.data !== 'string') return;
    let msg = null;
    try { msg = JSON.parse(frame.data); } catch (e) { return; }
    if (!msg) return;

    if (!relay.peerId) {
      if (msg.t !== 'hello') return;
      acceptPeer('local-peer');
      if (relay.onmessage) relay.onmessage(frame.data);
      return;
    }
    relay.lastSeen = Date.now();
    if (msg.t === 'bye') { peerGone(); return; }
    if (relay.onmessage) relay.onmessage(frame.data);
  };

  const onFrame = (raw) => {
    let frame = null;
    try { frame = JSON.parse(raw); } catch (e) { return; }
    if (relay.local) { localFrame(frame); return; }
    if (!frame || frame.topic !== relay.topic) return;   // heartbeats answer on 'phoenix'

    if (frame.event === 'phx_reply') {
      if (relay.joined) return;
      clearTimeout(relay.joinTimer);
      if (!frame.payload || frame.payload.status !== 'ok') { fail(); return; }
      relay.joined = true;
      relay.lastSeen = Date.now();
      relay.beatTimer = setInterval(beat, RELAY_BEAT_MS);
      relay.watchTimer = setInterval(watch, 1000);
      startPing();
      relay.send(JSON.stringify({ t: 'hello', skin: profile.equipped }));
      if (!relay.isHost) {
        // a guest waits for the host's hello: a full or closed room never answers
        relay.joinTimer = setTimeout(() => {
          if (relay.peerId || relay.closed) return;
          teardown();
          if (relay.onfail) relay.onfail();
        }, RELAY_JOIN_MS);
      }
      if (relay.onjoin) relay.onjoin();
      return;
    }
    if (frame.event === 'phx_error' || frame.event === 'phx_close') { drop(); return; }
    if (frame.event !== 'broadcast' || !frame.payload || frame.payload.event !== 'sf') return;

    const data = frame.payload.payload || {};
    if (!data.from || data.from === relay.myId || typeof data.msg !== 'string') return;
    let msg = null;
    try { msg = JSON.parse(data.msg); } catch (e) { return; }
    if (!msg) return;

    if (!relay.peerId) {
      // the first hello locks the room to that player
      if (msg.t !== 'hello') return;
      relay.peerId = data.from;
      relay.opened = true;
      relay.lastSeen = Date.now();
      clearInterval(relay.pingTimer);
      clearTimeout(relay.joinTimer);
      startKeep();
      if (relay.onopen) relay.onopen();
      if (relay.onmessage) relay.onmessage(data.msg);
      return;
    }
    if (data.from !== relay.peerId) return;
    relay.lastSeen = Date.now();
    if (msg.t === 'bye') { peerGone(); return; }
    if (relay.onmessage) relay.onmessage(data.msg);
  };

  relay.connect = async () => {
    const url = partyServerUrl();
    let token = SUPABASE_KEY;
    if (!relay.local && account.signedIn) {
      try { token = await accountToken(); } catch (e) { token = SUPABASE_KEY; }
    }
    let ws = null;
    try {
      const addr = relay.local ? url
        : 'wss://' + SUPABASE_URL.replace(/^https:\/\//, '') +
          '/realtime/v1/websocket?apikey=' + encodeURIComponent(SUPABASE_KEY) + '&vsn=1.0.0';
      ws = new WebSocket(addr);
    } catch (e) { fail(); return; }
    relay.ws = ws;
    relay.lastServerSeen = Date.now();
    relay.joinTimer = setTimeout(() => { if (!relay.joined) fail(); }, RELAY_JOIN_MS);
    ws.onopen = () => {
      if (relay.local) {
        relay.write({ t: 'join', code: code, host: isHost, name: account.name || (isHost ? 'HOST' : 'FRIEND') });
      } else {
        sendFrame('phx_join', {
          config: { broadcast: { self: false, ack: false }, presence: { key: '' }, private: false },
          access_token: token,
        });
      }
    };
    ws.onmessage = (e) => onFrame(e.data);
    ws.onclose = () => drop();
    ws.onerror = () => { /* a close follows */ };
  };

  relay.close = () => {
    if (relay.closed) return;
    if (relay.peerId) relay.send(JSON.stringify({ t: 'bye' }));
    teardown();
  };

  return relay;
}

/* Puts the room back to idle when a relay could not be reached. */
function relayFailed(text) {
  if (usePartyServer()) {
    // the relay's own message names the failure more precisely
    const s = net.serverError;
    if (s === 'full') text = 'ROOM IS FULL · YOUR SERVER';
    else if (s === 'noroom') text = 'NO ROOM ON YOUR SERVER · IS THE ADDRESS THE SAME?';
    else if (s === 'bad') text = 'THE SERVER REJECTED THE ROOM';
    net.serverError = '';
  }
  const box = document.getElementById('mpCodeBox');
  if (box) box.classList.add('hide');
  net.conn = null;
  net.mode = null;
  net.isHost = false;
  net.code = '';
  state.partyDuo = false;
  state.partyTeam = false;
  net.hostAlive = false;
  net.hostKnocked = false;
  mpStatus(text);
  partyReset();
}

/* The host's room stays open for one friend at a time: when that friend leaves
   the room is back to waiting, and it is still in the directory. */
function hostPeerLeft() {
  // a friend who drops mid-match goes out of it rather than standing still
  if (state.partyDuo && (state.phase === 'play' || state.phase === 'drop')) {
    const m = bots[0];
    if (m && m.remote && m.alive) killBot(m, 'DISCONNECTED');
  }
  net.connected = false;
  net.guest = null;
  state.partyDuo = false;
  state.partyTeam = false;
  net.hostAlive = false;
  net.hostKnocked = false;
  applyNetQuality(false);
  if (net.remoteRig) net.remoteRig.group.visible = false;
  mpStatus('HOST · WAITING FOR FRIEND');
  toast('FRIEND LEFT · ROOM IS STILL OPEN', 'sub');
  mpRoomTouch(1);
  partyReset();
}

async function mpCreateRoom() {
  if (net.conn || net.connected) { mpStatus('ALREADY CONNECTED · DISCONNECT FIRST'); return; }
  const code = String(Math.floor(100000 + Math.random() * 900000));
  net.isHost = true;
  net.code = code;
  mpStatus('OPENING ROOM…');
  const relay = createRelay(code, true);
  netWireChannel(relay, 'relay');
  relay.onjoin = () => {
    const box = document.getElementById('mpCodeBox');
    const val = document.getElementById('mpCodeVal');
    if (val) val.textContent = code;
    if (box) box.classList.remove('hide');
    mpStatus('HOST · WAITING FOR FRIEND');
    // put the room in the directory once the code is live
    mpRoomPublish();
  };
  relay.onpeerleft = () => { if (net.isHost) hostPeerLeft(); else netDisconnected(); };
  relay.onfail = () => relayFailed('ROOM DID NOT OPEN · TRY AGAIN');
  relay.connect();
}

async function mpJoinRoom() {
  const input = document.getElementById('mpCodeInput');
  const code = (input ? input.value : '').replace(/\D/g, '').slice(0, 6);
  if (code.length !== 6) { mpStatus('ENTER A 6-DIGIT CODE'); return; }
  if (net.conn || net.connected) { mpStatus('ALREADY CONNECTED · DISCONNECT FIRST'); return; }
  net.isHost = false;
  mpStatus('CONNECTING…');
  const relay = createRelay(code, false);
  netWireChannel(relay, 'relay');
  relay.onjoin = () => mpStatus('JOINED · WAITING FOR THE HOST');
  relay.onfail = () => relayFailed('ROOM NOT FOUND, FULL OR CLOSED');
  relay.connect();
}

/* ---------------- all match traffic goes through the relay ----------------
   There is no browser-to-browser connection: the six-digit room joins a
   realtime channel. By default that channel is Supabase; setting YOUR SERVER
   in the multiplayer panel sends the exact same messages through your own
   always-on WebSocket relay instead. */
/* The person who created the room still runs the bots and the storm on their
   own device. The relay carries their positions; it does not simulate them. */


function mpDisconnect() {
  // take the room out of the directory before the code is forgotten
  mpRoomClose();
  try { if (net.conn && net.conn.close) net.conn.close(); } catch (e) { /* ignore */ }
  net.conn = null;
  net.connected = false;
  net.isHost = false;
  net.guest = null;
  net.code = '';
  state.partyDuo = false;
  state.partyTeam = false;
  net.hostAlive = false;
  net.hostKnocked = false;
  applyNetQuality(false);
  if (net.remoteRig) net.remoteRig.group.visible = false;
  mpStatus('DISCONNECTED');
  refreshMpDirectoryUI();
  mpRoomsRefresh();
  partyReset();
  const btn = document.getElementById('playBtn');
  if (btn) btn.disabled = false;
}

/* ---------------- the room directory (Supabase) ----------------
   PeerJS still carries the match; this only tells signed-in players which rooms
   are open, so a friend joins with a tap instead of reading six digits out. A
   room is a heartbeat: a row is written when the room opens, refreshed while it
   lives, marked full on connect, and deleted on leave. Rows that stop beating
   are hidden by the server after two minutes, so a closed tab cleans itself up.
   Without an account the room still works by code — it is just not listed. */
const MP_ROOM_HEARTBEAT = 25000;
let mpRoomTimer = 0;
let mpRoomsBusy = false;

function mpRoomsState(t) {
  const el = document.getElementById('mpRoomsState');
  if (el) el.textContent = t;
}

function mpRoomLabel(mode) {
  const def = MODE_DEFS[mode];
  return def ? def.short : String(mode || 'BR').toUpperCase();
}

/* One call to the room table, authorised by the player's own session. */
async function mpRoomCall(path, method, body, wantJson) {
  const token = await accountToken();
  const headers = accountRestHeaders(token);
  if (body) {
    headers['Content-Type'] = 'application/json';
    headers.Prefer = 'return=minimal';
  }
  const res = await fetch(SUPABASE_URL + path, {
    method: method || 'GET',
    headers: headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) { const err = new Error('HTTP ' + res.status); err.status = res.status; throw err; }
  if (!wantJson) return null;
  try { return await res.json(); } catch (e) { return null; }
}

/* Lists the caller's room, or replaces it if one is already open. The room
   directory lives at Supabase regardless of the match's transport, so do not
   publish an unjoinable code when the personal relay is selected. */
async function mpRoomPublish() {
  if (!account.signedIn || !net.code || usePartyServer()) return;
  try {
    await mpRoomCall('/rest/v1/rpc/sf_room_publish', 'POST', {
      p_code: net.code,
      p_mode: state.mode,
      p_bots: state.botsWanted || 20,
    });
    mpRoomsState('LISTED');
    mpRoomStartHeartbeat();
    mpRoomsRefresh();
  } catch (e) {
    mpRoomsState('NOT LISTED · THE CODE STILL WORKS');
  }
}

function mpRoomStartHeartbeat() {
  clearInterval(mpRoomTimer);
  mpRoomTimer = setInterval(() => { mpRoomTouch(net.connected ? 2 : 1); }, MP_ROOM_HEARTBEAT);
}

/* Heartbeat and seat count in one write. The server stamps seen_at itself. */
async function mpRoomTouch(taken) {
  if (!account.signedIn || !net.code || usePartyServer()) return;
  try {
    await mpRoomCall('/rest/v1/sf_rooms?code=eq.' + encodeURIComponent(net.code), 'PATCH', {
      taken: taken >= 2 ? 2 : 1,
    });
  } catch (e) { /* a room that stops beating hides itself */ }
}

async function mpRoomClose() {
  clearInterval(mpRoomTimer);
  mpRoomTimer = 0;
  if (!account.signedIn || !net.code || usePartyServer()) return;
  try { await mpRoomCall('/rest/v1/sf_rooms?code=eq.' + encodeURIComponent(net.code), 'DELETE'); } catch (e) { /* ignore */ }
}

async function mpRoomsRefresh() {
  refreshMpDirectoryUI();
  // Your relay has no shared directory: every device can join by code, even
  // with no account. An Open Rooms tap would send a Supabase room to a server
  // that has never heard of it, so the list is hidden while it is selected.
  if (usePartyServer()) {
    mpRoomsState('CODES ONLY · YOUR SERVER');
    mpRoomsRender([]);
    return;
  }
  if (!account.signedIn) {
    mpRoomsState('SIGN IN REQUIRED');
    mpRoomsRender([]);
    return;
  }
  if (mpRoomsBusy) return;
  mpRoomsBusy = true;
  try {
    const rows = await mpRoomCall('/rest/v1/rpc/sf_room_list', 'POST', {}, true);
    const list = Array.isArray(rows) ? rows : [];
    mpRoomsRender(list);
    mpRoomsState(list.length ? list.length + ' OPEN' : 'NO ROOMS YET');
  } catch (e) {
    mpRoomsState('ROOM LIST UNAVAILABLE');
  } finally {
    mpRoomsBusy = false;
  }
}

function mpRoomsRender(rows) {
  const box = document.getElementById('mpRooms');
  if (!box) return;
  box.innerHTML = '';
  if (!rows.length) {
    const d = document.createElement('div');
    d.className = 'roomEmpty';
    d.textContent = account.signedIn ? 'NO OPEN ROOMS · CREATE ONE OR TYPE A CODE' : 'SIGN IN TO SEE OPEN ROOMS';
    box.appendChild(d);
    return;
  }
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const full = Number(r.taken) >= Number(r.seats);
    const row = document.createElement('div');
    row.className = 'roomRow' + (full ? ' full' : '');
    const name = document.createElement('div');
    name.className = 'roomName';
    name.textContent = r.host_name + ' · ' + mpRoomLabel(r.mode);
    const meta = document.createElement('div');
    meta.className = 'roomMeta';
    meta.textContent = r.code + ' · ' + r.taken + '/' + r.seats + ' · ' + r.bots + ' BOTS';
    const join = document.createElement('button');
    join.type = 'button';
    join.className = 'roomJoin';
    join.textContent = full ? 'FULL' : 'JOIN';
    join.addEventListener('click', () => {
      const input = document.getElementById('mpCodeInput');
      if (input) input.value = String(r.code);
      mpJoinRoom();
    });
    row.appendChild(name);
    row.appendChild(meta);
    row.appendChild(join);
    box.appendChild(row);
  }
}

const mpRoomsRefreshEl = document.getElementById('mpRoomsRefresh');
if (mpRoomsRefreshEl) mpRoomsRefreshEl.addEventListener('click', () => { sfx('switch'); mpRoomsRefresh(); });
// the list keeps up while the panel is open, and only then
setInterval(() => { if (state.menuTab === 'mp') mpRoomsRefresh(); }, 6000);

function startGuestMatch(msg) {
  if (state.netGuest) return;
  net.snapArrivedAt = Date.now();
  const mode = MODE_KEYS.indexOf(msg.mode) >= 0 ? msg.mode : 'br';
  // before the match is built: the party is one team or two rivals here too,
  // so the host's mode decides the shape of the world, not a stale flag
  state.partyDuo = !!msg.party;
  state.partyTeam = !!(state.partyDuo && MODE_DEFS[mode] && MODE_DEFS[mode].toggle);
  // the host's mode arrives as a message, so it goes through setMode: the
  // reskin, the mode cards, the queue line and the bus lines all follow it
  party.applying = true;
  setMode(mode);
  party.applying = false;
  // the host's own setup: the same seed, the same modifiers, the same lobby
  // size, so the world is the same match and not a lookalike
  state.netSetup = {
    seed: (msg.seed >>> 0) || 0,
    mods: (msg.mods && typeof msg.mods === 'object') ? msg.mods : null,
    bots: msg.bots || 0,
  };
  state.remoteJoin = true;
  startMatch();
  state.remoteJoin = false;
  state.netSetup = null;
  state.netGuest = true;
  // the host has just started the match: it is alive until a snapshot says not
  if (state.partyDuo) net.hostAlive = true;
  if (state.partyDuo) {
    // The first mate slot is a picture of you on the host's screen: on this
    // screen the host is the other body, so that slot stays hidden instead of
    // standing as a copy of yourself where you stand.
    const m = bots[0];
    if (m) {
      m.remoteHide = true;
      m.remote = true;
      m.alive = false;
      m.out = true;
      if (m.rig) m.rig.group.visible = false;
    }
  }
  for (let i = 0; i < bots.length; i++) {
    bots[i].remote = true;
    bots[i].dropping = false;
  }
  storm.active = false;
  toast('IN A FRIEND\'S MATCH', 'sub');
}

const mpHostEl = document.getElementById('mpHostCode');
if (mpHostEl) mpHostEl.addEventListener('click', mpCreateRoom);
const mpJoinEl = document.getElementById('mpJoinCode');
if (mpJoinEl) mpJoinEl.addEventListener('click', mpJoinRoom);
const mpLeaveEl = document.getElementById('mpLeave');
if (mpLeaveEl) mpLeaveEl.addEventListener('click', mpDisconnect);
const mpServerSaveEl = document.getElementById('mpServerSave');
if (mpServerSaveEl) mpServerSaveEl.addEventListener('click', () => {
  const input = document.getElementById('mpServerInput');
  setPartyServer(input ? input.value : '');
});
const mpServerUseEl = document.getElementById('mpServerUse');
if (mpServerUseEl) mpServerUseEl.addEventListener('click', () => setPartyServer(''));
const mpServerTestEl = document.getElementById('mpServerTest');
if (mpServerTestEl) mpServerTestEl.addEventListener('click', testPartyServer);
refreshPartyServerUI();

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
    // The sea is a real file in assets/, drawn by tools/make-assets.mjs and
    // tiled over the water. Put your own water.png there and it is the sea.
    ripple: 'assets/textures/water.png',
    // A bright grain over every prop, and a broad one over the island: real
    // files, so the world is textured instead of flat colour.
    detail: 'assets/textures/detail.png',
    ground: 'assets/textures/ground.png',
    // What each prop is made of, picked by its colour: wood houses, steel
    // containers, leafy trees, stone, hulls and snow.
    'light-wood': 'assets/textures/light-wood.png',
    'light-metal': 'assets/textures/light-metal.png',
    'light-grass': 'assets/textures/light-grass.png',
    'light-rock': 'assets/textures/light-rock.png',
    'light-hull': 'assets/textures/light-hull.png',
    'light-snow': 'assets/textures/light-snow.png',
    // The whole map, from real CC0 photographs fetched by
    // tools/fetch-textures.mjs: the beach, the meadow, the cliff and the snow
    // the island is blended from, and the planks, steel and leaves the props
    // wear. A pack without them keeps the drawn sheets above.
    'real-sand': 'assets/textures/real/sand.jpg',
    'real-grass': 'assets/textures/real/grass.jpg',
    'real-rock': 'assets/textures/real/rock.jpg',
    'real-snow': 'assets/textures/real/snow.jpg',
    'real-wood': 'assets/textures/real/wood.jpg',
    'real-metal': 'assets/textures/real/metal.jpg',
    'real-leaves': 'assets/textures/real/leaves.jpg',
    // Chapter 2: the lava standing in the caldera. Drawn by the pack, or drawn
    // in the page by fallbackTexture() in the single-file build.
    lava: 'assets/textures/lava.png',
  };
}

/* Which real photograph a drawn sheet is replaced by. The ground four are the
   island's own blend; the props' three are what a house, a crate and a tree are
   made of, and the hull is painted steel. */
const REAL_SHEET = {
  'light-wood': 'real-wood',
  'light-metal': 'real-metal',
  'light-grass': 'real-leaves',
  'light-rock': 'real-rock',
  'light-hull': 'real-metal',
  'light-snow': 'real-snow',
};

/* Which sheet a prop colour wears: the material's own hue picks it, so every
   house, crate, tree and wall is textured by what it looks like. */
function sheetFor(hex) {
  const color = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  color.getHSL(hsl);
  if (hsl.l > 0.7) return 'light-snow';
  if (hsl.h >= 0.04 && hsl.h <= 0.13 && hsl.s > 0.12) return 'light-wood';
  if (hsl.h >= 0.2 && hsl.h <= 0.45 && hsl.s > 0.1) return 'light-grass';
  if (hsl.h >= 0.45 && hsl.h <= 0.72) return 'light-hull';
  if (hsl.s < 0.12) return hsl.l > 0.35 ? 'light-metal' : 'light-rock';
  return 'light-rock';
}

/* ---- drawn sheets, for a build without the pack -------------------------
   The single-file game is one HTML file: there is no assets/textures beside it
   to fetch, so every texture that fails to load is drawn here instead, under
   the same key. The island still blends four sheets, the props still wear a
   grain, and the sea still has a surface — the Windows build keeps the real
   files and the photographs and never falls back. */
function drawnSheetCanvas(key) {
  const size = 256;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const c = cv.getContext('2d');
  if (!c) return cv;
  const rnd = mulberry32(2166136261 ^ 0x51ed270b);
  const dot = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  const grain = (base, dark, light, n, r) => {
    c.fillStyle = base;
    c.fillRect(0, 0, size, size);
    for (let i = 0; i < n; i++) {
      dot(rnd() * size, rnd() * size, r * (0.4 + rnd()), rnd() < 0.5 ? dark : light);
    }
  };
  const seams = (col, count, w) => {
    c.strokeStyle = col;
    c.lineWidth = w;
    for (let i = 1; i < count; i++) {
      const y = (i / count) * size + (rnd() - 0.5) * 4;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(size, y);
      c.stroke();
    }
  };

  if (key === 'real-sand') {
    grain('#d5c096', 'rgba(120,98,64,.5)', 'rgba(255,246,220,.6)', 2600, 1.5);
  } else if (key === 'real-grass') {
    grain('#647f42', 'rgba(40,60,28,.55)', 'rgba(150,186,100,.55)', 1800, 1.3);
    c.strokeStyle = 'rgba(50,76,32,.5)';
    c.lineWidth = 1.1;
    for (let i = 0; i < 900; i++) {
      const x = rnd() * size, y = rnd() * size;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (rnd() - 0.5) * 3, y - 3 - rnd() * 4);
      c.stroke();
    }
  } else if (key === 'real-rock') {
    grain('#6f6b62', 'rgba(30,28,26,.55)', 'rgba(190,186,176,.4)', 2200, 1.7);
    c.strokeStyle = 'rgba(34,32,30,.5)';
    c.lineWidth = 1.4;
    for (let i = 0; i < 60; i++) {
      let x = rnd() * size, y = rnd() * size;
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (rnd() - 0.5) * 26;
        y += (rnd() - 0.5) * 26;
        c.lineTo(x, y);
      }
      c.stroke();
    }
  } else if (key === 'real-snow') {
    grain('#eef3f5', 'rgba(200,215,226,.5)', 'rgba(255,255,255,.8)', 1600, 1.6);
  } else if (key === 'real-wood') {
    grain('#9a6b3d', 'rgba(96,60,28,.45)', 'rgba(206,166,112,.4)', 1400, 1.2);
    seams('rgba(70,44,20,.55)', 6, 2);
  } else if (key === 'real-metal') {
    grain('#93a0aa', 'rgba(70,80,90,.35)', 'rgba(224,236,244,.4)', 900, 1.1);
    c.strokeStyle = 'rgba(240,248,255,.16)';
    c.lineWidth = 1;
    for (let i = 0; i < 120; i++) {
      const y = rnd() * size;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(size, y + (rnd() - 0.5) * 2);
      c.stroke();
    }
  } else if (key === 'real-leaves') {
    grain('#3d6b34', 'rgba(24,48,22,.5)', 'rgba(120,164,88,.5)', 1200, 1.4);
    for (let i = 0; i < 220; i++) {
      const x = rnd() * size, y = rnd() * size, r = 3 + rnd() * 6;
      c.fillStyle = rnd() < 0.5 ? 'rgba(70,116,52,.75)' : 'rgba(46,84,36,.75)';
      c.beginPath();
      c.ellipse(x, y, r, r * 0.5, rnd() * TAU, 0, TAU);
      c.fill();
    }
  } else if (key === 'lava') {
    grain('#3a1206', 'rgba(120,30,6,.6)', 'rgba(255,150,40,.5)', 900, 2.2);
    // the crust breaks: hot seams running through the black
    c.strokeStyle = 'rgba(255,170,60,.85)';
    c.lineWidth = 2.2;
    for (let i = 0; i < 26; i++) {
      let x = rnd() * size, y = rnd() * size;
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (rnd() - 0.5) * 46;
        y += (rnd() - 0.5) * 46;
        c.lineTo(x, y);
      }
      c.stroke();
    }
  } else if (key === 'ripple') {
    grain('#2e7d88', 'rgba(18,58,68,.4)', 'rgba(140,214,222,.35)', 700, 1.3);
    c.strokeStyle = 'rgba(190,240,246,.20)';
    c.lineWidth = 1.2;
    for (let i = 0; i < 70; i++) {
      const y = rnd() * size;
      c.beginPath();
      c.moveTo(0, y);
      for (let x = 0; x <= size; x += 16) c.lineTo(x, y + Math.sin(x * 0.08 + i) * 3);
      c.stroke();
    }
  } else if (key === 'ground' || key === 'detail') {
    grain(key === 'ground' ? '#8b8474' : '#e4e4e4', 'rgba(90,86,74,.4)', 'rgba(246,246,238,.5)', 2400, 1.4);
  } else {
    // every light-* sheet: a pale grain under the prop's own colour, so a
    // house is planks, a container is brushed steel and a tree is leaves
    grain('#e8e8e8', 'rgba(150,150,150,.35)', 'rgba(255,255,255,.65)', 1500, 1.2);
    if (key === 'light-wood') seams('rgba(150,140,126,.5)', 5, 2);
    else if (key === 'light-metal' || key === 'light-hull') {
      c.strokeStyle = 'rgba(255,255,255,.22)';
      c.lineWidth = 1;
      for (let i = 0; i < 90; i++) {
        const y = rnd() * size;
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(size, y);
        c.stroke();
      }
    } else if (key === 'light-rock') {
      c.strokeStyle = 'rgba(140,134,126,.5)';
      c.lineWidth = 1.3;
      for (let i = 0; i < 40; i++) {
        const x = rnd() * size, y = rnd() * size;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + (rnd() - 0.5) * 30, y + (rnd() - 0.5) * 30);
        c.stroke();
      }
    } else if (key === 'light-grass') {
      c.strokeStyle = 'rgba(160,180,140,.5)';
      c.lineWidth = 1;
      for (let i = 0; i < 320; i++) {
        const x = rnd() * size, y = rnd() * size;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + (rnd() - 0.5) * 2, y - 2 - rnd() * 3);
        c.stroke();
      }
    }
  }
  return cv;
}

const DRAWN_SHEETS = Object.create(null);
function fallbackTexture(key) {
  if (DRAWN_SHEETS[key]) return DRAWN_SHEETS[key];
  const t = new THREE.CanvasTexture(drawnSheetCanvas(key));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  DRAWN_SHEETS[key] = t;
  return t;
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

/* ---- the real gun models, from assets/models ----------------------------
   One .glb per flooded gun, drawn by tools/make-models.mjs: a real mesh, not
   the primitives the game falls back to. The file is a plain binary glTF, so
   it opens in Blender and a better model can be dropped over it. */
function parseGLB(buffer) {
  const view = new DataView(buffer);
  if (view.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67) return null;
  const total = view.getUint32(8, true);
  let at = 12;
  let json = null;
  let bin = null;
  while (at + 8 <= total) {
    const len = view.getUint32(at, true);
    const kind = view.getUint32(at + 4, true);
    const from = at + 8;
    if (kind === 0x4e4f534a) {
      json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, from, len)));
    } else if (kind === 0x004e4942) {
      bin = { buffer, offset: from };
    }
    at = from + len;
  }
  if (!json || !bin) return null;
  const primitive = json.meshes && json.meshes[0] && json.meshes[0].primitives && json.meshes[0].primitives[0];
  if (!primitive) return null;

  const read = (index) => {
    if (index == null) return null;
    const accessor = json.accessors[index];
    const bufferView = json.bufferViews[accessor.bufferView];
    const start = bin.offset + (bufferView.byteOffset || 0) + (accessor.byteOffset || 0);
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[accessor.type] || 1;
    try {
      if (accessor.componentType === 5126) return new Float32Array(bin.buffer, start, accessor.count * size);
      if (accessor.componentType === 5125) return new Uint32Array(bin.buffer, start, accessor.count);
      if (accessor.componentType === 5123) return new Uint16Array(bin.buffer, start, accessor.count);
    } catch (e) { return null; }
    return null;
  };

  const attributes = primitive.attributes || {};
  const position = read(attributes.POSITION);
  if (!position) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  const normal = read(attributes.NORMAL);
  if (normal) geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  else geometry.computeVertexNormals();
  const color = read(attributes.COLOR_0);
  if (color) geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  const index = read(primitive.indices);
  if (index) geometry.setIndex(new THREE.BufferAttribute(index, 1));

  // Two-sided, like every material mat() makes: a prism's faces are drawn from
  // both sides, so a piece of the gun is never seen through from behind.
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({
    vertexColors: !!color,
    side: THREE.DoubleSide,
  }));
  mesh.castShadow = true;
  mesh.name = (json.nodes && json.nodes[0] && json.nodes[0].name) || 'gun';
  const group = new THREE.Group();
  group.add(mesh);
  return group;
}

/* The pack's manifest lists the guns and the muzzle each one has; a gun whose
   file fails to load keeps its primitive model, so nothing goes missing. */
function loadGunModels() {
  if (!window.fetch) return Promise.resolve();
  return fetch('assets/models/manifest.json')
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error('no manifest'))))
    .then((manifest) => Promise.all(Object.keys(manifest.guns || {}).map((key) => {
      if (GUN_MODELS[key]) return null;
      const gun = manifest.guns[key];
      return fetch('assets/models/' + gun.file)
        .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error('missing'))))
        .then((bytes) => {
          const model = parseGLB(bytes);
          if (!model) return;
          GUN_MODELS[key] = model;
          GUN_MODEL_TIP[key] = gun.tip || 0.6;
        })
        .catch(() => { /* the primitive model stays */ });
    })))
    .catch(() => { /* no pack: every gun keeps its primitive model */ });
}

/* ---- the island's own material ------------------------------------------
   The whole map, from four real photographs: sand at the waterline, meadow
   inland, cliff on the slopes and snow on the peaks, each tiled in metres of
   world space and blended by what the ground is at that point, with the
   season's palette mixed in as a tint. It is the lambert the island already
   had, so the sun, the storm and the fog land on it exactly as before. */
function splatTerrainMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.sandMap = { value: TEX['real-sand'] };
    shader.uniforms.grassMap = { value: TEX['real-grass'] };
    shader.uniforms.rockMap = { value: TEX['real-rock'] };
    shader.uniforms.snowMap = { value: TEX['real-snow'] };
    shader.uniforms.uMap = splatMap;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGround;\nvarying vec3 vGroundN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = position;\nvGroundN = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', [
        '#include <common>',
        'uniform sampler2D sandMap;',
        'uniform sampler2D grassMap;',
        'uniform sampler2D rockMap;',
        'uniform sampler2D snowMap;',
        'uniform float uMap;',
        'varying vec3 vGround;',
        'varying vec3 vGroundN;',
      ].join('\n'))
      .replace('#include <map_fragment>', [
        'vec2 gUv = vGround.xz;',
        'float gH = vGround.y;',
        'float gSlope = 1.0 - clamp(normalize(vGroundN).y, 0.0, 1.0);',
        // the OG island: a beach at the waterline, a meadow inland, rock where
        // it climbs or breaks into a slope, snow on the peaks
        'float wSandO = max(0.0, 1.0 - smoothstep(0.3, 2.2, gH));',
        'float wGrassO = max(0.0, smoothstep(0.7, 2.6, gH) * (1.0 - smoothstep(21.0, 34.0, gH)));',
        'float wRockO = max(0.0, smoothstep(18.0, 33.0, gH) + smoothstep(0.5, 0.9, gSlope));',
        'float wSnowO = max(0.0, smoothstep(33.0, 46.0, gH) * (1.0 - smoothstep(0.55, 0.95, gSlope)));',
        // the caldera: black sand at the waterline, ash across the flats,
        // basalt where it is steep, and the scorched ochre of the rim
        'float wSandV = max(0.0, 1.0 - smoothstep(0.2, 3.0, gH));',
        'float wAshV = max(0.0, smoothstep(0.8, 4.5, gH) * (1.0 - smoothstep(18.0, 34.0, gH)));',
        'float wRockV = max(0.0, smoothstep(10.0, 26.0, gH) + smoothstep(0.40, 0.80, gSlope));',
        'float wCrustV = max(0.0, smoothstep(34.0, 44.0, gH) * (1.0 - smoothstep(0.5, 0.9, gSlope)));',
        'float wSand = mix(wSandO, wSandV, uMap);',
        'float wGrass = mix(wGrassO, wAshV, uMap);',
        'float wRock = mix(wRockO, wRockV, uMap);',
        'float wSnow = mix(wSnowO, wCrustV, uMap);',
        'float wSum = wSand + wGrass + wRock + wSnow;',
        'if (wSum < 0.001) { wGrass = 1.0; wSum = 1.0; }',
        // each photograph is repeated at its own size in the world, so the map
        // is measured in metres and not stretched over the whole island
        'vec3 ground = (',
        '  texture2D(sandMap, gUv * 0.16).rgb * wSand +',
        '  texture2D(grassMap, gUv * 0.10).rgb * wGrass +',
        '  texture2D(rockMap, gUv * 0.06).rgb * wRock +',
        '  texture2D(snowMap, gUv * 0.09).rgb * wSnow) / wSum;',
        // the shallows are wet sand, and the palette is a tint over all of it;
        // the caldera is drawn dark, so black sand reads black
        'float wet = 1.0 - smoothstep(0.0, 1.1, gH);',
        'ground *= mix(1.0, 0.55, wet);',
        'float dark = mix(1.0, 0.62, uMap);',
        'vec3 tint = vColor / max(max(vColor.r, max(vColor.g, vColor.b)), 0.001);',
        'diffuseColor.rgb *= mix(vec3(1.0), tint, 0.55) * ground * dark;',
      ].join('\n'))
      // the palette is mixed in above instead of multiplied under it, so a
      // bright photograph is not crushed to a flat colour
      .replace('#include <color_fragment>', '');
  };
  // its own program, or three hands it a lambert it built for another material
  m.customProgramCacheKey = () => 'terrain-splat';
  return m;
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

  // the caldera's lava: the same sheet the pack draws, scrolling in updateLava
  if (TEX.lava && lavaMesh && lavaMesh.material) {
    const lv = TEX.lava;
    lv.wrapS = lv.wrapT = THREE.RepeatWrapping;
    lv.repeat.set(3, 3);
    lv.colorSpace = THREE.SRGBColorSpace;
    lv.needsUpdate = true;
    lavaMesh.material.map = lv;
    lavaMesh.material.color.setHex(0xffffff);
    lavaMesh.material.needsUpdate = true;
    lavaTex = lv;
  }

  /* The island wears the four real photographs when the pack has them — the
     whole map is textured, not just tinted — and keeps the drawn grain under
     its palette when it has not. */
  const groundFour = ['real-sand', 'real-grass', 'real-rock', 'real-snow'];
  const realGround = groundFour.every((key) => !!TEX[key]);
  if (realGround && terrainMesh) {
    groundFour.forEach((key) => {
      const t = TEX[key];
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      t.needsUpdate = true;
    });
    if (terrainMesh.material) terrainMesh.material.dispose();
    terrainMesh.material = splatTerrainMaterial();
  } else if (TEX.ground && terrainMesh && terrainMesh.material) {
    const g = TEX.ground;
    g.wrapS = g.wrapT = THREE.RepeatWrapping;
    g.repeat.set(72, 72);
    g.colorSpace = THREE.SRGBColorSpace;
    terrainMesh.material.map = g;
    terrainMesh.material.needsUpdate = true;
  }

  // Every house, container, crate, tree and wall is drawn from mat(), one
  // material per colour: the material's own hue picks the sheet it wears, so a
  // brown house is planks, a grey container is steel, a green tree is leaves.
  // Each sheet is a real photograph when the pack has it.
  const sheets = {};
  Object.keys(TEX).forEach((key) => {
    const sheet = TEX[key];
    if (!sheet) return;
    const real = key.indexOf('real-') === 0;
    if (!real && key.indexOf('light-') !== 0) return;
    sheet.wrapS = sheet.wrapT = THREE.RepeatWrapping;
    sheet.repeat.set(real ? 3 : 2, real ? 3 : 2);
    sheet.colorSpace = THREE.SRGBColorSpace;
    sheets[key] = sheet;
  });
  Object.keys(_matCache).forEach((key) => {
    const m = _matCache[key];
    if (!m || m.map) return;
    const hex = Number(key.split('|')[0]);
    if (!isFinite(hex)) return;
    const drawn = sheetFor(hex);
    const sheet = sheets[REAL_SHEET[drawn]] || sheets[drawn] || sheets['real-rock'] ||
      sheets['light-rock'] || TEX.detail;
    if (!sheet) return;
    m.map = sheet;
    m.needsUpdate = true;
  });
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
      }, undefined, () => {
        // no pack beside this build (the single-file game): draw the sheet
        TEX[key] = fallbackTexture(key);
        res();
      });
    }), 4000));
  }

  // The guns come from their own files, so a pack that is slow or missing
  // cannot hold the loading screen up: the primitives are already there.
  tasks.push(withAssetTimeout(loadGunModels(), 6000));

  assets.total = tasks.length;
  assets.loaded = 0;
  tasks.forEach((p) => p.then(() => {
    assets.loaded++;
    setLoadProgress(assets.loaded / assets.total, 'LOADING ASSETS');
  }));

  return Promise.all(tasks).then(() => {
    // A load that timed out never called back at all, so anything still empty
    // is filled with its drawn sheet here: no build is ever left untextured.
    for (let i = 0; i < keys.length; i++) {
      if (!TEX[keys[i]]) TEX[keys[i]] = fallbackTexture(keys[i]);
    }
    return new Promise((res) => {
      const wait = Math.max(0, 600 - (performance.now() - started));
      setTimeout(res, wait);
    });
  });
}

/* =========================================================================
   ADMIN PANEL
   ========================================================================= */
const ADMIN_PASS = 'password123';

/* Session-only cheats: nothing here is written to the profile or localStorage,
   and every flag drops back to off when the page reloads. */
const admin = {
  unlocked: false,
  account: false,   // opened by the tester list rather than the password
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
  if (meta) {
    meta.textContent = admin.unlocked
      ? (admin.account ? 'TESTER ACCOUNT · UNLOCKED' : 'UNLOCKED · SESSION ONLY')
      : 'LOCKED';
  }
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
  // a listed account goes straight in, and so does an unlocked session
  if (admin.account) admin.unlocked = true;
  if (admin.unlocked) { renderAdmin(); switchTab('admin'); return; }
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

/* A tester sets either ladder by hand: a soft reset is not a one-way door. */
function adminRankUp() {
  profile.rankRp = Math.max(0, Math.floor((profile.rankRp || 0) + 500));
  profile.reloadRp = Math.max(0, Math.floor((profile.reloadRp || 0) + 500));
  saveProfile();
  renderCompetitive();
  refreshWallet();
  sfx('switch');
  toast('RANK · ' + profile.rankRp + ' RP · ' + profile.reloadRp + ' RR', 'sub');
}

function adminRankClear() {
  profile.rankRp = 0;
  profile.reloadRp = 0;
  saveProfile();
  renderCompetitive();
  refreshWallet();
  sfx('reload');
  toast('RANK · BOTH LADDERS AT ZERO', 'sub');
}

/* A listed account holds the panel the moment it is signed in: no password,
   and the season gate opens for it. Signing out gives both back. */
function adminAccountGrant(name) {
  if (!isAdminAccount(name)) return false;
  const already = admin.unlocked && admin.account;
  adminAccountActive = true;
  admin.unlocked = true;
  admin.account = true;
  closeAdminGate();
  const closed = document.getElementById('seasonClosed');
  if (closed) closed.classList.add('hide');
  renderAdmin();
  if (!already) toast('TESTER ACCOUNT · ADMIN PANEL OPEN', 'sub');
  return true;
}

function adminAccountDrop() {
  adminAccountActive = false;
  if (!admin.account) return;
  admin.account = false;
  admin.unlocked = false;
  admin.god = false;
  admin.aimbot = false;
  admin.oneShot = false;
  admin.infAmmo = false;
  admin.infMats = false;
  admin.speed = false;
  renderAdmin();
}

/* ---- the time-locked tools: the shop line, the pass and the tide ---- */

function adminShopNext() {
  const now = Date.now();
  // the line is (day - epoch), so one day off the anchor is the next 12:55
  let e = (profile.shopEpoch || shopCycle(now)) - 1;
  if (e === 0) e = -1;   // 0 is the "never anchored" value
  profile.shopEpoch = e;
  profile.pearlCycle = 0;   // the simulated refresh also frees the pearl again
  saveProfile();
  shopCycleShown = shopCycle(now);
  renderShop();
  sfx('switch');
  toast('ITEM SHOP · LINE ADVANCED', 'sub');
}

function adminShopFree() {
  const ids = freeShopNow();
  if (!ids.length) { toast('TODAY\'S LINE IS ALREADY YOURS', 'sub'); return; }
  profile.freeShop = { until: shopRefreshAt(Date.now()), ids: ids };
  saveProfile();
  renderShop();
  sfx('switch');
  toast('ITEM SHOP · ' + ids.length + ' FREE TO REDEEM', 'sub');
}

function adminShopClear() {
  profile.freeShop = null;
  saveProfile();
  renderShop();
  sfx('reload');
  toast('ITEM SHOP · FREE LINE CLEARED', 'sub');
}

function adminPassXp() {
  profile.battlePass = true;
  awardBpXp(500);
  renderPass();
  sfx('switch');
  toast('BATTLE PASS · +500 XP', 'sub');
}

function adminTideToggle() {
  if (!tide.live) { toast('THE TIDE IS OFF IN THIS MODE', 'sub'); return; }
  if (tide.offset >= tide.max - 0.01) tide.offset = 0;
  else tide.offset = tide.max;
  // the sea plane only follows the tide while it is climbing, so set it here
  if (waterMesh) waterMesh.position.y = WATER_Y + tide.offset;
  sfx('switch');
  toast(tide.offset > 0 ? 'TIDE · HIGH' : 'TIDE · LOW', 'sub');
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
const adminRankUpEl = document.getElementById('adminRankUp');
if (adminRankUpEl) adminRankUpEl.addEventListener('click', adminRankUp);
const adminRankClearEl = document.getElementById('adminRankClear');
if (adminRankClearEl) adminRankClearEl.addEventListener('click', adminRankClear);
const adminShopNextEl = document.getElementById('adminShopNext');
if (adminShopNextEl) adminShopNextEl.addEventListener('click', adminShopNext);
const adminShopFreeEl = document.getElementById('adminShopFree');
if (adminShopFreeEl) adminShopFreeEl.addEventListener('click', adminShopFree);
const adminShopClearEl = document.getElementById('adminShopClear');
if (adminShopClearEl) adminShopClearEl.addEventListener('click', adminShopClear);
const adminPassXpEl = document.getElementById('adminPassXp');
if (adminPassXpEl) adminPassXpEl.addEventListener('click', adminPassXp);
const adminTideEl = document.getElementById('adminTide');
if (adminTideEl) adminTideEl.addEventListener('click', adminTideToggle);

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
   Accounts are Supabase Auth accounts, not rows with a password of our own:
   a username signs in as <name>@stormfall.invalid, an address that cannot
   receive mail, so no one is ever emailed. Supabase holds the password hash
   and issues the session; the page holds only the project URL and the PUBLIC
   publishable key. The player may read their own row, but the table takes no
   writes from anyone: every save goes through sf_save_profile(), which owns the
   wallet, the ladders and the owned list and hands the accepted numbers back.
   No password is kept on this device: only the refresh token.
   Setup: run supabase-setup.sql once in the SQL editor, and turn OFF
   "Confirm email" in Authentication → Providers → Email, or a new account is
   made without a session and cannot sign in.
   ========================================================================= */
const SUPABASE_URL = 'https://jvihxqhfczbiaoasdjrb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_K9EujgFCkHfmbidCQ1EaBw_R7c40FQF';
const ACCOUNT_EMAIL_DOMAIN = 'stormfall.invalid';
const SESSION_KEY = 'stormfall.session.v2';
const LEGACY_ACCOUNT_KEY = 'stormfall.account.v1';
const ACCOUNT_USER_RE = /^[A-Za-z0-9_]{3,16}$/;
const ACCOUNT_PASS_MIN = 6;

/* The old build kept the password itself in localStorage. Take it out on
   every load, whoever is signed in. */
try { localStorage.removeItem(LEGACY_ACCOUNT_KEY); } catch (e) { /* ignore */ }

const account = { name: '', uid: '', access: '', refresh: '', expiresAt: 0, signedIn: false, busy: false, mode: 'in', saveTimer: 0, pushSeq: 0 };

/* The address a username signs in with. Lower case, so Cannon and cannon are
   one account; the domain cannot receive mail, so nothing is ever sent. */
function accountEmail(name) {
  return String(name || '').trim().toLowerCase() + '@' + ACCOUNT_EMAIL_DOMAIN;
}

function accountSaved() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const a = JSON.parse(raw);
    if (!a || typeof a.name !== 'string' || !a.name) return null;
    if (typeof a.refresh !== 'string' || !a.refresh) return null;
    return a;
  } catch (e) { return null; }
}

function accountStoreSession() {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify({
      name: account.name,
      uid: account.uid,
      access: account.access,
      refresh: account.refresh,
      expiresAt: account.expiresAt,
    }));
  } catch (e) { /* ignore */ }
}

function accountForget() {
  try {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(LEGACY_ACCOUNT_KEY);
  } catch (e) { /* ignore */ }
}

/* One call to Supabase Auth. Throws an Error carrying the HTTP status, so a
   caller can tell a wrong password from being offline. */
async function accountAuth(path, opts) {
  const o = opts || {};
  const headers = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' };
  if (o.token) headers.Authorization = 'Bearer ' + o.token;
  const res = await fetch(SUPABASE_URL + '/auth/v1' + path, {
    method: o.method || 'POST',
    headers: headers,
    body: o.body ? JSON.stringify(o.body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch (e) { data = null; }
  if (!res.ok) {
    const msg = (data && (data.msg || data.error_description || data.message || data.error)) || ('HTTP ' + res.status);
    const err = new Error(msg);
    err.status = res.status;
    err.code = data && (data.error_code || data.code);
    throw err;
  }
  return data || {};
}

/* Takes the session out of a signup or sign-in reply. False when there is no
   session, which is what an account still waiting on email confirmation gets. */
function accountTakeSession(out, name) {
  if (!out || !out.access_token || !out.user || !out.user.id) return false;
  account.access = out.access_token;
  account.refresh = out.refresh_token || account.refresh;
  account.expiresAt = Date.now() + (Number(out.expires_in) || 3600) * 1000;
  account.uid = out.user.id;
  account.name = name;
  account.signedIn = true;
  accountStoreSession();
  return true;
}

/* A usable access token, refreshed when it is close to expiring. */
async function accountToken() {
  if (account.access && Date.now() < account.expiresAt - 60000) return account.access;
  if (!account.refresh) throw new Error('NO SESSION');
  const out = await accountAuth('/token?grant_type=refresh_token', { body: { refresh_token: account.refresh } });
  if (!accountTakeSession(out, account.name)) throw new Error('NO SESSION');
  return account.access;
}

function accountRestHeaders(token, extra) {
  const h = { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + token };
  return extra ? Object.assign(h, extra) : h;
}

/* The profile the account holds, or null when it has none yet. */
async function accountPull() {
  const token = await accountToken();
  const res = await fetch(SUPABASE_URL + '/rest/v1/sf_profiles?id=eq.' + encodeURIComponent(account.uid) + '&select=username,profile', {
    headers: accountRestHeaders(token),
  });
  if (!res.ok) { const err = new Error('HTTP ' + res.status); err.status = res.status; throw err; }
  const rows = await res.json();
  if (!Array.isArray(rows) || !rows.length) return null;
  return rows[0].profile || null;
}

/* Writes this device's profile through the server's validator, which owns the
   wallet, both ladders and the owned list. Returns the profile it stored: the
   client adopts the balances back, so a save cannot invent money. */
async function accountPush() {
  const token = await accountToken();
  const res = await fetch(SUPABASE_URL + '/rest/v1/rpc/sf_save_profile', {
    method: 'POST',
    headers: accountRestHeaders(token, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ p_profile: accountProfilePayload() }),
  });
  if (!res.ok) { const err = new Error('HTTP ' + res.status); err.status = res.status; throw err; }
  return res.json();
}

/* Takes back the fields the server owns. Deliberately writes localStorage
   rather than calling saveProfile(), which would queue another save and loop. */
function accountMergeServer(stored) {
  if (!stored || typeof stored !== 'object') return false;
  let changed = false;
  const vb = Math.floor(Number(stored.vbucks));
  if (isFinite(vb) && vb !== profile.vbucks) { profile.vbucks = clamp(vb, 0, VB_CAP); changed = true; }
  const cash = Math.floor(Number(stored.cash));
  if (isFinite(cash) && cash >= 0 && cash !== profile.cash) { profile.cash = cash; changed = true; }
  const rp = Math.floor(Number(stored.rankRp));
  if (isFinite(rp) && rp >= 0 && rp !== profile.rankRp) { profile.rankRp = rp; changed = true; }
  const rr = Math.floor(Number(stored.reloadRp));
  if (isFinite(rr) && rr >= 0 && rr !== profile.reloadRp) { profile.reloadRp = rr; changed = true; }
  if (Array.isArray(stored.owned)) {
    for (let i = 0; i < stored.owned.length; i++) {
      const id = stored.owned[i];
      if (typeof id !== 'string' || !id) continue;
      if (profile.owned.indexOf(id) < 0) { profile.owned.push(id); changed = true; }
    }
  }
  if (profile.owned.indexOf('default') < 0) { profile.owned.push('default'); changed = true; }
  if (!ownsSkin(profile.equipped)) { profile.equipped = 'default'; changed = true; }
  if (!changed) return false;
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch (e) { /* ignore */ }
  refreshWallet();
  refreshRank();
  renderLocker();
  renderShop();
  renderPass();
  return true;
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
  // only the newest save may write its answer back over local play: an older
  // reply landing late would hand back a balance the player has already spent
  const seq = ++account.pushSeq;
  try {
    const stored = await accountPush();
    if (seq === account.pushSeq) accountMergeServer(stored);
    accountStatus('SAVED TO ACCOUNT');
  } catch (e) {
    // a token that expired mid-session is dropped so the retry refreshes it
    if (e && e.status === 401) account.access = '';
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
  // A listed tester name opens the panel here as well, so the dev tools are
  // reachable even while the account service cannot be used.
  adminAccountGrant(name);

  account.busy = true;
  errEl.textContent = account.mode === 'in' ? 'SIGNING IN…' : 'CREATING…';
  try {
    if (account.mode === 'up') {
      const out = await accountAuth('/signup', {
        body: { email: accountEmail(name), password: pass, data: { username: name } },
      });
      if (!accountTakeSession(out, name)) {
        errEl.textContent = 'ACCOUNT MADE · CONFIRM EMAIL IS ON — TURN IT OFF IN SUPABASE';
        return;
      }
      // a new account takes this device's profile up with it
      finishSignIn(name, false, null);
    } else {
      const out = await accountAuth('/token?grant_type=password', {
        body: { email: accountEmail(name), password: pass },
      });
      if (!accountTakeSession(out, name)) { errEl.textContent = 'COULD NOT SIGN IN · TRY AGAIN'; sfx('reload'); return; }
      let remote = null;
      try { remote = await accountPull(); } catch (e) { remote = null; }
      finishSignIn(name, true, remote);
    }
  } catch (e) {
    const msg = String((e && e.message) || '');
    if (/already registered|already been registered|user exists/i.test(msg)) errEl.textContent = 'THAT USERNAME IS TAKEN';
    else if (/invalid login credentials|invalid_grant|invalid password/i.test(msg)) errEl.textContent = 'WRONG USERNAME OR PASSWORD';
    else if (/email not confirmed/i.test(msg)) errEl.textContent = 'EMAIL CONFIRMATION IS ON — TURN IT OFF IN SUPABASE';
    else if (e && e.status) errEl.textContent = 'ACCOUNT ERROR · ' + msg.toUpperCase().slice(0, 56);
    else errEl.textContent = 'NO CONNECTION · TRY AGAIN';
    sfx('reload');
  } finally {
    account.busy = false;
  }
}

function finishSignIn(username, fromServer, remote) {
  account.name = username;
  account.signedIn = true;
  // a listed tester account opens the panel here, once the account is real
  adminAccountGrant(username);
  accountStoreSession();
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
  const token = account.access;
  if (token) accountAuth('/logout', { token: token }).catch(() => { /* offline logout is still a logout */ });
  account.name = '';
  account.uid = '';
  account.access = '';
  account.refresh = '';
  account.expiresAt = 0;
  account.signedIn = false;
  adminAccountDrop();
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

/* On boot: if a saved session exists, refresh it quietly and pull the account
   profile. Otherwise show the gate. An expired or revoked refresh token is the
   only thing that sends a player back to the gate. */
async function accountBoot() {
  const saved = accountSaved();
  if (!saved) { openAccountGate('in'); return; }
  account.name = saved.name;
  account.uid = saved.uid || '';
  account.access = saved.access || '';
  account.refresh = saved.refresh;
  account.expiresAt = Number(saved.expiresAt) || 0;
  // The tester account keeps its panel even while the account service is
  // unreachable: the panel is local and this device already holds its session.
  adminAccountGrant(saved.name);
  try {
    await accountToken();
    if (!account.uid) {
      const me = await accountAuth('/user', { method: 'GET', token: account.access });
      if (me && me.id) { account.uid = me.id; accountStoreSession(); }
    }
    if (!account.uid) throw new Error('NO SESSION');
    account.signedIn = true;
    adminAccountGrant(account.name);
    const remote = await accountPull();
    if (remote) adoptProfile(remote);
    else scheduleAccountSave();
    accountStatus('SIGNED IN');
  } catch (e) {
    const status = e && e.status;
    if (status === 400 || status === 401 || (e && e.message === 'NO SESSION')) {
      accountForget();
      account.signedIn = false;
      applyGuestLimits();
      saveProfile();
      refreshWallet();
      renderLocker();
      openAccountGate('in');
      return;
    }
    // Offline, not signed out: keep what is on screen and never push it, so a
    // network blip cannot overwrite the account with a guest's default profile.
    account.signedIn = false;
    accountStatus('OFFLINE · SIGN IN TO SYNC YOUR ITEMS');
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
   INFINITE RUN
   A win is a level. The victory card was a card; a win now takes the camera up
   with the island falling away for ten seconds, then asks whether to continue
   the run. Continuing drops you into an island already half-way through its
   match: storm closing, loot picked over, survivors dug in.
   ========================================================================= */
let spaceTimers = [];
let spaceLevelShown = 0;
/* The ascent runs in the 3D world, not on the DOM: this holds the tube, the
   lifted rig and the camera it follows. */
const spaceWorld = {
  active: false, t: 0, group: null, rig: null, start: null, startY: 0,
  level: 1, phase: 'lift', planet: null, stars: null, oldFogNear: 0, oldFogFar: 0,
  camPos: null, lookPos: null, slamX: 0, slamY: 0, slamZ: 0,
};

function clearSpaceTimers() {
  for (let i = 0; i < spaceTimers.length; i++) clearTimeout(spaceTimers[i]);
  spaceTimers = [];
}

function hideSpaceCine() {
  clearSpaceTimers();
  const el = document.getElementById('spaceCine');
  if (el) el.classList.add('hide');
  const menu = document.getElementById('runMenu');
  if (menu) menu.classList.add('hide');
  const cleared = document.getElementById('scCleared');
  if (cleared) cleared.classList.remove('out');
  endSpaceWorld();
}

/* Strip every 3D piece the ascent added and put the sky back. */
function endSpaceWorld() {
  if (!spaceWorld.active) return;
  spaceWorld.active = false;
  spaceWorld.phase = 'lift';
  if (spaceWorld.group) {
    if (spaceWorld.group.parent) spaceWorld.group.parent.remove(spaceWorld.group);
    spaceWorld.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material && !_matCache[o.material.__matKey]) o.material.dispose();
    });
  }
  spaceWorld.group = null;
  spaceWorld.rig = null;
  // the next shot starts from wherever the lens is then, not from the last one
  spaceWorld.camPos = null;
  spaceWorld.lookPos = null;
  scene.fog.near = spaceWorld.oldFogNear || 260;
  scene.fog.far = spaceWorld.oldFogFar || 800;
  if (skyMat) {
    skyMat.uniforms.uTop.value.setHex(0x2f8ad0);
    skyMat.uniforms.uHor.value.setHex(0xd2e8ef);
    skyMat.uniforms.uLow.value.setHex(0x9dc6cf);
  }
  camRig.ready = false;
}

/* The colourful tube, the stars around it and the planet below. */
function buildSpaceWorld() {
  const g = new THREE.Group();
  const base = new THREE.Vector3(player.pos.x, player.pos.y + 0.1, player.pos.z);
  spaceWorld.start = base.clone();
  spaceWorld.startY = base.y;

  const tubeMats = [
    new THREE.MeshBasicMaterial({ color: 0x37f6ff, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
    new THREE.MeshBasicMaterial({ color: 0xb45cff, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
    new THREE.MeshBasicMaterial({ color: 0xff5bd6, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
  ];
  for (let i = 0; i < tubeMats.length; i++) {
    const r = 3.4 - i * 0.85;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.12, 1450, 24, 1, true), tubeMats[i]);
    cyl.position.set(base.x, base.y + 700, base.z);
    g.add(cyl);
  }
  // rings climbing the tube, so the lift has motion in the world too
  const ringCols = [0x37f6ff, 0xb45cff, 0xff5bd6, 0xffe066];
  for (let i = 0; i < 40; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.1, 0.055, 6, 28),
      new THREE.MeshBasicMaterial({ color: ringCols[i % ringCols.length], transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(base.x, base.y + 5 + i * 34, base.z);
    g.add(ring);
  }
  // a pool of starlight around the top, seen once the camera leaves the island
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(420 * 3);
  for (let i = 0; i < 420; i++) {
    const a = Math.random() * TAU;
    const rr = 70 + Math.random() * 560;
    starPos[i * 3] = base.x + Math.cos(a) * rr;
    starPos[i * 3 + 1] = base.y + 80 + Math.random() * 1250;
    starPos[i * 3 + 2] = base.z + Math.sin(a) * rr;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xeaf6ff, size: 2.2, sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false }));
  g.add(stars);
  spaceWorld.stars = stars;

  // a planet far below, so the island is visibly falling away
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(260, 24, 18),
    new THREE.MeshBasicMaterial({ color: 0x1d6c8f })
  );
  planet.position.set(base.x + 90, base.y - 900, base.z + 130);
  g.add(planet);
  spaceWorld.planet = planet;

  dynGroup.add(g);
  spaceWorld.group = g;
  spaceWorld.oldFogNear = scene.fog.near;
  spaceWorld.oldFogFar = scene.fog.far;
  scene.fog.near = 380;
  scene.fog.far = 1900;
  if (skyMat) {
    skyMat.uniforms.uTop.value.setHex(0x01020a);
    skyMat.uniforms.uHor.value.setHex(0x071427);
    skyMat.uniforms.uLow.value.setHex(0x030611);
  }
}

/* Called every frame while the ascent, the float or the slam is on screen. */
function updateSpaceCine(dt) {
  if (!spaceWorld.active) return;
  spaceWorld.t += dt;
  const t = spaceWorld.t;
  const rig = spaceWorld.rig;
  if (!rig) return;
  rig.group.visible = true;
  rig.group.rotation.y = player.yaw + t * 0.35;

  // the way down: from space into the island, at a fall that keeps growing,
  // so the hand-off to the match has no cut in it
  if (spaceWorld.phase === 'slam') {
    // the way down starts from a standstill as well: the body hangs for a beat,
    // then the fall takes hold and keeps picking up speed, so it arrives fast
    // and lands hard instead of dropping the whole height in one frame
    const s = clamp(t / 2.6, 0, 1);
    const fall = clamp((s - 0.16) / 0.84, 0, 1);
    const pose = fall;
    const y = spaceWorld.slamY * (1 - fall * fall);
    rig.group.position.set(spaceWorld.slamX, y, spaceWorld.slamZ);
    rig.group.rotation.x = -pose * 0.5;
    rig.body.rotation.x = -0.12 - pose * 0.3;
    rig.armGun.rotation.x = -0.35 - pose * 0.9;
    rig.elbowGun.rotation.x = 0;
    rig.armOff.rotation.x = -0.25 - pose * 0.9;
    rig.elbowOff.rotation.x = 0;
    rig.legL.rotation.x = 0.16 + pose * 0.4;
    rig.legR.rotation.x = -0.12 + pose * 0.4;
    if (spaceWorld.group) spaceWorld.group.position.y = 0;
    if (s >= 1) {
      hideSpaceCine();
      startInfiniteRunMatch();
    }
    return;
  }

  // the climb has to be felt: the tube takes the weight first, so the lift starts
  // at a standstill, opens up through the middle and settles as it reaches space.
  // A smoothstep has no speed at either end, so the body never shoots off the
  // ground in the first frame and never snaps into place at the top
  const rise = clamp(t / 5.2, 0, 1);
  const ease = rise * rise * (3 - 2 * rise);
  const y = spaceWorld.startY + ease * 900;
  rig.group.position.set(spaceWorld.start.x, y + Math.sin(t * 0.9) * (ease > 0.98 ? 0.5 : 0), spaceWorld.start.z);
  rig.group.rotation.x = 0;
  // a slow arms-out float: shoulders open, legs trail
  rig.body.rotation.x = -0.12;
  rig.armGun.rotation.x = -0.35;
  rig.elbowGun.rotation.x = 0;
  rig.armOff.rotation.x = -0.25;
  rig.elbowOff.rotation.x = 0;
  rig.legL.rotation.x = 0.16;
  rig.legR.rotation.x = -0.12;
  if (spaceWorld.planet) spaceWorld.planet.position.y = spaceWorld.startY - 900 - ease * 260;
  if (spaceWorld.group) spaceWorld.group.position.y = Math.sin(t * 0.4) * 0.4;
}

/* The lens follows the character up the tube and back down: it sits just above
   and behind the body, easing after it rather than being pinned to it, so the shot
   reads as a camera keeping up with someone instead of snapping into place. */
function updateSpaceCamera(dt) {
  const rig = spaceWorld.rig;
  if (!rig) return;
  const t = spaceWorld.t;
  const rigPos = rig.group.position;
  const slam = spaceWorld.phase === 'slam';
  const yaw = rig.group.rotation.y;   // the lens stays behind the body it follows
  // it sits a little further back and higher than the body, so the character is
  // always in the frame: the body is never under the lens or behind it
  const back = slam ? 11 : 12;
  const high = slam ? 4.2 : 5;
  const want = new THREE.Vector3(
    rigPos.x - Math.sin(yaw) * back,
    rigPos.y + high,
    rigPos.z - Math.cos(yaw) * back
  );
  const head = new THREE.Vector3(rigPos.x, rigPos.y + 1.2, rigPos.z);
  if (!spaceWorld.camPos) spaceWorld.camPos = camera.position.clone();
  if (!spaceWorld.lookPos) spaceWorld.lookPos = head.clone();
  // one smoothing for the position, one for what it is looking at: both start
  // from where the shot already was, so nothing jumps at the hand-off. If the
  // lens is a long way off, it covers that gap quickly, so the character is
  // never left a speck far below it.
  const k = 1 - Math.exp(-10 * dt);
  const gap = spaceWorld.camPos.distanceTo(want);
  const a = gap > 60 ? Math.max(k, 0.22) : k;
  spaceWorld.camPos.lerp(want, a);
  spaceWorld.lookPos.lerp(head, Math.max(a, 0.35));
  camera.position.copy(spaceWorld.camPos);
  camera.lookAt(spaceWorld.lookPos.x, spaceWorld.lookPos.y, spaceWorld.lookPos.z);
  camRig.pos.copy(spaceWorld.camPos);
  camRig.ready = true;
  const fov = slam ? 72 : 66;
  if (Math.abs(camera.fov - fov) > 0.2) {
    camera.fov += (fov - camera.fov) * Math.min(1, dt * 4);
    camera.updateProjectionMatrix();
  }
}

function startSpaceCine(level) {
  const el = document.getElementById('spaceCine');
  if (!el) return;
  clearSpaceTimers();
  endSpaceWorld();
  spaceLevelShown = Math.max(1, Math.floor(level || profile.infiniteLevel || 1));
  document.getElementById('scRunLevel').textContent = String(spaceLevelShown);
  document.getElementById('runMenu').classList.add('hide');
  el.classList.remove('hide', 'launch');
  el.classList.add('on');
  // the win's word effect: STORM CLEARED sits over the top of the whole climb
  const cleared = document.getElementById('scCleared');
  if (cleared) {
    cleared.classList.remove('out');
    cleared.style.animation = 'none';
    void cleared.offsetWidth;
    cleared.style.animation = '';
  }

  // the world ascent
  spaceWorld.active = true;
  spaceWorld.t = 0;
  spaceWorld.rig = player.rig;
  spaceWorld.level = spaceLevelShown;
  buildSpaceWorld();
  if (player.rig) {
    player.rig.group.visible = true;
    player.rig.group.rotation.x = 0;
  }

  // the tube's colours are already in 3D; the DOM keeps only the level readout
  const stars = document.getElementById('scStars');
  const warp = document.getElementById('scWarp');
  if (stars) stars.innerHTML = '';
  if (warp) warp.innerHTML = '';

  spaceTimers.push(setTimeout(() => {
    const menu = document.getElementById('runMenu');
    if (!menu) return;
    menu.classList.remove('hide');
    const cont = document.getElementById('runContinue');
    const note = document.getElementById('runNote');
    if (!canContinueRun()) {
      cont.disabled = true;
      note.textContent = (state.tourneyRunId && !tourneyRunOpen())
        ? 'THAT TOURNAMENT IS FINISHED · END THE RUN'
        : 'A PARTY RUN CANNOT CONTINUE ALONE · END THE RUN';
    } else if (isOG()) {
      cont.disabled = true;
      note.textContent = 'OG ENDS ON ITS OWN SCREEN · END THE RUN';
    } else if (tourneyRunOpen()) {
      cont.disabled = false;
      note.textContent = 'CONTINUE RUN · TOURNAMENT GAME ' + tourneyRunNextGame() + '/' + TOURNEY_GAMES;
    } else if (isRanked()) {
      cont.disabled = false;
      note.textContent = 'CONTINUE RUN · ' + (isRankedReload() ? 'RELOAD' : 'RANKED') + ' · ' +
        rankedRp() + ' RP · ' + rankInfo(rankedRp()).name;
    } else {
      cont.disabled = false;
      note.textContent = 'YOU RE-ENTER A MATCH ALREADY IN PROGRESS';
    }
  }, 10000));
}

function continueInfiniteRun() {
  if (!canContinueRun() || isOG()) return;
  const menu = document.getElementById('runMenu');
  if (menu) menu.classList.add('hide');
  // the word effect has had its moment: it fades out as the slam starts
  const cleared = document.getElementById('scCleared');
  if (cleared) cleared.classList.add('out');
  // the way down runs in the world: the body falls out of space into the island
  // and the match takes over exactly where it lands, with no cut in between
  const a = Math.random() * TAU;
  const r = 52;
  spaceWorld.phase = 'slam';
  spaceWorld.t = 0;
  spaceWorld.slamX = Math.cos(a) * r;
  spaceWorld.slamZ = Math.sin(a) * r;
  spaceWorld.slamY = spaceWorld.rig ? Math.max(120, spaceWorld.rig.group.position.y) : 900;
  if (spaceWorld.planet) spaceWorld.planet.visible = false;
  if (spaceWorld.stars) spaceWorld.stars.visible = false;
}

/* A tournament run only continues into the next game of the same event: once
   the event is over, or it has been withdrawn, the run ends with it. */
function tourneyRunOpen(id) {
  const tid = id === undefined ? state.tourneyRunId : id;
  if (!tid) return false;
  const t = profile.tourney;
  const def = tourneyDef(tid);
  return !!(t && def && t.id === tid && !t.done);
}

function tourneyRunNextGame() {
  const t = profile.tourney;
  if (!t) return 1;
  return Math.min(TOURNEY_GAMES, t.games + 1);
}

function canContinueRun() {
  // a party match belongs to two screens: one side cannot re-enter it alone
  if (net.connected || partyInParty() || isSandbox() || isAimTest()) return false;
  // a tournament with no game left cannot be continued either
  if (state.tourneyRunId && !tourneyRunOpen()) return false;
  return true;
}

function endInfiniteRun() {
  hideSpaceCine();
  backToMenu();
}

/* Drop into a match that has been running: storm in its middle phase, most of
   the lobby already gone, the survivors on the ground and the player arriving
   from the sky with a workable kit rather than a fresh spawn. */
function startInfiniteRunMatch() {
  state.netSetup = null;
  state.partyDuo = false;
  state.partyTeam = false;
  /* A run does not quietly drop the queue it was in: a tournament continues
     into the next game of that same event, and a ranked match continues into
     another ranked match, because the mode is the one the last match ended in
     and nothing here changes it. When the event is over, the run ends. */
  const tourId = state.tourneyRunId;
  state.tourneyRunId = null;
  if (tourId && !tourneyRunOpen(tourId)) {
    toast('THAT TOURNAMENT IS FINISHED · END THE RUN', 'sub');
    endInfiniteRun();
    return;
  }
  if (tourId) {
    const t = profile.tourney;
    const def = tourneyDef(tourId);
    state.tourneyId = tourId;
    setMode(t.mode || (def && (def.mode || def.modes[0])) || 'br');
  }
  startMatch();
  // where the slam was aimed: the same point the descent fell into
  const ax = spaceWorld.slamX || 0;
  const az = spaceWorld.slamZ || 0;
  state.phase = 'play';
  state.time = 92;
  player.inBus = false;
  // the body is already on the ground: the slam is not a fall and never bills
  player.dropping = false;
  player.glider = false;
  player.alive = true;
  player.out = false;
  player.knocked = false;
  player.onGround = true;
  player.vel.set(0, 0, 0);
  player.pos.set(ax, Math.max(terrainHeight(ax, az), TERRAIN_FLOOR) + 0.12, az);
  // the slam: light, dust and a shockwave, no damage to anyone
  groundBurst(player.pos.clone(), 1.2);
  shockwaveFX(player.pos.clone(), 4.2);
  impactFX(player.pos.clone());
  shake(0.4);
  camRig.landDip = Math.max(camRig.landDip || 0, 0.55);
  setTimeout(() => groundBurst(player.pos.clone(), 0.7), 140);
  setTimeout(() => groundBurst(player.pos.clone(), 0.45), 290);

  // the storm is half spent: circle 4, closing soon, over the landing point
  if (!noStorm()) {
    storm.active = true;
    storm.phase = 4;
    storm.state = 'waiting';
    storm.radius = 120;
    storm.startRadius = 120;
    storm.targetRadius = 120;
    storm.center = { x: ax, z: az };
    storm.startCenter = { x: ax, z: az };
    storm.targetCenter = { x: ax, z: az };
    storm.timer = 9;
    storm.shrinkTotal = 18;
    storm.dps = 5;
    storm.pulled = false;
  }

  // survivors already on the ground: a random share of the lobby is still up,
  // scattered inside the circle, and the rest are out. It is a random share,
  // not the ones nearest you — that left the island nearly empty.
  const live = bots.filter((b) => b && !b.boss);
  const keep = Math.max(3, Math.round(live.length * 0.42));
  let placed = 0;
  for (let i = 0; i < live.length; i++) {
    const b = live[i];
    if (placed < keep) {
      placed++;
      b.dropping = false;
      b.out = false;
      b.alive = true;
      b.knocked = false;
      b.hp = 60 + Math.random() * 40;
      b.shield = Math.random() < 0.5 ? 50 : 0;
      b.overshield = 25;
      // dug in around the landing point, inside the storm circle
      const ba = Math.random() * TAU;
      const br = Math.sqrt(Math.random()) * Math.max(8, storm.active ? storm.radius * 0.8 : 90);
      const bx = ax + Math.cos(ba) * br;
      const bz = az + Math.sin(ba) * br;
      b.pos.set(bx, Math.max(terrainHeight(bx, bz), TERRAIN_FLOOR) + 0.12, bz);
      b.vel.set(0, 0, 0);
      b.goal = null;
      b.target = null;
      if (b.rig) {
        b.rig.group.visible = true;
        b.rig.group.position.copy(b.pos);
      }
    } else {
      b.alive = false;
      b.out = true;
      b.dropping = false;
      b.knocked = false;
      if (b.rig) b.rig.group.visible = false;
    }
  }
  state.alive = bots.filter((b) => !b.boss && b.alive && !b.out).length + 1;

  // a run kit: two usable guns, ammo and heals, not a bare spawn
  const pool = lootPoolForMode();
  const g1 = pick(pool);
  const rest = pool.filter((t) => t !== g1);
  const g2 = rest.length ? pick(rest) : g1;
  player.inv = [
    makeWeapon(g1, 2), makeWeapon(g2, 1),
    makeHeal('shield', 2), makeHeal('mini', 3), makeHeal('bandage', 2),
  ];
  player.slot = 0;
  player.ammo = ammoKit(g1);
  player.ammo[WEAPONS[g1].ammo] = 150;
  player.ammo[WEAPONS[g2].ammo] = Math.max(player.ammo[WEAPONS[g2].ammo] || 0, 120);
  player.hp = player.maxHp;
  player.shield = 50;
  player.overshield = player.maxOvershield;
  player.pocketCd = 0;
  refreshHotbar();
  // the rig is rebuilt by startMatch, so the slam has to be aimed at the new
  // body's landing point again
  if (player.rig) {
    player.rig.group.visible = true;
    setRigWeapon(player.rig, g1);
  }
  groundBurst(player.pos.clone(), 1.15);
  setTimeout(() => groundBurst(player.pos.clone(), 0.75), 130);
  setTimeout(() => groundBurst(player.pos.clone(), 0.5), 260);
  toast('INFINITE RUN · LEVEL ' + profile.infiniteLevel, '');
  setTimeout(() => toast('THE ISLAND IS ALREADY AT WAR · LAND RUNNING', 'sub'), 1200);
}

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
  // the menu backdrop is the island the next match will play on
  buildTerrain(mapTheme());
  paintTerrain(mapTheme());
  buildMinimapBase(mapTheme());
  populateWorld();
  resetStorm();
  resetRoll();
  refreshHotbar();
  if (pocketIconEl) pocketIconEl.innerHTML = GUN_ICONS.shockwave;
  refreshWallet();
  refreshRank();
  renderMods();
  renderOpts();
  applyOpts();
  renderKeybinds();
  // the version chip and the notes stamp are written here at boot, not only
  // when the card first opens: a returning player never sees that card
  setVersionUI();
  renderControlHints();
  renderAdmin();
  renderCompetitive();
  renderContracts();
  // the lobby opens on what you queued last time: the mode and the size — or on
  // the mode the launcher sent with this launch, which wins for this start only
  if (profile.botsWanted) setBotCount(profile.botsWanted);
  const launchMode = new URLSearchParams(location.search).get('mode') || '';
  if (MODE_KEYS.indexOf(launchMode) >= 0) {
    setMode(launchMode);
  } else if (profile.lastMode && MODE_KEYS.indexOf(profile.lastMode) >= 0 && !partyInParty()) {
    setMode(profile.lastMode);
  }
  state.mods = Object.assign({}, profile.mods || {});
  // The launcher's Store page is this page in an iframe: its #shop picks the
  // panel to open, after the boot's own play tab.
  const LAUNCHER_PANEL = String(location.hash || '').replace(/^#/, '').split('&')[0];
  const LAUNCHER_PANELS = ['locker', 'sprites', 'shop', 'pass', 'comp', 'mp', 'settings', 'admin'];
  if (document.body.classList.contains('launcherShell') && LAUNCHER_PANELS.indexOf(LAUNCHER_PANEL) >= 0) switchTab(LAUNCHER_PANEL);
  else switchTab('play');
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
    // Shader compile used to block the loading screen. Let it compile behind it.
    setTimeout(() => { try { renderer.compile(scene, camera); } catch (e) { /* ignore */ } }, 40);
    // The notice goes up over the loading screen itself, so the lobby is never
    // painted first and then covered by it. It comes before the gate, the sprite
    // pick or the lobby on every cold start, and holds the screen for five
    // seconds.
    const afterNotice = () => {
      hideLoading();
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
    };
    // The launcher's Store page runs this page in an iframe: the notice and
    // the notes card would sit over the shop, so the boot goes straight to it.
    if (document.body.classList.contains('launcherShell')) {
      hideLoading();
      if (seasonIsClosed()) showSeasonClosed();
      else showWhatsNew();
    } else {
      showSafetyNotice(afterNotice);
    }
    accountBoot();
    // a load that finds the old season's profile renewed the pass and the
    // ranks: say it once, and only on that load
    if (passRenewedThisLoad) {
      passRenewedThisLoad = false;
      toast('SEASON ' + VERSION.season + ' BEGINS · THE PASS HAS RENEWED', 'sub');
    }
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
  id: 's10-the-sea-moves',
  tag: 'MESSAGE OF THE DAY',
  title: 'SEASON 10 · THE SEA MOVES',
  body: 'The water is a level now. It climbs through a match, the causeways go under, and the low road becomes a swim. This is the Season 10 playtest build: nothing here is final, and every release is listed on the notes card at boot.',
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
  // A playtest build only shows a message that belongs to its own season: the
  // shared Gist still carries the official build's announcement until it is
  // rewritten, and a cached copy of it would outlive the launch.
  if (IS_PLAYTEST) {
    const m = /^s(\d+)-/i.exec(String(data.id || ''));
    if (m && parseInt(m[1], 10) < VERSION.season) { card.classList.add('hide'); return; }
  }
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
