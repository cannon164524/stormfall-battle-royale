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
  tookOverMatch: false, // this screen became the host after the host left the match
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
  worldLevel: 1,         // an Infinite Invasion's World Level (1..10)
  runLost: 0,            // the Infinite Level the Run ended at, for the death card
  runAnchored: false,    // an Infinite Anchor saved the Run, for the death card
};

/* ---- Infinite Showdown · Infinite Invasion ----
   The Run and the Invasion, after Fortnite: Infinite (Chapter 8, Season 1).
   The constants and the match's own state live here, with the rest of the
   config, so the boot can read them before the last module has loaded; the
   rules themselves are in 44-infinite-showdown-invasion.js. */
const INF_MAX_INVADERS = 12;    // at most twelve Infinites in one invasion
const INF_SHARE_MIN = 0.30;     // an invasion lands with 30 to 50 percent left
const INF_SHARE_MAX = 0.50;
const INF_SHIELD_STEP = 5;      // +5 Shield for every invasion the Run made
const INF_SHIELD_CAP = 30;      // the Shield stops climbing at level thirty
const INF_WORLD_MAX = 10;       // the World Level tops out at ten
const INF_TRACK_END = 100;      // ten rewards, one every ten eliminations
const INF_GOLD = '#ffc844';
/* The track: a reward every ten Infinite eliminations. The Anchor sits on
   every other milestone; the rest are the season's own unlocks. */
const INF_REWARDS = [
  { at: 10, name: 'INFINITE ANCHOR', kind: 'anchor', note: 'GIZMO · SAVES YOUR RUN' },
  { at: 20, name: 'INFINITE LOADING SCREEN', kind: 'screen', note: 'LOADING SCREEN' },
  { at: 30, name: 'INFINITE ANCHOR', kind: 'anchor', note: 'GIZMO · SAVES YOUR RUN' },
  { at: 40, name: 'REBLOOMED NIGHT ROSE', kind: 'outfit', note: 'OUTFIT', skin: 'inf_rose' },
  { at: 50, name: 'INFINITE ANCHOR', kind: 'anchor', note: 'GIZMO · SAVES YOUR RUN' },
  { at: 60, name: "BROKEN DEMON'S CHAINS", kind: 'backbling', note: 'BACK BLING' },
  { at: 70, name: 'INFINITE ANCHOR', kind: 'anchor', note: 'GIZMO · SAVES YOUR RUN' },
  { at: 80, name: 'INFINITE BLOOM', kind: 'style', note: 'STYLE · REBLOOMED NIGHT ROSE' },
  { at: 90, name: 'INFINITE ANCHOR', kind: 'anchor', note: 'GIZMO · SAVES YOUR RUN' },
  { at: 100, name: 'RADIANT THORNS', kind: 'pickaxe', note: 'PICKAXE' },
];
/* What this match is: an invasion (you are on a Run in it), a Showdown (every
   player in it is an Infinite), the World Level and the Shield the Run has
   carried in. Reset at every match start.
   - invader is whether you are one of the Infinites in it (only a CONTINUE RUN
     makes you one; a normal match is invaded by bots alone)
   - mid and arriveAt plan the invasion that lands halfway through a normal
     Battle Royale or Duos match, and arrived says it has landed */
const invMatch = {
  active: false,
  showdown: false,
  invader: false,
  world: 1,
  bonus: 0,
  share: 0,
  bots: 0,
  mid: false,
  arrived: false,
  arriveAt: 0,
};
/* Where a lobby CONTINUE RUN lands, held while the assets finish loading. */
let pendingRunLanding = null;

/* ---- THE CALDERA · the live volcano ----
   After Fortnite: Infinite — the island's vent erupts on its own cycle once
   the first storm phase has closed, spills lava down the cone's gullies,
   carries an ash storm between eruptions, opens steam vents in the ash flats
   and on the shore, and wakes the Emberwing over the summit. The constants
   and the match's own state live here, beside the storm's, so the boot can
   reset them before the last module has loaded; the rules are in
   47-caldera.js. */
const CALDERA_AFTER_PHASE = 1;     // the first storm phase has closed
const CALDERA_GAP_MAX = 54;        // seconds to the next blast, at first
const CALDERA_GAP_MIN = 24;        // ... and at the last phase
const CALDERA_SURGE = 3.0;         // seconds the vent climbs before it throws
const CALDERA_BLAST = 9.0;         // seconds the bombs are thrown
const CALDERA_BOMB_MIN = 1.2;      // seconds between two bombs
const CALDERA_BOMB_MAX = 2.1;
const CALDERA_BOMB_FLIGHT = 1.2;   // seconds the ring marks the spot before it hits
const CALDERA_BOMB_R = 7.5;        // fire radius of a bomb's burst
const CALDERA_BOMB_DMG = 42;       // fire damage at its middle (falloff to the ring)
const CALDERA_BURN_TIME = 5.0;     // seconds the burst's ground keeps burning
const CALDERA_BURN_TICK = 7;        // damage a half second on burning ground
const CALDERA_FLOW_SPEED = 10;     // m/s the lava crawls down a gully
const CALDERA_FLOW_COOL = 26;      // seconds a flow runs before it crusts
const CALDERA_FLOW_R = 3.4;         // half the width of a flow (m)
const CALDERA_FLOW_TICK = 6;        // fire damage a half second in flowing lava
const CALDERA_FLOW_SLOW = 0.55;     // wading through lava: this share of the speed
const ASH_FRONT_TIME = 16;         // seconds the ash front sweeps the island
const ASH_SIGHT = 40;               // metres you can see inside the ash
const GEYSER_MIN = 11;              // seconds between blows of one vent
const GEYSER_MAX = 19;
const GEYSER_WARM = 1.25;           // seconds the vent glows before it blows
const GEYSER_BLOW = 1.0;            // seconds the column stands
const GEYSER_HEIGHT = 30;           // metres the column climbs
const GEYSER_R = 2.8;                // metres from the vent that get thrown
const GEYSER_LAUNCH = 23;           // m/s the steam throws you up at
const WING_HP = 640;                // the Emberwing's health
const WING_HIT_R = 2.8;             // how near a round has to pass to hit it
const WING_RIM = 100;               // how near the summit its dives reach (m)
const caldera = {
  active: false,        // the cycle runs: the caldera island, first phase closed
  era: 'idle',          // idle | gap | surge | blast
  timer: 0,             // seconds to the next change of era
  erups: 0,             // eruptions this match has had
  rng: null,            // the match's own stream, so both screens agree
  bombs: [],            // lava bombs in the air
  burns: [],            // burning ground: the bombs' and the feathers'
  flows: [],            // lava flows down the gullies, running or crusted
  geysers: [],          // steam vents on the ash flats and along the shore
  tick: 0,              // the half second clock of the lava's burn
  clockTxt: '',         // what the HUD's eruption clock last said
  ash: {
    on: false, phase: 'idle',   // idle | delay | sweep | cover
    t: 0, delay: 0, ang: 0, front: 0,
    sunI: 0, hemiI: 0, sky: null, applied: false,
  },
  wing: {
    alive: false, awake: false, hp: 0, maxHp: WING_HP,
    x: 0, y: 88, z: 0, ang: 0, rad: 58,
    dive: null, nextDive: 0, crash: null, seen: false,
  },
  seenWing: false,      // the Emberwing card has been shown once
  vis: null,            // the meshes, built the first time they are needed
};

/* ---- THE RIFT GATES ----
   Three pairs of gates open on the caldera island at the start of every match:
   step into one and you come out of its twin across the island. The pairs are
   drawn from the match seed, so both screens of a party see the same gates in
   the same places. A gate the storm has closed over does not open. The
   constants and the match's own state live here; the rules are in
   49-rift-gates.js. */
const RIFT_GATE_PAIRS = 3;          // pairs of gates on the island
const RIFT_GATE_R = 2.2;             // metres from its middle that step in
const RIFT_GATE_COOLDOWN = 4.0;       // seconds before the same body steps again
const RIFT_GATE_MIN_D = 90;          // a pair stands at least this far apart (m)
const RIFT_GATE_RING_MIN = 70;       // ... and between these of the island's middle
const RIFT_GATE_RING_MAX = 250;
const RIFT_GATE_STORM_PAD = 6;       // metres inside the storm's ring it still opens
const RIFT_GATE_BURST = 0.55;         // seconds a rift's flash takes to clear
const riftGates = {
  list: [],            // the gates: pair 0..n, x, z, y, yaw, open, twin, ...
  bursts: [],          // the flashes a step leaves
  rng: null,           // the match's own stream, so both screens agree
};

/* ---- ELIMINATION MEDALS ----
   A medal is a mark for how an elimination was taken: a double, triple,
   quad or rampage in one breath, a headshot, a long shot, a point blank, a
   clutch at the edge of dying, or a boss put down. Each rides the kill feed
   in its own colour with its own sound, and the career count is kept in
   profile.medals. The table and the rules are in 50-medals.js. */
const MEDAL_WINDOW = 6.0;             // seconds a run of eliminations counts as one breath
const MEDAL_LONGSHOT = 85;            // metres a long shot has to be
const MEDAL_POINTBLANK = 8;           // metres a point blank has to be within
const MEDAL_CLUTCH_HP = 30;           // hit points a clutch is taken at or below
const medals = {
  times: [],            // when the player's recent eliminations were taken
  lastTime: 0,
};

/* ---- THE DAILY CRATE ----
   A crate lands on the lobby once a local calendar day and opens for V-Bucks,
   gold, a battle pass tier or a random rare gun. A streak of consecutive days
   climbs the payout: three days in a row adds the bonus, seven in a row gives a
   mythic roll. The day it was claimed and the streak live on the profile; the
   card and the rules are in 51-daily-crate.js. */
const DAILY_CRATE_VB = 150;              // V-Bucks in a plain crate
const DAILY_CRATE_GOLD = 300;             // ... and the gold in it
const DAILY_CRATE_BONUS = 3;              // days in a row that pay the bonus
const DAILY_CRATE_MYTHIC = 7;              // days in a row that roll a mythic
const DAILY_CRATE_BONUS_MULT = 2;           // the bonus multiplies the plain crate
const DAILY_CRATE_WEIGHTS = { vb: 30, gold: 30, bp: 20, gun: 20 };   // the roll
const DAILY_CRATE_RARE = 2;               // RARITY[2] is Rare, the crate's gun
const DAILY_CRATE_EPIC = 3;               // ... and RARITY[3] is the bonus gun

/* ---- THE KILL LEADER'S CROWN ----
   The deadliest fighter in a match wears a gold crown, marked on both maps,
   with a card when it changes hands and a bounty of shield and gold to whoever
   takes the leader down. The state lives here with the match's own; the rules
   are in 52-kill-leader.js. */
const KILL_LEADER_SHIELD = 50;           // bounty shield for taking the leader
const KILL_LEADER_GOLD = 150;            // ... and the gold
const KILL_LEADER_MIN = 1;               // eliminations before a crown is worn
const killLeader = {
  name: '',            // who wears it right now
  kills: 0,            // ... and how many eliminations that is
  tally: {},           // every elimination of the match, by fighter name
  crown: null,         // the mesh that stands over their head
  phase: 0,            // the crown's own turn
  shown: false,        // whether a crown has been announced this match
};

/* ---- WILDLIFE ----
   Cinder crabs and ash hens wander the ash flats, the shore and the towns: they
   flee whoever walks at them, scatter when the mountain erupts or a fight opens
   beside them, and can be shot for a Roasted Catch or an Ash Feather. The
   animals are seeded from the match seed; the rules are in 53-wildlife.js. */
const WILDLIFE_CRABS = 7;                // how many of each a match lays out
const WILDLIFE_HENS = 8;
const WILDLIFE_HP_CRAB = 45;             // a crab takes this much to put down
const WILDLIFE_HP_HEN = 30;
const WILDLIFE_FLEE = 7.5;               // metres a walker starts a run at
const WILDLIFE_FLEE_SPEED = 5.4;         // m/s a scared animal moves
const WILDLIFE_WALK_CRAB = 1.3;          // ... and its wandering pace
const WILDLIFE_WALK_HEN = 1.8;
const WILDLIFE_VIEW = 120;               // metres past which it is not drawn
const wildlife = {
  list: [],             // the animals: crab or hen, its place and its walk
  rng: null,            // the match's own stream, so both screens agree
};

/* ---- LAUNCH PADS ----
   Every town square gets a spring pad: step on it on foot and it throws you up
   and out over the roofs toward the next town, with a bounce, a spray of sparks
   and no fall damage. A pad winds itself again after a beat, throws a bot the
   same way, and is drawn on both maps. The rules are in 55-launch-pads.js. */
const LAUNCH_PAD_R = 1.9;                // metres from its middle that trip it
const LAUNCH_PAD_UP = 23;                // m/s straight up
const LAUNCH_PAD_OUT = 19;               // m/s along the ground toward the next town
const LAUNCH_PAD_CD = 1.2;               // seconds before the same spring fires again
const LAUNCH_PAD_NOFALL = 3.4;           // seconds the throw earns without fall damage
const launchPads = {
  list: [],             // the pads: where each stands and the way it throws
  sparks: [],           // the sprays a pad leaves as it fires
  glowTex: null,        // the soft blob the glow and the sparks are drawn with
};

/* ---- THE RIFT AGE · CHAPTER 2 SEASON 2 ----
   The season tears the island open: the rift-gate pairs become named portal POIs
   with rift zones of their own, the loot on a zone's ground rolls twice, and a
   Rift Storm opens on a cycle once the first ring closes — six tears inside the
   safe ring, each spilling a rare gun or a boon, and everything lying inside the
   ring rolled twice while it runs. The rules are in 56-rift-age.js. */
const RIFT_ZONE_R = 26;                  // metres of ground a portal's rent covers
const RIFT_ZONE_DROPS = 4;               // items the zone rolls for its own ground
const RIFT_STORM_GAP_MAX = 70;           // seconds between storms, at the first ring
const RIFT_STORM_GAP_MIN = 40;           // ... and at the last
const RIFT_STORM_TIME = 20;              // seconds the sky stays torn
const RIFT_TEAR_COUNT = 6;               // tears a storm opens
const RIFT_TEAR_GAP = 45;                // metres between two tears
const RIFT_TEAR_CD = 2.0;                // seconds before the same body goes through again
const riftAge = {
  active: false,         // the Rift Storm is tearing the sky open
  timer: 0,              // seconds to the next change of state
  started: 0,            // whether the gap's own clock has begun
  rng: null,             // the match's own stream, so both screens agree
  zones: [],             // the portal rift zones laid on the mountainside
  stormTears: [],        // the tears a Rift Storm opens
  skySaved: null,        // the island's own sky, held while the storm tints it
  skyMix: 0,             // how far the violet has taken the sky
};

/* ---- THE RIFTKEEPER ----
   The caldera's fourth boss holds THE RIFTMOUTH and carries the Riftkeeper's
   Verdict. It is part of the boss table and the medallion table; the rules are
   in 59-riftkeeper.js. */
const riftkeeper = {
  mark: null,            // the ring of standing tears around its ground
};

/* ---- RIFT RUSH ----
   The season's own mode: no storm, a ground start and one route of six gates up
   the mountain. Each gate throws you on along the route with no fall damage;
   after the sixth, standing in the summit beacon for two seconds banks the win.
   The rules are in 57-rift-rush.js. */
const RIFT_RUSH_GATES = 6;               // gates on the route, shore to summit
const RIFT_RUSH_START_BACK = 12;          // metres behind the first gate you start
const RIFT_RUSH_THROW = 26;               // m/s a gate throws you on with
const RIFT_RUSH_LIFT = 13;                // ... and the arc it gives you
const RIFT_RUSH_SHIELD = 15;              // shield a gate pays as you take it
const RIFT_RUSH_BEACON_R = 5.5;           // metres of the beacon's ring
const RIFT_RUSH_BANK_TIME = 2.0;          // seconds standing in it banks the win
const riftRush = {
  list: [],             // the route's gates
  rng: null,            // the match's own stream
  step: 0,              // the player's next gate
  bank: 0,              // seconds spent in the beacon
  banked: false,        // the win has been taken
  botStep: {},          // each bot's own next gate, by name
  beacon: null,         // the summit beacon, opened by the sixth gate
  beaconRing: null,
  beaconBeam: null,
};

/* ---- THE RIFT AGE GEAR ----
   The season's own kit. The rules are in 60-rift-gear.js; the numbers live here
   with the match's state, so the boot can reset them. */
const RIFT_STEAM_R = 6;                  // metres of a steam cloud
const RIFT_STEAM_TIME = 7;               // seconds a cloud hangs
const RIFT_STEAM_SHOVE = 9;              // m/s the cloud throws those inside it
const RIFT_MINE_R = 3.2;                 // metres from the mine that trip it
const RIFT_MINE_BLAST = 7.5;             // the blast's radius, a lava bomb's own
const RIFT_MINE_LIFE = 60;               // seconds a mine waits before it pops
const RIFT_LANTERN_TIME = 8;             // seconds between plant and return
const RIFT_LANTERN_USES = 3;             // plants the lantern holds before it is spent
const RIFT_SHARD_REROLL = 5;             // shards a bench re-roll costs
const MINECART_LOOP_R = 26;              // metres of the rail's loop
const MINECART_SPEED = 0.9;              // radians a second around the loop
const riftGear = {
  steam: [],            // the steam clouds the grenade leaves
  mines: [],            // the ember mines waiting in the ground
};
const minecart = {
  ready: false,
  cart: null,
  rail: null,
  centre: null,
  t: 0,
  aboard: false,
};

/* ---- FORTNITE · THE MINI BR ----
   The mode's own numbers, with the match's state, so the boot can reset them
   before the last module has loaded. The pool and the per-rarity gun tables are
   in 61-fortnite.js; the island's height field is in 02-small-utilities.js. */
const FN_HARVEST_PER_SWING = 6;         // materials a pickaxe swing takes from a prop
const FN_MAT_START = 0;                  // materials a body drops in with
const FN_BUILD_COST = 10;                // materials one piece costs
/* The bots on the Mini BR: a quarter the island with the whole lobby on it,
   one life the match, and the invasion on top — so its bots hit softer than
   the chapter's, aim looser, and only a few of them turn Infinite. */
const FN_BOT_DMG_MUL = 0.55;             // a FORTNITE bot's damage, against the chapter's
const FN_BOT_SKILL = 0.26;               // a FORTNITE bot's aim floor (the chapter's 0.36)
const FN_BOT_SKILL_TIER = 0.32;          // ... and how far the lobby tier raises it (0.58)
const FN_BOT_SKILL_MAX = 0.84;           // ... and the sharpest a FORTNITE bot aims
const FN_BOT_INFINITES = 3;              // Infinites an invasion turns on the Mini BR
const fortnite = {
  pox: 0,                 // the map's own stream, so both screens agree
};
/* The building materials, in the engine's three-pile shape: FORTNITE keeps one
   counter per material on the body (player.wood / player.brick / player.metal)
   and `player.buildMat` says which one a piece is made of. */
const FN_MAT_IDS = ['wood', 'brick', 'metal'];

/* ---- THE SANDBOX DIRECTOR ----
   The playtest tools' own state (58-sandbox-director.js). It lives here with
   the match's state, so the boot can read it before that module has loaded:
   applyOpts() puts the performance readout up on boot, and the readout reads
   these numbers. */
const director = {
  open: false,
  frameMs: 0,
  fps: 0,
  acc: 0,
  frames: 0,
  perf: { calls: 0, tris: 0 },
};
const RELOAD_LIVES = 3;    // 1 life + 2 respawns
const RELOAD_TOTAL = 15;   // participants in a Reload match
const POCKET_COOLDOWN = 15; // seconds per pocket shockwave charge
const RUMBLE_TEAMMATES = 5;
const RUMBLE_ENEMIES = 11;
const RUMBLE_TARGET = 30;
const DUO_ENEMY_TEAMS = 8;
const DUEL_RANGE = 42;     // how far the one opponent of a duel stands from you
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
  duel: {
    name: 'DUEL', short: '1V1', kicker: 'HEAD TO HEAD',
    desc: 'One island, one opponent, one life each. Both of you start on the ground, in sight of each other, and the first to fall is out.',
    rules: ['<b>1</b> OPPONENT', '<b>1</b> LIFE', 'STORM'],
    queue: () => '1 OPPONENT · 1V1',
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
    name: 'OG', short: 'OG', kicker: 'DAY ONE',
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
  riftrush: {
    name: 'RIFT RUSH', short: 'RIFT RUSH', kicker: 'THE ROUTE UP',
    desc: 'No storm, no bus: you start on the shore below a route of six gates. Step into yours and it throws you on up the mountain, with no fall damage. Take all six and stand in the beacon on the summit for two seconds to bank the match.',
    rules: ['<b>6</b> GATES', 'NO STORM', 'BANK THE BEACON'],
    adjustable: true,
    queue: (n) => n + ' OPPONENTS · THE ROUTE UP',
  },
  /* FORTNITE is its own game on the Mini BR island: Fortnite's loot pool, its
     numbers and its building, not the chapter's. The pool and the stats are in
     61-fortnite.js; the island is the mini height field in 02-small-utilities. */
  fortnite: {
    name: 'FORTNITE', short: 'FORTNITE', kicker: 'BATTLE ROYALE',
    desc: "Fortnite's own battle royale, on the Mini BR island: Fortnite's loot pool at Fortnite's exact per-rarity numbers, its six rarities, its consumables and utility, and wood, brick and metal to build with. Three places — TILTED TOWERS, EL CALABOZO and SALTY SPRINGS — and one life.",
    rules: ['<b>1</b> LIFE', 'BUILD', 'REBOOT'],
    adjustable: true,
    queue: (n) => n + ' OPPONENTS',
  },
};
const MODE_KEYS = Object.keys(MODE_DEFS);

function modeDef() { return MODE_DEFS[state.mode] || MODE_DEFS.br; }
/* FORTNITE is its own game inside the shell: its own loot pool, its own
   numbers, its own island. Every other mode asks this and stays out of it. */
function isFortnite() { return state.mode === 'fortnite'; }
function isReload() { return state.mode === 'reload' || state.mode === 'rankedreload'; }
function isReloadDuos() { return state.mode === 'reloadduos'; }
function isRumble() { return state.mode === 'rumble'; }
function isOG() { return state.mode === 'og'; }
function isDuos() { return state.mode === 'duos' || state.mode === 'rankedduos' || state.mode === 'reloadduos'; }
function isDuel() { return state.mode === 'duel'; }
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
function noStorm() { return state.mode === 'rumble' || state.mode === 'sandbox' || state.mode === 'tiderace' || state.mode === 'relic' || state.mode === 'riftrush'; }
function groundStart() { return state.mode === 'blitz' || state.mode === 'rumble' || state.mode === 'riptide' || state.mode === 'duel' || state.mode === 'riftrush'; }/* Modes that open on the battle bus. The labs and Riptide skip it, so you can
   shoot and build the moment they load. */
function usesBus() { return state.mode !== 'aimtest' && state.mode !== 'sandbox' && state.mode !== 'riptide' && state.mode !== 'riftrush'; }

/* THE EDGE EVENT — every player who spawns is handed the Infinite Edge and
   nothing else, until Thursday at 2:35 pm. It is a clock and not a switch: the
   ordinary loadout comes back on its own the minute that time passes, with no
   build to ship for it. */
const EDGE_EVENT_UNTIL = '2026-12-10T14:35:00';   // Thursday, 2:35 pm, local time
function edgeEventOn() { return Date.now() < new Date(EDGE_EVENT_UNTIL).getTime(); }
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
   their quick tempo, and the faststorm modifier overrides it all.
   The Mini BR is a quarter of the island, so its storm runs twice as fast. */
function stormScale() {
  let s = mod('faststorm') ? 0.5 : 1;
  if (isFortnite()) return s * 0.5;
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

