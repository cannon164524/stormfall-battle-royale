/* =========================================================================
   WILDLIFE — CINDER CRABS AND ASH HENS
   The ash flats, the shore and the towns are not empty: cinder crabs scuttle
   sideways with their claws up, ash hens peck about in short bursts and puff
   into a run. Both flee whoever walks at them, scatter when the caldera
   erupts or a fight breaks out beside them, and can be shot down.

   A crab leaves a Roasted Catch (a small heal); a hen leaves an Ash Feather
   (a small shield). A bird or a crab is not a fighter: it never reaches the
   kill feed, never counts for a placement, and bots never hunt it.

   The animals are drawn from the match seed, so both screens of a party stand
   the same ones in the same places.
   ========================================================================= */

const WILDLIFE_CRAB = 'crab';
const WILDLIFE_HEN = 'hen';

function wildlifeRng() {
  if (!wildlife.rng) wildlife.rng = mulberry32(((state.matchSeed || 1) ^ 0x2c1a9e77) >>> 0);
  return wildlife.rng();
}

/* A spot an animal may stand on: on land above the tide, not down in the vent's
   pool, and inside the island's own flanks. */
function wildlifeSpotOk(x, z) {
  if (Math.hypot(x, z) > 292) return false;
  if (Math.hypot(x, z) < (typeof LAVA_R === 'number' ? LAVA_R : 30) + 6) return false;
  return terrainHeight(x, z) > waterSurfaceAt(x, z) + 0.8;
}

/* The places they gather: the ash flats first, then the towns, then the ring of
   shore between them. Each is a centre with a radius to wander inside. */
function wildlifeGrounds() {
  const spots = [];
  for (let i = 0; i < ASH_FLATS.length; i++) {
    spots.push({ x: ASH_FLATS[i].x, z: ASH_FLATS[i].z, r: ASH_FLATS[i].r * 0.8 });
  }
  for (let i = 0; i < worldPOIs.length; i++) {
    spots.push({ x: worldPOIs[i].x, z: worldPOIs[i].z, r: (worldPOIs[i].r || 34) * 0.7 });
  }
  // the shore: a ring just inside the waterline, sampled as it is walked
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.4;
    spots.push({ x: Math.cos(a) * 236, z: Math.sin(a) * 236, r: 26 });
  }
  return spots;
}

function wildlifeFreeSpot(ground) {
  for (let t = 0; t < 26; t++) {
    const a = wildlifeRng() * TAU;
    const d = Math.sqrt(wildlifeRng()) * ground.r;
    const x = ground.x + Math.cos(a) * d;
    const z = ground.z + Math.sin(a) * d;
    if (wildlifeSpotOk(x, z)) return { x, z };
  }
  return null;
}

/* ---- the models: a few boxes each, and one plate on the page build ---- */
function wildlifeModel(kind) {
  const g = new THREE.Group();
  if (PAGE_BUILD) {
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.34, 0.6),
      mat(kind === WILDLIFE_CRAB ? 0xc0522e : 0xd8cbb0, true)
    );
    plate.position.y = 0.2;
    g.add(plate);
    return g;
  }
  if (kind === WILDLIFE_CRAB) {
    const shell = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.5), mat(0xb84a28, true));
    shell.position.y = 0.26;
    g.add(shell);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.1, 0.34), mat(0x7a2c14, true));
    back.position.y = 0.4;
    g.add(back);
    for (let s = -1; s <= 1; s += 2) {
      const claw = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.14), mat(0xd8683a, true));
      claw.position.set(s * 0.36, 0.3, 0.2);
      claw.rotation.z = s * 0.5;
      g.add(claw);
      for (let l = 0; l < 3; l++) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.06), mat(0x8a3a1e, true));
        leg.position.set(s * 0.3, 0.12, -0.14 + l * 0.16);
        leg.rotation.z = s * 0.7;
        g.add(leg);
      }
    }
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.06), mat(0xffe066, true));
    eye.position.set(0, 0.36, 0.28);
    g.add(eye);
  } else {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.44), mat(0xd8cbb0, true));
    body.position.y = 0.42;
    g.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), mat(0xe8e0cf, true));
    head.position.set(0, 0.62, 0.24);
    g.add(head);
    const beak = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.14), mat(0xffb03d, true));
    beak.position.set(0, 0.6, 0.36);
    g.add(beak);
    const comb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.14), mat(0xd8483a, true));
    comb.position.set(0, 0.75, 0.22);
    g.add(comb);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.16), mat(0x9a8f84, true));
    tail.position.set(0, 0.5, -0.26);
    tail.rotation.x = -0.4;
    g.add(tail);
    for (let s = -1; s <= 1; s += 2) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, 0.05), mat(0xffb03d, true));
      leg.position.set(s * 0.1, 0.14, 0.04);
      g.add(leg);
    }
  }
  return g;
}

/* ---- one animal ---- */
function wildlifeAdd(kind, x, z) {
  const y = Math.max(terrainHeight(x, z), TERRAIN_FLOOR);
  const c = {
    kind, x, z, y,
    yaw: wildlifeRng() * TAU,
    tx: x, tz: z,           // where it is heading
    wait: wildlifeRng() * 2,
    flee: 0,                // seconds of running left
    hp: kind === WILDLIFE_CRAB ? WILDLIFE_HP_CRAB : WILDLIFE_HP_HEN,
    alive: true,
    model: wildlifeModel(kind),
    t: wildlifeRng() * 8,   // the walk's own clock, for the scuttle and the bob
  };
  c.model.position.set(x, y, z);
  c.model.rotation.y = c.yaw;
  dynGroup.add(c.model);
  wildlife.list.push(c);
  return c;
}

function wildlifeRemove(c) {
  if (c.model && c.model.parent) c.model.parent.remove(c.model);
}

/* Taken away with the world they stood in: the storm's reset clears them, and
   the next match lays its own flock out again. */
function wildlifeClear() {
  for (let i = 0; i < wildlife.list.length; i++) wildlifeRemove(wildlife.list[i]);
  wildlife.list.length = 0;
  wildlife.rng = null;
}

/* Laid once a match, after the island and its towns are in place. */
function wildlifeReset() {
  wildlifeClear();
  // the day-one island has its own quiet, the Mini BR another game's animals
  if (mapTheme() !== 'volcanic') return;
  if (isSandbox() || isAimTest() || isGunGame()) return;
  const grounds = wildlifeGrounds();
  let crabs = WILDLIFE_CRABS;
  let hens = WILDLIFE_HENS;
  for (let i = 0; i < grounds.length && (crabs > 0 || hens > 0); i++) {
    const g = grounds[i];
    const here = wildlifeFreeSpot(g);
    if (!here) continue;
    // a ground gets a small flock: two or three, mixed
    const want = Math.min(crabs + hens, 2 + Math.floor(wildlifeRng() * 2));
    for (let n = 0; n < want; n++) {
      const at = n === 0 ? here : wildlifeFreeSpot(g);
      if (!at) break;
      const crab = crabs > 0 && (hens <= 0 || wildlifeRng() < 0.55);
      if (crab) crabs--; else if (hens > 0) hens--; else crabs--;
      wildlifeAdd(crab ? WILDLIFE_CRAB : WILDLIFE_HEN, at.x, at.z);
    }
  }
}

/* Something scared them: a blast, a shot, a fight, an eruption. */
function wildlifeScatterAt(x, z, r) {
  for (let i = 0; i < wildlife.list.length; i++) {
    const c = wildlife.list[i];
    if (!c.alive) continue;
    if (Math.hypot(c.x - x, c.z - z) > r) continue;
    c.flee = 1.4 + wildlifeRng() * 1.4;
    // away from whatever it was, and off its own line
    const a = Math.atan2(c.z - z, c.x - x) + (wildlifeRng() - 0.5) * 0.9;
    c.tx = c.x + Math.cos(a) * 14;
    c.tz = c.z + Math.sin(a) * 14;
  }
}

/* A round that lands on an animal. It leaves its catch where it fell. */
function wildlifeHit(c, dmg) {
  if (!c || !c.alive) return;
  c.hp -= dmg;
  c.flee = 2.2;
  const a = Math.atan2(c.z - player.pos.z, c.x - player.pos.x) + (Math.random() - 0.5) * 0.8;
  c.tx = c.x + Math.cos(a) * 16;
  c.tz = c.z + Math.sin(a) * 16;
  if (c.hp > 0) {
    wildlifeScatterAt(c.x, c.z, 9);
    return;
  }
  c.alive = false;
  wildlifeRemove(c);
  const drop = c.kind === WILDLIFE_CRAB ? makeHeal('roast', 1) : makeHeal('feather', 1);
  spawnLoot(c.x + rand(-0.5, 0.5), c.y + 0.35, c.z + rand(-0.5, 0.5), drop);
  impactFX(new THREE.Vector3(c.x, c.y + 0.35, c.z));
  sfx('bodyfall');
  toast(c.kind === WILDLIFE_CRAB ? 'ROASTED CATCH' : 'ASH FEATHER', 'sub');
  // the shot that took it startles everything near it
  wildlifeScatterAt(c.x, c.z, 12);
}

/* The nearest living animal to a shot's line, so a round stops on it. */
function wildlifeAt(o, d, maxDist) {
  let best = -1, hit = null;
  for (let i = 0; i < wildlife.list.length; i++) {
    const c = wildlife.list[i];
    if (!c.alive) continue;
    const r = c.kind === WILDLIFE_CRAB ? 0.42 : 0.34;
    const t = raySphere(o, d, c.x, c.y + (c.kind === WILDLIFE_CRAB ? 0.28 : 0.46), c.z, r);
    if (t >= 0 && t < maxDist && (best < 0 || t < best)) { best = t; hit = c; }
  }
  return hit ? { t: best, c: hit } : null;
}

/* ---- per frame ---- */
function updateWildlife(dt) {
  if (!wildlife.list.length) return;
  const still = !(typeof UX_MOTION === 'function' && UX_MOTION());
  const px = player.pos.x, pz = player.pos.z;
  // a fight beside them: whoever fired last on this screen is enough of a tell
  const shotNow = player.alive && (state.time - (player.lastShotAt || -99)) < 0.25;
  for (let i = wildlife.list.length - 1; i >= 0; i--) {
    const c = wildlife.list[i];
    if (!c.alive) { wildlife.list.splice(i, 1); continue; }
    c.t += dt;
    // the player walking at them is the other thing that starts a run
    const dp = Math.hypot(c.x - px, c.z - pz);
    if (dp < WILDLIFE_FLEE && player.alive && !player.inBus) {
      if (c.flee <= 0) {
        c.flee = 1.0 + wildlifeRng() * 0.8;
        const a = Math.atan2(c.z - pz, c.x - px) + (wildlifeRng() - 0.5) * 1.2;
        c.tx = c.x + Math.cos(a) * 13;
        c.tz = c.z + Math.sin(a) * 13;
      }
    } else if (shotNow && dp < WILDLIFE_FLEE * 2.2) {
      wildlifeScatterAt(px, pz, WILDLIFE_FLEE * 2.2);
    }

    // where it is going: a short wander when calm, a straight run when scared
    let speed = 0;
    if (c.flee > 0) {
      c.flee -= dt;
      speed = WILDLIFE_FLEE_SPEED;
    } else if (c.wait > 0) {
      c.wait -= dt;
      speed = 0;
    } else {
      const dx = c.tx - c.x, dz = c.tz - c.z;
      if (Math.hypot(dx, dz) < 0.8) {
        // arrived: peck about a while, then pick somewhere else
        c.wait = 0.6 + wildlifeRng() * 2.4;
        const a = wildlifeRng() * TAU;
        const d = 3 + wildlifeRng() * 9;
        c.tx = c.x + Math.cos(a) * d;
        c.tz = c.z + Math.sin(a) * d;
      } else {
        speed = c.kind === WILDLIFE_CRAB ? WILDLIFE_WALK_CRAB : WILDLIFE_WALK_HEN;
      }
    }

    if (speed > 0) {
      const dx = c.tx - c.x, dz = c.tz - c.z;
      const len = Math.max(0.001, Math.hypot(dx, dz));
      const nx = c.x + (dx / len) * speed * dt;
      const nz = c.z + (dz / len) * speed * dt;
      // it stays on dry, walkable ground: the sea and the lava turn it back
      if (wildlifeSpotOk(nx, nz)) {
        c.x = nx;
        c.z = nz;
        const want = Math.atan2(dx, dz);
        // a turn, not a snap: the body reads as an animal, not a turret
        let d = want - c.yaw;
        while (d > Math.PI) d -= TAU;
        while (d < -Math.PI) d += TAU;
        c.yaw += clamp(d, -6 * dt, 6 * dt);
      } else {
        c.wait = 0.2;
        c.tx = c.x;
        c.tz = c.z;
      }
      c.y = Math.max(terrainHeight(c.x, c.z), TERRAIN_FLOOR);
    }

    // the model: turned to its heading, bobbing as it goes, bobbing as it pecks
    const far = Math.hypot(c.x - px, c.z - pz) > WILDLIFE_VIEW;
    c.model.visible = !far;
    if (far) continue;
    c.model.position.set(c.x, c.y, c.z);
    c.model.rotation.y = c.yaw;
    if (!still) {
      const bob = speed > 0 ? Math.abs(Math.sin(c.t * (c.flee > 0 ? 15 : 8))) * 0.07 : 0;
      const peck = speed > 0 ? 0 : Math.max(0, Math.sin(c.t * 3.1)) * 0.1;
      c.model.position.y = c.y + bob;
      c.model.rotation.z = (speed > 0 ? Math.sin(c.t * (c.flee > 0 ? 15 : 8)) * 0.1 : 0);
      if (c.kind === WILDLIFE_CRAB) c.model.rotation.x = peck * 0.4;
    }
  }
}
