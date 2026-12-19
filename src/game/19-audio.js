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
  // the ash storm muffles what is far (47-caldera.js)
  playSound(kind, 0.55 * (1 - d / 95) * calderaSoundGain(pos));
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
  playSound('bodyfall', 0.5 * (1 - d / 26) * calderaSoundGain(pos));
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
    /* an Infinite arriving: a gold slam, two rising chimes and a shower of air */
    case 'infarrive':
      thump({ f1: 132, f2: 58, dur: 0.85, gain: 0.32, rev: 0.4 });
      thump({ f1: 392, f2: 523, dur: 0.7, gain: 0.17, rev: 0.4, at: 0.08 });
      thump({ f1: 784, f2: 1047, dur: 0.6, gain: 0.13, rev: 0.5, at: 0.22 });
      noiseLayer({ type: 'bandpass', f1: 5200, f2: 900, q: 0.8, dur: 0.6, gain: 0.2, rev: 0.5 });
      noiseLayer({ type: 'lowpass', f1: 620, f2: 120, dur: 0.42, gain: 0.24 });
      break;
    /* the Infinite Run breaking: glass under a dropped sky — a bright burst
       that falls away, then the low thud of the level hitting the floor */
    case 'shatter':
      noiseLayer({ type: 'highpass', f1: 7200, f2: 2600, dur: 0.16, gain: 0.34 });
      noiseLayer({ type: 'bandpass', f1: 4200, f2: 900, q: 1.2, dur: 0.55, gain: 0.34, rev: 0.35, at: 0.04 });
      thump({ f1: 520, f2: 70, dur: 0.6, gain: 0.34, at: 0.02 });
      noiseLayer({ type: 'lowpass', f1: 800, f2: 160, dur: 0.7, gain: 0.3, at: 0.18 });
      break;
    /* the Infinite Level rolling up one: a rising three-note chime over a
       soft shimmer */
    case 'inflevel':
      thump({ f1: 523, f2: 523, dur: 0.42, gain: 0.17, rev: 0.5 });
      thump({ f1: 784, f2: 786, dur: 0.5, gain: 0.17, rev: 0.5, at: 0.18 });
      thump({ f1: 1047, f2: 1049, dur: 0.62, gain: 0.15, rev: 0.5, at: 0.5 });
      noiseLayer({ type: 'highpass', f1: 5200, f2: 7000, dur: 0.5, gain: 0.09, rev: 0.5, at: 0.3 });
      break;
    /* the Volcanic Minigun as a laser: the beam itself, a low growl under a
       tearing hiss */
    case 'beamBurn':
      thump({ type: 'sawtooth', f1: 88, f2: 92, dur: 0.16, gain: 0.14, rev: 0.3 });
      thump({ type: 'square', f1: 240, f2: 230, dur: 0.14, gain: 0.08 });
      noiseLayer({ type: 'bandpass', f1: 3200, f2: 2400, q: 0.9, dur: 0.14, gain: 0.14, rev: 0.3 });
      break;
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
    /* the caldera's own sounds: the volcano waking, a lava bomb bursting,
       the ash wind, a steam vent, and the Emberwing's roar and its feathers */
    case 'erupt':
      noiseLayer({ type: 'lowpass', f1: 420, f2: 70, dur: 2.4, gain: 0.6, rev: 0.5 });
      thump({ f1: 70, f2: 28, dur: 2.2, gain: 0.5, rev: 0.4 });
      thump({ f1: 120, f2: 52, dur: 1.1, gain: 0.24, at: 0.16 });
      noiseLayer({ type: 'bandpass', f1: 1800, f2: 500, q: 0.7, dur: 1.6, gain: 0.22, at: 0.12 });
      break;
    case 'bomb':
      noiseLayer({ type: 'lowpass', f1: 1400, f2: 180, dur: 0.5, gain: 0.62, rev: 0.4 });
      thump({ f1: 180, f2: 40, dur: 0.55, gain: 0.5 });
      noiseLayer({ type: 'highpass', f1: 4200, f2: 1500, dur: 0.22, gain: 0.26, at: 0.02 });
      break;
    case 'ashwind':
      noiseLayer({ type: 'bandpass', f1: 520, f2: 260, q: 0.5, dur: 2.8, gain: 0.24, rev: 0.5, attack: 0.6 });
      noiseLayer({ type: 'lowpass', f1: 320, f2: 180, dur: 3.2, gain: 0.18, attack: 0.8 });
      break;
    case 'geyserWarm':
      noiseLayer({ type: 'highpass', f1: 3600, f2: 5200, dur: 0.5, gain: 0.1, rev: 0.3, attack: 0.2 });
      thump({ f1: 220, f2: 300, dur: 0.5, gain: 0.08 });
      break;
    case 'geyser':
      noiseLayer({ type: 'highpass', f1: 2400, f2: 5200, dur: 0.85, gain: 0.5, rev: 0.4, attack: 0.03 });
      noiseLayer({ type: 'bandpass', f1: 1200, f2: 2800, q: 0.8, dur: 0.9, gain: 0.36 });
      thump({ f1: 140, f2: 300, dur: 0.6, gain: 0.24 });
      break;
    case 'roar':
      thump({ type: 'sawtooth', f1: 210, f2: 90, dur: 0.55, gain: 0.24, rev: 0.4 });
      noiseLayer({ type: 'bandpass', f1: 900, f2: 420, q: 1.1, dur: 0.6, gain: 0.24, rev: 0.4 });
      thump({ type: 'square', f1: 330, f2: 160, dur: 0.3, gain: 0.1, at: 0.06 });
      break;
    case 'feather':
      noiseLayer({ type: 'highpass', f1: 5200, f2: 2600, dur: 0.12, gain: 0.22, rev: 0.3 });
      thump({ f1: 520, f2: 260, dur: 0.16, gain: 0.12 });
      break;
    /* the rift gates: a rising sweep that turns over as it goes through, and
       the medal's own bright two-note chime */
    case 'gate':
      noiseLayer({ type: 'highpass', f1: 600, f2: 5200, q: 0.8, dur: 0.34, gain: 0.4, rev: 0.5, attack: 0.06 });
      thump({ f1: 180, f2: 820, dur: 0.36, gain: 0.3, rev: 0.4 });
      thump({ f1: 820, f2: 1640, dur: 0.22, gain: 0.16, at: 0.2, rev: 0.3 });
      break;
    case 'medal':
      thump({ f1: 880, f2: 1320, dur: 0.2, gain: 0.2, rev: 0.4 });
      thump({ f1: 1320, f2: 1760, dur: 0.3, gain: 0.16, at: 0.09, rev: 0.4 });
      noiseLayer({ type: 'highpass', f1: 5200, dur: 0.1, gain: 0.08, at: 0.09 });
      break;
    /* the daily crate's own chime: three bright bell notes, climbing round */
    case 'crate':
      thump({ f1: 784, f2: 784, dur: 0.5, gain: 0.16, rev: 0.5 });
      thump({ f1: 1046.5, f2: 1046.5, dur: 0.55, gain: 0.14, rev: 0.5, at: 0.11 });
      thump({ f1: 1568, f2: 1568, dur: 0.7, gain: 0.12, rev: 0.5, at: 0.22 });
      noiseLayer({ type: 'highpass', f1: 6200, dur: 0.5, gain: 0.07, rev: 0.4, at: 0.22 });
      break;
    /* the kill leader's crown: a short royal flourish, two rising notes over a
       bright shimmer, so a change of hands is heard across a fight */
    case 'crown':
      thump({ f1: 659.3, f2: 659.3, dur: 0.34, gain: 0.16, rev: 0.5 });
      thump({ f1: 987.8, f2: 987.8, dur: 0.4, gain: 0.15, rev: 0.5, at: 0.1 });
      thump({ f1: 1318.5, f2: 1318.5, dur: 0.5, gain: 0.12, rev: 0.5, at: 0.2 });
      noiseLayer({ type: 'highpass', f1: 5400, f2: 8200, dur: 0.32, gain: 0.09, rev: 0.4, at: 0.1 });
      break;
    /* a launch pad letting go: a low coil twang, then the airy whoosh of the
       throw (55-launch-pads.js) */
    case 'bounce':
      thump({ type: 'triangle', f1: 320, f2: 96, dur: 0.2, gain: 0.3, rev: 0.3 });
      thump({ f1: 150, f2: 62, dur: 0.26, gain: 0.22, at: 0.02 });
      noiseLayer({ type: 'bandpass', f1: 900, f2: 3200, q: 0.7, dur: 0.42, gain: 0.24, rev: 0.4, attack: 0.05 });
      break;
    /* the Rift Storm: the sky tearing — a long upward sweep under a rumble of
       low air — and, when it passes, the same sweep in reverse (56-rift-age.js) */
    case 'riftstorm':
      noiseLayer({ type: 'bandpass', f1: 220, f2: 6200, q: 0.6, dur: 1.9, gain: 0.4, rev: 0.6, attack: 0.5 });
      thump({ f1: 60, f2: 190, dur: 1.7, gain: 0.3, rev: 0.5 });
      thump({ f1: 190, f2: 760, dur: 1.2, gain: 0.2, at: 0.45, rev: 0.5 });
      noiseLayer({ type: 'highpass', f1: 4200, f2: 8800, dur: 1.1, gain: 0.14, at: 0.7, rev: 0.5 });
      break;
    case 'riftend':
      noiseLayer({ type: 'bandpass', f1: 6200, f2: 240, q: 0.6, dur: 1.5, gain: 0.32, rev: 0.6 });
      thump({ f1: 240, f2: 58, dur: 1.3, gain: 0.24, rev: 0.5 });
      thump({ f1: 980, f2: 320, dur: 0.7, gain: 0.14, rev: 0.4, at: 0.1 });
      break;
    /* the emotes: each one sounds like what the body is doing — a beat to dance
       to, a two-note hello for the wave, a body sitting down, a short point */
    case 'emoteDance':
      thump({ f1: 118, f2: 96, dur: 0.12, gain: 0.34 });
      thump({ f1: 180, f2: 140, dur: 0.1, gain: 0.2, at: 0.22 });
      thump({ f1: 118, f2: 96, dur: 0.12, gain: 0.32, at: 0.44 });
      thump({ f1: 240, f2: 200, dur: 0.1, gain: 0.22, at: 0.66 });
      noiseLayer({ type: 'highpass', f1: 5200, dur: 0.05, gain: 0.08, at: 0.22 });
      noiseLayer({ type: 'highpass', f1: 5200, dur: 0.05, gain: 0.08, at: 0.44 });
      noiseLayer({ type: 'highpass', f1: 5200, dur: 0.05, gain: 0.08, at: 0.66 });
      break;
    case 'emoteWave':
      thump({ f1: 640, f2: 880, dur: 0.12, gain: 0.2, rev: 0.3 });
      thump({ f1: 880, f2: 1180, dur: 0.16, gain: 0.18, rev: 0.3, at: 0.1 });
      break;
    case 'emoteSit':
      noiseLayer({ type: 'lowpass', f1: 420, f2: 140, dur: 0.24, gain: 0.4 });
      thump({ f1: 110, f2: 48, dur: 0.2, gain: 0.32 });
      break;
    case 'emotePoint':
      thump({ f1: 760, f2: 1240, dur: 0.09, gain: 0.22 });
      noiseLayer({ type: 'bandpass', f1: 2600, q: 3, dur: 0.03, gain: 0.14 });
      break;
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

