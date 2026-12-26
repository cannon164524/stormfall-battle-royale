/* =========================================================================
   THE CALDERA — THE LIVE VOLCANO
   After Fortnite: Infinite's live volcano. The rules are here; the constants
   and the match's own state are in 01-config.js (caldera), so the boot resets
   them before this module has loaded.

   - THE ERUPTION: once the first storm phase has closed, the vent surges,
     a column of embers and ash climbs over the summit, the screen rumbles
     and a card announces it with a sound. Lava bombs are thrown out of the
     crater in a wide arc: each one marks its landing spot with a glowing
     ring for a second before it hits and bursts — fire damage in the ring,
     a shove at the middle, and burning ground that lingers for a few
     seconds. The cycle gets shorter as the storm closes, the OG island has
     no vent and never erupts, and the lava pool still burns (updateLava).
   - THE LAVA FLOWS: every eruption spills glowing lava from the vent down
     the cone's gullies. A flow crawls downhill, burns whoever stands in it
     and holds their legs while they wade. After a while it crusts over
     into dark basalt that is walkable and can be built on, so the face of
     the mountain is different after every eruption.
   - THE ASH STORM: between eruptions the wind carries a grey-orange ash
     over the island: it cuts sight to ASH_SIGHT metres, dims the sun and
     muffles far sound, announced on a card with the way the wind is
     taking it. It lifts when the next eruption starts, and the maps show
     the front sweeping across the island.
   - THE STEAM GEYSERS: vents open in the ash flats and along the shore,
     each on its own clock. A vent glows and puffs a beat before it blows,
     then fires a column of steam thirty metres up for a second. Standing
     on one when it blows throws you high with no fall damage, and throws a
     bot or a grenade that happens to be over it too. The maps mark them
     and the warm-up glow is the tell.
   - THE EMBERWING: during eruptions an ash-winged beast circles the
     summit above the crater, dives at anyone on the rim and drops burning
     feathers that leave fire patches. It has a boss health bar of its own
     (#emberBar), ignores the storm, and when it is shot down it crashes
     into the caldera and leaves a mythic and a heap of ember ore. A card
     announces it the first time an eruption wakes it.
   - THE CLOCK: the storm panel gains an eruption clock under the storm's
     (#eruptClock): the seconds until the next blast, and a wave of flame
     while the bombs are in the air. The same number is drawn on the
     minimap and the full map (drawEruptCountOn) in the eruption's own
     colour, so the clock on the maps is the number the HUD shows.
   ========================================================================= */

const CALDERA_FOG_COLOR = new THREE.Color(0x5a4c40);
const CALDERA_ASH_TOP = new THREE.Color(0x5a4c40);
const CALDERA_ASH_HOR = new THREE.Color(0x8a7862);
const CALDERA_ASH_LOW = new THREE.Color(0x4a3e34);
const CALDERA_WIND_NAMES = ['NORTH', 'NORTH-EAST', 'EAST', 'SOUTH-EAST', 'SOUTH', 'SOUTH-WEST', 'WEST', 'NORTH-WEST'];

/* The volcano is the caldera's own. The day-one island has no vent, and the
   Mini BR is another game's island: neither has any of it. */
function calderaIsland() { return mapTheme() === 'volcanic'; }

/* The cycle starts once the first storm phase has closed: the storm must be
   running on the caldera and the first circle must have finished closing. */
function calderaLive() {
  return calderaIsland() && storm.active && storm.state !== 'done' &&
    storm.phase >= CALDERA_AFTER_PHASE;
}

/* The gap between two eruptions gets shorter as the storm closes: the first
   blast comes after CALDERA_GAP_MAX, the last one after CALDERA_GAP_MIN. */
function calderaGap() {
  const span = Math.max(1, STORM_PHASES.length - 1 - CALDERA_AFTER_PHASE);
  const t = clamp((storm.phase - CALDERA_AFTER_PHASE) / span, 0, 1);
  return lerp(CALDERA_GAP_MAX, CALDERA_GAP_MIN, t);
}

/* One stream per match, drawn from the match seed: the two screens of a
   party then throw their flows, bombs and vents in the same order and place. */
function calderaRng() {
  if (!caldera.rng) caldera.rng = mulberry32(((state.matchSeed || 1) ^ 0x9e3779b9) >>> 0);
  return caldera.rng();
}

function calderaWindName(ang) {
  const dx = Math.cos(ang), dz = Math.sin(ang);
  const hdg = ((Math.atan2(dx, dz) * 180 / Math.PI) % 360 + 360) % 360;
  return CALDERA_WIND_NAMES[Math.round(hdg / 45) % 8];
}

/* ---- the meshes, built the first time they are needed (never at boot) ---- */
function calderaVis() {
  if (caldera.vis) return caldera.vis;
  const v = { ventGlow: null, emberGroup: null, embers: [], wingGroup: null, wingWings: [] };

  // the vent's glow on the pool: it lights with the surge and stays for the blast
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(LAVA_R * 1.02, 40),
    new THREE.MeshBasicMaterial({ color: 0xffa24a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = LAVA_Y + 0.12;
  glow.visible = false;
  scene.add(glow);
  v.ventGlow = glow;

  // the column of embers and ash climbing over the summit
  const eg = new THREE.Group();
  eg.visible = false;
  scene.add(eg);
  const n = PAGE_BUILD ? 16 : 30;
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 5, 4),
      new THREE.MeshBasicMaterial({ color: i % 4 === 0 ? 0x9a8672 : 0xff8a3d, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    eg.add(m);
    v.embers.push({
      mesh: m, a: Math.random() * TAU, r: 3 + Math.random() * 26,
      y: 68 + Math.random() * 44, v: 9 + Math.random() * 17, size: 0.8 + Math.random() * 0.9,
    });
  }
  v.emberGroup = eg;

  // the Emberwing: an ash body, a burning heart and two wings that beat
  const wg = new THREE.Group();
  wg.visible = false;
  scene.add(wg);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 7), mat(0x2a2226, true));
  body.scale.set(1, 0.8, 2.1);
  wg.add(body);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.5, 6), mat(0x3a2e30, true));
  head.rotation.x = -Math.PI / 2;
  head.position.set(0, 0.12, -2.2);
  wg.add(head);
  const heart = new THREE.Mesh(new THREE.SphereGeometry(0.42, 7, 5), new THREE.MeshBasicMaterial({ color: 0xff7a2a }));
  heart.position.set(0, -0.1, -1.1);
  wg.add(heart);
  for (let s = -1; s <= 1; s += 2) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.16, 2.6), mat(0x3a2c2e, true));
    wing.position.set(s * 3.4, 0.5, 0.2);
    wg.add(wing);
    v.wingWings.push({ mesh: wing, side: s });
  }
  v.wingGroup = wg;
  if (typeof webArtDressDragon === 'function') webArtDressDragon(v);
  caldera.vis = v;
  return v;
}

function calderaRemoveMesh(m) {
  if (!m) return;
  if (m.parent) m.parent.remove(m);
  try { disposeTree(m); } catch (e) { /* ignore */ }
}

/* ---- the reset: every match starts with a quiet, cold mountain ---- */
function calderaReset() {
  if (caldera.ash.on || caldera.ash.applied) calderaLiftAsh();
  for (let i = 0; i < caldera.flows.length; i++) calderaRemoveMesh(caldera.flows[i].mesh);
  for (let i = 0; i < caldera.bombs.length; i++) {
    calderaRemoveMesh(caldera.bombs[i].mesh);
    calderaRemoveMesh(caldera.bombs[i].ring);
  }
  for (let i = 0; i < caldera.burns.length; i++) calderaRemoveMesh(caldera.burns[i].mesh);
  calderaClearGeysers();
  caldera.flows.length = 0;
  caldera.bombs.length = 0;
  caldera.burns.length = 0;
  caldera.active = false;
  caldera.era = 'idle';
  caldera.timer = 0;
  caldera.erups = 0;
  caldera.tick = 0;
  caldera.clockTxt = '';
  caldera.rng = null;
  caldera.seenWing = false;
  caldera.muffle = false;
  const w = caldera.wing;
  w.alive = false;
  w.awake = false;
  w.hp = 0;
  w.maxHp = WING_HP;
  w.dive = null;
  w.crash = null;
  w.nextDive = 0;
  w.ang = 0;
  w.rad = 58;
  w.y = 88;
  if (caldera.vis) {
    caldera.vis.wingGroup.visible = false;
    caldera.vis.ventGlow.visible = false;
    caldera.vis.emberGroup.visible = false;
  }
  for (let i = 0; i < bots.length; i++) {
    bots[i].calY = null;
    bots[i].calVy = 0;
  }
  const box = document.getElementById('eruptClock');
  if (box) { box.classList.add('hide'); box.classList.remove('blast'); box.classList.remove('surge'); }
  const bar = document.getElementById('emberBar');
  if (bar) bar.classList.add('hide');
}

function calderaBeginCycle() {
  caldera.active = true;
  caldera.era = 'gap';
  caldera.timer = calderaGap();
  caldera.erups = 0;
  caldera.tick = 0;
  caldera.clockTxt = '';
  calderaSetupGeysers();
}

function calderaStopCycle() {
  calderaLiftAsh();
  for (let i = 0; i < caldera.flows.length; i++) calderaRemoveMesh(caldera.flows[i].mesh);
  caldera.flows.length = 0;
  for (let i = 0; i < caldera.bombs.length; i++) {
    calderaRemoveMesh(caldera.bombs[i].mesh);
    calderaRemoveMesh(caldera.bombs[i].ring);
  }
  caldera.bombs.length = 0;
  for (let i = 0; i < caldera.burns.length; i++) calderaRemoveMesh(caldera.burns[i].mesh);
  caldera.burns.length = 0;
  caldera.active = false;
  caldera.era = 'idle';
  caldera.timer = 0;
  caldera.clockTxt = '';
  caldera.wing.alive = false;
  caldera.wing.awake = false;
  caldera.wing.dive = null;
  caldera.wing.crash = null;
  if (caldera.vis) {
    caldera.vis.wingGroup.visible = false;
    caldera.vis.ventGlow.visible = false;
    caldera.vis.emberGroup.visible = false;
  }
}

/* ---- the eruption's own clock: the gap, the surge, the blast ---- */
function calderaRunCycle(dt) {
  if (caldera.era === 'gap') {
    caldera.timer -= dt;
    // the ash storm comes between eruptions: a few seconds after the last blast
    if (caldera.erups > 0 && caldera.ash.phase === 'idle' && caldera.timer < calderaGap() - 2.6) {
      calderaBeginAsh();
    }
    if (caldera.timer <= 0) beginCalderaEruption();
  } else if (caldera.era === 'surge') {
    caldera.timer -= dt;
    if (caldera.timer <= 0) {
      caldera.era = 'blast';
      caldera.timer = CALDERA_BLAST;
      caldera.nextBomb = 0.2;    // the first bomb comes at once
    }
  } else if (caldera.era === 'blast') {
    caldera.timer -= dt;
    caldera.nextBomb -= dt;
    if (caldera.nextBomb <= 0) {
      caldera.nextBomb = lerp(CALDERA_BOMB_MIN, CALDERA_BOMB_MAX, calderaRng());
      calderaThrowBomb();
    }
    if (caldera.timer <= 0) {
      caldera.era = 'gap';
      caldera.timer = calderaGap();
    }
  }
  calderaRunAsh(dt);
  calderaUpdateVent(dt);
}

function beginCalderaEruption() {
  caldera.era = 'surge';
  caldera.timer = CALDERA_SURGE;
  caldera.erups++;
  // the ash lifts with the blast, and the last eruption's basalt is covered
  calderaLiftAsh();
  for (let i = 0; i < caldera.flows.length; i++) calderaRemoveMesh(caldera.flows[i].mesh);
  caldera.flows.length = 0;
  // the vent surges: the screen rumbles, the card and the sound
  shake(0.42);
  sfx('erupt');
  showEventBanner('THE CALDERA ERUPTS', 'LAVA IS THROWN FROM THE VENT · GET OFF THE CONE', GUN_ICONS.token);
  calderaStartFlows();
  // the animals of the ash flats scatter at the blast (53-wildlife.js)
  if (typeof wildlifeScatterAt === 'function') {
    for (let i = 0; i < ASH_FLATS.length; i++) wildlifeScatterAt(ASH_FLATS[i].x, ASH_FLATS[i].z, ASH_FLATS[i].r * 1.4);
  }
  // the Emberwing wakes over the summit: the card says so the first time
  if (!caldera.seenWing) {
    caldera.seenWing = true;
    if (!caldera.wing.alive) {
      showEventBanner('THE EMBERWING WAKES', 'IT CIRCLES THE SUMMIT · SHOOT IT DOWN', GUN_ICONS.sniper);
    }
  }
  calderaWakeWing();
}

function calderaUpdateVent(dt) {
  const v = calderaVis();
  const surge = caldera.era === 'surge';
  const blast = caldera.era === 'blast';
  v.ventGlow.visible = surge || blast;
  if (v.ventGlow.visible) {
    const k = surge ? clamp(1 - caldera.timer / CALDERA_SURGE, 0.1, 1) : clamp(caldera.timer / CALDERA_BLAST, 0.4, 1);
    v.ventGlow.material.opacity = 0.16 + k * 0.34 + Math.sin(state.time * 8) * 0.05;
    const sc = 0.96 + k * 0.06 + Math.sin(state.time * 5) * 0.015;
    v.ventGlow.scale.set(sc, sc, 1);
  }
  v.emberGroup.visible = surge || blast;
  if (!v.emberGroup.visible) return;
  for (let i = 0; i < v.embers.length; i++) {
    const e = v.embers[i];
    e.y += e.v * dt;
    e.r += dt * (2.4 + e.v * 0.22);
    if (e.y > 120) { e.y = 68; e.r = 3 + Math.random() * 26; e.a = Math.random() * TAU; }
    e.mesh.position.set(Math.cos(e.a) * e.r, e.y, Math.sin(e.a) * e.r);
    e.mesh.scale.setScalar(e.size * (0.7 + (e.y - 68) / 70));
    e.mesh.material.opacity = clamp(1 - (e.y - 68) / 48, 0, 1) * 0.82;
  }
}

/* ---- THE LAVA FLOWS DOWN THE CONE'S GULLIES ---- */
/* A flow keeps to one basalt spine but meanders: the angle wanders a few
   degrees either side of the gully as the lava runs down it. */
function calderaFlowAngle(f, r) {
  const s = r - f.r0;
  return f.ang + Math.sin(s * 0.045 + f.seed) * 0.07 + Math.sin(s * 0.019 + f.seed * 2.7) * 0.035;
}

/* The two edges of the flow at radius r, on the ground. */
function calderaFlowEdges(f, r) {
  const a = calderaFlowAngle(f, r);
  const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
  const da = calderaFlowAngle(f, r + 0.5) - calderaFlowAngle(f, r - 0.5);
  let tx = Math.cos(a) - Math.sin(a) * r * da;
  let tz = Math.sin(a) + Math.cos(a) * r * da;
  const tl = Math.hypot(tx, tz) || 1;
  tx /= tl; tz /= tl;
  const px = -tz, pz = tx;             // across the flow
  const hw = CALDERA_FLOW_R;
  const lx = cx + px * hw, lz = cz + pz * hw;
  const rx = cx - px * hw, rz = cz - pz * hw;
  return [
    lx, Math.max(terrainHeight(lx, lz), TERRAIN_FLOOR) + 0.22, lz,
    rx, Math.max(terrainHeight(rx, rz), TERRAIN_FLOOR) + 0.22, rz,
  ];
}

function calderaStartFlows() {
  // every eruption picks its own gullies and its own reach: 3 to 5 of the
  // five basalt spines, so the mountain's face is never the same twice
  const picks = [0, 1, 2, 3, 4];
  const n = 3 + Math.min(2, Math.floor(calderaRng() * 3));
  for (let i = 0; i < n && picks.length; i++) {
    const idx = picks.splice(Math.floor(calderaRng() * picks.length), 1)[0];
    calderaAddFlow(0.4 + idx * (TAU / 5), calderaRng() * 6.283, LAVA_R + 1.0, 104 + calderaRng() * 76);
  }
}

function calderaAddFlow(ang, seed, r0, rEnd) {
  const SEG = 22;
  const f = { ang, seed, r0, rEnd, head: r0, phase: 'run', t: 0, seg: SEG, mesh: null };
  const pos = new Float32Array(SEG * 6 * 3);
  for (let i = 0; i < SEG; i++) {
    const ra = r0 + ((rEnd - r0) * i) / SEG;
    const rb = r0 + ((rEnd - r0) * (i + 1)) / SEG;
    const A = calderaFlowEdges(f, ra);
    const B = calderaFlowEdges(f, rb);
    const o = i * 18;
    pos[o] = A[0]; pos[o + 1] = A[1]; pos[o + 2] = A[2];
    pos[o + 3] = A[3]; pos[o + 4] = A[4]; pos[o + 5] = A[5];
    pos[o + 6] = B[0]; pos[o + 7] = B[1]; pos[o + 8] = B[2];
    pos[o + 9] = A[3]; pos[o + 10] = A[4]; pos[o + 11] = A[5];
    pos[o + 12] = B[3]; pos[o + 13] = B[4]; pos[o + 14] = B[5];
    pos[o + 15] = B[0]; pos[o + 16] = B[1]; pos[o + 17] = B[2];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setDrawRange(0, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.94, depthWrite: false, side: THREE.DoubleSide }));
  m.frustumCulled = false;
  m.visible = false;
  fxGroup.add(m);
  f.mesh = m;
  caldera.flows.push(f);
}

/* How far a point on the ground is from the flow's centre line: the sideways
   distance in metres, or -1 when it is not beside the flow at all. */
function calderaFlowLat(f, x, z) {
  const r = Math.hypot(x, z);
  if (r < f.r0 - 1 || r > f.head + 1) return -1;
  const ang = Math.atan2(z, x);
  let d = ang - calderaFlowAngle(f, r);
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return Math.abs(d) * r;
}

function calderaRunFlows(dt) {
  for (let i = 0; i < caldera.flows.length; i++) {
    const f = caldera.flows[i];
    if (f.phase === 'run') {
      // the head crawls downhill, and the ribbon is laid out behind it
      f.head = Math.min(f.rEnd, f.head + CALDERA_FLOW_SPEED * dt);
      const k = (f.head - f.r0) / Math.max(1, f.rEnd - f.r0);
      const segs = clamp(Math.ceil(k * f.seg), 1, f.seg);
      f.mesh.geometry.setDrawRange(0, segs * 6);
      f.mesh.visible = true;
      f.mesh.material.color.setHex(0xff7a2a);
      f.mesh.material.opacity = 0.92 + Math.sin(state.time * 7 + f.seed) * 0.04;
      // wading in flowing lava: the crust holds your legs, so you go slow
      if (player.alive && !player.inBus && !player.dropping && player.onGround) {
        const lat = calderaFlowLat(f, player.pos.x, player.pos.z);
        if (lat >= 0 && lat <= CALDERA_FLOW_R) {
          player.slowUntil = state.time + 0.3;
          player.slowMul = CALDERA_FLOW_SLOW;
        }
      }
      if (f.head >= f.rEnd - 0.01) { f.phase = 'cool'; f.t = 0; }
    } else if (f.phase === 'cool') {
      // the lava cools where it stands: the crust climbs from orange to dark
      // basalt, and a crusted flow is walkable and can be built on
      f.t += dt;
      const k = clamp(f.t / CALDERA_FLOW_COOL, 0, 1);
      const c = f.mesh.material.color;
      c.setRGB(lerp(1.0, 0.18, k), lerp(0.48, 0.16, k), lerp(0.17, 0.15, k));
      f.mesh.material.opacity = 0.94;
      if (k >= 1) f.phase = 'crust';
    }
  }
}

/* ---- LAVA BOMBS ---- */
function calderaThrowBomb() {
  // where it lands: most often a spot on the cone, sometimes right where you
  // stand — the ring marks your feet a second before it comes down on them
  let tx = 0, tz = 0, ok = false;
  for (let t = 0; t < 14 && !ok; t++) {
    if (player.alive && !player.inBus && !player.dropping && calderaRng() < 0.34) {
      const a = calderaRng() * TAU, r = 2 + calderaRng() * 9;
      tx = player.pos.x + Math.cos(a) * r;
      tz = player.pos.z + Math.sin(a) * r;
    } else {
      const a = calderaRng() * TAU;
      const r = 12 + Math.sqrt(calderaRng()) * 104;
      tx = Math.cos(a) * r;
      tz = Math.sin(a) * r;
    }
    if (terrainHeight(tx, tz) > 1.2 && Math.hypot(tx, tz) < 150) ok = true;
  }
  if (!ok) return;
  const ty = Math.max(terrainHeight(tx, tz), TERRAIN_FLOOR);
  const R = CALDERA_BOMB_R;
  const b = {
    from: new THREE.Vector3(0, 69.4, 0), to: new THREE.Vector3(tx, ty, tz),
    t: 0, T: CALDERA_BOMB_FLIGHT, arc: 22 + calderaRng() * 26, r: R,
    mesh: null, ring: null,
  };
  // the bomb: a glowing stone thrown from the crater in a wide arc
  b.mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.72, 7, 5),
    new THREE.MeshBasicMaterial({ color: 0xffb347, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.98, depthWrite: false })
  );
  b.mesh.position.copy(b.from);
  fxGroup.add(b.mesh);
  // the ring on the ground it will land on: it glows for the whole flight
  b.ring = new THREE.Mesh(
    new THREE.RingGeometry(R * 0.86, R, 44),
    new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })
  );
  b.ring.rotation.x = -Math.PI / 2;
  b.ring.position.set(tx, ty + 0.18, tz);
  fxGroup.add(b.ring);
  caldera.bombs.push(b);
  sfx('throw');
}

function calderaRunBombs(dt) {
  for (let i = caldera.bombs.length - 1; i >= 0; i--) {
    const b = caldera.bombs[i];
    b.t += dt;
    const u = Math.min(1, b.t / b.T);
    b.mesh.position.set(
      lerp(b.from.x, b.to.x, u),
      lerp(b.from.y, b.to.y, u) + b.arc * 4 * u * (1 - u),
      lerp(b.from.z, b.to.z, u));
    b.mesh.scale.setScalar(0.9 + Math.sin(state.time * 22) * 0.16);
    const pulse = 0.92 + Math.sin(state.time * 12) * 0.1;
    b.ring.scale.set(pulse, pulse, 1);
    b.ring.material.opacity = 0.35 + (1 - u) * 0.35 + Math.sin(state.time * 12) * 0.08;
    if (u >= 1) {
      calderaRemoveMesh(b.mesh);
      calderaRemoveMesh(b.ring);
      caldera.bombs.splice(i, 1);
      calderaBombBurst(b.to.x, b.to.y, b.to.z, b.r);
    }
  }
}

function calderaBombBurst(x, y, z, R) {
  // the ring bursts: fire damage across it with a falloff, a shove at the
  // middle, and the ground keeps burning where it hit
  const noBurn = fireImmune();
  const at = new THREE.Vector3(x, y + 0.4, z);
  impactFX(at);
  shockwaveFX(new THREE.Vector3(x, y + 0.2, z), R * 0.45);
  sfx('bomb');
  // a burst scatters whatever wildlife is standing in it (53-wildlife.js)
  if (typeof wildlifeScatterAt === 'function') wildlifeScatterAt(x, z, R * 2);

  if (player.alive && !player.inBus && !player.dropping && Math.abs(player.pos.y - y) < 6) {
    const d = Math.hypot(player.pos.x - x, player.pos.z - z);
    if (d < R) {
      const fall = clamp(1 - d / R, 0, 1);
      if (!noBurn && player.alive) {
        hurtPlayer(CALDERA_BOMB_DMG * (0.35 + 0.65 * fall), 'Lava Bomb', false, at.clone());
      }
      // the shove: it is at the middle of the ring, and lifts you off your feet
      if (d < R * 0.45 && !player.grappleTo && player.alive) {
        const nx = (player.pos.x - x) / Math.max(0.6, d);
        const nz = (player.pos.z - z) / Math.max(0.6, d);
        const shove = 17 * (1 - d / (R * 0.45));
        player.vel.x += nx * shove;
        player.vel.z += nz * shove;
        player.vel.y = Math.max(player.vel.y, 7 + shove * 0.4);
        player.onGround = false;
      }
    }
  }
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || b.out || b.dropping || b.gulag) continue;
    const d = Math.hypot(b.pos.x - x, b.pos.z - z);
    if (d > R || Math.abs(b.pos.y - y) > 6) continue;
    const fall = clamp(1 - d / R, 0, 1);
    damageBot(b, CALDERA_BOMB_DMG * (0.4 + 0.6 * fall), 'Lava Bomb', false, b.pos.clone());
    if (b.alive && d < R * 0.45) {
      if (!b.knock) b.knock = new THREE.Vector3();
      const nx = (b.pos.x - x) / Math.max(0.6, d);
      const nz = (b.pos.z - z) / Math.max(0.6, d);
      const shove = 22 * (1 - d / (R * 0.45));
      b.knock.x += nx * shove;
      b.knock.z += nz * shove;
      b.hop = Math.max(b.hop || 0, 2.6 + shove * 0.12);
    }
  }
  calderaAddBurn(x, z, R * 0.8, CALDERA_BURN_TIME);
}

/* ---- BURNING GROUND: the bombs' bursts and the Emberwing's feathers ---- */
function calderaAddBurn(x, z, r, time) {
  const y = Math.max(terrainHeight(x, z), TERRAIN_FLOOR) + 0.16;
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(r, 22),
    new THREE.MeshBasicMaterial({ color: 0xff6a22, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  fxGroup.add(m);
  caldera.burns.push({ x, z, y, r, until: state.time + time, mesh: m });
  // burning ground never piles up without end
  while (caldera.burns.length > 40) {
    const old = caldera.burns.shift();
    calderaRemoveMesh(old.mesh);
  }
}

function calderaRunBurns() {
  for (let i = caldera.burns.length - 1; i >= 0; i--) {
    const b = caldera.burns[i];
    if (state.time >= b.until) {
      calderaRemoveMesh(b.mesh);
      caldera.burns.splice(i, 1);
      continue;
    }
    const left = clamp((b.until - state.time) / 1.4, 0, 1);
    b.mesh.material.opacity = (0.2 + Math.abs(Math.sin(state.time * 5 + b.x)) * 0.16) * left;
    const s = 0.96 + Math.sin(state.time * 4 + b.z) * 0.04;
    b.mesh.scale.set(s, s, 1);
  }
}

/* Is this body beyond the caldera's fire? The Vent Medallion ("the lava does
   not burn you") and the season's Thermal Flask both answer yes, so the bombs,
   the flows, the burning ground, the pool and the Emberwing's feathers all read
   one function (60-rift-gear.js drinks the flask). */
function fireImmune() {
  if (typeof hasBoon === 'function' && hasBoon('med_vent')) return true;
  return state.time < (player.thermalUntil || 0);
}

/* The lava's burn runs on one half-second clock: every flowing gully and
   every burning patch bills whoever is standing in it. The Vent Medallion
   ("the lava does not burn you") is the one thing that turns it off. */
function calderaLavaTick(dt) {
  caldera.tick += dt;
  if (caldera.tick < 0.5) return;
  caldera.tick -= 0.5;
  const noBurn = fireImmune();
  for (let i = 0; i < caldera.flows.length; i++) {
    const f = caldera.flows[i];
    if (f.phase === 'crust') continue;
    if (!noBurn && player.alive && !player.inBus && !player.dropping && !player.knocked) {
      const lat = calderaFlowLat(f, player.pos.x, player.pos.z);
      if (lat >= 0 && lat <= CALDERA_FLOW_R) {
        hurtPlayer(CALDERA_FLOW_TICK, 'The Lava Flow', false, player.pos.clone());
      }
    }
    for (let j = 0; j < bots.length; j++) {
      const b = bots[j];
      if (!b.alive || b.out || b.dropping || b.gulag) continue;
      const lat = calderaFlowLat(f, b.pos.x, b.pos.z);
      if (lat >= 0 && lat <= CALDERA_FLOW_R) damageBot(b, CALDERA_FLOW_TICK, 'The Lava Flow', false, b.pos.clone());
    }
  }
  for (let i = 0; i < caldera.burns.length; i++) {
    const bu = caldera.burns[i];
    if (state.time >= bu.until) continue;
    if (!noBurn && player.alive && !player.inBus && !player.dropping && !player.knocked) {
      const d = Math.hypot(player.pos.x - bu.x, player.pos.z - bu.z);
      if (d < bu.r && Math.abs(player.pos.y - bu.y) < 3) {
        hurtPlayer(CALDERA_BURN_TICK, 'Burning Ground', false, new THREE.Vector3(bu.x, bu.y, bu.z));
      }
    }
    for (let j = 0; j < bots.length; j++) {
      const b = bots[j];
      if (!b.alive || b.out || b.dropping || b.gulag) continue;
      const d = Math.hypot(b.pos.x - bu.x, b.pos.z - bu.z);
      if (d < bu.r && Math.abs(b.pos.y - bu.y) < 3) damageBot(b, CALDERA_BURN_TICK, 'Burning Ground', false, b.pos.clone());
    }
  }
}

/* ---- THE ASH STORM: the wind carries it between eruptions ---- */
function calderaBeginAsh() {
  const ash = caldera.ash;
  if (ash.on) return;
  ash.on = true;
  ash.phase = 'sweep';
  ash.t = 0;
  ash.ang = calderaRng() * TAU;
  ash.dirX = Math.cos(ash.ang);
  ash.dirZ = Math.sin(ash.ang);
  ash.front = -ISLAND_R - 80;
  ash.frontTo = ISLAND_R + 80;
  ash.sunI = sun.intensity;
  ash.hemiI = hemi.intensity;
  ash.sky = skyMat ? [skyMat.uniforms.uTop.value.clone(), skyMat.uniforms.uHor.value.clone(), skyMat.uniforms.uLow.value.clone()] : null;
  ash.fog = scene.fog.color.clone();
  ash.applied = false;
  ash.fogApplied = false;
  showEventBanner('ASH STORM', 'THE WIND TAKES IT TO THE ' + calderaWindName(ash.ang), GUN_ICONS.shockwave);
  sfx('ashwind');
}

/* The ash lifts the moment the next eruption starts: the sun, the sky, the
   fog and the sound all come back at once. */
function calderaLiftAsh() {
  const ash = caldera.ash;
  if (!ash.on) return;
  ash.on = false;
  ash.phase = 'idle';
  ash.t = 0;
  ash.front = 0;
  caldera.muffle = false;
  if (ash.sunI > 0) sun.intensity = ash.sunI;
  if (ash.hemiI > 0) hemi.intensity = ash.hemiI;
  if (skyMat && ash.sky) {
    skyMat.uniforms.uTop.value.copy(ash.sky[0]);
    skyMat.uniforms.uHor.value.copy(ash.sky[1]);
    skyMat.uniforms.uLow.value.copy(ash.sky[2]);
  }
  if (ash.fog) scene.fog.color.copy(ash.fog);
  ash.sky = null;
  ash.fog = null;
  ash.applied = false;
  ash.fogApplied = false;
}

/* Is this point under the ash yet? The front sweeps along the wind. */
function calderaAshAt(x, z) {
  const ash = caldera.ash;
  if (!ash.on) return false;
  return x * ash.dirX + z * ash.dirZ < ash.front;
}

function calderaRunAsh(dt) {
  const ash = caldera.ash;
  if (!ash.on) return;
  if (ash.phase === 'sweep') {
    ash.t += dt;
    const k = clamp(ash.t / ASH_FRONT_TIME, 0, 1);
    ash.front = lerp(-ISLAND_R - 80, ash.frontTo, k);
    if (k >= 1) ash.phase = 'cover';
  }
  const inside = calderaAshAt(player.pos.x, player.pos.z);
  caldera.muffle = inside;
  if (inside) {
    // sight stops at ASH_SIGHT metres, the sun dims, the sky goes grey-orange
    scene.fog.near = 1.2;
    scene.fog.far = ASH_SIGHT;
    if (!ash.fogApplied) { ash.fogApplied = true; scene.fog.color.copy(CALDERA_FOG_COLOR); }
    if (ash.sunI > 0) sun.intensity = ash.sunI * 0.35;
    if (ash.hemiI > 0) hemi.intensity = ash.hemiI * 0.6;
    if (skyMat && ash.sky) {
      skyMat.uniforms.uTop.value.copy(ash.sky[0]).lerp(CALDERA_ASH_TOP, 0.65);
      skyMat.uniforms.uHor.value.copy(ash.sky[1]).lerp(CALDERA_ASH_HOR, 0.65);
      skyMat.uniforms.uLow.value.copy(ash.sky[2]).lerp(CALDERA_ASH_LOW, 0.65);
    }
    ash.applied = true;
  } else if (ash.applied) {
    // out of the front: the sun, the sky and the fog come back
    ash.applied = false;
    if (ash.sunI > 0) sun.intensity = ash.sunI;
    if (ash.hemiI > 0) hemi.intensity = ash.hemiI;
    if (skyMat && ash.sky) {
      skyMat.uniforms.uTop.value.copy(ash.sky[0]);
      skyMat.uniforms.uHor.value.copy(ash.sky[1]);
      skyMat.uniforms.uLow.value.copy(ash.sky[2]);
    }
    if (ash.fogApplied) { ash.fogApplied = false; if (ash.fog) scene.fog.color.copy(ash.fog); }
  }
}

/* What a far sound is worth in the ash: a gun at twenty metres is faint, and
   past the ash's own sight it is barely heard at all. */
function calderaSoundGain(pos) {
  if (!caldera.ash.on || !caldera.muffle) return 1;
  const d = Math.hypot(pos.x - player.pos.x, pos.z - player.pos.z);
  if (d < 9) return 1;
  return Math.max(0.1, 1 - (d - 9) / (ASH_SIGHT * 1.1));
}

/* ---- STEAM GEYSERS ---- */
function calderaClearGeysers() {
  for (let i = 0; i < caldera.geysers.length; i++) {
    calderaRemoveMesh(caldera.geysers[i].glow);
    calderaRemoveMesh(caldera.geysers[i].col);
  }
  caldera.geysers.length = 0;
}

function calderaSetupGeysers() {
  calderaClearGeysers();
  // two in the ash flats: the flats are where the fighting settles
  const flats = ASH_FLATS.slice();
  for (let i = 0; i < 2 && flats.length; i++) {
    const f = flats.splice(Math.floor(calderaRng() * flats.length), 1)[0];
    const a = calderaRng() * TAU, r = calderaRng() * f.r * 0.55;
    calderaAddGeyser(f.x + Math.cos(a) * r, f.z + Math.sin(a) * r);
  }
  // three along the shore: on the sand above the tide
  let added = 0;
  for (let t = 0; t < 70 && added < 3; t++) {
    const a = calderaRng() * TAU;
    const r = 188 + calderaRng() * 78;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const y = terrainHeight(x, z);
    if (y < 6.4 || y > 16) continue;
    calderaAddGeyser(x, z);
    added++;
  }
}

function calderaAddGeyser(x, z) {
  const y = Math.max(terrainHeight(x, z), TERRAIN_FLOOR);
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 22),
    new THREE.MeshBasicMaterial({ color: 0xd6f6ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.set(x, y + 0.2, z);
  glow.visible = false;
  fxGroup.add(glow);
  const col = new THREE.Mesh(
    new THREE.CylinderGeometry(2.8, 1.9, GEYSER_HEIGHT, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
  );
  col.position.set(x, y + GEYSER_HEIGHT / 2, z);
  col.visible = false;
  fxGroup.add(col);
  caldera.geysers.push({
    x, z, y, glow, col,
    next: 2 + calderaRng() * 9,
    phase: 'idle', t: 0, puffed: false,
  });
}

function calderaRunGeysers(dt) {
  for (let i = 0; i < caldera.geysers.length; i++) {
    const g = caldera.geysers[i];
    if (g.phase === 'idle') {
      g.glow.visible = false;
      g.col.visible = false;
      g.next -= dt;
      if (g.next <= 0) { g.phase = 'warm'; g.t = 0; g.puffed = false; }
    } else if (g.phase === 'warm') {
      // the glow and a puff a beat before it blows: that is the tell
      g.t += dt;
      const k = clamp(g.t / GEYSER_WARM, 0, 1);
      g.glow.visible = true;
      g.glow.material.opacity = 0.2 + k * 0.55 + Math.sin(state.time * 26) * 0.1;
      const sc = 0.65 + k * 0.8;
      g.glow.scale.set(sc, sc, 1);
      g.col.visible = false;
      if (k > 0.5 && !g.puffed) {
        g.puffed = true;
        sfxPanned('geyserWarm', g.glow.position);
      }
      if (g.t >= GEYSER_WARM) { g.phase = 'blow'; g.t = 0; calderaGeyserBlow(g); }
    } else {
      // the column stands for a second: it shoots up at once, then fades
      g.t += dt;
      const k = clamp(g.t / GEYSER_BLOW, 0, 1);
      g.glow.visible = true;
      g.glow.material.opacity = Math.max(0, 0.85 * (1 - k));
      const rise = Math.min(1, k * 5 + 0.08);
      g.col.visible = true;
      g.col.scale.set(1, rise, 1);
      g.col.material.opacity = 0.55 * (1 - k * k);
      g.col.position.y = g.y + (GEYSER_HEIGHT * rise) / 2;
      if (g.t >= GEYSER_BLOW) {
        g.phase = 'idle';
        g.puffed = false;
        g.next = lerp(GEYSER_MIN, GEYSER_MAX, calderaRng());
      }
    }
  }
}

function calderaGeyserBlow(g) {
  sfxPanned('geyser', g.glow.position);
  // standing on the vent when it blows throws you high, with no fall damage
  if (player.alive && !player.inBus && !player.dropping && !player.grappleTo) {
    const d = Math.hypot(player.pos.x - g.x, player.pos.z - g.z);
    if (d <= GEYSER_R && Math.abs(player.pos.y - g.y) < 3) {
      player.vel.y = Math.max(player.vel.y, GEYSER_LAUNCH);
      player.onGround = false;
      player.noFallUntil = state.time + 8;
      camRig.landDip = Math.max(camRig.landDip, 0.3);
      shake(0.12);
    }
  }
  // a bot over it goes up too
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || b.out || b.dropping || b.gulag) continue;
    if (Math.hypot(b.pos.x - g.x, b.pos.z - g.z) > GEYSER_R + 0.6) continue;
    if (Math.abs(b.pos.y - g.y) > 3.5) continue;
    b.calY = Math.max(b.calY || 0, 0.02);
    b.calVy = GEYSER_LAUNCH;
    sfxPanned('geyser', b.pos);
  }
  // and a grenade that happens to be over it
  for (let i = 0; i < grenades.length; i++) {
    const gr = grenades[i];
    if (gr.pocket) continue;
    if (Math.hypot(gr.pos.x - g.x, gr.pos.z - g.z) > 5.5) continue;
    if (gr.pos.y - g.y > 14) continue;
    gr.vel.y = Math.max(gr.vel.y, 27);
    gr.vel.x += rand(-2.5, 2.5);
    gr.vel.z += rand(-2.5, 2.5);
    gr.pos.y += 0.3;
  }
}

/* A bot the steam threw: its own arc above the ground, since the bots walk
   on the height field and have no jump of their own to give them one. */
function calderaRunLaunches(dt) {
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.calY || b.calY <= 0) continue;
    b.calVy -= gravityNow() * dt;
    b.calY += b.calVy * dt;
    if (b.calY <= 0) { b.calY = null; b.calVy = 0; continue; }
    const g = groundHeightAt(b.pos.x, b.pos.z, b.pos.y, 0.05);
    b.pos.y = g + b.calY;
    if (b.rig) b.rig.group.position.y = b.pos.y + (b.hop || 0);
  }
}

/* ---- THE EMBERWING ---- */
function calderaWakeWing() {
  const w = caldera.wing;
  w.alive = true;
  w.awake = true;
  w.hp = WING_HP;
  w.maxHp = WING_HP;
  w.ang = calderaRng() * TAU;
  w.rad = 58;
  w.y = 88;
  w.x = Math.cos(w.ang) * w.rad;
  w.z = Math.sin(w.ang) * w.rad;
  w.dive = null;
  w.crash = null;
  w.nextDive = state.time + 3.4 + calderaRng() * 3.4;
  const v = calderaVis();
  v.wingGroup.visible = true;
  v.wingGroup.position.set(w.x, w.y, w.z);
  sfx('roar');
}

/* Who it dives at: you, or any fighter, standing on the rim of the summit. */
function calderaWingTarget() {
  if (player.alive && !player.inBus && !player.dropping && !player.out) {
    if (Math.hypot(player.pos.x, player.pos.z) < WING_RIM) {
      return new THREE.Vector3(player.pos.x, player.pos.y, player.pos.z);
    }
  }
  let best = null, bestD = WING_RIM;
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || b.out || b.dropping || b.gulag) continue;
    const d = Math.hypot(b.pos.x, b.pos.z);
    if (d < bestD) { bestD = d; best = new THREE.Vector3(b.pos.x, b.pos.y, b.pos.z); }
  }
  return best;
}

function calderaDropFeather(w) {
  const y = Math.max(terrainHeight(w.x, w.z), TERRAIN_FLOOR);
  tracerFX(new THREE.Vector3(w.x, w.y, w.z), new THREE.Vector3(w.x, y + 0.2, w.z), 0xffb04a);
  calderaAddBurn(w.x, w.z, 3.4, 6.5);
  sfxPanned('feather', new THREE.Vector3(w.x, y, w.z));
  if (player.alive && !player.inBus && !player.dropping &&
      Math.hypot(player.pos.x - w.x, player.pos.z - w.z) < 3.4 &&
      Math.abs(player.pos.y - y) < 3 && !fireImmune()) {
    hurtPlayer(22, 'The Emberwing', false, new THREE.Vector3(w.x, y, w.z));
  }
}

function calderaRunWing(dt) {
  const w = caldera.wing;
  const v = calderaVis();
  if (w.crash) {
    // shot down: it falls into the caldera, and leaves its hoard there
    const c = w.crash;
    c.t += dt;
    const k = clamp(c.t / 0.9, 0, 1);
    w.x = lerp(c.x0, c.x1, k);
    w.z = lerp(c.z0, c.z1, k);
    w.y = lerp(c.y0, c.y1, k) + k * k * 10;
    v.wingGroup.visible = true;
    v.wingGroup.position.set(w.x, w.y, w.z);
    v.wingGroup.rotation.x = k * 1.2;
    if (k >= 1) {
      w.crash = null;
      v.wingGroup.visible = false;
      v.wingGroup.rotation.x = 0;
      calderaWingCrash(w.x, w.z);
    }
    return;
  }
  if (!w.alive) { v.wingGroup.visible = false; return; }
  v.wingGroup.visible = true;
  const px = w.x, pz = w.z;
  if (w.dive) {
    // a swoop down at whoever is on the rim: its lowest point is the mark
    const d = w.dive;
    d.t += dt;
    const k = clamp(d.t / d.T, 0, 1);
    w.x = lerp(d.x0, d.x1, k);
    w.z = lerp(d.z0, d.z1, k);
    w.y = lerp(d.y0, d.y1, k) - Math.sin(k * Math.PI) * (d.y0 - d.mark);
    if (k > 0.34 && d.drops === 0) { d.drops = 1; calderaDropFeather(w); }
    if (k > 0.5 && d.drops === 1) { d.drops = 2; calderaDropFeather(w); }
    if (k > 0.66 && d.drops === 2) { d.drops = 3; calderaDropFeather(w); }
    if (k >= 1) {
      w.dive = null;
      w.nextDive = state.time + 3.4 + calderaRng() * 3.4;
    }
  } else {
    // circling the summit above the crater
    w.ang += dt * 0.62;
    w.x = Math.cos(w.ang) * w.rad;
    w.z = Math.sin(w.ang) * w.rad;
    w.y = 86 + Math.sin(state.time * 1.7) * 3.2;
    if (state.time >= w.nextDive) {
      const t = calderaWingTarget();
      if (t) {
        w.dive = {
          t: 0, T: 1.35, x0: w.x, y0: w.y, z0: w.z,
          x1: t.x, y1: t.y + 5, z1: t.z, mark: t.y + 2.2, drops: 0,
        };
        sfxPanned('roar', new THREE.Vector3(w.x, w.y, w.z));
      } else {
        w.nextDive = state.time + 1.6;
      }
    }
  }
  v.wingGroup.position.set(w.x, w.y, w.z);
  const mx = w.x - px, mz = w.z - pz;
  if (mx * mx + mz * mz > 0.00001) {
    v.wingGroup.rotation.y = Math.atan2(mx, mz);
  }
  v.wingGroup.rotation.z = clamp(mx * 0.08, -0.4, 0.4);
  // the wings beat
  for (let i = 0; i < v.wingWings.length; i++) {
    const ww = v.wingWings[i];
    ww.mesh.rotation.z = ww.side * (0.3 + Math.sin(state.time * 7) * 0.5);
  }
}

function damageEmberwing(dmg) {
  const w = caldera.wing;
  if (!w.alive || w.crash) return;
  w.hp = Math.max(0, w.hp - dmg);
  impactFX(new THREE.Vector3(w.x, w.y, w.z));
  if (w.hp <= 0) calderaShootDownWing();
}

function calderaShootDownWing() {
  const w = caldera.wing;
  w.alive = false;
  w.awake = false;
  // it comes down on the caldera's rim: that is where its hoard lands
  const a = calderaRng() * TAU;
  const rx = Math.cos(a) * 38, rz = Math.sin(a) * 38;
  w.crash = { t: 0, x0: w.x, y0: w.y, z0: w.z, x1: rx, y1: terrainHeight(rx, rz) + 2, z1: rz };
  w.dive = null;
  sfx('roar');
  toast('THE EMBERWING IS DOWN', 'sub');
}

function calderaWingCrash(x, z) {
  const y = Math.max(terrainHeight(x, z), TERRAIN_FLOOR);
  const at = new THREE.Vector3(x, y + 0.5, z);
  impactFX(at);
  shockwaveFX(new THREE.Vector3(x, y + 0.2, z), 5.4);
  shake(0.24);
  sfx('bomb');
  // a mythic and a heap of ember ore land where it fell
  spawnLoot(x + rand(-1.2, 1.2), y + 0.3, z + rand(-1.2, 1.2), makeWeapon(pick(mythicPoolForMode()), R_MYTHIC));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + rand(-0.4, 0.4);
    spawnLoot(x + Math.cos(a) * 1.9, y + 0.3, z + Math.sin(a) * 1.9, makeEmberOre(30));
  }
  showEventBanner('THE EMBERWING IS DOWN', 'A MYTHIC AND EMBER ORE LIE IN THE CALDERA', GUN_ICONS.sniper);
}

function makeEmberOre(count) {
  return { kind: 'ember', name: 'Ember Ore', count: count || 30 };
}

/* ---- THE HUD: the eruption clock under the storm's, and the Emberwing's bar ---- */
function calderaSyncHudClock() {
  const box = document.getElementById('eruptClock');
  if (!box) return;
  const on = caldera.active && calderaIsland() && calderaLive();
  box.classList.toggle('hide', !on);
  if (!on) {
    box.classList.remove('blast');
    box.classList.remove('surge');
    return;
  }
  const label = document.getElementById('eruptLabel');
  const time = document.getElementById('eruptTime');
  box.classList.toggle('blast', caldera.era === 'blast');
  box.classList.toggle('surge', caldera.era === 'surge');
  if (caldera.era === 'blast') {
    if (label && label.textContent !== 'ERUPTION') label.textContent = 'ERUPTION';
    return;
  }
  const txt = fmtTime(Math.max(0, caldera.timer));
  if (label && label.textContent !== 'ERUPTION IN') label.textContent = 'ERUPTION IN';
  if (time && time.textContent !== txt) time.textContent = txt;
}

function calderaSyncWingBar() {
  const el = document.getElementById('emberBar');
  if (!el) return;
  const w = caldera.wing;
  const on = w.alive && !w.crash && calderaIsland();
  el.classList.toggle('hide', !on);
  if (!on) return;
  const fill = document.getElementById('emberFill');
  if (fill) fill.style.width = clamp(w.hp / (w.maxHp || WING_HP), 0, 1) * 100 + '%';
}

/* ---- THE MAPS: the eruption's own number, the ash front, the vents ---- */
function drawEruptCountOn(ctx, x, y, k) {
  if (!caldera.active || !calderaIsland()) return;
  const txt = caldera.era === 'blast' ? 'FIRE FALL' : 'ERUPTION ' + fmtTime(Math.max(0, caldera.timer));
  ctx.save();
  ctx.font = '800 ' + (k > 1.2 ? 14 : 10) + 'px Archivo, Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = k > 1.2 ? 4 : 3;
  ctx.strokeStyle = 'rgba(3,9,12,.9)';
  ctx.strokeText(txt, x, y);
  ctx.fillStyle = '#ff9a4a';
  ctx.fillText(txt, x, y);
  ctx.restore();
}

function drawAshOnMap(ctx, toXY, pxPerM, k) {
  const ash = caldera.ash;
  if (!ash.on) return;
  const far = 900;
  const nx = ash.dirX, nz = ash.dirZ;
  const px = -nz, pz = nx;
  const P = (d, o) => toXY(nx * d + px * o, nz * d + pz * o);
  const fb = ash.front, bb = ash.front - 1700;
  const A = P(fb, far), B = P(fb, -far), C = P(bb, -far), D = P(bb, far);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(A[0], A[1]);
  ctx.lineTo(B[0], B[1]);
  ctx.lineTo(C[0], C[1]);
  ctx.lineTo(D[0], D[1]);
  ctx.closePath();
  ctx.fillStyle = 'rgba(150,128,104,0.34)';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(A[0], A[1]);
  ctx.lineTo(B[0], B[1]);
  ctx.strokeStyle = 'rgba(255,214,170,0.92)';
  ctx.lineWidth = 2.2 * k;
  ctx.stroke();
  ctx.restore();
}

function drawGeysersOnMap(ctx, toXY, pxPerM, k) {
  if (!caldera.geysers.length || !calderaIsland()) return;
  ctx.save();
  for (let i = 0; i < caldera.geysers.length; i++) {
    const g = caldera.geysers[i];
    const [x, y] = toXY(g.x, g.z);
    const warm = g.phase !== 'idle';
    const r = (warm ? 5.2 + (g.phase === 'blow' ? 3.4 : Math.sin(state.time * 16) * 1.6) : 3.2) * k;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.strokeStyle = warm ? '#ffffff' : 'rgba(214,246,255,.95)';
    ctx.lineWidth = (warm ? 2.4 : 1.8) * k;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 1.4 * k, 0, TAU);
    ctx.fillStyle = '#e6fbff';
    ctx.fill();
  }
  ctx.restore();
}

/* ---- PER FRAME ---- */
function updateCaldera(dt) {
  if (!calderaIsland()) {
    if (caldera.active) calderaStopCycle();
    else calderaRunLaunches(dt);
    calderaSyncHudClock();
    calderaSyncWingBar();
    return;
  }
  if (!calderaLive()) {
    if (caldera.active) calderaStopCycle();
    calderaRunLaunches(dt);
    calderaRunBombs(dt);
    calderaRunBurns();
    calderaRunGeysers(dt);
    calderaSyncHudClock();
    calderaSyncWingBar();
    return;
  }
  if (!state.netGuest) {
    if (!caldera.active) calderaBeginCycle();
    calderaRunCycle(dt);
    calderaRunFlows(dt);
    calderaRunBombs(dt);
    calderaRunBurns();
    calderaRunGeysers(dt);
    calderaLavaTick(dt);
    calderaRunWing(dt);
    calderaRunLaunches(dt);
  }
  calderaSyncHudClock();
  calderaSyncWingBar();
}
