/* =========================================================================
   THE INFINITE ROYALE TRANSITION
   The victory sequence, after Fortnite: Infinite's Infinite Royale cut.

   It is one move, not a set of shots. The lens never cuts: it starts on the
   view the match left it at and follows the body the whole way — behind it
   and a little below it — from the island it won on up to the edge of space,
   around it while the results float there, and back down after the dive
   until it settles into the next match's own third-person shot. The only
   cut is hidden under the white flash of the portal.

     banner    the win lands on the island: a magenta wave rolls out flat
               over the ground, embers lift off the body, a pink rim light
               burns the silhouette and the storm's dark swings over to
               daylight — and the DOM banner slams in over it
     lift      the body leaves the island and rides a column of light 420 m
               up: soft streaks slip past the lens, rings of light pass it,
               the cloud deck drops away below and the sky goes to space
               while the lens climbs up after the body
     results   the winner floats in the warp stream up in space: soft
               streaks drift past, stars all around, the lens swaying slowly
               beside them while the results wait for CONTINUE RUN / PAUSE
     portal    a star opens into an infinity portal ahead of the body, a
               comet is driven into its middle and the lens pushes in as it
               all goes white — the one cut is under that flash
     dive      the flash clears into the plunge: the body has turned into a
               fireball of every colour, falling out of space to a ring of
               light on the ground that the mouse slides across the island —
               wherever the ring is, that is where the fireball steers in and
               slams; the sky comes back as the ground comes up
     impact    the body lands on the next match's ground in a soft burst of
               light and sparks, the lens settling into the match's shot;
               LEVEL n, NEW LOOT! and the ∞ pop over the live HUD while a
               pink-and-cyan aurora lights the horizon

   The words are DOM (index.html #irCine, css/game.css): crisp type, with
   every colour and every word coming from IR_CINE through the overlay's
   custom properties. Everything the world shows — the wave, the streaks,
   the rings, the stars, the clouds, the portal, the comet, the fireball,
   the landing ring, the sparks — is soft light in the match's own scene:
   additive sprites on blurred textures, never a hard-edged box. Everything
   tunable is IR_CINE.
   ========================================================================= */

const IR_CINE = {
  /* ---- branding: everything the sequence says ------------------------ */
  brand: 'INFINITE ROYALE',        // the metallic plate on the banner
  modeTitle: 'INFINITE SHOWDOWN',
  winMark: '#1',
  runContinued: 'RUN CONTINUED!',
  levelCap: 'INFINITE LEVEL',
  continueLabel: 'CONTINUE RUN',
  pauseLabel: 'PAUSE RUN',
  resultKicker: 'INFINITE ROYALE',

  /* ---- palette (hex numbers: scene colours; the DOM takes the same
     numbers through the overlay's custom properties) -------------------- */
  cyan: 0x37f6ff,
  blue: 0x2f6bff,
  magenta: 0xff2fd0,
  violet: 0xa45cff,
  white: 0xffffff,

  /* ---- the clock, in seconds -----------------------------------------
     One climb and one fall: banner → lift → results (waits) → portal →
     dive → impact. Every shot eases into the next; nothing is cut. The
     fall is long on purpose: it is the time you have to aim the slam. */
  banner: 1.7,
  lift: 4.6,
  portal: 2.1,
  dive: 5.0,
  impact: 1.7,

  /* ---- the banner ---------------------------------------------------- */
  badgeRoll: 1.05,      // seconds the level badge counts up
  shockScale: 36,       // metres the ground wave spreads
  shockLife: 1.4,       // seconds it takes to fade
  embers: 16,           // embers lifting out of the win
  tintTime: 1.2,        // seconds the silhouette burns hot pink
  rimPower: 30,         // the pink light's brightest intensity
  daySun: 2.45,         // sun intensity at full daylight
  dayHemi: 1.5,
  daySky: [0x1b6fd0, 0x8fe0ff, 0x4aa7d8],   // top, horizon, low

  /* ---- the climb: how far the body actually rises -------------------- */
  climb: 420,           // metres the body rises through the lift
  climbSky: [0x04060f, 0x0a1730, 0x02030a],   // the sky up there: top, horizon, low
  climbFogNear: 300,    // the air thins as the body leaves the island
  climbFogFar: 2600,
  spaceSun: 0.55,       // the sun is a long way off up here
  spaceHemi: 0.85,

  /* ---- counts of every field of light -------------------------------- */
  stars: 420,           // the starfield the climb rises into
  streaks: 30,          // soft streaks slipping past the lens
  pulses: 8,            // rings of light passing the body
  clouds: 9,            // the cloud deck it leaves behind
  warp: 36,             // streaks drifting past the results
  portalLights: 44,     // lights along the infinity portal
  cometTrail: 4,        // lights trailing the comet
  sparks: 26,           // sparks thrown by the landing
  smoke: 6,             // soft puffs lifting off the landing

  /* ---- the fireball you fall as --------------------------------------
     The body becomes a fireball of every colour for the plunge: a hot
     core inside a shell of each colour, ribbons of colour turning round
     it, embers shed off it and a tail of light streaming up behind it. */
  fireSize: 2.0,        // metres across the white core
  fireSwirl: 5,         // ribbons of colour turning round it
  fireEmbers: 26,       // embers shed off it
  fireTail: 9,          // lights in the tail behind it
  fireSpin: 2.2,        // radians a second it tumbles
  fireLight: 5,         // the light the fireball throws on the ground

  /* ---- aiming the slam ------------------------------------------------
     The ring is slid over the ground with the mouse while you fall, and
     the fireball steers into it: within aimRange of the spot the win was
     taken on, inside the island and on land only. */
  aimRange: 120,        // metres from the win spot that the ring can reach
  aimTurn: 0.5,         // metres the ring slides per pixel of the mouse
  aimEase: 9,           // how fast the ring follows the mouse, per second
  aimRing: 18,          // metres, the radius of the landing ring
  aimBeacon: 140,       // metres tall the mark's column of light stands
  aimSpin: 0.8,         // radians a second its two rings turn against each other
  aimHint: 'MOVE THE MOUSE TO AIM THE SLAM',
  aimHintTouch: 'DRAG TO AIM THE SLAM',

  /* ---- the lens: one follow, behind and below the body ---------------
     Distances are metres and heights are metres above the body. The body
     is always what the lens looks at (look is the point on the body it
     aims at), so the player is in the frame at every beat; only the shot
     itself is eased, at camSmooth, so changing shot is a move and never a
     cut. The climb is filmed by an operator behind and low the whole way
     up, and the plunge by one above, left trailing behind the fall. */
  fov: 64,
  camBanner: { back: 6.4, up: 1.9, look: 1.35 },
  camLiftNear: { back: 6.0, up: -1.5, look: 1.6 },     // low behind: the operator behind it as it lifts off
  camLiftFar: { back: 12.4, up: -5.2, look: 2.2 },     // further behind and below, still looking up in space
  camResults: { back: 9.6, up: -1.8, look: 0.9 },     // the slow float over the results
  camPortal: { back: 13.2, up: 0.8, look: 1.1 },      // the portal opens ahead of the body
  camDive: { back: 4.6, up: 10.5, look: 0.6 },         // above and behind, looking down at the island
  camImpact: { back: 4.9, up: 2.05, look: 1.4 },      // the match's own third-person shot
  fovLift: 66,
  fovResults: 62,
  fovDive: 80,
  diveLag: 9,            // metres the lens is left behind above at the end of the fall
  camSmooth: 3.0,       // how fast the lens eases to its shot, per second
  swayYaw: 0.2,         // radians the lens sways beside the body on the results
  swayRate: 0.42,       // radians a second the sway turns
  swayUp: 0.2,          // metres the lens floats up and down on the results

  /* ---- the three pops over the live match ---------------------------- */
  popLevel: 'LEVEL',
  popLoot: 'NEW LOOT!',
  popMark: '∞',
  popIn: 300,
  popHold: 700,

  /* ---- the landing --------------------------------------------------- */
  popStart: 800,        // ms into the impact that the first pop lands
  dissolve: 1200,       // ms the burst takes to clear off the new match
};

/* ---- the run of the sequence ---- */
const irCine = {
  active: false,
  stage: 'idle',
  t: 0,                  // the whole sequence's clock
  stageT: 0,             // the current beat's clock
  lift: 0,               // metres the body has risen off the island
  liftFrom: 0, liftTo: 0,
  from: 0, to: 1, level: 1, best: false,
  still: false,
  aimable: true,          // whether the mouse slides the landing ring: the host's aim is the one that lands
  winX: 0, winZ: 0, bodyY0: 0, groundY: 0,
  landX: 0, landZ: 0, landGround: 0, landY: 0, diveFromY: 0,
  airFrom: null, sun0: undefined, hemi0: undefined,
  timers: [], popTimers: [],
  parts: null, badgeEl: null, rollShown: -1, rollDone: false,
};

/* the body's world position: the beats move it, the lens follows it */
const irBody = { x: 0, y: 0, z: 0 };
const irShot = { back: 6, up: 1.5, look: 1.2 };
/* The lens's own state: the shot it is at right now. Only these offsets
   are eased — the camera itself is then placed from the body every frame,
   so the body is always exactly where the shot says it is and can never
   fall out of the frame while the body is moving fast. */
const irLens = { back: 4.3, up: 1.6, look: 1.45, yaw: 0, fov: 76 };
const irV2 = new THREE.Vector3();

/* ---- the 3D show: the light fields and the lens ---- */
const irWorld = {
  group: null,          // the current beat's light
  space: null,          // the starfield, which outlasts the beats
  stars: null,
  light: null,          // the one light on the body
  whiteout: null,       // the flash, pinned to the lens
};

function irEl(id) { return document.getElementById(id); }

function irTimersClear() {
  for (let i = 0; i < irCine.timers.length; i++) clearTimeout(irCine.timers[i]);
  irCine.timers = [];
}
function irPopTimersClear() {
  for (let i = 0; i < irCine.popTimers.length; i++) clearTimeout(irCine.popTimers[i]);
  irCine.popTimers = [];
}

function irHex(n) { return '#' + ('000000' + (n & 0xffffff).toString(16)).slice(-6); }
function irRgb(col, a) {
  const c = new THREE.Color(col);
  return 'rgba(' + Math.round(c.r * 255) + ',' + Math.round(c.g * 255) + ',' + Math.round(c.b * 255) + ',' + a + ')';
}

/* ---------------- the light, drawn into a canvas ----------------
   Every effect in the sequence is one of four blurred textures. They are
   additive and they face the lens, so nothing in the world has a hard edge
   to read as a box. */
const irGlowT = Object.create(null);
const irStreakT = Object.create(null);
const irRingT = Object.create(null);
let irStarT = null;

/* A soft round glow: the light a point of colour throws. */
function irGlowTex(col) {
  const k = String(col);
  if (irGlowT[k]) return irGlowT[k];
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, irRgb(col, 1));
  rg.addColorStop(0.35, irRgb(col, 0.55));
  rg.addColorStop(1, irRgb(col, 0));
  g.fillStyle = rg;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv);
  irGlowT[k] = t;
  return t;
}

/* A soft streak: hot down the middle, gone at both ends and at both sides.
   One sprite of this is the light that slips past the lens — and the
   column the body rides on. */
function irStreakTex(col) {
  const k = String(col);
  if (irStreakT[k]) return irStreakT[k];
  const cv = document.createElement('canvas');
  cv.width = 32; cv.height = 256;
  const g = cv.getContext('2d');
  const vg = g.createLinearGradient(0, 0, 0, 256);
  vg.addColorStop(0.00, irRgb(col, 0));
  vg.addColorStop(0.34, irRgb(col, 0.5));
  vg.addColorStop(0.50, 'rgba(255,255,255,0.95)');
  vg.addColorStop(0.66, irRgb(col, 0.5));
  vg.addColorStop(1.00, irRgb(col, 0));
  g.fillStyle = vg;
  g.fillRect(0, 0, 32, 256);
  // cut the sides away with a soft horizontal gradient, leaving a streak
  g.globalCompositeOperation = 'destination-in';
  const hg = g.createLinearGradient(0, 0, 32, 0);
  hg.addColorStop(0, 'rgba(0,0,0,0)');
  hg.addColorStop(0.5, 'rgba(0,0,0,1)');
  hg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = hg;
  g.fillRect(0, 0, 32, 256);
  const t = new THREE.CanvasTexture(cv);
  t.minFilter = THREE.LinearFilter;
  irStreakT[k] = t;
  return t;
}

/* A soft ring: a band of light with nothing in the middle. It is the
   shockwave on the ground and the rings the body rises through. */
function irRingTex(col) {
  const k = String(col);
  if (irRingT[k]) return irRingT[k];
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  const rg = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  rg.addColorStop(0.00, irRgb(col, 0));
  rg.addColorStop(0.54, irRgb(col, 0));
  rg.addColorStop(0.72, irRgb(col, 0.95));
  rg.addColorStop(0.82, irRgb(col, 0.32));
  rg.addColorStop(1.00, irRgb(col, 0));
  g.fillStyle = rg;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(cv);
  t.minFilter = THREE.LinearFilter;
  irRingT[k] = t;
  return t;
}

/* A star: a hot centre, a soft halo and a faint cross of light. */
function irStarTex() {
  if (irStarT) return irStarT;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, 'rgba(255,255,255,1)');
  rg.addColorStop(0.22, 'rgba(214,236,255,0.8)');
  rg.addColorStop(0.55, 'rgba(150,200,255,0.22)');
  rg.addColorStop(1, 'rgba(120,170,255,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 64, 64);
  g.globalCompositeOperation = 'lighter';
  const lg = g.createLinearGradient(0, 32, 64, 32);
  lg.addColorStop(0, 'rgba(255,255,255,0)');
  lg.addColorStop(0.5, 'rgba(255,255,255,0.55)');
  lg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = lg;
  g.fillRect(0, 0, 64, 64);
  const lg2 = g.createLinearGradient(32, 0, 32, 64);
  lg2.addColorStop(0, 'rgba(255,255,255,0)');
  lg2.addColorStop(0.5, 'rgba(255,255,255,0.55)');
  lg2.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = lg2;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv);
  irStarT = t;
  return t;
}

/* ---------------- the materials and the makers ---------------- */
function irGlowMat(col, op) {
  return new THREE.SpriteMaterial({
    map: irGlowTex(col), color: 0xffffff, transparent: true, opacity: op,
    depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
}
function irSoftMat(map, op) {
  return new THREE.SpriteMaterial({
    map: map, color: 0xffffff, transparent: true, opacity: op,
    depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
}
function irSprite(mat) {
  const s = new THREE.Sprite(mat);
  s.frustumCulled = false;
  return s;
}
/* A ring of light lying flat on the ground. */
function irGroundRing(col, op) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial({
      map: irRingTex(col), transparent: true, opacity: op, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    })
  );
  m.rotation.x = -Math.PI / 2;
  return m;
}

/* A field of soft streaks that slip past the lens. `dir` is −1 where the
   body is rising (the streaks fall past it) and +1 where it is falling. */
function irStreakField(g, list, count, rMin, rMax, hMin, hMax, speed, dir) {
  for (let i = 0; i < count; i++) {
    const col = [IR_CINE.cyan, IR_CINE.white, IR_CINE.violet, IR_CINE.magenta][i % 4];
    const base = 0.5 + Math.random() * 0.35;
    const s = irSprite(irSoftMat(irStreakTex(col), base));
    const a = Math.random() * TAU;
    const r = rMin + Math.random() * (rMax - rMin);
    s.position.set(Math.cos(a) * r, Math.random() * 52 - 26, Math.sin(a) * r);
    s.scale.set(0.2 + Math.random() * 0.32, hMin + Math.random() * (hMax - hMin), 1);
    s.userData.speed = speed * (0.7 + Math.random() * 0.8);
    s.userData.dir = dir;
    s.userData.base = base;
    g.add(s);
    list.push(s);
  }
}
function irStreaksFrame(list, dt, k) {
  for (let i = 0; i < list.length; i++) {
    const m = list[i];
    m.position.y += m.userData.dir * m.userData.speed * k * dt;
    if (m.userData.dir < 0) {
      if (m.position.y < -28) m.position.y += 56;
    } else if (m.position.y > 28) {
      m.position.y -= 56;
    }
  }
}

/* Rings of light that swell and fade as they pass the body. */
function irPulseField(g, list, count) {
  for (let i = 0; i < count; i++) {
    const col = [IR_CINE.cyan, IR_CINE.violet, IR_CINE.magenta, 0xffe066][i % 4];
    const s = irSprite(irSoftMat(irRingTex(col), 0));
    s.userData.phase = i / count;
    s.userData.rate = 0.6 + (i % 3) * 0.18;
    g.add(s);
    list.push(s);
  }
}
function irPulsesFrame(list, t, k, y0, span) {
  for (let i = 0; i < list.length; i++) {
    const m = list[i];
    const ph = ((t * m.userData.rate * k) + m.userData.phase) % 1;
    m.position.y = y0 + ph * span;
    const sc = 1.1 + ph * 8;
    m.scale.set(sc, sc, 1);
    m.material.opacity = 0.4 * Math.sin(Math.PI * ph);
    m.visible = m.material.opacity > 0.01;
  }
}

/* The cloud deck, fixed in the world: the sprites are placed in the
   group's own frame, which is the body's frame, so they stay where they
   are as the body climbs away from them — and come back up past it on the
   way down. */
function irCloudField(g, list) {
  for (let i = 0; i < list.length; i++) {
    const col = [IR_CINE.violet, IR_CINE.blue, IR_CINE.magenta][i % 3];
    const s = irSprite(irGlowMat(col, 0));
    const a = (i / IR_CINE.clouds) * TAU + Math.random() * 0.7;
    const d = 22 + Math.random() * 46;
    s.userData.wx = irCine.winX + Math.cos(a) * d;
    s.userData.wy = irCine.groundY + 46 + i * 18 + Math.random() * 10;
    s.userData.wz = irCine.winZ + Math.sin(a) * d;
    s.scale.set(26 + Math.random() * 26, 8 + Math.random() * 7, 1);
    g.add(s);
    list.push(s);
  }
}
function irCloudsFrame(list) {
  for (let i = 0; i < list.length; i++) {
    const m = list[i];
    m.position.set(
      m.userData.wx - irBody.x,
      m.userData.wy - irBody.y,
      m.userData.wz - irBody.z
    );
    const dy = Math.abs(m.userData.wy - irBody.y);
    const k = clamp(1 - dy / 220, 0, 1);
    m.material.opacity = 0.22 * k * k;
    m.visible = m.material.opacity > 0.01;
  }
}

/* ---------------- the landing ring ----------------
   The mark on the ground that the mouse slides across the island while you
   fall, and that the fireball steers into. It is fixed in the world (not
   in the body's group, which falls), drawn over the terrain and through
   the air so it reads from the top of the fall: two rings turning against
   each other, a hot centre, and a tall column of light that carries the
   mark up into the sky. */
const irAim = {
  x: 0, z: 0,            // where the ring stands
  tx: 0, tz: 0,          // where the mouse has put it
  dx: 0, dy: 0,          // mouse movement taken since the last frame
  g: null, rings: [], dot: null, beam: null,
  spin: 0, prevY: 0,
};

/* A spot the ring may stand on: inside the island and on land, never in the
   sea. */
function irAimOn(x, z) {
  if (Math.sqrt(x * x + z * z) > ISLAND_R - 90) return false;
  return terrainHeight(x, z) > waterSurfaceAt(x, z) + 0.6;
}

/* Hold the ring within reach of the win spot and on land: a step that would
   take it off the island or into the sea keeps the last good spot. */
function irAimClamp(x, z, fromX, fromZ) {
  const dx = x - irCine.winX, dz = z - irCine.winZ;
  const d = Math.sqrt(dx * dx + dz * dz);
  const r = IR_CINE.aimRange;
  if (d > r) { x = irCine.winX + (dx / d) * r; z = irCine.winZ + (dz / d) * r; }
  if (irAimOn(x, z)) return { x: x, z: z };
  if (irAimOn(x, fromZ)) return { x: x, z: fromZ };
  if (irAimOn(fromX, z)) return { x: fromX, z: z };
  return { x: fromX, z: fromZ };
}

/* Whether the mouse steers this screen's ring: in a party the host's aim is
   the one that lands, and the friend's dive only starts from the host's
   runjoin, which already carries the point. */
function irCanAim() {
  const party = typeof partyInParty === 'function' && partyInParty();
  if (!party) return true;
  return !(typeof net !== 'undefined' && net && !net.isHost);
}

function irAimBuild() {
  irAimClear();
  const g = new THREE.Group();
  const cols = [IR_CINE.cyan, IR_CINE.magenta];
  for (let i = 0; i < 2; i++) {
    const r = IR_CINE.aimRing * (i === 0 ? 1 : 0.58);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.MeshBasicMaterial({
        map: irRingTex(cols[i]), transparent: true, opacity: 0.95 - i * 0.2,
        depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      })
    );
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = 6;
    m.scale.set(r, r, 1);
    g.add(m);
    irAim.rings.push(m);
  }
  // the hot centre and the column of light that carries the mark skyward
  const dot = irSprite(irGlowMat(IR_CINE.white, 0.95));
  dot.scale.setScalar(IR_CINE.aimRing * 0.5);
  dot.position.y = 1.2;
  g.add(dot);
  irAim.dot = dot;
  const beam = irSprite(irSoftMat(irStreakTex(IR_CINE.cyan), 0.5));
  beam.scale.set(IR_CINE.aimRing * 0.5, IR_CINE.aimBeacon, 1);
  beam.position.y = IR_CINE.aimBeacon * 0.5;
  g.add(beam);
  irAim.beam = beam;
  scene.add(g);
  irAim.g = g;
}

function irAimClear() {
  const g = irAim.g;
  irAim.rings = [];
  irAim.dot = null;
  irAim.beam = null;
  if (!g) return;
  if (g.parent) g.parent.remove(g);
  g.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
  });
  irAim.g = null;
}

/* The mouse slides the ring: right/left across the view, and away from or
   toward the lens, so the ring goes where the mouse points on the ground. */
function irAimNudge(dx, dy) {
  if (!irCine.active || irCine.stage !== 'dive') return;
  if (!irCine.aimable) return;
  if (!dx && !dy) return;
  const yaw = player.yaw + irLens.yaw;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const k = IR_CINE.aimTurn;
  const nx = irAim.tx + (rx * dx - fx * dy) * k;
  const nz = irAim.tz + (rz * dx - fz * dy) * k;
  const c = irAimClamp(nx, nz, irAim.tx, irAim.tz);
  irAim.tx = c.x;
  irAim.tz = c.z;
}

/* Every frame of the fall: the ring eases to where the mouse has put it, is
   set on the ground under it, and is what the fall, the burst and the next
   match all use. */
function irAimFrame(dt) {
  if (!irAim.g) return;
  const k = irCine.still ? 1 : 1 - Math.exp(-IR_CINE.aimEase * Math.max(0.0001, irFrameDt));
  irAim.x += (irAim.tx - irAim.x) * k;
  irAim.z += (irAim.tz - irAim.z) * k;
  const ground = Math.max(terrainHeight(irAim.x, irAim.z), TERRAIN_FLOOR);
  irAim.g.position.set(irAim.x, ground + 0.25, irAim.z);
  irCine.landX = irAim.x;
  irCine.landZ = irAim.z;
  irCine.landGround = ground;
  irCine.landY = ground + 0.12;
  if (!irCine.still) {
    irAim.spin += dt * IR_CINE.aimSpin;
    irAim.rings[0].rotation.z = irAim.spin;
    irAim.rings[1].rotation.z = -irAim.spin * 1.6;
    irAim.dot.scale.setScalar(IR_CINE.aimRing * 0.5 * (0.86 + Math.sin(irAim.spin * 2.2) * 0.14));
  }
}

/* ---------------- everything down ---------------- */
function irClearGroup() {
  const g = irWorld.group;
  if (!g) return;
  if (g.parent) g.parent.remove(g);
  g.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
  });
  irWorld.group = null;
  irCine.parts = null;
}

function irEnsureWhiteout() {
  if (irWorld.whiteout) return irWorld.whiteout;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false })
  );
  m.renderOrder = 999;
  m.frustumCulled = false;
  m.visible = false;
  scene.add(m);
  irWorld.whiteout = m;
  return m;
}
function irWhiteout(op) {
  const m = irEnsureWhiteout();
  m.material.opacity = clamp(op, 0, 1);
  m.visible = m.material.opacity > 0.002;
}
function irPlaceWhiteout() {
  const m = irWorld.whiteout;
  if (!m) return;
  if (m.material.opacity <= 0.002) { m.visible = false; return; }
  m.visible = true;
  m.position.copy(camera.position);
  m.quaternion.copy(camera.quaternion);
  m.translateZ(-1.2);
  const half = 1.2 * Math.tan((camera.fov * 0.5) * Math.PI / 180) * 1.35;
  m.scale.set(half * (camera.aspect || 1.7), half, 1);
}
function irDropWhiteout() {
  const m = irWorld.whiteout;
  if (!m) return;
  if (m.parent) m.parent.remove(m);
  if (m.geometry) m.geometry.dispose();
  if (m.material) m.material.dispose();
  irWorld.whiteout = null;
}

/* The stars: one field around the body that lasts from the lift until the
   landing, fading in as the sky goes to space and out as the ground comes
   back up. They sit on the body so they read as being at infinity. */
function irSpaceEnsure() {
  if (irWorld.space) return irWorld.space;
  const g = new THREE.Group();
  const n = IR_CINE.stars;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU;
    const u = Math.random() * 2 - 1;
    const r = 420 + Math.random() * 620;
    const s = Math.sqrt(Math.max(0, 1 - u * u));
    pos[i * 3] = Math.cos(a) * s * r;
    pos[i * 3 + 1] = u * r;
    pos[i * 3 + 2] = Math.sin(a) * s * r;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    map: irStarTex(), color: 0xeaf4ff, size: 2.6, sizeAttenuation: true,
    transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
  const stars = new THREE.Points(geo, mat);
  stars.frustumCulled = false;
  stars.visible = false;
  g.add(stars);
  scene.add(g);
  g.position.set(irBody.x, irBody.y, irBody.z);
  irWorld.space = g;
  irWorld.stars = stars;
  return g;
}
function irSpaceClear() {
  const g = irWorld.space;
  if (!g) return;
  if (g.parent) g.parent.remove(g);
  g.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
  });
  irWorld.space = null;
  irWorld.stars = null;
}
function irStarsSet(k) {
  const s = irWorld.stars;
  if (!s) return;
  const e = clamp(k, 0, 1);
  const op = 0.9 * e * e;
  s.material.opacity = op;
  s.visible = op > 0.01;
}

/* ---------------- the lens ----------------
   One follow. The shot is always measured from the body — behind it, and
   above or below it — and the body is always what the lens looks at, so the
   player is in the frame at every beat, even while the body is rising 150 m
   a second or plunging faster than that. What is eased is the shot itself
   (how far behind, how high, where it looks on the body, its yaw and its
   field of view), at camSmooth, so moving from one beat's shot to the next
   is a move and never a cut. `snap` is only used under the white flash and
   by Reduce motion. */
function irCamFollow(shot, fov, yawOff, snap) {
  const k = snap ? 1 : 1 - Math.exp(-IR_CINE.camSmooth * Math.max(0.0001, irFrameDt));
  irLens.back += (shot.back - irLens.back) * k;
  irLens.up += (shot.up - irLens.up) * k;
  irLens.look += (shot.look - irLens.look) * k;
  irLens.yaw += ((yawOff || 0) - irLens.yaw) * k;
  irLens.fov += (fov - irLens.fov) * k;
}

/* Put the lens where the eased shot stands, from the body, and look at the
   body through it. This runs every frame, so the follow has no lag at all
   on the body — only on the shot around it. */
function irApplyCamera() {
  const yaw = player.yaw + irLens.yaw;
  camera.position.set(
    irBody.x - Math.sin(yaw) * irLens.back,
    irBody.y + irLens.up,
    irBody.z - Math.cos(yaw) * irLens.back
  );
  camera.lookAt(irBody.x, irBody.y + irLens.look, irBody.z);
  camRig.pos.copy(camera.position);
  camRig.ready = true;
  if (Math.abs(camera.fov - irLens.fov) > 0.05) {
    camera.fov = irLens.fov;
    camera.updateProjectionMatrix();
  }
}

/* ---------------- the body ----------------
   The rig the match is holding: the player's own skin and the gun they
   won with. Every beat moves it through irBodyAt, so the body, the light
   fields and the lens always agree on where it is. */
function irShowRig(visible) {
  if (!player.rig) return;
  player.rig.group.visible = !!visible;
  if (!visible) return;
  player.rig.group.position.set(irBody.x, irBody.y, irBody.z);
  player.rig.group.rotation.set(0, player.yaw + Math.PI, 0);
}

function irBodyAt(x, y, z) {
  irBody.x = x;
  irBody.y = y;
  irBody.z = z;
  irCine.lift = Math.max(0, y - irCine.bodyY0);
  if (player.rig) {
    player.rig.group.position.set(x, y, z);
    player.rig.group.rotation.set(0, player.yaw + Math.PI, 0);
    player.rig.group.visible = true;
  }
  if (irWorld.group) irWorld.group.position.set(x, y, z);
  if (irWorld.space) irWorld.space.position.set(x, y, z);
  if (irWorld.light) irWorld.light.position.set(x, y + 1.5, z);
}

function irPoseRig(kind, t) {
  const rig = player.rig;
  if (!rig) return;
  if (kind === 'float') {
    // leaning slightly forward, shoulders tense, legs trailing
    rig.body.rotation.x = -0.16;
    rig.armGun.rotation.x = -0.55;
    rig.elbowGun.rotation.x = -0.25;
    rig.armOff.rotation.x = -0.42;
    rig.elbowOff.rotation.x = -0.2;
    rig.legL.rotation.x = 0.3 + Math.sin(t * 1.4) * 0.06;
    rig.legR.rotation.x = -0.18 + Math.sin(t * 1.4 + 1) * 0.06;
  } else if (kind === 'dive') {
    rig.body.rotation.x = -0.62;
    rig.armGun.rotation.x = -1.5;
    rig.elbowGun.rotation.x = -0.3;
    rig.armOff.rotation.x = -1.4;
    rig.elbowOff.rotation.x = -0.3;
    rig.legL.rotation.x = 0.5;
    rig.legR.rotation.x = 0.34;
  }
}

/* ---------------- the air ----------------
   The sky, the sun, the fog and the stars, by how high the body is: the
   storm's own dark at the win, over to daylight for the banner, on into
   space through the climb, and back again on the way down. */
function irSkyMix(a, b, k) {
  if (!skyMat) return;
  const keys = ['uTop', 'uHor', 'uLow'];
  const e = clamp(k, 0, 1);
  for (let i = 0; i < 3; i++) {
    const ca = new THREE.Color(a[i]);
    ca.lerp(new THREE.Color(b[i]), e);
    skyMat.uniforms[keys[i]].value.copy(ca);
  }
}
function irAirDay(k) {
  const e = clamp(k, 0, 1);
  irSkyMix(irCine.airFrom || IR_CINE.daySky, IR_CINE.daySky, e);
  sun.intensity = lerp(irCine.sun0 === undefined ? IR_CINE.daySun : irCine.sun0, IR_CINE.daySun, e);
  hemi.intensity = lerp(irCine.hemi0 === undefined ? IR_CINE.dayHemi : irCine.hemi0, IR_CINE.dayHemi, e);
  scene.fog.near = 120;
  scene.fog.far = 900;
  irStarsSet(0);
}
function irAirClimb(k) {
  const e = clamp(k, 0, 1);
  irSkyMix(IR_CINE.daySky, IR_CINE.climbSky, e);
  sun.intensity = lerp(IR_CINE.daySun, IR_CINE.spaceSun, e);
  hemi.intensity = lerp(IR_CINE.dayHemi, IR_CINE.spaceHemi, e);
  scene.fog.near = lerp(120, IR_CINE.climbFogNear, e);
  scene.fog.far = lerp(900, IR_CINE.climbFogFar, e);
  irStarsSet(e);
}
function irAirLand(k) {
  const e = clamp(k, 0, 1);
  irSkyMix(IR_CINE.climbSky, irCine.airFrom || IR_CINE.daySky, e);
  sun.intensity = lerp(IR_CINE.spaceSun, irCine.sun0 === undefined ? IR_CINE.daySun : irCine.sun0, e);
  hemi.intensity = lerp(IR_CINE.spaceHemi, irCine.hemi0 === undefined ? IR_CINE.dayHemi : irCine.hemi0, e);
  scene.fog.near = lerp(IR_CINE.climbFogNear, 260, e);
  scene.fog.far = lerp(IR_CINE.climbFogFar, 800, e);
  irStarsSet(1 - e);
}

/* The mate, in a team playlist: floating up beside the winner for the
   results, and back on their own feet the moment the way down starts. */
function irMate() {
  if (typeof isDuos !== 'function' || !isDuos()) return null;
  if (typeof isRumble === 'function' && isRumble()) return null;
  return typeof mateOf === 'function' ? mateOf() : null;
}
function irMateRelease() {
  const rig = irWorld.mateRig;
  if (!rig) return;
  const mate = irMate();
  if (mate && mate.pos) {
    rig.position.copy(mate.pos);
    rig.rotation.set(0, (mate.yaw || 0) + Math.PI, 0);
  }
  irWorld.mateRig = null;
}

/* =========================================================================
   THE BEATS
   ========================================================================= */

/* 1 · BANNER --------------------------------------------------------------
   The win lands on the island: the wave rolls out along the ground, embers
   lift off the body and the storm opens up to daylight. The #1, the plate
   and the badge are the DOM banner over it. */
function irBuildBanner(g) {
  const parts = { waves: [], embers: [] };

  // the wave: two soft magenta rings rolling out flat from under the body
  const gy = irCine.groundY - irBody.y + 0.05;
  for (let i = 0; i < 2; i++) {
    const m = irGroundRing(IR_CINE.magenta, 0.9 - i * 0.35);
    m.position.set(0, gy + i * 0.04, 0);
    g.add(m);
    parts.waves.push(m);
  }

  // the embers: soft lights lifting out of the win
  for (let i = 0; i < IR_CINE.embers; i++) {
    const col = [IR_CINE.magenta, IR_CINE.violet, IR_CINE.cyan][i % 3];
    const s = irSprite(irGlowMat(col, 0.8));
    const a = Math.random() * TAU;
    const r = 0.6 + Math.random() * 2.4;
    s.position.set(Math.cos(a) * r, 0.2 + Math.random() * 1.5, Math.sin(a) * r);
    s.scale.setScalar(0.25 + Math.random() * 0.45);
    s.userData.v = 1.0 + Math.random() * 2.2;
    s.userData.base = 0.8;
    g.add(s);
    parts.embers.push(s);
  }

  irShowRig(true);
  irPoseRig('float', 0);
  if (irWorld.light) {
    irWorld.light.color.setHex(IR_CINE.magenta);
    irWorld.light.intensity = 0;
    irWorld.light.position.set(irBody.x, irBody.y + 1.5, irBody.z);
  }
  irCine.parts = parts;
  irAirDay(0);
  irCamFollow(IR_CINE.camBanner, IR_CINE.fov, 0, irCine.still);
}

/* 2 · LIFT ----------------------------------------------------------------
   The climb, in one move: the body leaves the island on a column of light
   and rises to the edge of space while the lens climbs up after it from
   behind and low, like an operator behind it. */
function irBuildLift(g) {
  const parts = { streaks: [], pulses: [], clouds: [], pillar: null, core: null };
  irCine.liftFrom = irCine.lift;
  irCine.liftTo = IR_CINE.climb;

  // the column of light the body rides, left behind it from the ground up
  parts.pillar = irSprite(irSoftMat(irStreakTex(IR_CINE.cyan), 0.45));
  parts.pillar.scale.set(9, 60, 1);
  g.add(parts.pillar);
  parts.core = irSprite(irSoftMat(irStreakTex(IR_CINE.white), 0.7));
  parts.core.scale.set(2.4, 60, 1);
  g.add(parts.core);

  irStreakField(g, parts.streaks, IR_CINE.streaks, 1.8, 8.5, 6, 20, 26, -1);
  irPulseField(g, parts.pulses, IR_CINE.pulses);
  irCloudField(g, parts.clouds);
  irSpaceEnsure();

  irShowRig(true);
  irPoseRig('float', 0);
  if (irWorld.light) {
    irWorld.light.color.setHex(0xbfe6ff);
    irWorld.light.intensity = 1.3;
  }
  irCine.parts = parts;
  irCamFollow(IR_CINE.camLiftNear, IR_CINE.fov, 0, irCine.still);
}

/* 3 · RESULTS ------------------------------------------------------------
   Up in space, the winner floats in the warp stream while the lens sways
   slowly beside them. The results themselves are the DOM results screen. */
function irBuildResults(g) {
  const parts = { warp: [] };

  // the warp stream: soft streaks drifting past the body
  for (let i = 0; i < IR_CINE.warp; i++) {
    const col = [IR_CINE.white, IR_CINE.magenta, IR_CINE.blue, IR_CINE.cyan][i % 4];
    const base = 0.4 + Math.random() * 0.3;
    const s = irSprite(irSoftMat(irStreakTex(col), base));
    const a = Math.random() * TAU;
    const r = 3 + Math.random() * 22;
    s.position.set(Math.cos(a) * r, Math.random() * 30 - 15, Math.sin(a) * r);
    s.scale.set(0.22 + Math.random() * 0.3, 5 + Math.random() * 12, 1);
    s.userData.speed = 2.5 + Math.random() * 5;
    s.userData.base = base;
    g.add(s);
    parts.warp.push(s);
  }

  irSpaceEnsure();
  irBodyAt(irCine.winX, irCine.bodyY0 + IR_CINE.climb, irCine.winZ);
  irShowRig(true);
  irPoseRig('float', 0);

  // the mate floats up beside the winner in a team playlist
  const mate = irMate();
  if (mate && mate.rig && mate.rig.group) {
    mate.rig.group.visible = true;
    mate.rig.group.position.set(irBody.x - 1.7, irBody.y - 0.3, irBody.z - 0.6);
    mate.rig.group.rotation.set(0, player.yaw + Math.PI - 0.2, 0.05);
    irWorld.mateRig = mate.rig.group;
  }

  if (irWorld.light) {
    irWorld.light.color.setHex(0xbfe6ff);
    irWorld.light.intensity = 1.2;
  }
  irAirClimb(1);
  irCine.parts = parts;
  irCamFollow(IR_CINE.camResults, IR_CINE.fovResults, 0, false);
}

/* 4 · PORTAL -------------------------------------------------------------
   A star opens into an infinity portal ahead of the body, a comet is driven
   into its middle, and the lens pushes in as it all goes white. */
function irBuildPortal(g) {
  const parts = { portal: null, star: null, comet: null, trail: [] };
  irMateRelease();

  const yaw = player.yaw;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const dist = 30;
  const cx = fx * dist, cy = 1.1, cz = fz * dist;

  // the star the portal unfolds out of
  const star = irSprite(irGlowMat(IR_CINE.cyan, 0.9));
  star.position.set(cx, cy, cz);
  star.scale.setScalar(3);
  g.add(star);
  parts.star = star;

  // the infinity: a lemniscate of soft lights, drawn out of the star
  const portal = new THREE.Group();
  portal.position.set(cx, cy, cz);
  portal.rotation.y = yaw + Math.PI;      // its face looks back at the body
  const n = IR_CINE.portalLights;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const s = 1 + Math.sin(a) * Math.sin(a);
    const x = 11 * Math.cos(a) / s;
    const y = 6.6 * Math.sin(a) * Math.cos(a) / s;
    const col = [IR_CINE.blue, IR_CINE.cyan, IR_CINE.magenta, IR_CINE.violet][i % 4];
    const glow = irSprite(irGlowMat(col, 0.85));
    glow.position.set(x, y, 0);
    glow.scale.setScalar(3.4);
    portal.add(glow);
  }
  g.add(portal);
  parts.portal = portal;

  // the comet: a hot head that starts beside the body and is driven in
  const comet = new THREE.Group();
  const head = irSprite(irGlowMat(IR_CINE.white, 1));
  head.scale.setScalar(3.2);
  comet.add(head);
  const halo = irSprite(irGlowMat(IR_CINE.cyan, 0.7));
  halo.scale.setScalar(8.5);
  comet.add(halo);
  const fromX = rx * 8 + fx * 2, fromY = 0.6, fromZ = rz * 8 + fz * 2;
  comet.position.set(fromX, fromY, fromZ);
  comet.userData.from = { x: fromX, y: fromY, z: fromZ };
  comet.userData.to = { x: cx, y: cy, z: cz };
  g.add(comet);
  parts.comet = comet;

  // its tail: lights trailing back along the way it came
  for (let i = 0; i < IR_CINE.cometTrail; i++) {
    const t = irSprite(irGlowMat(i === 0 ? IR_CINE.white : IR_CINE.cyan, 0.55 - i * 0.11));
    t.scale.setScalar(Math.max(0.6, 2.4 - i * 0.45));
    t.position.set(fromX, fromY, fromZ);
    g.add(t);
    parts.trail.push(t);
  }

  irShowRig(true);
  irPoseRig('float', 0);
  if (irWorld.light) {
    irWorld.light.color.setHex(0xbfe6ff);
    irWorld.light.intensity = 1.2;
  }
  irAirClimb(1);
  irCine.parts = parts;
  irWhiteout(0);
  irCamFollow(IR_CINE.camPortal, 66, 0, false);
}

/* 5 · DIVE ---------------------------------------------------------------
   The flash clears into the plunge, and the body is a fireball now: a hot
   core inside a shell of every colour, ribbons of colour turning round it,
   embers shed off it and a tail of light streaming up behind it. It falls
   from the top of the climb to the ring on the ground that the mouse slides
   across the island, and steers into it. The lens stays above and behind,
   looking down at the island so the ring is in the frame from the start, and
   is left trailing above the fall as it speeds up — an operator's delay
   above it. The rig is hidden for the fall and comes back on the landing.
   The camera is put on its shot under the flash — the one cut the sequence
   has. */
function irBuildDive(g) {
  const parts = { streaks: [], pulses: [], ball: null, shells: [], swirl: [], embers: [], tail: [] };
  irCine.diveFromY = irBody.y;
  irCine.aimable = irCanAim();

  // the landing is the ring: within reach of the win spot and on land
  const c = irAimClamp(irCine.landX, irCine.landZ, irCine.winX, irCine.winZ);
  irCine.landX = c.x;
  irCine.landZ = c.z;
  irCine.landGround = Math.max(terrainHeight(c.x, c.z), TERRAIN_FLOOR);
  irCine.landY = irCine.landGround + 0.12;
  irAim.x = c.x;
  irAim.z = c.z;
  irAim.tx = c.x;
  irAim.tz = c.z;
  irAim.dx = 0;
  irAim.dy = 0;
  irAim.spin = 0;
  irAim.prevY = irCine.diveFromY;
  irAimBuild();

  // the body is the fireball now: the rig goes with the flash
  irShowRig(false);

  const s = IR_CINE.fireSize;
  // the fireball: a hot core inside a shell of every colour
  const ball = new THREE.Group();
  g.add(ball);
  parts.ball = ball;
  const shells = [
    [IR_CINE.violet, 4.6, 0.34],
    [IR_CINE.magenta, 3.2, 0.55],
    [IR_CINE.blue, 2.2, 0.62],
    [IR_CINE.cyan, 1.5, 0.8],
    [IR_CINE.white, 0.85, 1],
  ];
  for (let i = 0; i < shells.length; i++) {
    const sp = irSprite(irGlowMat(shells[i][0], shells[i][2]));
    sp.scale.setScalar(s * shells[i][1]);
    sp.userData.k = shells[i][1];
    ball.add(sp);
    parts.shells.push(sp);
  }
  // ribbons of colour turning round it
  for (let i = 0; i < IR_CINE.fireSwirl; i++) {
    const col = [IR_CINE.cyan, IR_CINE.magenta, IR_CINE.violet, IR_CINE.white, IR_CINE.blue][i % 5];
    const m = irSprite(irSoftMat(irRingTex(col), 0.8));
    m.scale.setScalar(s * (1.1 + (i % 3) * 0.4));
    m.userData.a = (i / IR_CINE.fireSwirl) * TAU;
    m.userData.tilt = ((i % 3) - 1) * 0.5;
    m.userData.r = s * (2.1 + (i % 2) * 0.7);
    m.userData.rate = (1.6 + (i % 3) * 0.7) * (i % 2 ? -1 : 1);
    // its resting place round the ball, so Reduce motion still shows it
    const a0 = m.userData.a;
    m.position.set(
      Math.cos(a0) * m.userData.r,
      Math.sin(a0 * 1.3 + m.userData.tilt) * m.userData.r * 0.55,
      Math.sin(a0) * m.userData.r
    );
    ball.add(m);
    parts.swirl.push(m);
  }
  // the embers it sheds, streaming up past it as it falls
  for (let i = 0; i < IR_CINE.fireEmbers; i++) {
    const col = [IR_CINE.magenta, IR_CINE.cyan, IR_CINE.violet, IR_CINE.white, IR_CINE.blue][i % 5];
    const e = irSprite(irGlowMat(col, 0.9));
    const a = Math.random() * TAU;
    const r = s * (0.5 + Math.random() * 0.9);
    e.position.set(Math.cos(a) * r, Math.random() * 22, Math.sin(a) * r);
    e.scale.setScalar(s * (0.22 + Math.random() * 0.3));
    e.userData.v = 12 + Math.random() * 22;
    g.add(e);
    parts.embers.push(e);
  }
  // the tail of light streaming up behind it
  for (let i = 0; i < IR_CINE.fireTail; i++) {
    const col = [IR_CINE.magenta, IR_CINE.violet, IR_CINE.blue, IR_CINE.cyan, IR_CINE.white][i % 5];
    const t = irSprite(irGlowMat(col, 0.7 - i * 0.05));
    t.scale.setScalar(s * (1.2 - i * 0.08));
    t.position.y = s * 0.8 + i * s * 0.9;
    g.add(t);
    parts.tail.push(t);
  }

  irStreakField(g, parts.streaks, IR_CINE.streaks, 2.0, 9.0, 8, 22, 34, 1);
  irPulseField(g, parts.pulses, IR_CINE.pulses);

  if (irWorld.light) {
    irWorld.light.color.setHex(0xcfeaff);
    irWorld.light.intensity = IR_CINE.fireLight;
  }
  irCine.parts = parts;
  irAirLand(0);
  irCamFollow(IR_CINE.camDive, IR_CINE.fovDive, 0, true);
}

/* 6 · IMPACT -------------------------------------------------------------
   The body lands on the next match's ground in a soft burst, while the lens
   settles into that match's own third-person shot. */
function irBuildImpact(g) {
  const parts = { sparks: [], smoke: [], ring: null, flash: null };

  // mouse movement gathered while the transition held the body is spent, so
  // the view does not jump on the first frame of control
  input.lookDX = 0;
  input.lookDY = 0;

  // the landing: the new match has put the body on its own ground
  irCine.landGround = Math.max(terrainHeight(irCine.landX, irCine.landZ), TERRAIN_FLOOR);
  irCine.landY = irCine.landGround + 0.12;
  irBodyAt(irCine.landX, irCine.landY, irCine.landZ);
  irShowRig(true);
  const gy = irCine.landGround - irBody.y + 0.05;

  // the flash of the landing
  const flash = irSprite(irGlowMat(IR_CINE.magenta, 0.95));
  flash.position.set(0, 1.2, 0);
  flash.scale.setScalar(12);
  g.add(flash);
  parts.flash = flash;

  // the shockwave rolling out along the ground
  const ring = irGroundRing(IR_CINE.magenta, 0.85);
  ring.position.set(0, gy, 0);
  g.add(ring);
  parts.ring = ring;

  // the sparks thrown out of it: points of light, not boxes
  for (let i = 0; i < IR_CINE.sparks; i++) {
    const col = [IR_CINE.magenta, IR_CINE.cyan, IR_CINE.white, IR_CINE.violet][i % 4];
    const s = irSprite(irGlowMat(col, 0.95));
    const a = (i / IR_CINE.sparks) * TAU + Math.random() * 0.4;
    s.position.set(Math.cos(a) * 0.6, 0.4, Math.sin(a) * 0.6);
    s.scale.setScalar(0.3 + Math.random() * 0.5);
    const sp = 8 + Math.random() * 12;
    s.userData.v = new THREE.Vector3(Math.cos(a) * sp, 5 + Math.random() * 11, Math.sin(a) * sp);
    g.add(s);
    parts.sparks.push(s);
  }

  // the smoke lifting off the ground: wide soft puffs
  for (let i = 0; i < IR_CINE.smoke; i++) {
    const s = irSprite(irGlowMat(i % 2 ? IR_CINE.violet : 0xffffff, 0.3));
    const a = Math.random() * TAU;
    const d = 0.6 + Math.random() * 3.2;
    s.position.set(Math.cos(a) * d, 0.4 + i * 0.25, Math.sin(a) * d);
    s.scale.set(4 + i * 1.6, 2 + i * 0.6, 1);
    s.userData.base = 0.28;
    g.add(s);
    parts.smoke.push(s);
  }

  irCine.parts = parts;
  irAirLand(1);
  irCamFollow(IR_CINE.camImpact, 76, 0, false);
}

/* ---------------- the run of the beats ---------------- */
let irFrameDt = 0.016;

function irBeginStage(stage) {
  irClearGroup();
  irAimClear();
  irCine.stage = stage;
  irCine.stageT = 0;
  if (stage !== 'dive' && stage !== 'impact') irWhiteout(0);
  const g = new THREE.Group();
  g.position.set(irBody.x, irBody.y, irBody.z);
  scene.add(g);
  irWorld.group = g;
  irCine.parts = {};
  if (stage === 'banner') irBuildBanner(g);
  else if (stage === 'lift') irBuildLift(g);
  else if (stage === 'results') irBuildResults(g);
  else if (stage === 'portal') irBuildPortal(g);
  else if (stage === 'dive') irBuildDive(g);
  else if (stage === 'impact') irBuildImpact(g);
  irPaintDom();
}

function irSetStage(stage) {
  irBeginStage(stage);
  if (stage === 'results') irRefreshResults();
}

/* ---------------- the DOM: the words, the colours, the buttons ----------------
   The overlay draws nothing itself but type: every colour it uses and every
   word it says is set here from IR_CINE, through its custom properties and
   its text nodes. */
function irBindDom() {
  const el = irEl('irCine');
  if (!el) return;
  el.style.setProperty('--ir-cyan', irHex(IR_CINE.cyan));
  el.style.setProperty('--ir-blue', irHex(IR_CINE.blue));
  el.style.setProperty('--ir-mag', irHex(IR_CINE.magenta));
  el.style.setProperty('--ir-violet', irHex(IR_CINE.violet));
  el.style.setProperty('--ir-white', irHex(IR_CINE.white));
  // when the words leave is the beats' own clock, not a number in the CSS
  el.style.setProperty('--ir-banner-exit', Math.max(0, IR_CINE.banner - 0.34).toFixed(2) + 's');
  el.style.setProperty('--ir-dive-exit', Math.max(0, IR_CINE.dive - 0.34).toFixed(2) + 's');

  const txt = (id, s) => { const e = irEl(id); if (e) e.textContent = s; };
  txt('irNum', IR_CINE.winMark);
  txt('irBrand', IR_CINE.brand);
  txt('irBadgeCap', IR_CINE.runContinued);
  txt('irWinMark', IR_CINE.winMark);
  txt('irKicker', IR_CINE.resultKicker);
  txt('irTopTitle', IR_CINE.modeTitle);
  txt('irBadgeTopNum', String(irCine.level));
  txt('irBadgeTopCap', IR_CINE.levelCap);
  txt('irDiveInf', IR_CINE.popMark);
  txt('irDiveCap', IR_CINE.modeTitle);
  const coarse = (typeof COARSE !== 'undefined' && COARSE);
  txt('irDiveAim', coarse ? IR_CINE.aimHintTouch : IR_CINE.aimHint);

  const b = irEl('irBadgeNum');
  irCine.badgeEl = b;
  irCine.rollShown = -1;
  irCine.rollDone = false;
  if (b) {
    b.classList.remove('pop');
    b.textContent = String(irCine.from);
  }
  const pause = irEl('irPause');
  if (pause) pause.textContent = IR_CINE.pauseLabel;
  irPaintDom();
}

function irPaintDom() {
  const el = irEl('irCine');
  if (!el) return;
  if (irCine.stage && irCine.stage !== 'idle') el.dataset.stage = irCine.stage;
  else delete el.dataset.stage;
  const box = el.querySelector('.irButtons');
  if (box) box.classList.toggle('hide', irCine.stage !== 'results');
}

/* ---------------- the results' own lines and buttons ---------------- */
function irRefreshResults() {
  if (!irEl('irCine')) return;
  const note = irEl('irNote');
  const inParty = typeof partyInParty === 'function' && partyInParty();
  const iAmHost = typeof net !== 'undefined' && net && net.isHost;
  const mine = inParty ? (iAmHost ? runReady.host : runReady.guest) : false;
  const theirs = inParty ? (iAmHost ? runReady.guest : runReady.host) : false;
  if (note) {
    let line = 'INFINITE LEVEL ' + irCine.level + ' · BEST ' + infiniteBest();
    if (irCine.best) line += ' · NEW PERSONAL BEST';
    if (inParty) line += ' · ' + (mine ? 'YOU READY' : 'YOU NOT READY') + ' · ' + (theirs ? 'FRIEND READY' : 'FRIEND NOT READY');
    note.textContent = line;
  }
  const cont = irEl('irContinue');
  if (cont) {
    cont.disabled = !(typeof canContinueRun === 'function' && canContinueRun());
    cont.textContent = inParty && mine ? 'READY · WAIT' : IR_CINE.continueLabel;
  }
  // the squad: only in a party, where there is a friend to wait for
  const squad = irEl('irSquad');
  if (squad) {
    squad.innerHTML = '';
    if (inParty) {
      const myName = (typeof account !== 'undefined' && account && account.name) ? String(account.name) : '';
      const mateName = (typeof net !== 'undefined' && net && net.friendName) ? String(net.friendName) : '';
      const mineP = document.createElement('div');
      mineP.className = 'irPortrait';
      mineP.textContent = (myName.trim().charAt(0) || 'P').toUpperCase();
      squad.appendChild(mineP);
      const mateP = document.createElement('div');
      mateP.className = 'irPortrait mate';
      mateP.textContent = (mateName.trim().charAt(0) || 'F').toUpperCase();
      squad.appendChild(mateP);
    }
  }
  irPaintDom();
}

/* ---------------- 1 → 6: the way in ---------------- */
function irStart(opts) {
  const el = irEl('irCine');
  if (!el) return false;
  const o = opts || {};
  irCleanup();
  irCine.active = true;
  irCine.from = Math.max(0, Math.floor(o.from || 0));
  irCine.to = Math.max(0, Math.floor(o.to === undefined ? profile.infiniteLevel : o.to));
  irCine.best = !!o.best;
  irCine.level = irCine.to;
  irCine.still = !(typeof UX_MOTION === 'function' && UX_MOTION());
  irCine.t = 0;
  irCine.lift = 0;
  irCine.liftFrom = 0;
  irCine.liftTo = 0;

  // where the win left the body, and the sky and light the match had
  const p = player.pos;
  irCine.winX = p.x;
  irCine.winZ = p.z;
  irCine.bodyY0 = p.y;
  irCine.groundY = Math.max(terrainHeight(p.x, p.z), TERRAIN_FLOOR);
  irCine.airFrom = skyMat
    ? [skyMat.uniforms.uTop.value.getHex(), skyMat.uniforms.uHor.value.getHex(), skyMat.uniforms.uLow.value.getHex()]
    : IR_CINE.daySky.slice();
  irCine.sun0 = sun.intensity;
  irCine.hemi0 = hemi.intensity;
  irCine.landX = 0;
  irCine.landZ = 0;

  /* The lens starts on the shot the match left it in — the same distance
     behind the body, the same height over it, the same aim — so the first
     move is a glide and not a cut. The aim is taken as the point on the
     camera's own line ahead, clamped to the body, so the player stays in
     the frame from the very first frame. */
  const dx = camera.position.x - p.x;
  const dy = camera.position.y - p.y;
  const dz = camera.position.z - p.z;
  irLens.back = clamp(-(dx * Math.sin(player.yaw) + dz * Math.cos(player.yaw)), 2.0, 14);
  irLens.up = clamp(dy, -6, 8);
  let off = 0;
  if (Math.sqrt(dx * dx + dz * dz) > 0.2) off = Math.atan2(-dx, -dz) - player.yaw;
  irLens.yaw = Math.atan2(Math.sin(off), Math.cos(off));
  camera.getWorldDirection(irV2);
  irLens.look = clamp(camera.position.y + irV2.y * Math.max(4, irLens.back) - p.y, 0.3, 2.4);
  irLens.fov = camera.fov;

  if (!irWorld.light) {
    const light = new THREE.PointLight(IR_CINE.magenta, 0, 34);
    scene.add(light);
    irWorld.light = light;
  }
  irWorld.light.intensity = 0;

  el.classList.remove('hide', 'clear');
  el.classList.toggle('still', irCine.still);
  document.body.classList.add('ir-cine');
  scene.fog.near = 120;
  scene.fog.far = 900;
  irBodyAt(irCine.winX, irCine.bodyY0, irCine.winZ);
  irBindDom();
  irSetStage('banner');
  sfx('infarrive');
  if (typeof UX_MOTION === 'function' && UX_MOTION()) shake(0.5);

  const b = IR_CINE.banner * 1000;
  const l = IR_CINE.lift * 1000;
  irCine.timers.push(setTimeout(() => {
    if (irCine.active) { irSetStage('lift'); sfx('unlock'); }
  }, b));
  irCine.timers.push(setTimeout(irShowResults, b + l));
  return true;
}

function irShowResults() {
  if (!irCine.active) return;
  irSetStage('results');
  sfx('inflevel');
}

function irOnResults() { return irCine.active && irCine.stage === 'results'; }

/* ---------------- 4 → 6: the way back down ---------------- */
function irContinue(landX, landZ) {
  if (!irCine.active) return false;
  if (irCine.stage === 'portal' || irCine.stage === 'dive' || irCine.stage === 'impact') return true;
  irTimersClear();
  if (typeof landX === 'number' && typeof landZ === 'number') {
    irCine.landX = landX;
    irCine.landZ = landZ;
  } else {
    // where the ring starts: near the win, on land, and the mouse slides it
    // from there
    const a = Math.random() * TAU;
    const r = 20 + Math.random() * Math.min(60, IR_CINE.aimRange * 0.5);
    const c = irAimClamp(irCine.winX + Math.cos(a) * r, irCine.winZ + Math.sin(a) * r, irCine.winX, irCine.winZ);
    irCine.landX = c.x;
    irCine.landZ = c.z;
  }
  irSetStage('portal');
  sfx('shock');
  irCine.timers.push(setTimeout(() => {
    if (irCine.active) { irSetStage('dive'); sfx('dash'); }
  }, IR_CINE.portal * 1000));
  irCine.timers.push(setTimeout(irImpact, (IR_CINE.portal + IR_CINE.dive) * 1000));
  return true;
}

function irImpact() {
  if (!irCine.active) return;
  irImpactVisual();
  // the world changes under the burst: the island, its camera, the invasion
  // and the body are all replaced here
  startInfiniteRunMatch(irCine.landX, irCine.landZ);
  // the new match has put the body on its own ground: sit the burst on it
  if (irWorld.group && irCine.active && irCine.stage === 'impact') {
    irBody.x = player.pos.x;
    irBody.y = player.pos.y;
    irBody.z = player.pos.z;
    irCine.lift = 0;
    irWorld.group.position.set(irBody.x, irBody.y, irBody.z);
    if (irWorld.space) irWorld.space.position.set(irBody.x, irBody.y, irBody.z);
  }
}

/* The landing's own show, without starting a match: the friend's screen has
   already been started by the host's message, so it only needs the picture. */
function irImpactVisual() {
  if (!irCine.active) return false;
  irSetStage('impact');
  document.body.classList.remove('ir-cine');
  sfx('land');
  if (typeof UX_MOTION === 'function' && UX_MOTION()) shake(0.7);
  // the aurora waits a beat: the next match is built in the same breath as
  // this call, and clearWorld() empties the effects group
  irCine.timers.push(setTimeout(() => { if (irCine.active) irAuroraStart(); }, 240));
  irCine.timers.push(setTimeout(() => {
    const el = irEl('irCine');
    if (el) el.classList.add('clear');
  }, 140));
  irCine.timers.push(setTimeout(irPops, IR_CINE.popStart));
  irCine.timers.push(setTimeout(irCleanup, IR_CINE.impact * 1000 + IR_CINE.dissolve));
  return true;
}

function irLandNow(x, z) {
  if (!irCine.active) return false;
  if (typeof x === 'number' && typeof z === 'number') {
    irCine.landX = x;
    irCine.landZ = z;
  }
  if (irCine.stage !== 'results') return false;
  irTimersClear();
  irSetStage('portal');
  sfx('shock');
  irCine.timers.push(setTimeout(() => {
    if (irCine.active) { irSetStage('dive'); sfx('dash'); }
  }, IR_CINE.portal * 1000));
  irCine.timers.push(setTimeout(irImpactVisual, (IR_CINE.portal + IR_CINE.dive) * 1000));
  return true;
}

/* ---------------- the three pops over the live match ---------------- */
function irPops() {
  if (!irCine.active) return;
  irPopTimersClear();
  const host = irEl('irPops');
  if (!host) return;
  host.innerHTML = '';
  const lines = [
    { text: IR_CINE.popLevel + ' ' + irCine.level, cls: '' },
    { text: IR_CINE.popLoot, cls: 'loot' },
    { text: IR_CINE.popMark, cls: 'mark', sub: IR_CINE.modeTitle },
  ];
  const every = IR_CINE.popIn + IR_CINE.popHold;
  for (let i = 0; i < lines.length; i++) {
    irCine.popTimers.push(setTimeout(() => {
      if (!irCine.active) return;
      host.innerHTML = '';
      const d = document.createElement('div');
      d.className = 'irPop' + (lines[i].cls ? ' ' + lines[i].cls : '');
      d.textContent = lines[i].text;
      if (lines[i].sub) {
        const b = document.createElement('b');
        b.textContent = lines[i].sub;
        d.appendChild(b);
      }
      host.appendChild(d);
      sfx(i === 2 ? 'unlock' : 'pickup');
    }, i * every));
  }
}

function irPause() {
  irCleanup();
  endInfiniteRun();
}

/* ---------------- the light the banner borrows ---------------- */
function irRestoreLight() {
  if (irCine.sun0 === undefined) return;
  sun.intensity = irCine.sun0;
  hemi.intensity = irCine.hemi0;
  const s = irCine.airFrom;
  if (s && skyMat) {
    skyMat.uniforms.uTop.value.setHex(s[0]);
    skyMat.uniforms.uHor.value.setHex(s[1]);
    skyMat.uniforms.uLow.value.setHex(s[2]);
  }
  irCine.sun0 = undefined;
  irCine.hemi0 = undefined;
}

/* ---------------- everything down ---------------- */
function irCleanup() {
  irTimersClear();
  irPopTimersClear();
  irRestoreLight();
  irMateRelease();
  irCine.lift = 0;
  irDropWhiteout();
  irSpaceClear();
  irAimClear();
  irClearGroup();
  input.lookDX = 0;
  input.lookDY = 0;
  if (irWorld.light) {
    if (irWorld.light.parent) irWorld.light.parent.remove(irWorld.light);
    if (irWorld.light.dispose) irWorld.light.dispose();
    irWorld.light = null;
  }
  // the body goes back to the match's own hands, on the ground it won on
  if (player.rig) {
    player.rig.group.rotation.set(0, player.yaw, 0);
    player.rig.group.position.copy(player.pos);
  }
  scene.fog.near = 260;
  scene.fog.far = 800;
  const el = irEl('irCine');
  if (el) {
    el.classList.add('hide');
    el.classList.remove('clear', 'still');
    delete el.dataset.stage;
  }
  const pops = irEl('irPops');
  if (pops) pops.innerHTML = '';
  document.body.classList.remove('ir-cine');
  irCine.active = false;
  irCine.stage = 'idle';
  irCine.parts = null;
}

function irCineClear() {
  if (!irCine.active) return;
  if (irCine.stage === 'portal' || irCine.stage === 'dive' || irCine.stage === 'impact') return;
  irCleanup();
}

function irHoldsBody() {
  return irCine.active && irCine.stage !== 'impact';
}

/* ---------------- the frame ----------------
   Every frame the sequence has the screen: the beat's own light, then the
   lens, then the whiteout pinned to it. */
function updateIRCine(dt) {
  irFrameDt = dt;
  if (!irCine.active) return;
  irCine.t += dt;
  irCine.stageT += dt;
  const st = irCine.stage;
  const t = irCine.stageT;
  const P = irCine.parts || {};

  if (st === 'banner') {
    // the wave rolls out flat and fades
    const k = clamp(t / IR_CINE.shockLife, 0, 1);
    const e = k * k * (3 - 2 * k);
    for (let i = 0; i < P.waves.length; i++) {
      const m = P.waves[i];
      const s = 1 + e * IR_CINE.shockScale * (1 + i * 0.55);
      m.scale.set(s, s, 1);
      m.material.opacity = (0.9 - i * 0.35) * (1 - k * k);
    }
    // the embers lift off and burn out
    for (let i = 0; i < P.embers.length; i++) {
      const m = P.embers[i];
      m.position.y += m.userData.v * dt;
      m.material.opacity = m.userData.base * (1 - k) * (1 - k);
      m.visible = m.material.opacity > 0.01;
    }
    // the pink rim light swells and dies
    if (irWorld.light) {
      const up = IR_CINE.tintTime * 0.35;
      const a = irCine.still ? 0 : clamp(t / up, 0, 1);
      const fall = clamp(1 - (t - up) / (IR_CINE.tintTime * 0.9), 0, 1);
      irWorld.light.intensity = IR_CINE.rimPower * a * fall;
    }
    // the storm's dark swings over to daylight
    const kk = clamp(t / 0.95, 0, 1);
    irAirDay(irCine.still ? 1 : kk * kk * (3 - 2 * kk));
    // the badge counts up to the level the win reached
    const from = irCine.from, to = irCine.to;
    if (to > from && irCine.badgeEl) {
      const kc = irCine.still ? 1 : clamp(t / IR_CINE.badgeRoll, 0, 1);
      const v = Math.round(from + (to - from) * (1 - Math.pow(1 - kc, 3)));
      if (irCine.rollShown !== v) {
        irCine.rollShown = v;
        irCine.badgeEl.textContent = String(v);
      }
      if (kc >= 1 && !irCine.rollDone) {
        irCine.rollDone = true;
        irCine.badgeEl.classList.add('pop');
      }
    }
    irPoseRig('float', t);
    irCamFollow(IR_CINE.camBanner, IR_CINE.fov, 0, irCine.still);
  } else if (st === 'lift') {
    /* THE CLIMB. The body leaves the island on a smoothstep, so it lifts off
       at a standstill rather than snapping upward, and the lens climbs after
       it from behind and low — the operator's place under the body, looking
       up at it — falling further back and below as the island drops away:
       one follow the whole way up. */
    const k = clamp(t / (IR_CINE.lift * 0.94), 0, 1);
    const rise = irCine.still ? 1 : k * k * (3 - 2 * k);
    const y = irCine.liftFrom + (irCine.liftTo - irCine.liftFrom) * rise;
    irBodyAt(irCine.winX, irCine.bodyY0 + y, irCine.winZ);
    irPoseRig('float', t);
    irAirClimb(rise);

    // the column of light, from the ground up past the body, fading as the
    // island drops out of sight
    const span = y + 46;
    const cy = (46 - y) / 2;
    const fade = clamp(1 - y / (IR_CINE.climb * 0.72), 0, 1);
    if (P.pillar) {
      P.pillar.position.set(0, cy, 0);
      P.pillar.scale.set(8 + y * 0.02, span, 1);
      P.pillar.material.opacity = 0.45 * fade;
      P.pillar.visible = fade > 0.01;
    }
    if (P.core) {
      P.core.position.set(0, cy, 0);
      P.core.scale.set(2.4, span, 1);
      P.core.material.opacity = 0.7 * fade;
      P.core.visible = fade > 0.01;
    }
    irStreaksFrame(P.streaks, dt, 1);
    irPulsesFrame(P.pulses, t, 1, -10, 26);
    irCloudsFrame(P.clouds);

    const a = IR_CINE.camLiftNear, b = IR_CINE.camLiftFar;
    irShot.back = lerp(a.back, b.back, rise);
    irShot.up = lerp(a.up, b.up, rise);
    irShot.look = lerp(a.look, b.look, rise);
    irCamFollow(irShot, lerp(IR_CINE.fov, IR_CINE.fovLift, rise), 0, irCine.still);
  } else if (st === 'results') {
    // the warp stream drifts past the body while it floats
    for (let i = 0; i < P.warp.length; i++) {
      const m = P.warp[i];
      m.position.y += m.userData.speed * dt;
      if (m.position.y > 15) m.position.y -= 30;
    }
    irPoseRig('float', t);
    // the lens sways slowly beside the winner: a float, not a new shot
    const c = IR_CINE.camResults;
    irShot.back = c.back;
    irShot.up = c.up + (irCine.still ? 0 : Math.sin(t * IR_CINE.swayRate * 0.8) * IR_CINE.swayUp);
    irShot.look = c.look;
    const sway = irCine.still ? 0 : Math.sin(t * IR_CINE.swayRate) * IR_CINE.swayYaw;
    irCamFollow(irShot, IR_CINE.fovResults, sway, irCine.still);
  } else if (st === 'portal') {
    // the portal unfolds out of the star
    const T = IR_CINE.portal;
    const k = clamp(t / (T * 0.86), 0, 1);
    const e = irCine.still ? 1 : 1 - Math.pow(1 - k, 3);
    if (P.portal) P.portal.scale.setScalar(irCine.still ? 1 : 0.05 + e * 0.95);
    if (P.star) {
      P.star.scale.setScalar(3 + e * 22);
      P.star.material.opacity = 0.9 * (1 - e * 0.75);
    }
    // the comet is driven into the middle of it
    if (P.comet) {
      const kc = clamp(t / (T * 0.7), 0, 1);
      const ec = irCine.still ? 1 : kc * kc * (3 - 2 * kc);
      const f = P.comet.userData.from, to = P.comet.userData.to;
      const x = lerp(f.x, to.x, ec);
      const y = lerp(f.y, to.y, ec) + Math.sin(Math.PI * ec) * 2.5;
      const z = lerp(f.z, to.z, ec);
      P.comet.position.set(x, y, z);
      P.comet.visible = ec < 0.999;
      // its tail follows behind along the way it came
      const dx = to.x - f.x, dy = to.y - f.y, dz = to.z - f.z;
      const len = Math.max(0.001, Math.sqrt(dx * dx + dy * dy + dz * dz));
      for (let i = 0; i < P.trail.length; i++) {
        const d = 2.2 + i * 2.4;
        P.trail[i].position.set(
          x - (dx / len) * d,
          Math.max(0.2, y - (dy / len) * d),
          z - (dz / len) * d
        );
        P.trail[i].visible = ec < 0.999;
      }
    }
    // the lens pushes in as it all goes white
    const w0 = T * 0.64, w1 = T * 0.94;
    const w = irCine.still ? 1 : clamp((t - w0) / (w1 - w0), 0, 1);
    irWhiteout(w * w);
    const c = IR_CINE.camPortal;
    irShot.back = lerp(c.back, c.back * 0.62, w);
    irShot.up = lerp(c.up, c.up - 0.4, w);
    irShot.look = c.look;
    irCamFollow(irShot, lerp(66, 74, w), 0, irCine.still);
    irPoseRig('float', t);
  } else if (st === 'dive') {
    /* THE PLUNGE. The fireball falls to the ring, accelerating, and the ring
       is wherever the mouse has slid it: the fall heads for it from the
       start (ease-out) and lands dead on it. The lens stays above and behind,
       looking down at the island so the ring is in the frame from the top, and
       is left trailing above the fall as it speeds up — the operator's own
       delay on the plunge. The white of the portal clears off the lens first. */
    const T = IR_CINE.dive;
    // the mouse slides the ring; on a touch screen the drag does
    if (typeof COARSE !== 'undefined' && COARSE) {
      irAim.dx += input.lookDX || 0;
      irAim.dy += input.lookDY || 0;
    }
    irAimNudge(irAim.dx, irAim.dy);
    irAim.dx = 0;
    irAim.dy = 0;
    irAimFrame(dt);

    const k = clamp(t / (T * 0.94), 0, 1);
    const down = k * k;
    const lat = 1 - (1 - k) * (1 - k);
    const y = lerp(irCine.diveFromY, irCine.landY, down);
    irBodyAt(lerp(irCine.winX, irCine.landX, lat), y, lerp(irCine.winZ, irCine.landZ, lat));
    // the body is the fireball for the whole fall: the rig stays hidden
    if (player.rig) player.rig.group.visible = false;

    // the fall's own speed: the streaks and the pulse rings go with it
    const speed = dt > 0.0001 ? (irAim.prevY - y) / dt : 0;
    irAim.prevY = y;
    const rush = clamp(speed / 30, 0.35, 6);

    // the fireball forms out of the flash, then tumbles and breathes
    if (P.ball) {
      const form = irCine.still ? 1 : clamp(t / 0.34, 0, 1);
      const grow = 0.2 + (1 - Math.pow(1 - form, 3)) * 0.8;
      P.ball.scale.setScalar(grow * (1 + k * 0.12));
      if (!irCine.still) {
        P.ball.rotation.y += dt * IR_CINE.fireSpin;
        for (let i = 0; i < P.shells.length; i++) {
          const sh = P.shells[i];
          sh.scale.setScalar(IR_CINE.fireSize * sh.userData.k * (1 + Math.sin(t * (5 + i) + i) * 0.06));
        }
        for (let i = 0; i < P.swirl.length; i++) {
          const m = P.swirl[i];
          const a = m.userData.a + t * m.userData.rate;
          const r = m.userData.r;
          m.position.set(Math.cos(a) * r, Math.sin(a * 1.3 + m.userData.tilt) * r * 0.55, Math.sin(a) * r);
          m.material.opacity = 0.55 + Math.sin(a * 2 + i) * 0.3;
        }
      }
    }
    // embers stream up past it and burn out; the tail stretches with the fall
    for (let i = 0; i < P.embers.length; i++) {
      const e = P.embers[i];
      if (!irCine.still) {
        e.position.y += e.userData.v * (0.4 + rush * 0.4) * dt;
        if (e.position.y > 22) e.position.y -= 22;
      }
      e.material.opacity = 0.9 * clamp(e.position.y / 3, 0, 1) * clamp(1 - e.position.y / 22, 0, 1);
    }
    for (let i = 0; i < P.tail.length; i++) {
      P.tail[i].position.y = IR_CINE.fireSize * 0.8 + i * IR_CINE.fireSize * 0.9 * (0.6 + down * 0.9);
    }

    // the sky and the light come back as the ground comes up
    const high = clamp((y - irCine.landY) / 240, 0, 1);
    irAirLand(1 - high);
    irWhiteout(irCine.still ? 0 : 1 - clamp(t / 0.38, 0, 1));
    if (irWorld.light) irWorld.light.intensity = IR_CINE.fireLight * (0.6 + high * 0.4);
    // streaks rushing up past the lens, faster as the fall speeds up
    irStreaksFrame(P.streaks, dt, 0.35 + rush);
    irPulsesFrame(P.pulses, t, 0.7 + rush * 0.5, -14, 30);
    const c = IR_CINE.camDive;
    irShot.back = lerp(c.back, c.back * 1.25, k);
    // the lens is left behind above the fall: the faster the fireball
    // falls, the further it trails above it, an operator's own delay
    irShot.up = lerp(c.up, c.up + IR_CINE.diveLag, k * k);
    irShot.look = c.look;
    irCamFollow(irShot, lerp(IR_CINE.fovDive, 76, k), 0, irCine.still);
  } else if (st === 'impact') {
    // the match has the body again: the lens follows it from the landing on
    irBody.x = player.pos.x;
    irBody.y = player.pos.y;
    irBody.z = player.pos.z;
    irCine.lift = 0;
    if (irWorld.space) irWorld.space.position.set(irBody.x, irBody.y, irBody.z);
    // the sparks fly, the smoke lifts, the ring rolls out, the flash burns off
    const k = clamp(t / 0.95, 0, 1);
    const e = k * k * (3 - 2 * k);
    for (let i = 0; i < P.sparks.length; i++) {
      const m = P.sparks[i];
      m.userData.v.y -= 26 * dt;
      m.position.addScaledVector(m.userData.v, dt);
      m.material.opacity = 0.95 * (1 - k);
      m.visible = k < 0.99;
    }
    if (P.ring) {
      const s = 1 + e * 20;
      P.ring.scale.set(s, s, 1);
      P.ring.material.opacity = 0.85 * (1 - k);
      P.ring.visible = k < 0.99;
    }
    for (let i = 0; i < P.smoke.length; i++) {
      const m = P.smoke[i];
      m.scale.set((4 + i * 1.6) * (1 + e * 0.9), (2 + i * 0.6) * (1 + e * 0.9), 1);
      m.material.opacity = m.userData.base * (1 - k) * (1 - k);
      m.visible = m.material.opacity > 0.01;
    }
    if (P.flash) {
      P.flash.scale.setScalar(10 + e * 10);
      P.flash.material.opacity = 0.95 * (1 - k) * (1 - k);
      P.flash.visible = k < 0.99;
    }
    if (irWorld.light) irWorld.light.intensity = IR_CINE.fireLight * (1 - k);
    const c = IR_CINE.camImpact;
    irShot.back = c.back;
    irShot.up = c.up;
    irShot.look = c.look;
    irCamFollow(irShot, 76, 0, irCine.still);
  }

  /* The match's aim is held while the transition has the screen: whatever
     the mouse did is spent here (the dive has already used its own), so the
     view does not snap when the body is handed back. */
  input.lookDX = 0;
  input.lookDY = 0;

  irApplyCamera();
  irPlaceWhiteout();
}

/* ---------------- the rift aurora the landing leaves ----------------
   Three long, low arcs of pink and cyan light over the horizon behind the
   player, glowing up as the burst clears and settling away on their own
   clock — after the overlay is gone and the match is live. */
const irAurora = { list: [], meshes: null };

function irAuroraStart() {
  irAuroraClear();
  if (!fxGroup || !player || !player.pos) return;
  const p = player.pos;
  const g = new THREE.Group();
  const cols = [IR_CINE.magenta, IR_CINE.cyan, IR_CINE.violet];
  for (let i = 0; i < 3; i++) {
    const r = 300 + i * 46;
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(r, 5.5 + i * 2.4, 6, 40, Math.PI * 0.72),
      new THREE.MeshBasicMaterial({ color: cols[i], transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
    );
    arc.rotation.z = Math.PI * 0.14;
    arc.rotation.y = -0.5 + i * 0.3;
    arc.position.set(p.x, Math.max(terrainHeight(p.x, p.z), TERRAIN_FLOOR) + 40 + i * 16, p.z);
    g.add(arc);
    irAurora.list.push({ mesh: arc, t: 0, up: 1.1 + i * 0.22, hold: 2.2, down: 3.4, peak: 0.5 - i * 0.06 });
  }
  fxGroup.add(g);
  irAurora.meshes = g;
}

function irAuroraClear() {
  irAurora.list = [];
  if (irAurora.meshes) {
    if (irAurora.meshes.parent) irAurora.meshes.parent.remove(irAurora.meshes);
    irAurora.meshes.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
    irAurora.meshes = null;
  }
}

function updateIRAurora(dt) {
  if (!irAurora.list.length) return;
  for (let i = 0; i < irAurora.list.length; i++) {
    const a = irAurora.list[i];
    a.t += dt;
    let k;
    if (a.t < a.up) k = a.t / a.up;
    else if (a.t < a.up + a.hold) k = 1;
    else k = Math.max(0, 1 - (a.t - a.up - a.hold) / a.down);
    const e = k * k * (3 - 2 * k);
    a.mesh.material.opacity = a.peak * e;
    a.mesh.rotation.y += dt * 0.04;
  }
  if (irAurora.list.length && irAurora.list[0].t > irAurora.list[0].up + irAurora.list[0].hold + irAurora.list[0].down + 0.2) {
    irAuroraClear();
  }
}

/* ---------------- the wires ---------------- */
const irContinueBtn = irEl('irContinue');
if (irContinueBtn) irContinueBtn.addEventListener('click', () => { audioInit(); continueInfiniteRun(); });
const irPauseBtn = irEl('irPause');
if (irPauseBtn) irPauseBtn.addEventListener('click', () => { audioInit(); irPause(); });
/* The mouse slides the landing ring while the fireball falls: it is read
   here, whether the pointer is locked or not, and spent on the dive's own
   frame (see updateIRCine). */
window.addEventListener('mousemove', (e) => {
  if (!irCine.active || irCine.stage !== 'dive' || !irCine.aimable) return;
  irAim.dx += e.movementX || 0;
  irAim.dy += e.movementY || 0;
});
