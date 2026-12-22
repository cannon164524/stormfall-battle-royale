/* =========================================================================
   THE RIFT GATES
   Three pairs of gates open on the caldera island, drawn from the match seed
   so both screens of a party see the same ones in the same places. Step into
   one and you come out of its twin across the island — out of the back of
   its ring, facing away from the gate you came through — with a flash, a
   rush of sound and a cooldown before the same body steps again.

   A gate is a door of light, not a solid thing: a ring standing on the
   ground with a veil of colour inside it, a swirl turning in the veil, a hot
   inner ring and sparks lifting out of its foot. It is drawn in the world
   over the terrain and through the air, and on both maps in cyan, with a
   diamond at its middle in the colour of the other end.

   A gate the storm has closed over does not open: the storm's ring passes
   it, the light shrinks away and both maps show it faint. Its twin cannot
   take you while it is closed, and the pair is a trap until the storm's
   ring has moved on. On the day-one island there are no gates at all.

   Everything tunable is RIFT_GATE_* in 01-config.js; the state is
   riftGates there with the rest of the match's own.
   ========================================================================= */

const RIFT_GATE_COLS = [
  [0x37f6ff, 0xff2fd0],   // pair 0: cyan end, magenta end
  [0xa45cff, 0x37f6ff],   // pair 1: violet end, cyan end
  [0xff2fd0, 0xa45cff],   // pair 2: magenta end, violet end
];

function riftGateCss(col) {
  return '#' + ('000000' + (col & 0xffffff).toString(16)).slice(-6);
}

/* A soft circular glow, drawn once: the sparks and a rift's flash. */
let riftGlowTexture = null;
function riftGlowTex() {
  if (riftGlowTexture) return riftGlowTexture;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, 'rgba(255,255,255,1)');
  rg.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 64, 64);
  riftGlowTexture = new THREE.CanvasTexture(cv);
  return riftGlowTexture;
}

function riftGateRng() {
  if (!riftGates.rng) riftGates.rng = mulberry32(((state.matchSeed || 1) ^ 0x51f1a7fe) >>> 0);
  return riftGates.rng();
}

function riftGatesIsland() { return mapTheme() === 'volcanic'; }

function riftGatesRemove(obj) {
  if (!obj) return;
  if (obj.parent) obj.parent.remove(obj);
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material && o.material.dispose) o.material.dispose();
  });
}

/* A spot a gate may stand on: off the summit and inside the island's
   flanks, on land above the tide, and clear of the vent's lava pool. */
function riftGateSpotOk(x, z) {
  const r = Math.hypot(x, z);
  if (r < RIFT_GATE_RING_MIN || r > RIFT_GATE_RING_MAX) return false;
  if (r < (typeof LAVA_R === 'number' ? LAVA_R : 30) + 14) return false;
  return terrainHeight(x, z) > waterSurfaceAt(x, z) + 1.0;
}

function riftGatePlacePair(pair) {
  let ax = null, az = null;
  for (let t = 0; t < 160 && ax === null; t++) {
    const a = riftGateRng() * TAU;
    const r = RIFT_GATE_RING_MIN + riftGateRng() * (RIFT_GATE_RING_MAX - RIFT_GATE_RING_MIN);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (riftGateSpotOk(x, z)) { ax = x; az = z; }
  }
  if (ax === null) return false;
  let bx = null, bz = null;
  for (let t = 0; t < 260 && bx === null; t++) {
    const a = riftGateRng() * TAU;
    const r = RIFT_GATE_RING_MIN + riftGateRng() * (RIFT_GATE_RING_MAX - RIFT_GATE_RING_MIN);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!riftGateSpotOk(x, z)) continue;
    if (Math.hypot(x - ax, z - az) < RIFT_GATE_MIN_D) continue;
    bx = x; bz = z;
  }
  if (bx === null) return false;

  const cols = RIFT_GATE_COLS[pair % RIFT_GATE_COLS.length];
  const a = {
    id: pair * 2, pair, x: ax, z: az, y: Math.max(terrainHeight(ax, az), TERRAIN_FLOOR),
    yaw: Math.atan2(bx - ax, bz - az), col: cols[0], col2: cols[1],
    open: true, openK: 1, phase: pair * 2.1, twin: null,
    g: null, ring: null, inner: null, veil: null, swirl: null, sparks: [],
  };
  const b = {
    id: pair * 2 + 1, pair, x: bx, z: bz, y: Math.max(terrainHeight(bx, bz), TERRAIN_FLOOR),
    yaw: Math.atan2(ax - bx, az - bz), col: cols[1], col2: cols[0],
    open: true, openK: 1, phase: pair * 2.1 + 1.3, twin: null,
    g: null, ring: null, inner: null, veil: null, swirl: null, sparks: [],
  };
  a.twin = b;
  b.twin = a;
  riftGates.list.push(a, b);
  return true;
}

function riftGateBuild(gate) {
  const R = RIFT_GATE_R;
  const grp = new THREE.Group();
  grp.position.set(gate.x, gate.y, gate.z);
  grp.rotation.y = gate.yaw;
  const cy = R + 0.35;     // the ring's middle, the ring standing on the ground

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(R + 0.35, 0.22, 8, 44),
    new THREE.MeshBasicMaterial({
      color: gate.col, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, fog: false,
    })
  );
  ring.position.y = cy;
  grp.add(ring);

  const inner = new THREE.Mesh(
    new THREE.TorusGeometry(R - 0.25, 0.1, 6, 36),
    new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, fog: false,
    })
  );
  inner.position.y = cy;
  grp.add(inner);

  const veil = new THREE.Mesh(
    new THREE.CircleGeometry(R + 0.05, 30),
    new THREE.MeshBasicMaterial({
      color: gate.col2, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, fog: false,
    })
  );
  veil.position.y = cy;
  grp.add(veil);

  const swirl = new THREE.Mesh(
    new THREE.TorusGeometry(R * 0.55, 0.07, 6, 24, Math.PI * 1.25),
    new THREE.MeshBasicMaterial({
      color: gate.col, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, fog: false,
    })
  );
  swirl.position.y = cy;
  grp.add(swirl);

  // the sparks lifting out of the foot of the ring
  for (let i = 0; i < 8; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: riftGlowTex(), color: gate.col, transparent: true, opacity: 0.8,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    }));
    const a = (i / 8) * TAU + riftGateRng() * 0.6;
    const r = R * (0.4 + riftGateRng() * 0.8);
    s.position.set(Math.cos(a) * r, 0.05 + riftGateRng() * 1.4, Math.sin(a) * r);
    s.scale.setScalar(0.28 + riftGateRng() * 0.34);
    s.userData.v = 0.8 + riftGateRng() * 1.5;
    grp.add(s);
    gate.sparks.push(s);
  }

  grp.visible = false;
  scene.add(grp);
  gate.g = grp;
  gate.ring = ring;
  gate.inner = inner;
  gate.veil = veil;
  gate.swirl = swirl;
}

function riftGatesClear() {
  for (let i = 0; i < riftGates.list.length; i++) {
    const g = riftGates.list[i];
    if (g.g) riftGatesRemove(g.g);
  }
  riftGates.list.length = 0;
  riftGates.rng = null;
}

function riftGatesReset() {
  riftGatesClear();
  for (let i = 0; i < riftGates.bursts.length; i++) {
    riftGatesRemove(riftGates.bursts[i].g);
  }
  riftGates.bursts.length = 0;
}

/* Laid once a match, after the island and the bots are in place. */
function setupRiftGates() {
  riftGatesClear();
  if (!riftGatesIsland()) return;
  for (let i = 0; i < RIFT_GATE_PAIRS; i++) riftGatePlacePair(i);
  for (let i = 0; i < riftGates.list.length; i++) riftGateBuild(riftGates.list[i]);
}

function nearestRiftGate(pos, range) {
  let best = null, bd = range;
  for (let i = 0; i < riftGates.list.length; i++) {
    const g = riftGates.list[i];
    const d = Math.hypot(pos.x - g.x, pos.z - g.z);
    if (d < bd) { best = g; bd = d; }
  }
  return best;
}

/* Whether the gate is still open: the storm's ring has not passed it. */
function riftGateOpenNow(g) {
  if (!storm.active) return true;
  if (storm.state === 'done') return false;
  if (outsideStorm(g.x, g.z)) return false;
  return Math.hypot(g.x - storm.center.x, g.z - storm.center.z) < storm.radius - RIFT_GATE_STORM_PAD;
}

/* Where a step out of the twin puts the body: through its ring and clear of
   it on the far side, or at its middle when the far side is not land. */
function riftGateArrival(g) {
  const fx = Math.sin(g.yaw), fz = Math.cos(g.yaw);
  const d = RIFT_GATE_R + 1.2;
  const ax = g.x - fx * d, az = g.z - fz * d;
  if (riftGateSpotOk(ax, az)) return { x: ax, z: az };
  return { x: g.x, z: g.z };
}

/* A flash and a spray of sparks where the rift is torn open. */
function riftGateBurst(x, y, z, col) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({
    map: riftGlowTex(), color: col, transparent: true, opacity: 0.95,
    depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  flash.scale.setScalar(RIFT_GATE_R * 2.2);
  g.add(flash);
  const sparks = [];
  for (let i = 0; i < 14; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: riftGlowTex(), color: i % 2 ? 0xffffff : col, transparent: true, opacity: 0.95,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    }));
    s.position.set(0, 1.2, 0);
    s.scale.setScalar(0.35 + Math.random() * 0.4);
    const a = Math.random() * TAU;
    const sp = 3 + Math.random() * 6;
    s.userData.vx = Math.cos(a) * sp;
    s.userData.vy = 3 + Math.random() * 7;
    s.userData.vz = Math.sin(a) * sp;
    g.add(s);
    sparks.push(s);
  }
  scene.add(g);
  riftGates.bursts.push({ g, flash, sparks, t: 0 });
}

function riftGatesRunBursts(dt) {
  for (let i = riftGates.bursts.length - 1; i >= 0; i--) {
    const b = riftGates.bursts[i];
    b.t += dt;
    const k = clamp(b.t / RIFT_GATE_BURST, 0, 1);
    b.flash.scale.setScalar(RIFT_GATE_R * (1.6 + k * 3.2));
    b.flash.material.opacity = 0.95 * (1 - k) * (1 - k);
    for (let j = 0; j < b.sparks.length; j++) {
      const s = b.sparks[j];
      s.position.x += s.userData.vx * dt;
      s.position.y += s.userData.vy * dt;
      s.position.z += s.userData.vz * dt;
      s.userData.vy -= 14 * dt;
      s.material.opacity = 0.95 * (1 - k);
    }
    if (k >= 1) {
      riftGatesRemove(b.g);
      riftGates.bursts.splice(i, 1);
    }
  }
}

/* A step's cooldown: the Rift Medallion (10-items) makes a rift recharge twice
   as fast, so the wait is halved while it is worn. */
function riftGateCooldown() {
  const fast = (typeof hasBoon === 'function' && hasBoon('med_rift')) ? 0.5 : 1;
  return RIFT_GATE_COOLDOWN * fast;
}

/* Step into the rift: out of this gate and out of its twin. */
function useRiftGate(g) {
  if (!g) return false;
  if (state.ended) return false;
  if (!player.alive || player.dropping || player.knocked || player.driving || player.inBus) return false;
  if (!g.open) { toast('THIS RIFT GATE IS CLOSED · THE STORM IS OVER IT', 'sub'); return false; }
  const twin = g.twin;
  if (!twin) return false;
  if (!twin.open) { toast('THE RIFT\'S TWIN IS CLOSED · THE STORM IS OVER IT', 'sub'); return false; }
  if (state.time < (player.gateCdUntil || 0)) { toast('THE RIFT IS STILL SETTLING', 'sub'); return false; }
  const ox = player.pos.x, oy = player.pos.y, oz = player.pos.z;
  const at = riftGateArrival(twin);
  const ny = Math.max(terrainHeight(at.x, at.z), TERRAIN_FLOOR) + 0.12;
  // through it: the body is put out of the other end, on its own ground
  player.pos.set(at.x, ny, at.z);
  player.vel.set(0, 0, 0);
  player.onGround = true;
  player.yaw = twin.yaw + Math.PI;
  player.gateCdUntil = state.time + riftGateCooldown();
  // the Rift Medallion (10-items) pays for coming out of a tear, and the Rift
  // set adds an overshield on top of it (Medallions, Chapter 2 Season 2)
  if (typeof hasBoon === 'function' && hasBoon('med_rift')) {
    player.shield = Math.min(player.maxShield, player.shield + 5);
    player.riftShieldUntil = state.time + 3;
  }
  if (typeof hasSet === 'function' && hasSet('rift')) {
    player.overshield = Math.min(player.maxOvershield, (player.overshield || 0) + 30);
    player.riftSetUntil = state.time + 4;
  }
  if (player.rig) {
    player.rig.group.position.set(at.x, ny, at.z);
    player.rig.group.rotation.set(0, player.yaw + Math.PI, 0);
    player.rig.group.visible = true;
  }
  // the lens goes with the body: it is shifted the same way instead of
  // swinging across the island after it
  if (camRig.pos) {
    camRig.pos.x += at.x - ox;
    camRig.pos.y += ny - oy;
    camRig.pos.z += at.z - oz;
    camRig.ready = true;
  }
  riftGateBurst(g.x, g.y + RIFT_GATE_R + 0.35, g.z, g.col);
  riftGateBurst(at.x, ny + 1.1, at.z, twin.col);
  sfx('gate');
  toast('THROUGH THE RIFT · ' + Math.round(Math.hypot(g.x - twin.x, g.z - twin.z)) + ' M', 'sub');
  return true;
}

/* ---- PER FRAME ---- */
function updateRiftGates(dt) {
  riftGatesRunBursts(dt);
  if (!riftGates.list.length) return;
  const still = !(typeof UX_MOTION === 'function' && UX_MOTION());
  const t = state.time;
  for (let i = 0; i < riftGates.list.length; i++) {
    const g = riftGates.list[i];
    g.open = riftGateOpenNow(g);
    const want = g.open ? 1 : 0;
    if (g.openK !== want) {
      const step = dt * 2.2;
      g.openK = g.openK < want ? Math.min(want, g.openK + step) : Math.max(want, g.openK - step);
    }
    const k = g.openK;
    const vis = k > 0.02;
    if (g.g && g.g.visible !== vis) g.g.visible = vis;
    if (!g.g || !vis) continue;
    const beat = still ? 0 : Math.sin(t * 1.7 + g.phase);
    g.ring.material.opacity = 0.9 * k * (0.82 + 0.18 * beat);
    g.inner.material.opacity = 0.85 * k * (0.9 + 0.1 * beat);
    g.veil.material.opacity = 0.18 * k * (0.8 + 0.2 * beat);
    g.swirl.material.opacity = 0.7 * k;
    if (!still) {
      g.inner.rotation.z -= dt * 0.8;
      g.swirl.rotation.z += dt * 1.9 * (g.id % 2 ? -1 : 1);
    }
    for (let j = 0; j < g.sparks.length; j++) {
      const s = g.sparks[j];
      if (!still) {
        s.position.y += s.userData.v * dt;
        if (s.position.y > RIFT_GATE_R * 2.4) s.position.y = 0.05;
      }
      s.material.opacity = 0.8 * k *
        clamp(1 - s.position.y / (RIFT_GATE_R * 2.4), 0, 1) *
        clamp(s.position.y / 1.2, 0, 1);
    }
  }
}

/* The gates on both maps: a ring in cyan, a diamond at its middle in the
   colour of the other end, faint once the storm has closed it. `links` draws
   the way a gate leads on the full map only: a thin line to its twin. */
function drawRiftGatesOnMap(ctx, toXY, pxPerM, k, links) {
  if (!riftGates.list.length) return;
  ctx.save();
  if (links) {
    for (let i = 0; i + 1 < riftGates.list.length; i += 2) {
      const a = riftGates.list[i], b = a.twin;
      if (!b || !a.open || !b.open) continue;
      const [ax0, ay0] = toXY(a.x, a.z), [bx0, by0] = toXY(b.x, b.z);
      ctx.beginPath();
      ctx.moveTo(ax0, ay0);
      ctx.lineTo(bx0, by0);
      ctx.strokeStyle = 'rgba(55,246,255,.28)';
      ctx.lineWidth = 1.4 * k;
      ctx.stroke();
    }
  }
  for (let i = 0; i < riftGates.list.length; i++) {
    const g = riftGates.list[i];
    const [x, y] = toXY(g.x, g.z);
    const r = Math.max(3.6, RIFT_GATE_R * pxPerM * 1.3) * k;
    ctx.globalAlpha = g.open ? 1 : 0.42;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.strokeStyle = g.open ? '#37f6ff' : 'rgba(170,210,230,.9)';
    ctx.lineWidth = (g.open ? 2.2 : 1.4) * k;
    ctx.stroke();
    // the middle: a diamond in the colour of the end it comes out of
    ctx.beginPath();
    ctx.moveTo(x, y - r * 0.52);
    ctx.lineTo(x + r * 0.52, y);
    ctx.lineTo(x, y + r * 0.52);
    ctx.lineTo(x - r * 0.52, y);
    ctx.closePath();
    ctx.fillStyle = g.open ? riftGateCss(g.twin ? g.twin.col : g.col) : 'rgba(200,230,240,.75)';
    ctx.fill();
  }
  ctx.restore();
}
