/* =========================================================================
   THE INFINITE ROYALE TRANSITION
   The victory sequence, after Fortnite: Infinite's Infinite Royale cut.

   A Run win no longer ends on a card and a ten-second climb: it plays a
   seven-beat transition and hands straight back to the next match.

     1  BANNER    the #1 slams down on its magenta ring with a ground wave,
                  the metallic INFINITE ROYALE plate slides in, the level
                  badge rolls up and RUN CONTINUED! lands under it
     2  BEAM      energy streaks lift the body, then a cut to the close-up
                  in the blue light tunnel with plasma ribbons behind it
     3  LAUNCH    a pillar blasts up through the clouds and bends into a
                  comet crossing the nebula
     4  WARP      the results in the warp stream: #1, the level badge, the
                  notification bar, the squad, CONTINUE / PAUSE
     5  PORTAL    on CONTINUE the comet is driven into an unfolding infinity
                  portal and the screen goes white
     6  DIVE      the white dissolves into a top-down plunge, the mode's
                  infinity badge over it
     7  IMPACT    the body slams down, the next match takes over underneath,
                  three banners pop and the overlay clears into gameplay

   Everything a person would want to tune is in IR_CINE: the branding, the
   palette, each beat's length, the counts of streaks and shards, the roll of
   the badge. The styles read the same numbers as custom properties, so a
   change here changes the picture with no second place to edit.
   ========================================================================= */

const IR_CINE = {
  /* ---- branding: everything the sequence says ------------------------ */
  brand: 'INFINITE ROYALE',        // the plate on the banner
  modeTitle: 'INFINITE SHOWDOWN',
  winMark: '#1',
  runContinued: 'RUN CONTINUED!',
  continueLabel: 'CONTINUE RUN',
  pauseLabel: 'PAUSE RUN',
  resultKicker: 'INFINITE ROYALE',

  /* ---- palette ------------------------------------------------------- */
  cyan: '#37f6ff',
  blue: '#2f6bff',
  magenta: '#ff2fd0',
  violet: '#a45cff',
  white: '#ffffff',

  /* ---- the beat clock, in seconds -----------------------------------
     The four beats up to the buttons come first; the three after them are
     the way back down into the next match. */
  banner: 4.0,
  beam: 3.5,
  launch: 3.4,
  portal: 2.8,
  dive: 4.0,
  impact: 2.8,

  /* ---- beat 1: the banner -------------------------------------------- */
  badgeRoll: 1.15,     // seconds the level badge counts up
  shockScale: 38,      // metres the ground wave spreads
  shockLife: 1.5,      // seconds it takes to fade
  tintTime: 1.3,       // seconds the silhouette burns hot pink
  rimPower: 34,        // the pink light's brightest intensity
  daySun: 2.45,        // sun intensity at full daylight
  dayHemi: 1.5,
  daySky: ['#1b6fd0', '#8fe0ff', '#4aa7d8'],   // top, horizon, low

  /* ---- counts -------------------------------------------------------- */
  streaks: 26,         // vertical light streaks lifting the body
  ribbons: 5,          // plasma ribbons in the tunnel
  speedLines: 34,      // lines streaking past the comet
  warpLines: 46,       // lines in the warp stream
  shards: 26,          // magenta shards thrown by the landing

  /* ---- the three pops over the live match ---------------------------- */
  popLevel: 'LEVEL',
  popLoot: 'NEW LOOT!',
  popMark: '∞',
  popIn: 300,          // ms a pop takes to land
  popHold: 700,        // ms it stands before the next

  /* ---- the landing --------------------------------------------------- */
  popStart: 800,       // ms into the impact that the first pop lands
  dissolve: 1500,      // ms the burst takes to clear off the new match
};

/* ---- the DOM show ---------------------------------------------------- */
const irCine = {
  active: false,
  stage: 'idle',       // idle | banner | beam | launch | results | portal | dive | impact
  from: 0,
  to: 1,
  level: 1,
  best: false,
  timers: [],
  popTimers: [],
  roll: 0,
  landX: 0,
  landZ: 0,
};

/* ---- the few things it leans on in the world: the ground wave, the pink
   rim light and the daylight. All three are put back by irWorldClear(). */
const irWorld = {
  active: false, t: 0, light: null, saved: null, target: null,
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

/* ---------------- the theme and the branding ---------------- */
/* The palette and the words reach the stylesheet as properties and as text,
   so a change in IR_CINE is a change on screen with no second place to edit. */
function irPaintTheme() {
  const el = irEl('irCine');
  if (!el) return;
  const s = el.style;
  s.setProperty('--ir-cyan', IR_CINE.cyan);
  s.setProperty('--ir-blue', IR_CINE.blue);
  s.setProperty('--ir-mag', IR_CINE.magenta);
  s.setProperty('--ir-violet', IR_CINE.violet);
  s.setProperty('--ir-white', IR_CINE.white);
  s.setProperty('--ir-dissolve', IR_CINE.dissolve + 'ms');
  const put = (id, text) => { const n = irEl(id); if (n) n.textContent = text; };
  put('irTitle', IR_CINE.brand);
  put('irTitle2', IR_CINE.brand);
  put('irModeTitle', IR_CINE.modeTitle);
  put('irPlace', IR_CINE.winMark);
  put('irWin', IR_CINE.winMark);
  put('irBadgeCap', IR_CINE.runContinued);
  put('irContinue', IR_CINE.continueLabel);
  put('irPause', IR_CINE.pauseLabel);
}

function irSetStage(stage) {
  const el = irEl('irCine');
  if (!el) return;
  // asking for the stage that is already up replays it: dropping the stage
  // for one frame clears the old animations, so the entrance runs again
  if (irCine.stage === stage) {
    el.dataset.stage = 'idle';
    void el.offsetWidth;
  }
  irCine.stage = stage;
  el.dataset.stage = stage;
  if (stage === 'results') irRefreshResults();
}

/* ---------------- the decoration of each beat ---------------- */
/* The streaks, the ribbons, the speed lines, the warp lines and the shards
   are thrown in from here rather than written into index.html: their number
   is a config value, so the markup cannot disagree with it. */
function irBuildDecor(elId, className, count, opts) {
  const host = irEl(elId);
  if (!host) return;
  const o = opts || {};
  host.innerHTML = '';
  for (let i = 0; i < count; i++) {
    const s = document.createElement('i');
    s.className = className;
    if (o.spreadX) s.style.left = (Math.random() * 100).toFixed(2) + '%';
    if (o.spreadY) s.style.top = (Math.random() * 100).toFixed(2) + '%';
    if (o.lenMin && o.lenMax) {
      s.style.setProperty('--len', (o.lenMin + Math.random() * (o.lenMax - o.lenMin)).toFixed(0) + 'px');
    }
    if (o.delayMax) s.style.animationDelay = (Math.random() * o.delayMax).toFixed(2) + 's';
    s.style.animationDuration = (o.durMin + Math.random() * (o.durMax - o.durMin)).toFixed(2) + 's';
    host.appendChild(s);
  }
}

function irBuildShards() {
  const host = irEl('irBurst');
  if (!host) return;
  host.innerHTML = '';
  for (let i = 0; i < IR_CINE.shards; i++) {
    const s = document.createElement('i');
    s.className = 'irShard';
    const a = (i / IR_CINE.shards) * TAU + Math.random() * 0.4;
    const d = 120 + Math.random() * 300;
    s.style.setProperty('--dx', (Math.cos(a) * d).toFixed(0) + 'px');
    s.style.setProperty('--dy', (Math.sin(a) * d * 0.7).toFixed(0) + 'px');
    s.style.setProperty('--rot', ((Math.random() - 0.5) * 720).toFixed(0) + 'deg');
    s.style.animationDelay = (Math.random() * 0.12).toFixed(2) + 's';
    s.style.width = (8 + Math.random() * 14).toFixed(0) + 'px';
    s.style.height = (10 + Math.random() * 18).toFixed(0) + 'px';
    host.appendChild(s);
  }
}

/* The squad, bottom right: you, and the mate when the playlist has one. */
function irSquadMark(slot) {
  if (slot === 0) {
    const n = (typeof account !== 'undefined' && account && account.name) ? String(account.name) : '';
    return (n ? n.charAt(0) : 'Y').toUpperCase();
  }
  return 'M';
}

function irBuildSquad() {
  const host = irEl('irSquad');
  if (!host) return;
  host.innerHTML = '';
  const two = (typeof isDuos === 'function' && isDuos()) && !(typeof isRumble === 'function' && isRumble());
  for (let i = 0; i < (two ? 2 : 1); i++) {
    const d = document.createElement('div');
    d.className = 'irPortrait' + (i ? ' mate' : '');
    d.innerHTML = '<b>' + irSquadMark(i) + '</b>';
    host.appendChild(d);
  }
  // the bodies floating in the warp stream are the same squad: you, and the
  // mate when the playlist has one
  const float = irEl('irFloat');
  if (float) {
    float.innerHTML = '';
    for (let i = 0; i < (two ? 2 : 1); i++) {
      const f = document.createElement('div');
      f.className = 'irFloatFig';
      float.appendChild(f);
    }
  }
}

/* The level badge counts up: on a first win that is 0 → 1, the run's number
   arriving out of nothing. */
function irRollBadge(from, to) {
  const el = irEl('irBadgeNum');
  if (!el) return;
  cancelAnimationFrame(irCine.roll);
  el.classList.remove('pop');
  el.textContent = String(from);
  const still = !(typeof UX_MOTION === 'function' && UX_MOTION());
  if (still || to <= from) { el.textContent = String(to); return; }
  const start = performance.now();
  const span = IR_CINE.badgeRoll * 1000;
  const tick = (now) => {
    if (!irCine.active) return;
    const k = Math.min(1, (now - start) / span);
    const e = 1 - Math.pow(1 - k, 3);
    const v = Math.round(from + (to - from) * e);
    if (el.textContent !== String(v)) el.textContent = String(v);
    if (k < 1) irCine.roll = requestAnimationFrame(tick);
    else el.classList.add('pop');
  };
  irCine.roll = requestAnimationFrame(tick);
}

/* ---------------- the pieces in the 3D world ---------------- */
function irWorldBuild() {
  irWorldClear();
  if (!fxGroup || !player || !player.pos) return;
  const p = player.pos.clone();
  p.y = Math.max(terrainHeight(p.x, p.z), TERRAIN_FLOOR) + 0.08;

  // the ground wave: two magenta rings rolling out flat under the body
  const ring = (rIn, rOut, col, life, grow, op) => {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(rIn, rOut, 56),
      new THREE.MeshBasicMaterial({
        color: col, transparent: true, opacity: op, side: THREE.DoubleSide,
        depthWrite: false, blending: THREE.AdditiveBlending,
      })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.copy(p);
    fxGroup.add(m);
    fx.push({ mesh: m, life, max: life, grow, flat: true });
  };
  ring(1.0, 1.8, 0xff2fd0, IR_CINE.shockLife, IR_CINE.shockScale, 0.85);
  ring(0.6, 1.0, 0xff8ae8, IR_CINE.shockLife * 0.8, IR_CINE.shockScale * 1.4, 0.5);

  // the pink rim: the silhouette is lit by it, not painted
  const light = new THREE.PointLight(0xff2fd0, 0, 90);
  light.position.set(p.x, p.y + 1.7, p.z);
  scene.add(light);
  irWorld.light = light;

  // daylight, and the numbers to go back to
  irWorld.saved = {
    sun: sun.intensity,
    hemi: hemi.intensity,
    sky: skyMat ? [
      skyMat.uniforms.uTop.value.getHex(),
      skyMat.uniforms.uHor.value.getHex(),
      skyMat.uniforms.uLow.value.getHex(),
    ] : null,
  };
  irWorld.target = {
    sun: Math.max(IR_CINE.daySun, sun.intensity),
    hemi: Math.max(IR_CINE.dayHemi, hemi.intensity),
  };
  irWorld.active = true;
  irWorld.t = 0;
}

function irWorldClear() {
  if (irWorld.light) {
    if (irWorld.light.parent) irWorld.light.parent.remove(irWorld.light);
    if (irWorld.light.dispose) irWorld.light.dispose();
    irWorld.light = null;
  }
  if (irWorld.saved) {
    if (typeof irWorld.saved.sun === 'number') sun.intensity = irWorld.saved.sun;
    if (typeof irWorld.saved.hemi === 'number') hemi.intensity = irWorld.saved.hemi;
    const s = irWorld.saved.sky;
    if (s && skyMat) {
      skyMat.uniforms.uTop.value.setHex(s[0]);
      skyMat.uniforms.uHor.value.setHex(s[1]);
      skyMat.uniforms.uLow.value.setHex(s[2]);
    }
  }
  irWorld.saved = null;
  irWorld.target = null;
  irWorld.active = false;
}

/* Every frame of the first beat: the rim light swells and dies, the storm's
   dark swings over to daylight, the sky opens up with it. */
function updateIRCine(dt) {
  if (!irCine.active || !irWorld.active) return;
  irWorld.t += dt;
  const t = irWorld.t;
  const still = !(typeof UX_MOTION === 'function' && UX_MOTION());
  if (irWorld.light) {
    const up = IR_CINE.tintTime * 0.35;
    const k = still ? 0 : clamp(t / up, 0, 1);
    const fall = clamp(1 - (t - up) / (IR_CINE.tintTime * 0.9), 0, 1);
    irWorld.light.intensity = IR_CINE.rimPower * k * fall;
  }
  if (irWorld.target) {
    const k = clamp(t / 1.1, 0, 1);
    const e = k * k * (3 - 2 * k);
    sun.intensity = lerp(irWorld.saved.sun, irWorld.target.sun, e);
    hemi.intensity = lerp(irWorld.saved.hemi, irWorld.target.hemi, e);
    if (skyMat) {
      const want = IR_CINE.daySky;
      const step = Math.min(0.12, dt * 3 * e);
      skyMat.uniforms.uTop.value.lerp(new THREE.Color(want[0]), step);
      skyMat.uniforms.uHor.value.lerp(new THREE.Color(want[1]), step);
      skyMat.uniforms.uLow.value.lerp(new THREE.Color(want[2]), step);
    }
  }
}

/* ---------------- the rift aurora ----------------
   The landing reveals it: three long, low arcs of pink and cyan light hanging
   over the horizon behind the player, glowing up as the burst clears and then
   settling away. It runs on its own clock (not the transition's), so it is
   still standing after the overlay has gone and the match is live. */
const irAurora = { list: [], meshes: null };

function irAuroraStart() {
  irAuroraClear();
  if (!fxGroup || !player || !player.pos) return;
  const p = player.pos;
  const g = new THREE.Group();
  const cols = [0xff2fd0, 0x37f6ff, 0xa45cff];
  for (let i = 0; i < 3; i++) {
    const r = 300 + i * 46;
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(r, 5.5 + i * 2.4, 6, 40, Math.PI * 0.72),
      new THREE.MeshBasicMaterial({
        color: cols[i], transparent: true, opacity: 0, side: THREE.DoubleSide,
        depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      })
    );
    // stood up on its edge and turned to face the player, so it reads as a
    // curtain of light over the horizon rather than a hoop on the ground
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

/* Every frame, whatever else is on screen: the arcs rise over the horizon,
   hold, and go. Real frame time, so the match's own clock never stretches it. */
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
    // it drifts a little as it glows, so it does not read as a painted ring
    a.mesh.rotation.y += dt * 0.04;
  }
  if (irAurora.list.length && irAurora.list[0].t > irAurora.list[0].up + irAurora.list[0].hold + irAurora.list[0].down + 0.2) {
    irAuroraClear();
  }
}

/* ---------------- the sequence ---------------- */
/* from and to are the Infinite Level before and after the win, so the badge
   rolls the number the match actually earned. */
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

  irPaintTheme();
  el.classList.remove('hide', 'clear');
  el.classList.toggle('still', !(typeof UX_MOTION === 'function' && UX_MOTION()));
  // the HUD goes for the beats and comes back under the landing (see the
  // body.ir-cine rule at the end of css/game.css)
  document.body.classList.add('ir-cine');

  irBuildDecor('irStreaks', 'irStreak', IR_CINE.streaks,
    { spreadX: true, lenMin: 90, lenMax: 300, delayMax: 1.6, durMin: 0.7, durMax: 1.8 });
  irBuildDecor('irRibbons', 'irRibbon', IR_CINE.ribbons,
    { delayMax: 1.2, durMin: 2.4, durMax: 3.6 });
  irBuildDecor('irSpeedLines', 'irSpeedLine', IR_CINE.speedLines,
    { spreadX: true, lenMin: 160, lenMax: 460, delayMax: 1.4, durMin: 0.5, durMax: 1.2 });
  irBuildDecor('irWarpLines', 'irWarpLine', IR_CINE.warpLines,
    { spreadX: true, lenMin: 120, lenMax: 420, delayMax: 1.5, durMin: 0.4, durMax: 1.0 });
  irBuildShards();
  irBuildSquad();

  irSetStage('banner');
  irRollBadge(irCine.from, irCine.to);
  irWorldBuild();
  sfx('infarrive');
  if (typeof UX_MOTION === 'function' && UX_MOTION()) shake(0.5);

  const b = IR_CINE.banner * 1000;
  const be = IR_CINE.beam * 1000;
  const la = IR_CINE.launch * 1000;
  irCine.timers.push(setTimeout(() => { irSetStage('beam'); sfx('unlock'); }, b));
  irCine.timers.push(setTimeout(() => { irSetStage('launch'); sfx('dash'); }, b + be));
  irCine.timers.push(setTimeout(irShowResults, b + be + la));
  return true;
}

/* Beat 4: the buttons, over the warp stream. */
function irShowResults() {
  if (!irCine.active) return;
  // the world's own show is over: the overlay is the whole screen from here
  irWorldClear();
  irSetStage('results');
  sfx('inflevel');
}

function irOnResults() { return irCine.active && irCine.stage === 'results'; }

/* The results' own lines: the level, whether it is a record, and — with a
   friend in the lobby — whether either side has pressed CONTINUE yet. */
function irRefreshResults() {
  if (!irEl('irCine')) return;
  const badge = irEl('irBadgeTop');
  if (badge) badge.textContent = String(irCine.level);
  const kick = irEl('irKicker');
  if (kick) kick.textContent = IR_CINE.resultKicker;

  const inParty = typeof partyInParty === 'function' && partyInParty();
  const iAmHost = typeof net !== 'undefined' && net && net.isHost;
  const mine = inParty ? (iAmHost ? runReady.host : runReady.guest) : false;
  const theirs = inParty ? (iAmHost ? runReady.guest : runReady.host) : false;

  const note = irEl('irNote');
  if (note) {
    let line = 'INFINITE LEVEL ' + irCine.level + ' · BEST ' + infiniteBest();
    if (irCine.best) line += ' · NEW PERSONAL BEST';
    if (inParty) line += ' · ' + (mine ? 'YOU READY' : 'YOU NOT READY') +
      ' · ' + (theirs ? 'FRIEND READY' : 'FRIEND NOT READY');
    note.textContent = line;
  }
  const cont = irEl('irContinue');
  if (cont) {
    const ok = typeof canContinueRun === 'function' && canContinueRun();
    cont.disabled = !ok;
    cont.textContent = inParty && mine ? 'READY · WAIT' : IR_CINE.continueLabel;
  }
}

/* Beats 5 → 7: the portal, the dive, the landing. Called from startNextRun()
   once the run card has been settled — a party needs both sides pressed. A
   party passes the drop point the host's runjoin carries, so both screens
   land on the same spot while each plays its own portal. */
function irContinue(landX, landZ) {
  if (!irCine.active) return false;
  if (irCine.stage === 'portal' || irCine.stage === 'dive' || irCine.stage === 'impact') return true;
  irTimersClear();
  // where the descent lands: the point the slam falls into
  if (typeof landX === 'number' && typeof landZ === 'number') {
    irCine.landX = landX;
    irCine.landZ = landZ;
  } else {
    const a = Math.random() * TAU;
    irCine.landX = Math.cos(a) * 52;
    irCine.landZ = Math.sin(a) * 52;
  }
  irSetStage('portal');
  sfx('shock');
  irCine.timers.push(setTimeout(() => { irSetStage('dive'); sfx('dash'); }, IR_CINE.portal * 1000));
  irCine.timers.push(setTimeout(irImpact, (IR_CINE.portal + IR_CINE.dive) * 1000));
  return true;
}

/* Beat 7: the white clears, the next match is already running underneath, and
   the overlay dissolves off it. The body is free from the first frame, so a
   strafe a player was holding does not wait for an animation to finish. */
function irImpact() {
  if (!irCine.active) return;
  irImpactVisual();
  // the world changes under the burst: the island, its camera, the invasion
  // and the body are all replaced here
  startInfiniteRunMatch(irCine.landX, irCine.landZ);
}

/* The landing's own show, without starting a match: the friend's screen has
   already been started by the host's message, so it only needs the picture. */
function irImpactVisual() {
  if (!irCine.active) return false;
  irSetStage('impact');
  // the HUD comes back here, over the match the landing has just joined
  document.body.classList.remove('ir-cine');
  sfx('land');
  if (typeof UX_MOTION === 'function' && UX_MOTION()) shake(0.7);
  /* The aurora waits a beat: the next match is built in the same breath as this
     call — clearWorld() empties fxGroup — and the body's own landing point is
     only known once runDropJoin() has put it down. A short delay past both
     means the arcs are added to the new island, not disposed with the old one. */
  irCine.timers.push(setTimeout(() => {
    if (irCine.active) irAuroraStart();
  }, 220));
  irCine.timers.push(setTimeout(() => {
    const el = irEl('irCine');
    if (el) el.classList.add('clear');
  }, 140));
  irCine.timers.push(setTimeout(irPops, IR_CINE.popStart));
  irCine.timers.push(setTimeout(irCleanup, IR_CINE.impact * 1000 + IR_CINE.dissolve));
  return true;
}

/* The friend's landing: the host's own 'start' message has already started the
   match on this screen, so the overlay plays its portal and dive and then
   clears onto the island that is already running — it never starts a match a
   second time. A party's drop point rides on the same message. */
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
  irCine.timers.push(setTimeout(() => { irSetStage('dive'); sfx('dash'); }, IR_CINE.portal * 1000));
  irCine.timers.push(setTimeout(irImpactVisual, (IR_CINE.portal + IR_CINE.dive) * 1000));
  return true;
}

/* The three pops over the live match: the level, the loot, then the infinity
   badge with the mode's mark. They clear into uninterrupted play. */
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

/* PAUSE RUN: the Run is kept and the lobby takes the screen back. */
function irPause() {
  irCleanup();
  endInfiniteRun();
}

/* Everything the sequence put on screen and in the world, taken away. The
   aurora is not the overlay's: it opens over the live match and burns on its
   own clock after the overlay has gone, so only the lobby's exit clears it
   (backToMenu calls irAuroraClear) — or its own fade, whichever is first. */
function irCleanup() {
  irTimersClear();
  irPopTimersClear();
  cancelAnimationFrame(irCine.roll);
  irCine.roll = 0;
  irWorldClear();
  const el = irEl('irCine');
  if (el) {
    el.classList.add('hide');
    el.classList.remove('clear');
    el.dataset.stage = 'idle';
  }
  const pops = irEl('irPops');
  if (pops) pops.innerHTML = '';
  document.body.classList.remove('ir-cine');
  irCine.active = false;
  irCine.stage = 'idle';
}

/* Called by hideSpaceCine(), so every exit from a match that took the ascent
   down takes this down too. The three stages after the buttons are the hand-off
   itself — the portal, the dive and the landing all run while the next match is
   being built underneath — so they are never torn down from outside. */
function irCineClear() {
  if (!irCine.active) return;
  if (irCine.stage === 'portal' || irCine.stage === 'dive' || irCine.stage === 'impact') return;
  irCleanup();
}

/* The body is held still while the beats have it, so nothing walks out from
   under the banner: the same hold the ascent put on the body. The landing
   releases it, so a strafe a player was holding does not wait. */
function irHoldsBody() {
  return irCine.active && irCine.stage !== 'impact';
}

/* ---------------- the wires ---------------- */
const irContinueBtn = irEl('irContinue');
if (irContinueBtn) irContinueBtn.addEventListener('click', () => { audioInit(); continueInfiniteRun(); });
const irPauseBtn = irEl('irPause');
if (irPauseBtn) irPauseBtn.addEventListener('click', () => { audioInit(); irPause(); });
