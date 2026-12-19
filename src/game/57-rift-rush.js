/* =========================================================================
   RIFT RUSH — the season's mode
   No storm, a ground start, and one route: six gates laid from the shore to the
   summit. Step into your next gate and it throws you on along the route — up
   and forward, with no fall damage — so the race is a chain of jumps up the
   mountain rather than a walk. After the sixth, a beacon opens on the summit
   above the vent: stand in it for two seconds to bank the match.

   Every other fighter races the same route: a bot that reaches its next gate is
   thrown on exactly as you are. Your next gate and the beacon are drawn on both
   maps, and the HUD line names the mode and how many gates are left.

   The route is seeded from the match seed, so both screens of a party see the
   same six gates in the same places.
   ========================================================================= */

function riftRushIsMode() { return state.mode === 'riftrush'; }

function riftRushRng() {
  if (!riftRush.rng) riftRush.rng = mulberry32(((state.matchSeed || 1) ^ 0x4b11f00d) >>> 0);
  return riftRush.rng();
}

/* A gate on the island: on dry ground, between two radii from the summit. */
function riftRushSpot(rMin, rMax) {
  for (let t = 0; t < 90; t++) {
    const a = riftRushRng() * TAU;
    const r = rMin + riftRushRng() * (rMax - rMin);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (terrainHeight(x, z) < waterSurfaceAt(x, z) + 1.0) continue;
    if (Math.hypot(x, z) < (typeof LAVA_R === 'number' ? LAVA_R : 30) + 12) continue;
    return { x, z };
  }
  return null;
}

/* The route: six gates walking up the mountain, each around a ring closer in
   than the last, so the race climbs. */
function riftRushRoute() {
  const rings = [270, 235, 200, 165, 130, 100];
  const route = [];
  let lastA = riftRushRng() * TAU;
  for (let i = 0; i < rings.length; i++) {
    let spot = null;
    for (let t = 0; t < 24 && !spot; t++) {
      const a = lastA + (riftRushRng() - 0.5) * 1.5;
      const r = rings[i] + (riftRushRng() - 0.5) * 26;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (terrainHeight(x, z) < waterSurfaceAt(x, z) + 1.0) continue;
      if (Math.hypot(x, z) < (typeof LAVA_R === 'number' ? LAVA_R : 30) + 12) continue;
      spot = { x, z };
      lastA = a;
    }
    if (!spot) spot = riftRushSpot(rings[i] - 12, rings[i] + 12);
    if (!spot) return [];
    route.push(spot);
  }
  return route;
}

/* One gate of the route: a standing tear in the season's own light. */
function riftRushGateBuild(at, i, last) {
  const y = Math.max(terrainHeight(at.x, at.z), TERRAIN_FLOOR);
  const R = RIFT_GATE_R;
  const g = new THREE.Group();
  g.position.set(at.x, y, at.z);
  const col = last ? 0xffd23f : 0x37f6ff;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(R + 0.35, 0.22, 8, 32),
    new THREE.MeshBasicMaterial({
      color: col, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, fog: false,
    })
  );
  ring.position.y = R + 0.35;
  g.add(ring);
  const veil = new THREE.Mesh(
    new THREE.CircleGeometry(R + 0.1, 24),
    new THREE.MeshBasicMaterial({
      color: last ? 0xffd23f : 0x7a2fd0, transparent: true, opacity: 0.2,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
    })
  );
  veil.position.y = R + 0.35;
  g.add(veil);
  scene.add(g);
  return { x: at.x, z: at.z, y, i, last: !!last, g, ring, veil, t: riftRushRng() * 4, bank: 0 };
}

function riftRushClear() {
  for (let i = 0; i < riftRush.list.length; i++) {
    const o = riftRush.list[i];
    if (o.g && o.g.parent) o.g.parent.remove(o.g);
    if (o.g) o.g.traverse((m) => {
      if (m.geometry) m.geometry.dispose();
      if (m.material && m.material.dispose) m.material.dispose();
    });
  }
  riftRush.list.length = 0;
  if (riftRush.beacon && riftRush.beacon.parent) riftRush.beacon.parent.remove(riftRush.beacon);
  riftRush.beacon = null;
  riftRush.rng = null;
  riftRush.step = 0;
  riftRush.bank = 0;
  riftRush.banked = false;
  riftRush.botStep = {};
}

/* Laid once a match, after the island: the six gates, and the start on the
   shore below the first one. */
function riftRushSetup() {
  riftRushClear();
  if (!riftRushIsMode()) return;
  const route = riftRushRoute();
  if (!route.length) return;
  for (let i = 0; i < route.length; i++) {
    riftRush.list.push(riftRushGateBuild(route[i], i, i === route.length - 1));
  }
  // the start: a few metres below the first gate, facing up the mountain
  const first = riftRush.list[0];
  riftRushStart(first);
  riftRushBuildBeacon();
}

/* The beacon stands on the summit, above the vent. */
function riftRushBuildBeacon() {
  const x = 0, z = 0;
  const y = Math.max(terrainHeight(x, z), TERRAIN_FLOOR);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const col = 0xffd23f;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(RIFT_RUSH_BEACON_R * 0.82, RIFT_RUSH_BEACON_R, 40),
    new THREE.MeshBasicMaterial({
      color: col, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, fog: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.1;
  g.add(ring);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(RIFT_RUSH_BEACON_R * 0.7, RIFT_RUSH_BEACON_R * 0.95, 60, 18, 1, true),
    new THREE.MeshBasicMaterial({
      color: col, transparent: true, opacity: 0.22, depthWrite: false,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    })
  );
  beam.position.y = 30;
  g.add(beam);
  g.visible = false;   // it opens once the sixth gate is behind you
  scene.add(g);
  riftRush.beacon = g;
  riftRush.beaconRing = ring;
  riftRush.beaconBeam = beam;
}

/* Where a body starts in the mode: on the ground below the first gate. */
function riftRushStart(first) {
  if (!first) return;
  const r = Math.hypot(first.x, first.z);
  const k = Math.max(0.001, (r + RIFT_RUSH_START_BACK) / Math.max(0.001, r));
  let x = first.x * k, z = first.z * k;
  if (terrainHeight(x, z) < waterSurfaceAt(x, z) + 0.8) { x = first.x; z = first.z; }
  const y = Math.max(terrainHeight(x, z), TERRAIN_FLOOR) + 0.12;
  player.pos.set(x, y, z);
  player.vel.set(0, 0, 0);
  player.onGround = true;
  player.dropping = false;
  player.glider = false;
  player.yaw = Math.atan2(first.x - x, first.z - z);
  if (player.rig) {
    player.rig.group.position.copy(player.pos);
    player.rig.group.visible = true;
  }
  camRig.ready = false;
}

/* Which gate is this body's next one? The player's is the first one ahead of
   their step, and a bot's is the first one its own count has not taken. */
function riftRushNextForPlayer() {
  return riftRush.list[Math.min(riftRush.list.length - 1, riftRush.step)] || null;
}

/* Stepping into your next gate: a burst, a throw 35 m on along the route. */
function riftRushStep(gate) {
  if (!riftRushIsMode() || state.ended || riftRush.banked) return false;
  if (!player.alive || player.dropping || player.knocked || player.driving || player.inBus) return false;
  if (state.time < (player.rushCdUntil || 0)) return false;
  if (!gate || gate.i !== riftRush.step) return false;
  const next = riftRush.list[gate.i + 1];
  // thrown along the route, not just out of the gate: up and forward from here
  const tx = next ? next.x : gate.x, tz = next ? next.z : gate.z;
  const dx = tx - player.pos.x, dz = tz - player.pos.z;
  const len = Math.max(0.001, Math.hypot(dx, dz));
  player.vel.x = (dx / len) * RIFT_RUSH_THROW;
  player.vel.z = (dz / len) * RIFT_RUSH_THROW;
  player.vel.y = RIFT_RUSH_LIFT;
  player.onGround = false;
  player.noFallUntil = Math.max(player.noFallUntil || 0, state.time + 4.0);
  player.rushCdUntil = state.time + 0.8;
  // what the step is worth is a little speed and a little shield
  player.shield = Math.min(player.maxShield, player.shield + RIFT_RUSH_SHIELD);
  riftRush.step = Math.min(riftRush.list.length, riftRush.step + 1);
  if (typeof riftGateBurst === 'function') riftGateBurst(gate.x, gate.y + RIFT_GATE_R, gate.z, 0x37f6ff);
  sfx('gate');
  if (riftRush.step >= riftRush.list.length) {
    riftRushOpenBeacon();
    toast('THE BEACON IS OPEN · STAND IN IT ON THE SUMMIT', '');
    sfx('unlock');
  } else {
    toast('GATE ' + riftRush.step + '/' + riftRush.list.length + ' · THROWN ON', 'sub');
  }
  return true;
}

function riftRushOpenBeacon() {
  if (riftRush.beacon) riftRush.beacon.visible = true;
}

/* Once a frame: the gates turning, the player's gate, the bots' own race, and
   the beacon's two-second bank. */
function updateRiftRush(dt) {
  if (!riftRush.list.length) return;
  for (let i = 0; i < riftRush.list.length; i++) {
    const g = riftRush.list[i];
    g.t += dt;
    const beat = Math.sin(g.t * 1.8 + i);
    if (g.ring) {
      g.ring.material.opacity = (g.i === riftRush.step ? 0.95 : 0.55) * (0.82 + 0.18 * beat);
      g.ring.rotation.z += dt * 0.7;
    }
    if (g.veil) g.veil.material.opacity = (g.i === riftRush.step ? 0.24 : 0.1) * (0.8 + 0.2 * beat);
    // a gate already taken is drawn faint; the next one is the bright one
    if (g.g) g.g.visible = g.i >= riftRush.step - 1;
  }
  if (riftRush.banked) return;

  // the player's next gate
  const nextGate = riftRushNextForPlayer();
  if (nextGate && Math.hypot(player.pos.x - nextGate.x, player.pos.z - nextGate.z) < RIFT_GATE_R + 0.6) {
    riftRushStep(nextGate);
  }

  // the bots race the same route, at their own pace
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || b.out || b.boss || b.hench) continue;
    const step = riftRush.botStep[b.name] || 0;
    const gate = riftRush.list[Math.min(riftRush.list.length - 1, step)];
    if (!gate) continue;
    if (Math.hypot(b.pos.x - gate.x, b.pos.z - gate.z) > RIFT_GATE_R + 0.4) continue;
    const next = riftRush.list[gate.i + 1];
    const tx = next ? next.x : gate.x, tz = next ? next.z : gate.z;
    const dx = tx - b.pos.x, dz = tz - b.pos.z;
    const len = Math.max(0.001, Math.hypot(dx, dz));
    b.vel.x = (dx / len) * RIFT_RUSH_THROW;
    b.vel.z = (dz / len) * RIFT_RUSH_THROW;
    b.vel.y = RIFT_RUSH_LIFT;
    b.goal = null;
    riftRush.botStep[b.name] = Math.min(riftRush.list.length, step + 1);
    if (riftRush.botStep[b.name] >= riftRush.list.length) riftRushOpenBeacon();
  }

  // the beacon: opened by the sixth gate, banked by standing in it
  if (riftRush.beacon && riftRush.beacon.visible) {
    if (riftRush.beaconRing) {
      riftRush.beaconRing.material.opacity = 0.7 + Math.sin(state.time * 3.2) * 0.22;
    }
    const d = Math.hypot(player.pos.x - 0, player.pos.z - 0);
    const inside = player.alive && player.onGround && d < RIFT_RUSH_BEACON_R;
    if (inside) {
      riftRush.bank += dt;
      if (riftRush.bank >= RIFT_RUSH_BANK_TIME && !riftRush.banked) {
        riftRush.banked = true;
        endMatch(true, 'Rift Rush');
      }
    } else {
      riftRush.bank = Math.max(0, riftRush.bank - dt * 1.6);
    }
  }
}

/* The route on both maps: each gate in cyan, the next one gold, the beacon
   ringed on the summit once it is open. */
function drawRiftRushOnMap(ctx, toXY, pxPerM, k) {
  if (!riftRush.list.length) return;
  ctx.save();
  for (let i = 0; i < riftRush.list.length; i++) {
    const g = riftRush.list[i];
    const [x, y] = toXY(g.x, g.z);
    const r = Math.max(3.6, RIFT_GATE_R * pxPerM * 1.3) * k;
    const next = i === riftRush.step;
    const done = i < riftRush.step;
    ctx.globalAlpha = done ? 0.35 : 1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.strokeStyle = next ? '#ffd23f' : '#37f6ff';
    ctx.lineWidth = (next ? 2.6 : 1.8) * k;
    ctx.stroke();
    if (next) {
      ctx.beginPath();
      ctx.arc(x, y, r * 0.45, 0, TAU);
      ctx.fillStyle = 'rgba(255,210,63,.8)';
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  if (riftRush.beacon && riftRush.beacon.visible) {
    const [bx, by] = toXY(0, 0);
    const br = Math.max(5, RIFT_RUSH_BEACON_R * pxPerM) * k;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, TAU);
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 2.4 * k;
    ctx.stroke();
  }
  ctx.restore();
}
