/* =========================================================================
   THE RIFT AGE GEAR — utility, the second melee mythic and the season material
   The season's own kit, all of it small enough to live on the systems that are
   already here.

   - THE STEAM GRENADE (a grenade): it bursts into a cloud that nobody can see
     through, and the cloud shoves whoever is standing in it.
   - THE EMBER MINE (a grenade that is placed, not thrown): it is put down at
     your feet and bursts like a lava bomb when a fighter comes near it.
   - THE THERMAL FLASK (a heal): eight seconds in which the caldera cannot burn
     you — the bombs, the flows, the burning ground and the pool all pass you by.
   - THE RIFT LANTERN (its own kind): it plants a tear where you stand; use it
     again within eight seconds and you are back at that tear from anywhere.
   - THE TEARBLADE (the second melee mythic): three and a half metres of arc,
     up to three bodies at once, and each elimination with it makes it hit
     harder.
   - RIFT SHARDS (the season material): they are picked up like gold, kept on
     the body, and spent at an upgrade bench — five re-rolls the held gun's
     rarity, twenty plus wood raises a rung for free.
   - THE MINECART: a rail loop around THE KILN. Step onto the cart and E to ride
     it round; E again jumps off.
   ========================================================================= */

const steamClouds = riftGear.steam;

/* ---- the steam cloud ---- */

function spawnSteamCloud(pos, r) {
  const R = r || RIFT_STEAM_R;
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: 0xe8f4ff, transparent: true, opacity: 0.2, depthWrite: false });
  for (let i = 0; i < 9; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(1.1 + Math.random() * 0.9, 8, 6), m);
    s.position.set(rand(-2.2, 2.2), rand(-0.4, 1.8), rand(-2.2, 2.2));
    g.add(s);
  }
  g.position.copy(pos);
  g.position.y += 1.2;
  fxGroup.add(g);
  steamClouds.push({ pos: pos.clone(), r: R, life: RIFT_STEAM_TIME, max: RIFT_STEAM_TIME, mesh: g, sfxAt: 0 });
  sfx('geyser');
}

function updateSteamClouds(dt) {
  for (let i = steamClouds.length - 1; i >= 0; i--) {
    const c = steamClouds[i];
    c.life -= dt;
    const k = clamp(c.life / c.max, 0, 1);
    c.mesh.children.forEach((s, n) => {
      s.material.opacity = 0.2 * k;
      s.position.y += Math.sin(state.time * 2 + n) * dt * 0.2;
    });
    // whoever is inside it is shoved, once a second
    if (state.time >= c.sfxAt) {
      c.sfxAt = state.time + 1;
      if (player.alive && !player.dropping && Math.hypot(player.pos.x - c.pos.x, player.pos.z - c.pos.z) < c.r) {
        const a = Math.atan2(player.pos.z - c.pos.z, player.pos.x - c.pos.x);
        player.vel.x += Math.cos(a) * RIFT_STEAM_SHOVE;
        player.vel.z += Math.sin(a) * RIFT_STEAM_SHOVE;
        player.vel.y = Math.max(player.vel.y, 6);
        player.onGround = false;
        player.noFallUntil = Math.max(player.noFallUntil || 0, state.time + 3);
      }
      for (let b = 0; b < bots.length; b++) {
        const bot = bots[b];
        if (!bot.alive || bot.out || bot.dropping) continue;
        if (Math.hypot(bot.pos.x - c.pos.x, bot.pos.z - c.pos.z) > c.r) continue;
        const a = Math.atan2(bot.pos.z - c.pos.z, bot.pos.x - c.pos.x);
        if (!bot.knock) bot.knock = new THREE.Vector3();
        bot.knock.x += Math.cos(a) * RIFT_STEAM_SHOVE;
        bot.knock.z += Math.sin(a) * RIFT_STEAM_SHOVE;
        bot.hop = Math.max(bot.hop || 0, 3);
      }
    }
    if (c.life <= 0) {
      if (c.mesh.parent) c.mesh.parent.remove(c.mesh);
      steamClouds.splice(i, 1);
    }
  }
}

/* Is this spot inside a steam cloud? The lens's sight is what the cloud takes,
   and the ash storm's own reader asks this as well. */
function inSteamCloud(x, z) {
  for (let i = 0; i < steamClouds.length; i++) {
    const c = steamClouds[i];
    if (Math.hypot(x - c.pos.x, z - c.pos.z) < c.r) return true;
  }
  return false;
}

/* ---- the ember mines ---- */
const emberMines = riftGear.mines;

function placeEmberMine(pos) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.16, 12), mat(0x2e2622, true));
  g.add(body);
  const seam = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), new THREE.MeshBasicMaterial({ color: 0xff7a2a }));
  seam.position.y = 0.12;
  g.add(seam);
  g.position.set(pos.x, pos.y + 0.12, pos.z);
  dynGroup.add(g);
  emberMines.push({ x: pos.x, y: pos.y, z: pos.z, mesh: g, life: RIFT_MINE_LIFE });
  sfx('switch');
  toast('EMBER MINE PLACED', 'sub');
}

function updateEmberMines(dt) {
  for (let i = emberMines.length - 1; i >= 0; i--) {
    const m = emberMines[i];
    m.life -= dt;
    let boom = m.life <= 0;
    if (!boom) {
      for (let b = 0; b < bots.length; b++) {
        const bot = bots[b];
        if (!bot.alive || bot.out || bot.dropping) continue;
        if (Math.hypot(bot.pos.x - m.x, bot.pos.z - m.z) < RIFT_MINE_R) { boom = true; break; }
      }
    }
    if (!boom && player.alive && Math.hypot(player.pos.x - m.x, player.pos.z - m.z) < RIFT_MINE_R * 0.7) boom = true;
    if (!boom) continue;
    emberMines.splice(i, 1);
    if (m.mesh.parent) m.mesh.parent.remove(m.mesh);
    calderaBombBurst(m.x, m.y, m.z, RIFT_MINE_BLAST);
  }
}

/* ---- the rift lantern ---- */
function riftLanternUse() {
  const it = currentItem();
  if (!it || it.kind !== 'lantern') return;
  if (!player.alive || player.dropping || player.knocked) return;
  if (it.anchor && state.time < it.anchorUntil) {
    // back to the tear that was planted
    const a = it.anchor;
    if (typeof riftGateBurst === 'function') riftGateBurst(a.x, a.y + 1, a.z, 0xc06bff);
    const ox = player.pos.x, oy = player.pos.y, oz = player.pos.z;
    const ny = Math.max(terrainHeight(a.x, a.z), TERRAIN_FLOOR) + 0.12;
    player.pos.set(a.x, ny, a.z);
    player.vel.set(0, 0, 0);
    player.onGround = true;
    player.noFallUntil = state.time + 2.4;
    if (player.rig) player.rig.group.position.set(a.x, ny, a.z);
    if (camRig.pos) {
      camRig.pos.x += a.x - ox;
      camRig.pos.y += ny - oy;
      camRig.pos.z += a.z - oz;
      camRig.ready = true;
    }
    it.anchor = null;
    it.anchorUntil = 0;
    it.uses = Math.max(0, (it.uses || RIFT_LANTERN_USES) - 1);
    if (it.uses <= 0) player.inv[player.slot] = null;
    refreshHotbar();
    sfx('gate');
    toast('THROUGH THE LANTERN\'S TEAR', 'sub');
    return;
  }
  // plant one where you stand
  it.anchor = { x: player.pos.x, y: player.pos.y, z: player.pos.z };
  it.anchorUntil = state.time + RIFT_LANTERN_TIME;
  if (typeof riftGateBurst === 'function') riftGateBurst(it.anchor.x, it.anchor.y + 1, it.anchor.z, 0x37f6ff);
  sfx('switch');
  toast('TEAR PLANTED · USE AGAIN WITHIN ' + Math.round(RIFT_LANTERN_TIME) + 'S TO RETURN', 'sub');
}

/* ---- the tearblade's cleave ---- */
/* A melee swing that carries: the arc reaches every body inside the weapon's
   range, up to `cleave`, and every elimination with the blade makes the next
   swing hit harder (up to three times, `ramp`). */
function tearbladeSwing(it, w) {
  const reach = w.range || 3.5;
  const max = w.cleave || 3;
  const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
  const bonus = 1 + Math.min(3, it.edgeKills || 0) * (w.ramp || 0.18);
  let hitCount = 0;
  const targets = [];
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || b.out || b.dropping) continue;
    if (state.teamMode && b.team === player.team) continue;
    const dx = b.pos.x - player.pos.x, dz = b.pos.z - player.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > reach + 0.6) continue;
    // in front of the blade, not behind it
    const dot = (dx / Math.max(0.001, d)) * fx + (dz / Math.max(0.001, d)) * fz;
    if (dot < 0.1) continue;
    targets.push({ b, d });
  }
  targets.sort((a, b) => a.d - b.d);
  for (let i = 0; i < targets.length && i < max; i++) {
    const t = targets[i];
    const point = t.b.pos.clone().setY(t.b.pos.y + 1.0);
    damageBot(t.b, w.dmg * RARITY[it.rarity].mult * bonus, 'You', false, point);
    tracerFX(player.pos.clone().setY(player.pos.y + 1.2), point, 0xc06bff);
    hitCount++;
  }
  if (hitCount) {
    hitmarker(false);
    sfx('hit');
  }
  return hitCount;
}

/* ---- Rift Shards ---- */
/* Five at a bench re-roll the held gun's rarity; twenty plus wood raise a rung
   of the bench for free. The count lives on the body for the match. */
function riftShardTake(n) {
  player.shards = (player.shards || 0) + (n || 1);
  toast('RIFT SHARD · ' + player.shards, 'sub');
}

function riftShardReroll() {
  const it = currentItem();
  if (!it || it.kind !== 'weapon') { toast('HOLD A GUN TO RE-ROLL IT', 'sub'); return false; }
  if ((player.shards || 0) < RIFT_SHARD_REROLL) {
    toast('NEED ' + RIFT_SHARD_REROLL + ' RIFT SHARDS', 'sub');
    sfx('reload');
    return false;
  }
  player.shards -= RIFT_SHARD_REROLL;
  const rolled = rarityRoll(0.3);
  it.rarity = Math.max(it.rarity, rolled);
  it.name = RARITY[it.rarity].name + ' ' + WEAPONS[it.type].name;
  refreshHotbar();
  sfx('unlock');
  toast('RE-ROLLED · ' + RARITY[it.rarity].name.toUpperCase(), 'sub');
  return true;
}

/* ---- the minecart at THE KILN ---- */
function minecartSetup() {
  minecartClear();
  if (mapTheme() !== 'volcanic' || isSandbox() || isAimTest()) return;
  const seat = townSeats.find((s) => s && String(s.name).toUpperCase().indexOf('KILN') >= 0);
  const home = seat || townSeats[0];
  if (!home) return;
  const R = MINECART_LOOP_R;
  const pts = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const x = home.x + Math.cos(a) * R;
    const z = home.z + Math.sin(a) * R;
    const y = Math.max(terrainHeight(x, z), TERRAIN_FLOOR) + 0.1;
    pts.push(new THREE.Vector3(x, y, z));
  }
  // the rail: a thin ring of track
  const rail = new THREE.Mesh(
    new THREE.TorusGeometry(R, 0.09, 5, 60),
    mat(0x4a4238, true)
  );
  rail.rotation.x = Math.PI / 2;
  rail.position.set(home.x, pts[0].y + 0.1, home.z);
  dynGroup.add(rail);
  // the cart
  const g = new THREE.Group();
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.34, 2.2), mat(0x3a4a5e, true));
  bed.position.y = 0.42;
  g.add(bed);
  for (let s = -1; s <= 1; s += 2) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 2.2), mat(0x2a3442, true));
    side.position.set(s * 0.7, 0.7, 0);
    g.add(side);
  }
  g.position.copy(pts[0]);
  dynGroup.add(g);
  minecart.cart = g;
  minecart.rail = rail;
  minecart.centre = { x: home.x, z: home.z, y: pts[0].y };
  minecart.t = 0;
  minecart.aboard = false;
  minecart.ready = true;
}

function minecartClear() {
  if (minecart.cart && minecart.cart.parent) minecart.cart.parent.remove(minecart.cart);
  if (minecart.rail && minecart.rail.parent) minecart.rail.parent.remove(minecart.rail);
  minecart.cart = null;
  minecart.rail = null;
  minecart.ready = false;
  minecart.aboard = false;
}

function minecartBoard() {
  if (!minecart.ready || !minecart.cart) return false;
  if (minecart.aboard) {
    // step off where the cart is
    minecart.aboard = false;
    player.pos.set(minecart.cart.position.x, minecart.cart.position.y + 0.6, minecart.cart.position.z);
    player.vel.set(0, 0, 0);
    player.onGround = false;
    player.noFallUntil = state.time + 1.5;
    toast('OFF THE CART', 'sub');
    return true;
  }
  minecart.aboard = true;
  toast('ON THE CART · IT RUNS THE LOOP · E TO STEP OFF', 'sub');
  sfx('switch');
  return true;
}

function updateMinecart(dt) {
  if (!minecart.ready || !minecart.cart) return;
  if (!minecart.aboard) return;
  minecart.t += dt * MINECART_SPEED;
  const R = MINECART_LOOP_R;
  const x = minecart.centre.x + Math.cos(minecart.t) * R;
  const z = minecart.centre.z + Math.sin(minecart.t) * R;
  const y = Math.max(terrainHeight(x, z), TERRAIN_FLOOR) + 0.1;
  minecart.cart.position.set(x, y, z);
  minecart.cart.rotation.y = -minecart.t;
  player.pos.set(x, y + 0.5, z);
  player.vel.set(0, 0, 0);
  player.onGround = true;
  player.noFallUntil = state.time + 1.2;
  if (player.rig) {
    player.rig.group.position.copy(player.pos);
    player.rig.group.rotation.y = -minecart.t;
    player.rig.group.visible = true;
  }
}

/* ---- once a frame ---- */
function updateRiftGear(dt) {
  updateSteamClouds(dt);
  updateEmberMines(dt);
  updateMinecart(dt);
  // a lantern's tear lapses after its window
  const it = currentItem();
  if (it && it.kind === 'lantern' && it.anchor && state.time >= (it.anchorUntil || 0)) {
    it.anchor = null;
  }
}

/* Everything the season put on the ground is taken away with the match.
   The boot calls this before this module has loaded (18-storm.js's resetStorm),
   so it reads the match's own state through `riftGear` in 01-config: the
   `steamClouds` and `emberMines` aliases above are still unset at that point. */
function riftGearClear() {
  const steam = riftGear.steam;
  const mines = riftGear.mines;
  for (let i = steam.length - 1; i >= 0; i--) {
    if (steam[i].mesh && steam[i].mesh.parent) steam[i].mesh.parent.remove(steam[i].mesh);
  }
  steam.length = 0;
  for (let i = mines.length - 1; i >= 0; i--) {
    if (mines[i].mesh && mines[i].mesh.parent) mines[i].mesh.parent.remove(mines[i].mesh);
  }
  mines.length = 0;
  minecartClear();
}

/* The minecart is offered by the prompt when you stand beside it. */
function nearestMinecart(pos, range) {
  if (!minecart.ready || !minecart.cart) return null;
  if (Math.hypot(pos.x - minecart.cart.position.x, pos.z - minecart.cart.position.z) > range) return null;
  return minecart.cart;
}
