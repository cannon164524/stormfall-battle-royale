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
  // A stunned body fires from the hip: the cone opens wide and stays wide for
  // as long as the stagger holds, on an automatic and on nothing else.
  if (state.time < (player.stunUntil || 0)) s += Math.max(w.spread * 2.5, 0.07);
  return s;
}

/* Grappler: fire a hook at whatever you're aiming at and get yanked toward it. */
function grappleFire() {
  const it = currentItem();
  if (!it || it.kind !== 'grappler') return;
  if (!player.alive || player.dropping || player.knocked) return;
  if (state.time < (player.nextGrapple || 0)) return;
  player.nextGrapple = state.time + 0.55;

  const origin = new THREE.Vector3();
  aimOrigin(origin);
  const dir = new THREE.Vector3();
  aimDir(dir);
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
  aimDir(dir);
  const origin = new THREE.Vector3();
  if (vrPresenting()) aimOrigin(origin).addScaledVector(dir, 0.2);
  else origin.set(player.pos.x, player.pos.y + 1.55, player.pos.z).addScaledVector(dir, 0.7);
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
  aimDir(dir);
  const origin = new THREE.Vector3();
  if (vrPresenting()) aimOrigin(origin).addScaledVector(dir, 0.2);
  else origin.set(player.pos.x, player.pos.y + 1.55, player.pos.z).addScaledVector(dir, 0.7);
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
      else if (g.def && g.def.steam) spawnSteamCloud(g.pos, g.def.radius);
      else if (g.def && g.def.mine) placeEmberMine(g.pos);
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

