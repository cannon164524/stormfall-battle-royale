/* =========================================================================
   COMBAT
   ========================================================================= */
function hitTest(o, d, maxDist, shooter, shooterTeam) {
  const best = { dist: maxDist, kind: 'none', col: null, bot: null, head: false, point: null, vehicle: null };

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.dead) continue;
    const t = rayBox(o, d, c);
    if (t > 0.1 && t < best.dist) {
      best.dist = t; best.kind = 'world'; best.col = c; best.bot = null; best.head = false;
    }
  }
  for (let i = 0; i < bubbles.length; i++) {
    const b = bubbles[i];
    const ox = o.x - b.pos.x, oy = o.y - b.pos.y, oz = o.z - b.pos.z;
    if (ox * ox + oy * oy + oz * oz <= b.r * b.r) continue;
    const bt = raySphere(o, d, b.pos.x, b.pos.y, b.pos.z, b.r);
    if (bt > 0 && bt < best.dist) {
      best.dist = bt;
      best.kind = 'bubble';
      best.col = null;
      best.bot = null;
      best.head = false;
    }
  }

  const tt = rayTerrain(o, d, best.dist);
  if (tt < best.dist) {
    best.dist = tt; best.kind = 'terrain'; best.col = null; best.bot = null; best.head = false;
  }

  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || b === shooter || b.dropping) continue;
    if (state.teamMode && shooterTeam !== undefined && shooterTeam !== null && b.team === shooterTeam) continue;
    // a boss is half again the size, so body and head scale with the rig
    const bs = b.boss ? 1.5 : 1;
    const tb = rayCapsule(o, d, b.pos.x, b.pos.y + 0.22 * bs, b.pos.y + 1.35 * bs, b.pos.z, 0.36 * bs);
    const th = raySphere(o, d, b.pos.x, b.pos.y + 1.8 * bs, b.pos.z, 0.27 * bs);
    if (th >= 0 && (tb < 0 || th <= tb + 0.18)) {
      if (th < best.dist) {
        best.dist = th; best.kind = 'bot'; best.bot = b; best.head = true; best.col = null;
      }
    } else if (tb >= 0 && tb < best.dist) {
      best.dist = tb; best.kind = 'bot'; best.bot = b; best.head = false; best.col = null;
    }
  }

  if (shooter && player.alive && !player.dropping && !player.inBus &&
      !(state.teamMode && shooterTeam !== undefined && shooterTeam !== null && player.team === shooterTeam)) {
    const tp = rayCapsule(o, d, player.pos.x, player.pos.y + 0.22, player.pos.y + 1.35, player.pos.z, 0.4);
    const thp = raySphere(o, d, player.pos.x, player.pos.y + 1.8, player.pos.z, 0.28);
    if (thp >= 0 && (tp < 0 || thp <= tp + 0.18)) {
      if (thp < best.dist) {
        best.dist = thp; best.kind = 'player'; best.bot = null; best.head = true; best.col = null;
      }
    } else if (tp >= 0 && tp < best.dist) {
      best.dist = tp; best.kind = 'player'; best.bot = null; best.head = false; best.col = null;
    }
  }

  /* The friend on this screen is the host's own body. It is drawn by the
     snapshot, not held in bots, so without this test it could be seen on the
     island and never hit: a party in a solo mode had no way to fight back.
     The shot that tests it here is this screen's own, which passes no shooter
     (the local player is never its own target), so that is not a condition. */
  if (net && net.connected && !net.isHost && net.hostAlive && !state.partyTeam) {
    const hx = net.hostPos.x, hy = net.hostPos.y, hz = net.hostPos.z;
    const hb = rayCapsule(o, d, hx, hy + 0.22, hy + 1.35, hz, 0.4);
    const hh = raySphere(o, d, hx, hy + 1.8, hz, 0.28);
    if (hh >= 0 && (hb < 0 || hh <= hb + 0.18)) {
      if (hh < best.dist) {
        best.dist = hh; best.kind = 'host'; best.bot = null; best.head = true; best.col = null;
      }
    } else if (hb >= 0 && hb < best.dist) {
      best.dist = hb; best.kind = 'host'; best.bot = null; best.head = false; best.col = null;
    }
  }

  // A car is a body, not scenery: two hull spheres along its length stop the
  // round. That is what makes it cover, and what covers the driver inside it.
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    const p = v.group.position;
    const ax = Math.sin(v.yaw), az = Math.cos(v.yaw);
    for (let s = -1; s <= 1; s += 2) {
      const tv = raySphere(o, d, p.x + ax * 1.25 * s, p.y + 1.05, p.z + az * 1.25 * s, 1.35);
      if (tv >= 0 && tv < best.dist) {
        best.dist = tv; best.kind = 'vehicle'; best.vehicle = v;
        best.bot = null; best.head = false; best.col = null;
      }
    }
  }

  // the Emberwing: a body in the air over the summit, only there when awake
  if (caldera.wing.alive && caldera.wing.awake) {
    const wg = caldera.wing;
    const tw = raySphere(o, d, wg.x, wg.y, wg.z, WING_HIT_R);
    if (tw >= 0 && tw < best.dist) {
      best.dist = tw; best.kind = 'wing'; best.bot = null; best.head = false; best.col = null;
    }
  }

  // the ash flats' wildlife: a crab or a hen stops the round that reaches it
  // (53-wildlife.js)
  if (typeof wildlifeAt === 'function' && wildlife.list.length) {
    const w = wildlifeAt(o, d, best.dist);
    if (w) { best.dist = w.t; best.kind = 'critter'; best.bot = null; best.head = false; best.col = null; best.critter = w.c; }
  }

  best.point = o.clone().addScaledVector(d, best.dist);
  return best;
}

/* How far a travelling round actually has to fly.
   The obvious answer is "to whatever the line hits", but that breaks as soon
   as you lead: aiming into the space ahead of a strafing target finds open air
   or a hillside far behind them, and the round would spend the whole trip out
   there. So an enemy within a body's width of the line counts for its own
   distance, and an enemy the line merely passes close to still pulls the flight
   in to where they are. Walls and ground keep their own, nearer distance. */
function travelDistanceFor(origin, dir, maxDist, shooter, shooterTeam, rayDist) {
  let best = Math.min(rayDist, maxDist);
  let nearAlong = Infinity;
  let nearPerp = Infinity;

  function consider(px, py, pz, radius) {
    const ax = px - origin.x, ay = py - origin.y, az = pz - origin.z;
    const along = ax * dir.x + ay * dir.y + az * dir.z;
    if (along <= 1 || along >= maxDist) return;
    const perp2 = ax * ax + ay * ay + az * az - along * along;
    if (perp2 <= radius * radius) {
      if (along < best) best = along;
    } else if (perp2 <= 16) {
      const perp = Math.sqrt(perp2);
      if (perp < nearPerp) { nearPerp = perp; nearAlong = along; }
    }
  }

  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || b === shooter || b.dropping) continue;
    if (state.teamMode && shooterTeam !== undefined && shooterTeam !== null && b.team === shooterTeam) continue;
    consider(b.pos.x, b.pos.y + 1.0, b.pos.z, b.boss ? 1.7 : 1.15);
  }
  if (shooter && player.alive && !player.dropping) {
    consider(player.pos.x, player.pos.y + 1.0, player.pos.z, 1.25);
  }
  // the friend's body is a target on this screen too: a round aimed at them
  // stops there instead of flying on to the hillside behind them
  if (net && net.connected && !net.isHost && net.hostAlive && !state.partyTeam) {
    consider(net.hostPos.x, net.hostPos.y + 1.0, net.hostPos.z, 1.25);
  }

  if (nearAlong < best) best = nearAlong;
  return best;
}

function applyShotDamage(hit, baseDmg, hsMult, shooterName, dist, falloff) {
  let dmg = baseDmg * anomalyDamageMul();
  if (falloff) dmg *= clamp(1 - (dist - 10) / 90, 0.62, 1);
  if (hit.kind === 'bot' && hit.bot) {
    const m = hit.head ? hsMult : 1;
    damageBot(hit.bot, dmg * m, shooterName, hit.head, hit.point);
  } else if (hit.kind === 'player') {
    hurtPlayer(dmg * (hit.head ? hsMult * 0.85 : 1), shooterName, false, hit.point);
  } else if (hit.kind === 'world' && hit.col) {
    damageCollider(hit.col, dmg * 0.7);
    impactFX(hit.point);
  } else if (hit.kind === 'terrain') {
    impactFX(hit.point);
  } else if (hit.kind === 'vehicle') {
    damageVehicle(hit.vehicle, dmg * (hit.head ? hsMult : 1), shooterName, hit.point);
  } else if (hit.kind === 'wing') {
    damageEmberwing(dmg);
  } else if (hit.kind === 'critter' && hit.critter) {
    // an animal takes the round and runs: no medals, no feed, no kill count
    wildlifeHit(hit.critter, dmg);
    impactFX(hit.point);
  }
}

/* What a round that landed on the friend costs. Their screen owns that health,
   so the number is worked out here, exactly as this screen's own shots bill a
   body: the anomaly, the head and the falloff are all the shooter's. */
function hostHitDamage(h, baseDmg, w, wt) {
  let dmg = baseDmg * anomalyDamageMul();
  if (SHOTGUN_FAMILY.indexOf(wt) >= 0 && !w.noFalloff) dmg *= clamp(1 - (h.dist - 10) / 90, 0.62, 1);
  if (h.head) dmg *= (w.hs || 1) * 0.85;
  return Math.max(1, dmg);
}

function blastDamage(pos, r, dmg, skip, sourceName) {
  dmg *= anomalyDamageMul();
  const who = sourceName || 'You';
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || b === skip) continue;
    const d = Math.hypot(b.pos.x - pos.x, b.pos.z - pos.z);
    if (d > r) continue;
    damageBot(b, dmg * (1 - d / r), who, false, b.pos.clone());
  }
  if (player.alive) {
    const d = Math.hypot(player.pos.x - pos.x, player.pos.z - pos.z);
    if (d > 0.6 && d < r) hurtPlayer(dmg * 0.3 * (1 - d / r), 'Explosion', false, pos.clone());
  }
  shockwaveFX(pos, r);
  impactFX(pos);
}

/* A ricochet round never punches through geometry: the second target has to be
   in the open from the impact point. */
function ricochetBlocked(from, to) {
  const d = to.clone().sub(from);
  const dist = d.length();
  if (dist < 0.05) return false;
  d.normalize();
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.dead) continue;
    const t = rayBox(from, d, c);
    if (t > 0.1 && t < dist) return true;
  }
  for (let i = 0; i < bubbles.length; i++) {
    const b = bubbles[i];
    const t = raySphere(from, d, b.pos.x, b.pos.y, b.pos.z, b.r);
    if (t > 0.1 && t < dist) return true;
  }
  return rayTerrain(from, d, dist) < dist;
}

/* Mythic and exotic on-hit quirks. */
function weaponSpecial(w, hit, dir, dmg) {
  if (!w || !hit) return;
  if (w.onHit === 'siphon') {
    if (hit.kind === 'bot') {
      const heal = w.siphon || 6;
      player.hp = Math.min(player.maxHp, player.hp + heal);
      player.shield = Math.min(player.maxShield, player.shield + heal * 0.5);
      sfx('heal');
    }
  } else if (w.onHit === 'knock') {
    if (hit.kind === 'bot' && hit.bot) {
      const b = hit.bot;
      if (!b.knock) b.knock = new THREE.Vector3();
      b.knock.x += dir.x * (w.knockForce || 16);
      b.knock.z += dir.z * (w.knockForce || 16);
      b.hop = Math.max(b.hop || 0, 3);
    }
  } else if (w.onHit === 'explode' && hit.point) {
    blastDamage(hit.point, w.blastR || 3.2, w.blastDmg || 34, hit.bot);
  } else if (w.onHit === 'freeze') {
    if (hit.kind === 'bot' && hit.bot) {
      hit.bot.frozenUntil = Math.max(hit.bot.frozenUntil || 0, state.time + (w.freezeTime || 2.5));
      if (hit.point) tracerFX(hit.point, hit.point.clone().setY(hit.point.y + 1.2), 0x9ff4ff);
    }
  } else if (w.onHit === 'chain') {
    if (hit.kind === 'bot' && hit.bot) {
      const src = hit.bot;
      const reach = w.chainR || 9;
      let nearest = null, nd = reach;
      for (let i = 0; i < bots.length; i++) {
        const o = bots[i];
        if (!o.alive || o === src) continue;
        const d = Math.hypot(o.pos.x - src.pos.x, o.pos.z - src.pos.z);
        if (d < nd) { nd = d; nearest = o; }
      }
      if (nearest) {
        damageBot(nearest, dmg * (w.chainMul || 0.5), 'You', false, nearest.pos.clone());
        tracerFX(hit.point, nearest.pos.clone().setY(nearest.pos.y + 1.2), 0x8ff6ff);
      }
    }
  } else if (w.onHit === 'rift') {
    // the Rift Age's own round: it pulls the body it lands on toward the
    // shooter and marks them, so the follow-up finds them
    if (hit.kind === 'bot' && hit.bot) {
      const b = hit.bot;
      const pull = w.riftPull || 1.5;
      // toward the shooter: the round's own travel turned back on the body
      const tx = player.pos.x - b.pos.x, tz = player.pos.z - b.pos.z;
      const len = Math.max(0.6, Math.hypot(tx, tz));
      b.pos.x += (tx / len) * pull * 0.14;
      b.pos.z += (tz / len) * pull * 0.14;
      b.markedUntil = Math.max(b.markedUntil || 0, state.time + (w.riftMark || 2));
      if (hit.point) tracerFX(hit.point, new THREE.Vector3(b.pos.x, b.pos.y + 1.1, b.pos.z), 0xc06bff);
    }
  } else if (w.onHit === 'annihilate' && hit.point) {
    // Zero Hour: the round detonates wide, freezing and throwing everyone
    // caught in it, and the shooter drinks the damage back.
    const src = hit.point;
    const r = w.blastR || 8;
    blastDamage(src, r, w.blastDmg || 110, hit.bot);
    for (let i = 0; i < bots.length; i++) {
      const o = bots[i];
      if (!o.alive || o.out || o.dropping) continue;
      if (state.teamMode && o.team === player.team) continue;
      const d = Math.hypot(o.pos.x - src.x, o.pos.z - src.z);
      if (d > r) continue;
      o.frozenUntil = Math.max(o.frozenUntil || 0, state.time + (w.freezeTime || 2.6));
      if (!o.knock) o.knock = new THREE.Vector3();
      const len = Math.max(0.6, d);
      o.knock.x += ((o.pos.x - src.x) / len) * (w.knockForce || 26);
      o.knock.z += ((o.pos.z - src.z) / len) * (w.knockForce || 26);
      o.hop = Math.max(o.hop || 0, 4.5);
      tracerFX(src, o.pos.clone().setY(o.pos.y + 1.1), 0xffe070);
    }
    const heal = w.siphon || 12;
    player.hp = Math.min(player.maxHp, player.hp + heal);
    player.shield = Math.min(player.maxShield, player.shield + heal);
    sfx('heal');
  }
  if (w.ricochet && hit.kind === 'bot' && hit.point) {
    const radius = w.ricochetR || 4.5;
    const mul = w.ricochetMul || 0.25;
    const from = hit.point.clone().addScaledVector(dir, 0.08);
    for (let i = 0; i < bots.length; i++) {
      const b = bots[i];
      if (!b.alive || b.out || b === hit.bot || b.dropping) continue;
      if (state.teamMode && b.team === player.team) continue;
      const target = b.pos.clone().setY(b.pos.y + 1.0);
      if (from.distanceTo(target) > radius) continue;
      if (ricochetBlocked(from, target)) continue;
      damageBot(b, dmg * mul, 'You', false, target);
      tracerFX(from, target, 0x8ff6ff);
    }
  }
  if (w.pierce && hit.kind === 'bot' && hit.point) {
    const start = hit.point.clone().addScaledVector(dir, 0.6);
    const h2 = hitTest(start, dir, Math.max(20, (w.range || 200) - hit.dist), hit.bot, player.team);
    if (h2.kind === 'bot' && h2.bot) {
      applyShotDamage(h2, dmg * 0.6, w.hs, 'You', h2.dist, false);
      tracerFX(start, h2.point, 0x8ff6ff);
    }
  }
}

/* The shotguns, by the body they wear (SPECIAL_BASE maps a gun to one of these).
   They share a bloom model, a recoil kick and a damage falloff, so none of them
   can quietly fall behind the others. */
const SHOTGUN_FAMILY = ['saltburst', 'coralgun', 'saltwind', 'driftwood', 'doublebarrel', 'whirlpool', 'shotgun', 'sump', 'ranger', 'spillway'];

/* Season 6 runs on cells, not cartridges. Every shot pushes the emitter closer
   to a lockout, and the sink only starts after you actually stop firing: a
   sniper's heat has to survive the two seconds between its shots, and a
   scattergun heats hard enough per pull that it cannot be spammed forever. */
function heatPerShot(w) {
  const perShot = 12 / Math.max(20, w.rpm || 100);
  return Math.max(perShot, (w.pellets || 1) > 1 ? 0.20 : 0);
}

/* Seconds after a shot before the emitter begins to cool at all. Tied to the
   weapon's cadence so slow, heavy guns do not cool down between their shots. */
function heatDelayFor(w) {
  return Math.max(1.15, 51 / Math.max(20, w.rpm || 100));
}

/* One beam colour per role, so a shotgun reads pink and a sniper green. */
function laserTint(type) {
  const wt = SPECIAL_BASE[type] || type;
  if (SHOTGUN_FAMILY.indexOf(wt) >= 0) return 0xff7ae0;
  if (wt === 'sniper' || wt === 'specter' || wt === 'gauss' || wt === 'rail' || wt === 'reaper') return 0x7dff9a;
  if (wt === 'smg' || wt === 'ion' || wt === 'pulsepistol') return 0x8fe8ff;
  return 0xa8ffdc;
}

/* Spray bloom is what a held trigger looks like on the reticle. A fast
   automatic earns a much smaller window than a slow rifle, and no gun ever
   adds more than BLOOM_ADD_MAX to its cone, or the reticle stops reading as
   a gun. A shell barely blooms at all: buck already spreads on its own, and
   stacking bloom on it made the second shot of a fight miss far more than
   the first. */
const BLOOM_ADD_MAX = 0.020;
function rapidFire(w) { return !!w.auto && (w.rpm || 0) >= 450; }
function bloomGain(w) {
  if (isAimTest()) return 0;
  if (w.pellets > 1) return w.spread * 0.22;
  return w.spread * (rapidFire(w) ? 0.55 : 0.8);
}
function bloomCap(w) {
  if (w.pellets > 1) return Math.min(0.008, w.spread * 0.35);
  return Math.min(BLOOM_ADD_MAX, w.spread * (rapidFire(w) ? 1.1 : 1.6));
}

/* The Volcanic Minigun's spin. It has no top: every whole step on the spin
   doubles the fire rate again — 700, 1400, 2800, 5600 and on — and the number
   never stops climbing while the trigger is held. Past `spinLaser` the rounds
   run together into one beam, and the gun is a laser (laserBeam below). */
function spinRpm(w, spin) {
  const base = Math.max(1, w.rpm || 1);
  const top = Math.max(base * 2, w.spinTop || base * 2);
  return base * Math.pow(top / base, Math.max(0, spin || 0));
}
function spinIsLaser(w, spin) {
  return !!w.spin && (spin || 0) >= (w.spinLaser || 3);
}
/* How the spin comes down: it holds for SPIN_COOL_HOLD seconds after the last
   round — long enough to stop and fire again without losing it — and then
   falls off in a beat, so a beam let go of is a plain minigun again about two
   and a half seconds later. */
const SPIN_COOL_HOLD = 2.2;
function spinCool(spin, dt) {
  return Math.max(0, (spin || 0) - dt * (0.9 + (spin || 0) * 3.4));
}

function playerFire() {
  if (player.driving && !player.rider) return;   // both hands on the wheel: a passenger keeps theirs
  if (!player.alive || player.dropping || player.knocked) return;
  if (player.using) return;
  // A one-shell-at-a-time reload is interrupted by the trigger: that is the
  // point of loading a pump shell by shell.
  if (player.reloading) {
    const rl = player.reloadItem;
    const pump = !!(rl && rl.kind === 'weapon' && WEAPONS[rl.type] && WEAPONS[rl.type].perPellet);
    if (!pump) return;
    player.reloading = false;
    player.reloadItem = null;
    player.reloadEnd = 0;
  }
  const it = currentItem();
  if (!it || it.kind !== 'weapon') return;
  if (state.time < player.nextFire) return;
  // the gun as it actually fires: base numbers plus whatever is fitted
  const w = gunStats(it);
  const wt = SPECIAL_BASE[it.type] || it.type;
  // a melee weapon swings instead of firing: an arc in front, no rounds
  if (w.melee) { swingMelee(it, w); return; }
  const usesAmmo = weaponUsesAmmo(it);
  if (usesAmmo) {
    if ((it.mag || 0) <= 0) { startReload(); return; }
  } else if (w.spin) {
    // the Volcanic Minigun: no magazine and no heat, it only spins up
    if (player.ventEnd && state.time < player.ventEnd) return;
  } else {
    // Infinite cells: the only thing that can stop the trigger is heat.
    if (player.ventEnd && state.time < player.ventEnd) return;
    if (player.overheated) return;
    if (!adminOn('infAmmo')) {
      it.heat = Math.min(1, itemHeat(it) + heatPerShot(w) * (w.burst || 1));
      player.heat = it.heat;
      if (it.heat >= 1) {
        it.overheated = true;
        player.overheated = true;
        player.overheatWarnAt = state.time;
        toast('OVERHEATED · R TO VENT', 'sub');
      }
    }
  }
  // The Pulse Blaster runs a bank of cells: the shot counter opens the cone and
  // locks the emitter out when the bank is empty.
  if (w.overheat) {
    it.rampShots = (it.rampShots || 0) + 1;
    if (!adminOn('infAmmo') && it.rampShots >= w.overheat.shots) {
      it.rampShots = 0;
      it.overheated = true;
      player.overheated = true;
      player.ventEnd = state.time + (w.overheat.lock || 0.9);
      player.overheatWarnAt = state.time;
      toast('OVERHEATED · THE BANK IS DRY', 'sub');
    }
  }
  if (usesAmmo && !adminOn('infAmmo')) it.mag = Math.max(0, (it.mag || 0) - 1);
  // The Volcanic Minigun spins up while it is held and never stops: the same
  // trigger gets faster until the rounds are one beam.
  let rpm = w.rpm;
  if (w.spin) {
    it.spin = (it.spin || 0) + (w.spinStep || 0.05);
    rpm = spinRpm(w, it.spin);
    it.spinCount = (it.spinCount || 0) + 1;
    if (spinIsLaser(w, it.spin)) { laserBeam(it, w); return; }
  }
  player.nextFire = state.time + 60 / (rpm * (hasSpritePower('rpm') ? 1.15 : 1));

  const origin = new THREE.Vector3();
  aimOrigin(origin);
  const base = new THREE.Vector3();
  aimDir(base);
  // Admin aimbot: snap the shot onto the closest enemy your crosshair is near.
  const aimDir_ = adminOn('aimbot') ? adminAim(origin, base, w.range) : null;
  /* First person: the bloom is thrown in the gun's own plane — to one side and
     up or down — and the gun in your hands is turned exactly there. The lens has
     no roll, so its right and up sit square on the screen. */
  const fpShoot = firstPersonActive();
  let fRight = null, fUp = null;
  if (fpShoot) {
    const ref = Math.abs(base.y) > 0.95
      ? new THREE.Vector3(-Math.cos(player.yaw), 0, Math.sin(player.yaw))
      : new THREE.Vector3().copy(camera.up);
    fRight = new THREE.Vector3().crossVectors(base, ref).normalize();
    fUp = new THREE.Vector3().crossVectors(fRight, base).normalize();
  }
  const scopedAds = aimDown && !!w.scoped;
  // The crosshair and the bullets now read from this same number.
  const spread = aimDir_ ? 0 : currentSpread(w);
  player.lastShotAt = state.time;
  it.lastShotAt = state.time;
  player.bloom = Math.min(bloomCap(w), (player.bloom || 0) + bloomGain(w));
  // Tracers leave the barrel in your hands, not the middle of the chest.
  const muzzle = new THREE.Vector3();
  if (firstPersonActive() && fpMuzzleWorld(muzzle)) { /* the view model's muzzle */ }
  else if (player.rig && player.rig.flash) player.rig.flash.getWorldPosition(muzzle);
  else { muzzle.copy(player.pos); muzzle.y += 1.35; }
  flashMuzzle(player.rig);

  const shots = Math.max(1, w.pellets * (w.burst || 1));
  // The pellet cone is jittered on both screen axes at once, so its diagonal
  // reaches up to sqrt(2) x the nominal spread. Scale shots down a touch so the
  // worst-case bullet still lands inside the ring the crosshair draws.
  const shotSpread = spread * 0.62;
  // Buck is laid out as an even, area-weighted cone instead of independent
  // random pellets: the pattern turns a little shot to shot, but the number
  // that lands stays roughly the same, which is what makes a shotgun feel
  // reliable rather than lucky.
  const pelletCone = w.pellets > 1;
  let coneRight = null;
  let coneUp = null;
  let coneTurn = 0;
  if (pelletCone) {
    const ref = Math.abs(base.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    coneRight = new THREE.Vector3().crossVectors(ref, base).normalize();
    coneUp = new THREE.Vector3().crossVectors(base, coneRight).normalize();
    coneTurn = Math.random() * TAU;
  }
  const spriteMul = (hasSpritePower('dmg') ? 1.12 : 1) * (player.lumenReady ? 2 : 1);
  player.lumenReady = false;
  let gunBloomX = 0, gunBloomY = 0;
  for (let p = 0; p < shots; p++) {
    const dir = (aimDir_ || base).clone();
    if (pelletCone) {
      const ang = coneTurn + (p / shots) * TAU;
      const ring = Math.sqrt((p + 0.55) / shots);
      const rad = shotSpread * ring * (0.94 + Math.random() * 0.12);
      dir.addScaledVector(coneRight, Math.cos(ang) * rad);
      dir.addScaledVector(coneUp, Math.sin(ang) * rad);
    } else if (fpShoot) {
      // the bloom in the gun's plane: the round leaves where the barrel jumps
      dir.addScaledVector(fRight, rand(-1, 1) * shotSpread);
      dir.addScaledVector(fUp, rand(-1, 1) * shotSpread);
    } else {
      dir.x += rand(-1, 1) * shotSpread;
      dir.y += rand(-1, 1) * shotSpread;
      dir.z += rand(-1, 1) * shotSpread;
    }
    dir.normalize();
    if (fpShoot && p === 0 && !aimDir_) {
      // how far the first round in the plane is from the lens's own aim: the
      // gun takes that same turn, so the barrel points along its shot
      const dx = dir.x - base.x, dy = dir.y - base.y, dz = dir.z - base.z;
      gunBloomX = dx * fRight.x + dy * fRight.y + dz * fRight.z;
      gunBloomY = dx * fUp.x + dy * fUp.y + dz * fUp.z;
    }
    const hit = hitTest(origin, dir, w.range, null, player.team);
    // the medallions and the sets are damage, not defence
    const champion = (hasBoon('med_ember') ? 1.12 : 1) * (hasSet('warden') ? 1.1 : 1);
    const dmg = w.dmg * RARITY[it.rarity].mult * (adminOn('oneShot') ? 100 : 1) * spriteMul * champion;
    // a locked Sporecaster round steers to the target it was locked on
    const seek = (w.homing && player.lock && player.lock.ready) ? player.lock.target : null;
    const land = (resolved) => {
      // A travelling round re-traces the line on arrival; a hitscan shot uses
      // the hit it already had.
      const h = resolved || hit;
      if (net.connected && !net.isHost) {
        // What this screen's bullet hit, by the index both screens share: the
        // host takes the friend's hit even when its own copy has that body
        // somewhere else, which is the whole point of shooting on this screen.
        const targetAt = (h.kind === 'bot' && h.bot) ? bots.indexOf(h.bot) : -1;
        if (h.kind === 'host') {
          // The host's own body is the one opponent with no index to share:
          // their screen owns that health, so the round is billed there, where
          // the body and its boons are, and the hit reads here at once.
          const hostDmg = hostHitDamage(h, dmg, w, wt);
          netSend({
            t: 'phurt', dmg: hostDmg, hd: h.head ? 1 : 0,
            pt: [h.point.x, h.point.y, h.point.z],
          });
          damageNumber(h.point.clone(), hostDmg, { head: h.head, shield: true, dx: -0.2 });
          hitmarker(false, true);
        } else {
          netSend({
            t: 'shot',
            o: [origin.x, origin.y, origin.z],
            d: [dir.x, dir.y, dir.z],
            dmg: dmg,
            range: w.range,
            at: net.lastSnapAt,
            bi: targetAt,
            hd: (targetAt >= 0 && h.head) ? 1 : 0,
          });
          if (targetAt >= 0) {
            // the hit reads here at once, where this screen's bullet landed
            damageNumber(h.point.clone(), dmg, { head: h.head, shield: true, dx: -0.2 });
            hitmarker(false, true);
          }
        }
      } else if (seek) {
        // the locked round lands on the one it was locked to, wherever they ran
        const point = seek.pos.clone().setY(seek.pos.y + 1.0);
        applyShotDamage({ kind: 'bot', bot: seek, head: false, point, dist: 0 }, dmg, w.hs, 'You', 0, false);
        weaponSpecial(w, { kind: 'bot', bot: seek, point, head: false }, dir, dmg);
        hitmarker(false);
      } else {
        applyShotDamage(h, dmg, w.hs, 'You', h.dist, SHOTGUN_FAMILY.indexOf(wt) >= 0 && !w.noFalloff);
        weaponSpecial(w, h, dir, dmg);
        // the Volcanic Minigun: every twentieth round in the belt detonates
        if (w.every && it.spinCount && it.spinCount % w.every === 0 && h.point) {
          blastDamage(h.point, w.blastR || 3, w.blastDmg || 30, h.bot);
        }
        // Feeling Unstoppable: any hit shoves the target flying.
        if (anomalyUnstoppable() && h.kind === 'bot' && h.bot) {
          const b = h.bot;
          if (!b.knock) b.knock = new THREE.Vector3();
          b.knock.x += dir.x * 9;
          b.knock.z += dir.z * 9;
          b.hop = Math.max(b.hop || 0, 2.5);
        }
      }
    };
    const speed = w.bulletSpeed || (isAimTest() ? AIM_TEST_SPEED : 0);
    if (speed) {
      // The round flies to where the lead says it should, and only lands when
      // it gets there — re-tracing the line against everyone's position then.
      const flight = travelDistanceFor(origin, dir, w.range, null, player.team, hit.dist);
      const end = origin.clone().addScaledVector(dir, flight);
      spawnTravelBullet(
        muzzle, end, speed, land, laserTint(it.type),
        () => hitTest(origin, dir, w.range, null, player.team),
        seek ? { ref: seek, range: w.range, speed: speed } : null
      );
    } else {
      tracerFX(muzzle, hit.point, laserTint(it.type));
      land();
    }
  }

  /* The gun in your hands takes the first round's own bloom: it jumps to the
     side and up or down with where that round went, so the barrel you can see
     is the barrel the bullet left along. */
  if (fpShoot && fpView.root) {
    fpView.bloomX = gunBloomX;
    fpView.bloomY = gunBloomY;
    fpView.bloomT = FP_BLOOM_TIME;
  }

  const kick = SHOTGUN_FAMILY.indexOf(wt) >= 0 ? 0.045
    : w.scoped ? (w.auto ? 0.032 : 0.085)
    : wt === 'smg' ? 0.013 : 0.021;
  // First person: the sights are the reticle, so the camera takes a lighter
  // kick there — the full third-person kick threw the post off the target
  // after every shot and you could not see where the next one was going.
  camRig.recoil += (scopedAds ? kick * 0.15 : kick) * (firstPersonActive() ? FP_RECOIL : 1);
  sfx(w.sfx);
  updateAmmoReadout();
}

/* ---- THE VOLCANIC MINIGUN AT THE END OF ITS SPIN ----
   Past spinLaser the gun is no longer a gun: it is a laser. There are no
   rounds left to make out — the beam is drawn every frame from the barrel to
   whatever the crosshair is on, and that whatever burns. The burn is per
   second, so a fast frame and a slow one pay the same, and the spin keeps
   climbing behind it: the readout goes on up and the beam burns harder. */
function laserBeam(it, w) {
  const since = it.laserAt == null ? 0.016 : state.time - it.laserAt;
  const dt = Math.max(0.001, Math.min(0.05, since > 0.25 ? 0.016 : since));
  it.laserAt = state.time;
  player.nextFire = state.time;
  player.lastShotAt = state.time;
  it.lastShotAt = state.time;

  const origin = new THREE.Vector3();
  aimOrigin(origin);
  const base = new THREE.Vector3();
  aimDir(base);
  const aim = adminOn('aimbot') ? adminAim(origin, base, w.range) : null;
  const dir = aim || base;
  const hit = hitTest(origin, dir, w.range, null, player.team);

  const muzzle = new THREE.Vector3();
  if (firstPersonActive() && fpMuzzleWorld(muzzle)) { /* the view model's muzzle */ }
  else if (player.rig && player.rig.flash) player.rig.flash.getWorldPosition(muzzle);
  else { muzzle.copy(player.pos); muzzle.y += 1.35; }

  const end = hit.point ? hit.point.clone() : origin.clone().addScaledVector(dir, w.range);
  const mult = RARITY[it.rarity].mult * (hasSpritePower('dmg') ? 1.12 : 1) *
    (adminOn('oneShot') ? 100 : 1) * (hasBoon('med_ember') ? 1.12 : 1) *
    (hasSet('warden') ? 1.1 : 1);
  const over = Math.max(0, it.spin - (w.spinLaser || 3));
  const burn = (w.laserDps || 180) * mult * (1 + over * 0.2) * dt;

  if (hit.kind !== 'none') {
    applyShotDamage(hit, burn, w.hs || 1, 'You', hit.dist, false);
    // the belt's shove and its every-twentieth blast keep their own pace
    if (state.time - (it.laserSpecialAt == null ? -9 : it.laserSpecialAt) > 0.16) {
      it.laserSpecialAt = state.time;
      weaponSpecial(w, hit, dir, burn * 6);
    }
    if (state.time - (it.laserBlastAt == null ? -9 : it.laserBlastAt) > 0.5 && hit.point) {
      it.laserBlastAt = state.time;
      blastDamage(hit.point, w.blastR || 3, w.blastDmg || 30, hit.bot);
    }
  }
  // the beam: two pooled tracers laid on the same line every frame read as
  // one burning line from the barrel to the mark
  tracerFX(muzzle, end, 0xffb347);
  tracerFX(muzzle, end, 0xff5a2a);
  flashMuzzle(player.rig);
  camRig.recoil += 0.0016;
  // a beam does not bloom: the reticle stays the reticle
  player.bloom = 0;
  if (state.time - (it.laserHumAt == null ? -9 : it.laserHumAt) > 0.11) {
    it.laserHumAt = state.time;
    sfx('beamBurn');
    updateAmmoReadout();
  }
}

/* Out of reserve ammo: the first dry gun hands you an ammo synth — unless you
   already carry one, in which case its refill is already running. Nothing is
   granted twice, and the card only shows for the one you did not have. */
function dryWeapon() {
  const it = currentItem();
  const need = (it && it.kind === 'weapon') ? WEAPONS[it.type].ammo : 'ammo';
  if (!hasBoon('synth') && addBoon('synth')) {
    player.ammo[need] = Math.min(300, (player.ammo[need] || 0) + 60);
    updateAmmoReadout();
    sfx('unlock');
    // It has to be a card of the match itself: the unlock reveal defers until
    // the match is over, so the synth only ever arrived at the end screen.
    announce({
      kind: 'good', kicker: 'OUT OF AMMO', title: 'AMMO SYNTH',
      sub: 'THE RESERVE REFILLS FROM HERE', icon: GUN_ICONS.synth, dur: 2800,
    });
    if (it && it.kind === 'weapon') startReload();
    return;
  }
  for (let i = 0; i < player.inv.length; i++) {
    if (i === player.slot) continue;
    const o = player.inv[i];
    if (!o || o.kind !== 'weapon') continue;
    if (o.mag > 0 || player.ammo[WEAPONS[o.type].ammo] > 0) {
      selectSlot(i);
      toast('OUT OF ' + String(need).toUpperCase() + ' AMMO', 'sub');
      sfx('switch');
      return;
    }
  }
  toast('OUT OF ' + String(need).toUpperCase() + ' AMMO', 'sub');
  sfx('reload');
}

function startReload() {
  const it = currentItem();
  if (!it || it.kind !== 'weapon') return;
  if (!player.alive || player.knocked) return;
  if (player.reloading) return;
  if (weaponUsesAmmo(it)) {
    // the gun's own numbers, with whatever is fitted folded in
    const def = gunStats(it);
    if ((it.mag || 0) >= def.mag) return;
    const at = def.ammo;
    // a noAmmo gun (the Endless Pistol) tops itself up for free: it must never
    // quietly eat the reserve of the ammo type it happens to name
    if (!def.noAmmo && (player.ammo[at] || 0) <= 0) {
      toast('NO ' + at.toUpperCase() + ' AMMO', 'sub');
      dryWeapon();
      return;
    }
    player.reloading = true;
    player.ventEnd = 0;
    player.reloadItem = it;    // the gun this reload belongs to
    player.reloadStart = state.time;
    // A pump loads one shell at a time: this cycle is one shell, and the next
    // starts itself the moment this one lands.
    player.shellLoad = !!def.perPellet;
    player.reloadEnd = state.time + (def.perPellet
      ? Math.max(0.28, (def.reload || 2) / Math.max(1, def.mag))
      : (def.reload || 2));
    player.bloom = 0;
    sfx('reload');
    updateAmmoReadout();
    refreshHotbar();
    return;
  }
  if (itemHeat(it) < 0.02 && !it.overheated) return;
  // R is a vent now: one second of forced cooling clears the whole cell bank.
  player.reloading = true;
  player.ventEnd = state.time + 1.1;
  player.reloadStart = state.time;
  player.reloadEnd = player.ventEnd;
  player.bloom = 0;
  sfx('reload');
  refreshHotbar();
}

function finishReload() {
  player.reloading = false;
  player.ventEnd = 0;
  const it = currentItem();
  // A gun picked up or swapped into the held slot mid-reload must not have its
  // reserve spent finishing someone else's reload.
  if (player.reloadItem && it !== player.reloadItem) {
    player.reloadItem = null;
    player.shellLoad = false;
    return;
  }
  player.reloadItem = null;

  if (it && it.kind === 'weapon' && weaponUsesAmmo(it)) {
    const def = gunStats(it);
    const at = def.ammo;
    if (def.perPellet) {
      // one shell in — the click is the reload sound — and the next one starts
      // by itself until the tube is full or the reserve runs out
      if (def.noAmmo) {
        it.mag = Math.min(def.mag, (it.mag || 0) + 1);
      } else if ((player.ammo[at] || 0) > 0) {
        it.mag = Math.min(def.mag, (it.mag || 0) + 1);
        player.ammo[at] = Math.max(0, (player.ammo[at] || 0) - 1);
      }
      const full = (it.mag || 0) >= def.mag;
      const dry = !def.noAmmo && (player.ammo[at] || 0) <= 0;
      if (!full && !dry) {
        player.reloading = true;
        player.reloadItem = it;
        player.reloadStart = state.time;
        player.shellLoad = true;
        player.reloadEnd = state.time + Math.max(0.28, (def.reload || 2) / Math.max(1, def.mag));
        sfx('reload');
        refreshHotbar();
        updateAmmoReadout();
        return;
      }
      player.shellLoad = false;
      player.heat = 0;
      player.overheated = false;
      refreshHotbar();
      updateAmmoReadout();
      updateAmmoDial();
      return;
    }
    player.shellLoad = false;
    const need = Math.max(0, def.mag - (it.mag || 0));
    if (def.noAmmo) {
      it.mag = def.mag;                 // its own supply: the reserve is untouched
    } else {
      const take = Math.min(need, player.ammo[at] || 0);
      it.mag = (it.mag || 0) + take;
      player.ammo[at] = Math.max(0, (player.ammo[at] || 0) - take);
    }
    player.heat = 0;
    player.overheated = false;
    it.overheated = false;
    it.rampShots = 0;
    refreshHotbar();
    updateAmmoReadout();
    updateAmmoDial();
    return;
  }
  player.shellLoad = false;
  if (it && it.kind === 'weapon') { it.heat = 0; it.overheated = false; }
  player.heat = 0;
  player.overheated = false;
  refreshHotbar();
  updateAmmoReadout();
  updateAmmoDial();
}

/* =========================================================================
   MELEE — the Infinite Edge and the Tearblade
   A swing, not a shot: an arc in front of you, no reserve, and a blade that
   bites harder with every elimination it takes. It never takes a fitting.
   ========================================================================= */
function swingMelee(it, w) {
  player.nextFire = state.time + 60 / (w.rpm || 110);
  it.lastShotAt = state.time;
  player.lastShotAt = state.time;
  player.bloom = 0;
  sfx(w.sfx || 'throw');
  camRig.recoil += 0.06;
  flashMuzzle(player.rig);
  // the swing is in front of the hand that holds the gun (in VR the right one)
  const aimArc = new THREE.Vector3();
  aimDir(aimArc);
  const arcLen = Math.hypot(aimArc.x, aimArc.z) || 1;
  const fx = aimArc.x / arcLen, fz = aimArc.z / arcLen;
  const origin = new THREE.Vector3(player.pos.x, player.pos.y + 1.2, player.pos.z);
  let hitAny = false;
  let killed = false;
  // the Rift Age's Tearblade: it swings farther, reaches up to three bodies,
  // and its ramp is its own (60-rift-gear.js)
  if (w.cleave && typeof tearbladeSwing === 'function') {
    const hits = tearbladeSwing(it, w);
    if (hits > 0) { hitAny = true; killed = true; it.edgeKills = Math.min(3, (it.edgeKills || 0) + 1); }
  } else {
    for (let i = 0; i < bots.length; i++) {
      const b = bots[i];
      if (!b.alive || b.out || b.dropping) continue;
      if (state.teamMode && b.team === player.team) continue;
      const dx = b.pos.x - player.pos.x, dz = b.pos.z - player.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > w.range + (b.boss ? 1.2 : 0.45)) continue;
      const dot = (dx / (d || 1)) * fx + (dz / (d || 1)) * fz;
      if (dot < 0.45) continue;                       // roughly in front of you
      const scale = 1 + Math.min(2, it.edgeKills || 0) * 0.18;
      const dmg = w.dmg * RARITY[it.rarity].mult * scale * anomalyDamageMul();
      damageBot(b, dmg, 'You', false, b.pos.clone().setY(b.pos.y + 1.1));
      tracerFX(origin, b.pos.clone().setY(b.pos.y + 1.1), 0xffe070);
      hitAny = true;
      if (!b.alive) killed = true;
    }
  }
  if (killed && !w.cleave) {
    it.edgeKills = Math.min(11, (it.edgeKills || 0) + 1);
    toast('THE EDGE BITES DEEPER · +18%', 'sub');
  }
  if (hitAny) {
    hitmarker(false);
    sfx('hit');
  }
  shake(0.05);
  updateAmmoReadout();
}

/* =========================================================================
   LOCK-ON — the Sporecaster
   Keep one target in your sights for a second — just in the gun's range and
   roughly in front of you, not pinned under the dot — and the mushroom locks:
   the reticle fills, the target gets a bracket, and the next round steers.
   ========================================================================= */
const LOCK_CONE = 0.19;   // about 11° either side: aim near them, not on them
function lockTargetUnderReticle(w) {
  if (!w || !w.homing) return null;
  if (!player.alive || player.dropping || player.knocked) return null;
  const origin = new THREE.Vector3();
  aimOrigin(origin);
  const dir = new THREE.Vector3();
  aimDir(dir);
  const to = new THREE.Vector3();
  let best = null;
  let bestDist = Infinity;
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || b.out || b.dropping || b.knocked) continue;
    if (state.teamMode && b.team === player.team) continue;
    to.set(b.pos.x - origin.x, b.pos.y + 1.0 - origin.y, b.pos.z - origin.z);
    const dist = to.length();
    if (dist < 0.5 || dist > w.range) continue;
    const dot = to.normalize().dot(dir);
    if (dot <= 0) continue;
    // Their own width at this range, plus the slack: the reticle has to be in
    // their direction, not exactly on their chest.
    const slack = Math.atan2(b.boss ? 1.7 : 1.15, Math.max(1, dist)) + LOCK_CONE;
    if (Math.acos(clamp(dot, -1, 1)) > slack) continue;
    if (dist < bestDist) { bestDist = dist; best = b; }
  }
  return best;
}

function updateAimLock(dt) {
  const it = currentItem();
  const w = it && it.kind === 'weapon' ? gunStats(it) : null;
  if (!player.lock) player.lock = { target: null, t: 0, time: 1, ready: false };
  const lock = player.lock;
  if (!w || !w.homing) {
    lock.target = null;
    lock.t = 0;
    lock.ready = false;
    return;
  }
  const seen = lockTargetUnderReticle(w);
  if (!seen) {
    lock.target = null;
    lock.t = 0;
    lock.ready = false;
    return;
  }
  if (lock.target !== seen) {
    lock.target = seen;
    lock.t = 0;
    lock.time = w.lockTime || 1;
    lock.ready = false;
    sfx('switch');
  }
  if (lock.ready) return;
  lock.t += dt;
  if (lock.t >= (w.lockTime || 1)) {
    lock.ready = true;
    sfx('unlock');
    toast('LOCKED · THE SPORE WILL FIND THEM', 'sub');
  }
}

/* The bracket on a locked target: a ring that closes as the lock fills. */
let lockMark = null;
function updateLockMark() {
  const lock = player.lock;
  if (!lock || !lock.target || !lock.target.alive || lock.target.out) {
    if (lockMark) { lockMark.visible = false; }
    return;
  }
  if (!lockMark) {
    lockMark = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.7, 24),
      new THREE.MeshBasicMaterial({ color: 0xffd451, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false })
    );
    lockMark.renderOrder = 15;
    fxGroup.add(lockMark);
  }
  const t = lock.target;
  lockMark.visible = true;
  lockMark.position.set(t.pos.x, t.pos.y + 1.4, t.pos.z);
  lockMark.quaternion.copy(camera.quaternion);
  const frac = lock.ready ? 1 : clamp(lock.t / (lock.time || 1), 0, 1);
  lockMark.scale.setScalar(1.9 - frac * 0.9);
  lockMark.material.color.setHex(lock.ready ? 0x7dffb0 : 0xffd451);
}

function startUse() {
  const it = currentItem();
  if (!it || it.kind !== 'heal' || player.using) return;
  if (!player.alive || player.knocked || player.dropping) return;
  const h = HEALS[it.type];
  if (!h) return;
  // the thermal flask is drunk for its immunity, not for health or shield
  if (h.thermal) {
    if (state.time < (player.thermalUntil || 0) - 0.5) {
      toast('THE FLASK IS ALREADY IN YOU', 'sub');
      return;
    }
    player.using = it.type;
    player.useStart = state.time;
    player.useEnd = state.time + h.time;
    sfx('heal');
    return;
  }
  // Fortnite's consumables carry their own ceilings: a bandage stops at 75, a
  // small shield at 50, a shield potion at 100 (61-fortnite.js)
  const capHp = h.capHp === undefined ? player.maxHp : Math.min(player.maxHp, h.capHp);
  const capSh = h.capShield === undefined ? player.maxShield : Math.min(player.maxShield, h.capShield);
  const wantsHp = h.hp > 0 && player.hp < capHp;
  const wantsShield = h.shield > 0 && player.shield < capSh;
  if (!wantsHp && !wantsShield) {
    toast(h.hp > 0 ? 'HEALTH FULL' : 'SHIELD FULL', 'sub');
    return;
  }
  player.using = it.type;
  player.useStart = state.time;
  player.useEnd = state.time + h.time;
  sfx('heal');
}

function finishUse() {
  const it = currentItem();
  player.using = null;
  if (!it || it.kind !== 'heal') return;
  const h = HEALS[it.type];
  if (!h) return;
  // the thermal flask pays no health: it buys eight seconds of immunity to the
  // caldera's fire (60-rift-gear.js)
  if (h.thermal) {
    player.thermalUntil = Math.max(player.thermalUntil || 0, state.time + h.thermal);
    it.count = Math.max(0, (it.count || 1) - 1);
    if (it.count <= 0) player.inv[player.slot] = null;
    toast('THERMAL FLASK · THE FIRE CANNOT TOUCH YOU', 'sub');
    sfx('heal');
    refreshHotbar();
    return;
  }
  // the consumable tops up to its own ceiling, never past it
  const capHp = h.capHp === undefined ? player.maxHp : Math.min(player.maxHp, h.capHp);
  const capSh = h.capShield === undefined ? player.maxShield : Math.min(player.maxShield, h.capShield);
  if (h.hp) player.hp = Math.min(capHp, player.hp + h.hp);
  if (h.shield) player.shield = Math.min(capSh, player.shield + h.shield);
  // a pepper is drunk for the run: 8 seconds of extra speed, not health
  if (h.sprintBoost) {
    player.sprintBoostUntil = state.time + h.sprintBoost;
    toast('SPICED · FASTER FOR ' + h.sprintBoost + 's', 'sub');
  }
  it.count--;
  if (it.count <= 0) player.inv[player.slot] = null;
  sfx('pickup');
  refreshHotbar();
}

/* Siphon: ranked and tournament eliminations restore 100 health, then shield. */
function applySiphon() {
  if (!player.alive) return;
  let left = SIPHON_AMOUNT;
  const hpGain = Math.min(left, Math.max(0, player.maxHp - player.hp));
  player.hp += hpGain;
  left -= hpGain;
  let shGain = 0;
  if (left > 0) {
    shGain = Math.min(left, Math.max(0, player.maxShield - player.shield));
    player.shield += shGain;
  }
  const total = hpGain + shGain;
  if (total < 0.5) return;
  const vit = document.getElementById('vitals');
  if (vit) {
    vit.classList.remove('siphon');
    void vit.offsetWidth;
    vit.classList.add('siphon');
    setTimeout(() => vit.classList.remove('siphon'), 640);
  }
  sfx('heal');
  toast('SIPHON +' + Math.round(total), 'sub');
}

function hurtPlayer(dmg, sourceName, fromStorm, fromPos) {
  if (!player.alive) return;
  if (player.inBus) return;   // on the bus you are out of the fight, and it cannot be shot down
  if (adminOn('god')) return;
  let d = dmg;
  if (!fromStorm && hasBoon('plate')) d *= 0.85;
  if (!fromStorm && hasBoon('med_shell')) d *= 0.75;
  if (!fromStorm && hasBoon('med_crust')) d *= 0.8;
  // the caldera's own set pays on top of either medallion alone
  if (!fromStorm && hasSet('vent')) d *= 0.9;
  // both halves of the hunt pay together on top of each medallion alone
  if (!fromStorm && hasSet('hunt')) d *= 0.9;
  if (fromStorm && hasBoon('med_storm')) d *= 0.5;
  // a hit taken while a deep chest is coming open loses it
  if (player.channel && player.channel.type === 'deep') {
    player.channel = null;
    toast('DEEP CHEST LOST', 'sub');
  }
  let shieldPart = 0;
  let healthPart = 0;
  // A fall is the ground, not a bullet: it takes health only and never shield,
  // so a full shield bar does not save you from a long drop.
  const fall = sourceName === 'The Fall';
  player.lastDamage = state.time;
  if (!fromStorm && !fall) {
    if (player.overshield > 0) {
      const o = Math.min(player.overshield, d);
      player.overshield -= o;
      d -= o;
      shieldPart += o;
    }
    if (d > 0 && player.shield > 0) {
      const s = Math.min(player.shield, d);
      player.shield -= s;
      d -= s;
      shieldPart += s;
    }
  }
  player.hp -= d;
  healthPart = Math.max(0, d);
  player.lastHitBy = sourceName;
  /* A hit taken in the room lands like a shove. The legs stop answering and the
     gun comes down for a beat — which is the whole reason the room is a fight
     and not a duel: whoever lands the last one has the other man reeling. */
  if (gulag.active && !fromStorm && !fall) {
    player.stunUntil = Math.max(player.stunUntil || 0, state.time + 0.3 + Math.min(0.2, healthPart * 0.012));
    shake(0.34 + Math.min(0.2, healthPart * 0.01));
  }
  if (!fromStorm) {
    // the archetype of whoever hit you, so the incoming-hit arc names it
    let atkRole = '';
    const sn = String(sourceName || '');
    if (sn && sn !== 'Storm' && sn !== 'The Fall') {
      for (let i = 0; i < bots.length; i++) {
        if (bots[i].name === sn) { atkRole = roleName(bots[i]); break; }
      }
    }
    hurtFeedback(shieldPart, healthPart, fromPos, atkRole);
  }
  if (player.hp <= 0) {
    player.hp = 0;
    if (!fromStorm && canKnockPlayer()) knockPlayer(sourceName || 'Storm');
    else playerDie(sourceName || 'Storm');
  }
}

/* ---------------- death animation ---------------- */
const corpses = [];

function spawnCorpse(rig, mode) {
  if (!rig || !rig.group) return;
  const g = rig.group.clone(true);
  g.position.copy(rig.group.position);
  g.rotation.copy(rig.group.rotation);
  g.visible = true;
  dynGroup.add(g);
  corpses.push({
    g,
    t: 0,
    mode: mode || 'topple',
    dir: Math.random() < 0.5 ? 1 : -1,
    twist: rand(-0.45, 0.45),
    baseY: g.position.y,
    baseScale: g.scale.clone(),
  });
}

function updateCorpses(dt) {
  for (let i = corpses.length - 1; i >= 0; i--) {
    const c = corpses[i];
    c.t += dt;
    const t = c.t;
    // a fall is not a topple: the body hits face down, spreads out flat, and
    // goes through the ground in half the time a shot body takes
    if (c.mode === 'fall') {
      if (t < 0.16) {
        const p = t / 0.16;
        const e = 1 - Math.pow(1 - p, 3);
        c.g.rotation.x = c.dir * e * 1.57;
        c.g.rotation.z = c.twist * e * 0.35;
        c.g.position.y = c.baseY - e * 0.44;
        c.g.scale.set(
          c.baseScale.x * (1 + e * 0.6),
          c.baseScale.y * (1 - e * 0.82),
          c.baseScale.z * (1 + e * 0.6)
        );
      } else {
        const p = clamp((t - 0.16) / 0.62, 0, 1);
        c.g.position.y = c.baseY - 0.44 - p * 0.7;
        if (p >= 1) {
          if (c.g.parent) c.g.parent.remove(c.g);
          corpses.splice(i, 1);
        }
      }
      continue;
    }
    if (t < 0.45) {
      const p = t / 0.45;
      const e = 1 - Math.pow(1 - p, 3);
      c.g.rotation.x = c.dir * e * 1.45;
      c.g.rotation.z = c.twist * e;
      c.g.position.y = c.baseY + Math.sin(p * Math.PI) * 0.12;
    } else if (t < 1.15) {
      const p = (t - 0.45) / 0.7;
      c.g.rotation.x = c.dir * (1.45 + p * 0.12);
      c.g.position.y = c.baseY;
    } else {
      const p = clamp((t - 1.15) / 0.7, 0, 1);
      c.g.position.y = c.baseY - p * 1.6;
      c.g.rotation.x = c.dir * (1.57 + p * 0.3);
      if (p >= 1) {
        if (c.g.parent) c.g.parent.remove(c.g);
        corpses.splice(i, 1);
      }
    }
  }
}

/* =========================================================================
   THE GULAG
   In battle royale and ranked battle royale the first death is not the end. The
   screen goes black the millisecond it happens, you wake in a small room above the
   island and fight one bot called the GULAG. Win and you slam back down into the
   same match; lose and you are eliminated as usual — in ranked, with the recap and
   the RP it would have cost. It happens once per match.

   The room is not a clean arena. You were dead a second ago: the screen fades in
   and out, the world is soft at the edges, the whole thing runs slow, and a
   countdown holds the two of you apart until you are on your feet.
   ========================================================================= */
const GULAG_Y = 1200;        // the room floats far above the island, out of its sight
const GULAG_HALF = 9;        // half the width of the room
/* How slow the room runs, by phase. The tired screen is most of the difficulty
   and most of the feel: at 0.45 nothing you do lands when you meant it to. */
const GULAG_SLOW = { wake: 0.45, count: 0.6, fight: 0.82, won: 0.7 };
const gulag = {
  active: false, spent: false, phase: '', t: 0, rt: 0, said: false,
  saved: null, foe: null, group: null, cols: [], deathPos: null,
  count: 3,        // the number the countdown said last
};
let gulagSayTimer = 0;

function gulagEligible() {
  // battle royale and ranked battle royale: the first death is the room
  const m = state.mode;
  return (m === 'br' || m === 'ranked') && !gulag.spent && !state.ended && !partyInParty();
}

function gulagSetPhase(p) {
  gulag.phase = p;
  gulag.t = 0;
  gulag.rt = 0;   // each phase keeps its own real clock: black, fade, wake, count
}

/* The tired screen: three body classes, and the stylesheet does the rest. */
function gulagTired(on, clearing) {
  document.body.classList.toggle('gulag-tired', !!on);
  document.body.classList.toggle('gulag-clearing', !!(on && clearing));
  if (!on) document.body.classList.remove('gulag-stun');
}

/* The countdown to the 1v1. n is 3, 2, 1, or 0 for FIGHT. */
function gulagCountdown(on, n) {
  const box = document.getElementById('gulagCount');
  const num = document.getElementById('gulagCountNum');
  const sub = document.getElementById('gulagCountSub');
  if (!box || !num) return;
  if (!on) {
    box.classList.add('hide');
    box.classList.remove('tick', 'go');
    return;
  }
  const fight = n <= 0;
  box.classList.remove('hide');
  box.classList.toggle('go', fight);
  num.textContent = fight ? 'FIGHT' : String(n);
  if (sub) sub.textContent = fight ? 'FIRST TO FALL IS OUT' : 'THE FIGHT STARTS';
  // restarted by hand so the same number can pop twice in a row
  box.classList.remove('tick');
  void box.offsetWidth;
  box.classList.add('tick');
  sfx(fight ? 'elim' : 'switch');
}

/* The room runs slow, and animate() eases timeScale back to 1 by itself every
   frame, so it has to be re-asserted here for as long as the room is up. */
function gulagTimeScale(phase, stunned) {
  let s = GULAG_SLOW[phase] || 1;
  if (stunned) s = Math.min(s, 0.5);
  state.timeScale = s;
}

function gulagBlackout(on) {
  document.body.classList.toggle('gulag-black', !!on);
  const veil = document.getElementById('gulagVeil');
  if (veil) veil.style.opacity = on ? '1' : '0';
  if (!on) {
    const cap = document.getElementById('gulagCap');
    if (cap) cap.classList.add('hide');
  }
}

/* The line is spoken and captioned. The voice is the device's own, so on a phone
   without one the caption still carries the line. */
function gulagSay(line) {
  const cap = document.getElementById('gulagCap');
  const txt = document.getElementById('gulagLine');
  if (cap && txt) {
    txt.textContent = line;
    cap.classList.remove('hide');
  }
  clearTimeout(gulagSayTimer);
  gulagSayTimer = setTimeout(() => { if (cap) cap.classList.add('hide'); }, 3200);
  if (!('speechSynthesis' in window) || !window.SpeechSynthesisUtterance) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(line);
    u.rate = 0.95;
    u.pitch = 0.85;
    const voices = speechSynthesis.getVoices();
    const v = voices.find((x) => /^en/i.test(x.lang) && !/female/i.test(x.name) &&
      /daniel|aaron|fred|alex|david|tom|male/i.test(x.name)) ||
      voices.find((x) => /^en/i.test(x.lang));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch (e) { /* no speech here: the caption carries the line */ }
}

/* iOS only speaks after a tap: the Play tap that starts every match unlocks it. */
function gulagPrime() {
  if (!('speechSynthesis' in window) || !window.SpeechSynthesisUtterance) return;
  try {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    speechSynthesis.speak(u);
  } catch (e) { /* ignore */ }
}

function gulagReset() {
  if (gulag.saved) gulagRestore();
  else gulagBlackout(false);
  gulagTired(false, false);
  gulagCountdown(false);
  gulag.active = false;
  gulag.spent = false;
  gulag.rt = 0;
  gulag.count = 3;
  player.stunUntil = 0;
  state.timeScale = 1;
  gulagPrime();
}

/* The room is built above the island, with its own floor, walls and ceiling. */
function buildGulagRoom() {
  const g = new THREE.Group();
  dynGroup.add(g);
  gulag.group = g;
  const H = GULAG_HALF;
  const floorMat = mat(0x3b424b, true);
  const wallMat = mat(0x5a616c, true);
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffe2b0 });
  const piece = (w, h, d, x, y, z, m) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    g.add(mesh);
  };
  piece(H * 2, 1, H * 2, 0, GULAG_Y - 0.5, 0, floorMat);
  piece(H * 2, 0.6, H * 2, 0, GULAG_Y + 5.5, 0, wallMat);
  piece(4, 0.1, 4, 0, GULAG_Y + 5.2, 0, lampMat);
  piece(H * 2, 5, 0.6, 0, GULAG_Y + 2.5, -H, wallMat);
  piece(H * 2, 5, 0.6, 0, GULAG_Y + 2.5, H, wallMat);
  piece(0.6, 5, H * 2, -H, GULAG_Y + 2.5, 0, wallMat);
  piece(0.6, 5, H * 2, H, GULAG_Y + 2.5, 0, wallMat);
  /* The lamp hangs in the middle of the room and now actually lights it. The
     room used to be lit only by the island's sun, which points wherever the
     player stands: the opponent could come out of the wardrobe in a shirt the
     same value as the wall and be a silhouette in a black box. A soft lamp over
     the middle of the floor makes every body in it a body you can see. The light
     is a child of the room, so it leaves with it. */
  const lamp = new THREE.HemisphereLight(0xfff0d8, 0x40484f, 1.5);
  lamp.position.set(0, GULAG_Y + 4.6, 0);
  g.add(lamp);
  // the same room as colliders: the floor stands, the walls and ceiling hold
  const cols = [
    addBox(0, GULAG_Y - 0.5, 0, H, 0.5, H, null),
    addBox(0, GULAG_Y + 5.5, 0, H, 0.3, H, null, { noStand: true }),
    addBox(0, GULAG_Y + 2.5, -H, H, 2.5, 0.3, null, { noStand: true }),
    addBox(0, GULAG_Y + 2.5, H, H, 2.5, 0.3, null, { noStand: true }),
    addBox(-H, GULAG_Y + 2.5, 0, 0.3, 2.5, H, null, { noStand: true }),
    addBox(H, GULAG_Y + 2.5, 0, 0.3, 2.5, H, null, { noStand: true }),
  ];
  for (let i = 0; i < cols.length; i++) gridInsert(cols[i]);
  gulag.cols = cols;
}

/* The room's opponent carries a deliberate, single-shot gun: a duel in a box is
   decided by who lands what, not by who is holding the fastest spray. */
const ROOM_GUNS = ['revolver', 'lever', 'hunting', 'scopedar'];
function roomFoeGun() {
  const ok = ROOM_GUNS.filter(weaponAllowed);
  return ok.length ? pick(ok) : botWeaponType(1);
}

function gulagSpawnFoe() {
  const rig = makeRig(pick(SHIRTS), pick(PANTS), pick(SKIN_TONES), undefined, 'gulag');
  const w = makeWeapon(roomFoeGun(), 0);
  setRigWeapon(rig, w.type);
  // The opponent is drawn from the first frame in the room: the rig is shown
  // explicitly, and it stands on a ring so a dark room cannot hide it.
  rig.group.visible = true;
  const mark = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 0.94, 24),
    new THREE.MeshBasicMaterial({ color: 0xff4d5e, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false })
  );
  mark.rotation.x = -Math.PI / 2;
  mark.position.y = 0.03;
  rig.group.add(mark);
  const b = {
    name: 'GULAG', gulag: true, skill: 0.3, rig, role: '', team: 1, mate: false, remote: false,
    boss: false, out: false, alive: true, dropping: false, knocked: false,
    pos: new THREE.Vector3(0, GULAG_Y + 0.12, -4), vel: new THREE.Vector3(),
    yaw: 0, hp: 100, shield: 0, overshield: 0, lastHit: -99,
    weapon: w, mag: WEAPONS[w.type].mag, loadout: [w], activeSlot: 0,
    heat: 0, heatLock: 0, nextFire: 0, reloadEnd: 0, swapUntil: 0, swapCd: 0,
    comboUntil: 0, flinchUntil: 0, strafe: 1, strafeT: 0,
  };
  rig.group.position.copy(b.pos);
  gulag.group.add(rig.group);
  gulag.foe = b;
  bots.push(b);
}

/* Puts the island aside, and the room in its place: the match's bots, storm,
   sky, fog and draw distance are saved and come back exactly as they were. */
function gulagStart(killer) {
  if (!gulagEligible()) return false;
  gulag.spent = true;
  gulag.active = true;
  gulag.said = false;
  gulag.rt = 0;
  gulag.count = 3;
  player.stunUntil = 0;
  gulag.deathPos = player.pos.clone();
  toggleInventory(false);
  hideVending();
  closeReport();
  if (player.driving) {
    player.driving.driver = null;
    player.driving.speed = 0;
    player.driving = null;
  }
  player.rider = false;
  player.inBus = false;
  player.using = null;
  player.channel = null;
  player.reloading = false;
  player.knocked = false;
  gulag.saved = {
    bots: bots.splice(0),
    storm: storm.active,
    fog: [scene.fog.color.clone(), scene.fog.near, scene.fog.far],
    sky: skyMat ? [skyMat.uniforms.uTop.value.clone(), skyMat.uniforms.uHor.value.clone(),
      skyMat.uniforms.uLow.value.clone()] : null,
  };
  storm.active = false;
  if (storm.visual) storm.visual.visible = false;
  if (storm.ring) storm.ring.visible = false;
  scene.fog.color.setHex(0x05060a);
  // far enough back that a man eight metres away is never fogged into the wall
  scene.fog.near = 30;
  scene.fog.far = 52;
  if (skyMat) {
    skyMat.uniforms.uTop.value.setHex(0x010203);
    skyMat.uniforms.uHor.value.setHex(0x040507);
    skyMat.uniforms.uLow.value.setHex(0x020304);
  }
  buildGulagRoom();
  gulagSpawnFoe();
  // the body comes back at full health with nothing to lose but the fight
  player.alive = true;
  player.hp = player.maxHp;
  player.shield = 0;
  player.overshield = 0;
  player.vel.set(0, 0, 0);
  player.onGround = true;
  player.dropping = false;
  player.yaw = Math.PI;
  player.pitch = -0.1;
  if (player.rig) {
    player.rig.group.visible = true;
    player.rig.group.rotation.x = 1.45;   // lying on the floor until it wakes
  }
  camRig.ready = false;
  gulagBlackout(true);
  gulagSetPhase('black');
  // the lids are down before the veil lifts: the room is never seen clearly first
  gulagTired(true, false);
  gulagCountdown(false);
  return true;
}

/* Puts the island back exactly as it was. */
function gulagRestore() {
  const s = gulag.saved;
  for (let i = 0; i < gulag.cols.length; i++) removeCollider(gulag.cols[i], true);
  gulag.cols = [];
  if (gulag.group && gulag.group.parent) gulag.group.parent.remove(gulag.group);
  gulag.group = null;
  gulag.foe = null;
  gulag.phase = '';
  if (s) {
    bots.length = 0;
    for (let i = 0; i < s.bots.length; i++) bots.push(s.bots[i]);
    storm.active = s.storm;
    scene.fog.color.copy(s.fog[0]);
    scene.fog.near = s.fog[1];
    scene.fog.far = s.fog[2];
    if (s.sky && skyMat) {
      skyMat.uniforms.uTop.value.copy(s.sky[0]);
      skyMat.uniforms.uHor.value.copy(s.sky[1]);
      skyMat.uniforms.uLow.value.copy(s.sky[2]);
    }
    gulag.saved = null;
  }
  gulagTired(false, false);
  gulagCountdown(false);
  state.timeScale = 1;
  gulagBlackout(false);
}

/* The player lost the room: the match goes on to its ordinary end. */
function gulagLose() {
  const spot = gulag.deathPos;
  gulagRestore();
  gulag.active = false;
  if (spot) player.pos.copy(spot);
}

/* The player won the room: slam back down onto the spot they fell from. */
function gulagReturn() {
  const spot = gulag.deathPos || player.pos;
  gulagRestore();
  gulag.active = false;
  player.stunUntil = 0;
  const ground = Math.max(terrainHeight(spot.x, spot.z), TERRAIN_FLOOR);
  player.pos.set(spot.x, ground + 170, spot.z);
  player.vel.set(0, 0, 0);
  player.onGround = false;
  player.dropping = false;
  player.gulagDrop = true;   // the slam is not a fall: no damage for it
  if (player.rig) player.rig.group.rotation.x = 0;
  camRig.ready = false;
  toast('BACK IN THE MATCH', 'sub');
}

function gulagLanded() {
  player.gulagDrop = false;
  groundBurst(player.pos.clone(), 1.2);
  shockwaveFX(player.pos.clone(), 4.2);
  impactFX(player.pos.clone());
  shake(0.5);
  camRig.landDip = Math.max(camRig.landDip || 0, 0.55);
  sfx('crash');
}

/* The room's clock: black, the lids lifting, the wake-up line, the countdown to
   the 1v1, the fight, the win. */
function updateGulag(dt) {
  gulag.t += dt;
  const t = gulag.t;
  const rig = player.rig;
  const stunned = state.time < (player.stunUntil || 0);
  // the room runs slow, and this is the only thing holding it there
  gulagTimeScale(gulag.phase, stunned);
  /* Real time, for the countdown. Everything else in the room may drag, but a
     countdown that drags does not read as a countdown. */
  gulag.rt += dt / Math.max(0.25, state.timeScale || 1);
  const rt = gulag.rt;

  if (gulag.phase === 'black') {
    // the body is held in the room while the screen is still black
    player.pos.set(0, GULAG_Y + 0.12, 4);
    player.vel.set(0, 0, 0);
    if (rt >= 0.9) gulagSetPhase('fade');
  } else if (gulag.phase === 'fade') {
    /* The lids come up and go back down again on the way: the screen lifts, dips
       a little, and lifts again, so the room washes in instead of cutting in. */
    const k = clamp(rt / 3.4, 0, 1);
    const dip = Math.sin(k * 10.5) * 0.07 * (1 - k);
    const veil = document.getElementById('gulagVeil');
    if (veil) veil.style.opacity = String(clamp(1 - k + dip, 0, 1));
    if (k >= 1) {
      gulagBlackout(false);
      gulagSetPhase('wake');
    }
  } else if (gulag.phase === 'wake') {
    if (!gulag.said && rt >= 0.4) {
      gulag.said = true;
      gulagSay('What happened?');
    }
    if (rig) rig.group.rotation.x = 1.45 * (1 - clamp(rt / 2.4, 0, 1));
    if (rt >= 2.6) {
      if (rig) rig.group.rotation.x = 0;
      gulagSetPhase('count');
      gulag.count = 3;
      gulagCountdown(true, 3);
      // the eyes are open now: the world sharpens back up for the fight
      document.body.classList.add('gulag-clearing');
    }
  } else if (gulag.phase === 'count') {
    /* 3 · 2 · 1 · FIGHT, on a clock of its own. The room is running slow, so the
       countdown divides it back out: a countdown that drags reads as broken. */
    const left = Math.max(0, Math.min(3, 3 - Math.floor(gulag.rt)));
    if (left !== gulag.count) {
      gulag.count = left;
      gulagCountdown(true, left);
    }
    if (gulag.rt >= 3.1) {
      gulagSetPhase('fight');
      // FIGHT stays on screen for a beat after the count has gone
      setTimeout(() => { if (gulag.phase !== 'count') gulagCountdown(false); }, 700);
      toast('GULAG · 1V1 · WIN TO GET OUT', 'sub');
    }
  } else if (gulag.phase === 'fight') {
    // every hit taken rings the head for a beat; the class is the ringing
    document.body.classList.toggle('gulag-stun', stunned);
  } else if (gulag.phase === 'won') {
    document.body.classList.remove('gulag-stun');
    if (t >= 1.4) {
      gulagReturn();
      return;
    }
  }
  if (gulag.foe) updateGulagFoe(gulag.foe, dt);
  if (rig) rig.group.position.copy(player.pos);
}

/* The GULAG holds its ground in the room, closes to a fighting range and fires. */
function updateGulagFoe(b, dt) {
  const dx = player.pos.x - b.pos.x, dz = player.pos.z - b.pos.z;
  const d = Math.hypot(dx, dz) || 1;
  b.yaw = Math.atan2(dx, dz);
  if (gulag.phase === 'fight' && b.alive) {
    b.strafeT -= dt;
    if (b.strafeT <= 0) {
      b.strafeT = 0.9 + Math.random() * 1.2;
      b.strafe = Math.random() < 0.5 ? 1 : -1;
    }
    let mx = (-dz / d) * b.strafe, mz = (dx / d) * b.strafe, sp = 3.4;
    if (d > 11) { mx = dx / d; mz = dz / d; sp = 4.6; }
    else if (d < 6) { mx = -dx / d; mz = -dz / d; sp = 3.0; }
    const lim = GULAG_HALF - 1.2;
    b.pos.x = clamp(b.pos.x + mx * sp * dt, -lim, lim);
    b.pos.z = clamp(b.pos.z + mz * sp * dt, -lim, lim);
  } else if (gulag.phase === 'wake' || gulag.phase === 'count') {
    /* It waits. The countdown belongs to whoever is getting up: the other one
       stands there and rolls its shoulders, so the room is not a surprise. */
    b.pos.x = clamp(b.pos.x, -GULAG_HALF + 1.2, GULAG_HALF - 1.2);
    b.pos.z = clamp(b.pos.z, -GULAG_HALF + 1.2, GULAG_HALF - 1.2);
  }
  // the body is put in the room before it fires: the opponent is shown every
  // frame whatever the weapon does, so nothing can leave it off the screen
  b.pos.y = GULAG_Y + 0.12;
  if (gulag.group) gulag.group.visible = true;
  b.rig.group.visible = true;
  b.rig.group.position.copy(b.pos);
  // the stagger is drawn, not just felt: a hit turns the body off its aim
  const stagger = Math.max(0, (b.flinchUntil || 0) - state.time) * 3.2;
  b.rig.group.rotation.y = b.yaw + (b.flinchYaw || 0) * stagger;
  if (gulag.phase === 'fight' && b.alive) botFire(b, player);
}

/* The GULAG takes damage straight away: the room has no shield to chew through.
   Every hit staggers it — a shot that does not move the other man does not read
   as a shot, and the room is close enough that a stagger is worth a bullet. */
function gulagHit(b, amount, attackerName, head, point) {
  if (gulag.phase !== 'fight' || !b.alive) return;
  b.hp -= amount;
  b.lastHit = state.time;
  const stagger = (head ? 0.52 : 0.3) + Math.random() * 0.12;
  b.flinchUntil = state.time + stagger;
  b.nextFire = Math.max(b.nextFire || 0, b.flinchUntil);
  b.flinchYaw = (Math.random() - 0.5) * (head ? 1.9 : 1.15);
  // its feet skid back with the round, a little
  const dx = b.pos.x - player.pos.x, dz = b.pos.z - player.pos.z;
  const dd = Math.hypot(dx, dz) || 1;
  const lim = GULAG_HALF - 1.2;
  b.pos.x = clamp(b.pos.x + (dx / dd) * (head ? 0.5 : 0.3), -lim, lim);
  b.pos.z = clamp(b.pos.z + (dz / dd) * (head ? 0.5 : 0.3), -lim, lim);
  if (attackerName === 'You') {
    damageNumber(point || b.pos, amount, { head: !!head, ref: b });
    hitmarker(b.hp <= 0);
    sfx(b.hp <= 0 ? 'elim' : 'hit');
  }
  if (b.hp > 0) return;
  b.hp = 0;
  b.alive = false;
  spawnCorpse(b.rig);
  b.rig.group.visible = false;
  player.kills++;
  addFeed('You', b.name, true);
  sfx('elim');
  document.body.classList.remove('gulag-stun');
  gulagSetPhase('won');
  toast('GULAG CLEARED · BACK TO THE MAP', 'sub');
}

function playerDie(killer) {
  if (!player.alive) return;
  // the boss mark dies with the body: the medallion drops with the loot
  dropBossMark();
  // ... and it is put back on the floor, so the next hand can take it
  if (hasBoon('med_warden')) {
    const bi = (player.boons || []).indexOf('med_warden');
    if (bi >= 0) player.boons.splice(bi, 1);
    spawnLoot(player.pos.x + rand(-0.8, 0.8), player.pos.y + 0.5, player.pos.z + rand(-0.8, 0.8), makeBoon('med_warden'));
    renderBoons();
    renderBoonList();
  }
  // a death the first time round is the GULAG, not the end
  if (gulag.active) gulagLose();
  else if (gulagStart(killer)) return;
  player.alive = false;
  player.knocked = false;
  // a crown the body was wearing passes to whoever holds the next count
  // (52-kill-leader.js)
  if (typeof killLeaderRefresh === 'function') killLeaderRefresh(killer);
  // The host keeps the match: tell it the mate slot is out, and the match
  // carries on for whoever is still standing on the team.
  if (state.netGuest && net.connected) netSend({ t: 'mdead', by: String(killer || 'Storm') });
  // dying at the wheel leaves the car parked and the body on the ground
  if (player.driving) {
    player.driving.driver = null;
    player.driving.speed = 0;
    player.driving = null;
    if (player.rig) player.rig.group.visible = true;
  }
  player.reviveT = 0;
  player.channel = null;
  player.using = null;
  // The relic is carried, not banked: it drops where the carrier does.
  if (player.relic) {
    player.relic = false;
    const hudEl = document.getElementById('hud');
    if (hudEl) hudEl.classList.remove('relic');
    dropLoot([makeRelic()], player.pos.x, player.pos.y + 0.6, player.pos.z);
  }
  // A Sprite you never banked falls out of your bag where you died.
  if (player.spriteId && !player.spriteExtracted) {
    dropLoot([makeSpritePod(player.spriteId)], player.pos.x, player.pos.y + 0.6, player.pos.z);
    player.spriteId = '';
    player.spriteExtracted = false;
  }
  player.reloading = false;
  const fell = killer === 'The Fall';
  player.glider = false;
  hideGliderCanopy();
  if (player.rig) {
    player.rig.group.rotation.x = 0;
    spawnCorpse(player.rig, fell ? 'fall' : 'topple');
    player.rig.group.visible = false;
  }
  addFeed(killer, 'You', false);
  if (fell) {
    // a fall reads as a landing, not as a shot: dust off the ground, a thud
    // instead of the death sting, and the body left flat behind it
    impactFX(new THREE.Vector3(player.pos.x, player.pos.y + 0.15, player.pos.z));
    shockwaveFX(player.pos.clone(), 2.4);
    sfx('crash');
  } else {
    sfx('death');
  }
  hideDownOverlay();

  if (isGunGame()) {
    player.respawnAt = state.time + 3;
    player.gunLevel = Math.max(0, player.gunLevel - 1);
    const gun = GUN_ORDER[player.gunLevel];
    player.inv[0] = makeWeapon(gun, 0);
    player.ammo = ammoKit(gun);
    player.ammo[WEAPONS[gun].ammo] = 240;
    player.slot = 0;
    const badge = document.getElementById('modeBadge');
    if (badge) badge.innerHTML = 'GUN GAME · <b>' + (player.gunLevel + 1) + '/' + GUN_ORDER.length + '</b>';
    showRespawnOverlay('DEMOTED', 'RESPAWNING · ' + WEAPONS[gun].name.toUpperCase());
    refreshHotbar();
    return;
  }
  if (isReload() && player.respawnsLeft > 0) {
    player.respawnsLeft--;
    player.respawnAt = state.time + 5;
    // a waiting player is not standing there dead: the lens can follow the one
    // still in it while the reboot counts down
    player.rebooting = true;
    showRespawnOverlay('ELIMINATED', 'RESPAWNING IN THE SAFE ZONE');
    refreshHotbar();
    return;
  }
  if (isRumble()) {
    player.respawnAt = state.time + 3;
    showRespawnOverlay('ELIMINATED', 'RESPAWNING');
    refreshHotbar();
    return;
  }
  if (isReloadDuos() && player.respawnsLeft > 0 && mateAlive()) {
    player.respawnsLeft--;
    player.out = true;
    player.respawnAt = state.time + SURVIVE_TIME;
    document.getElementById('respawn').classList.add('hide');
    toast('SPECTATING · MATE MUST SURVIVE ' + SURVIVE_TIME + 's', 'sub');
    refreshHotbar();
    return;
  }
  // out and watching, in any party: whoever is left on your side stays in view
  if ((isDuos() || state.partyDuo) && mateAlive()) {
    player.out = true;
    player.respawnAt = 0;
    document.getElementById('respawn').classList.add('hide');
    toast(state.netGuest ? 'SPECTATING THE HOST' : 'SPECTATING YOUR FRIEND', 'sub');
    refreshHotbar();
    return;
  }
  // the Run's own ending is handled where the match ends (endMatch): this is
  // only the body going down for good
  endMatch(false, killer);
}

function killBot(b, killerName, weaponType) {
  if (!b.alive) return;
  // the medal reads how the last round was taken: a headshot is one, and
  // the flag does not outlast the elimination it was set for (50-medals.js)
  const byHead = !!b.killedHead;
  b.killedHead = false;
  // BOUNTY MARK: the marked bot pays out wherever it falls, then a new
  // bounty is marked while the event runs.
  if (anomaly.type === 'bounty' && b === bountyBot) {
    spawnLoot(b.pos.x, b.pos.y + 0.6, b.pos.z, makeWeapon(pick(mythicPoolForMode()), R_MYTHIC));
    spawnLoot(b.pos.x + rand(-0.8, 0.8), b.pos.y + 0.5, b.pos.z + rand(-0.8, 0.8), makeGold(200));
    bountyBot = null;
    // the card and the toast belong to the player who cashed it, not to whoever
    // else on the island happened to put the marked bot down
    if (killerName === 'You') {
      toast('BOUNTY CASHED · MYTHIC + GOLD', 'sub');
      showEventBanner('BOUNTY CASHED', 'THE VAULT-GRADE DROP IS ON THE GROUND', GUN_ICONS.token);
    }
    pickBounty();
  }
  b.alive = false;
  b.knocked = false;
  if (b.rig) {
    b.rig.group.rotation.x = 0;
    spawnCorpse(b.rig);
    b.rig.group.visible = false;
  }
  sfxBodyfall(b.pos);
  addFeed(killerName, b.name, killerName === 'You', weaponType);
  // the kill leader's crown: an elimination is credited to whoever took it,
  // and a crown that changes hands says so and pays the one who took it
  // (52-kill-leader.js)
  if (typeof killLeaderCount === 'function') {
    killLeaderCount(killerName);
    killLeaderRefresh(killerName);
  }
  // The friend's screen cannot see a bot fall here: the row goes over the
  // relay as well, so the guest's feed carries every kill. Its own kills come
  // back through 'mkill', so those are never sent twice.
  if (net.isHost && net.connected) {
    const kb = bots.find((o) => o.name === killerName);
    if (!(kb && kb.remote)) {
      netSend({ t: 'feed', k: killerName, v: b.name, w: weaponType || '' });
    }
  }
  if (killerName === 'You') {
    player.kills++;
    // the Knock Tally's tally: an elimination the gun takes puts two more
    // shells in its magazine, with no cap (61-fortnite.js)
    if (typeof fnTallyCredit === 'function') fnTallyCredit(weaponType);
    // the medals of this elimination ride the kill feed under it
    medalsKill(b, weaponType, byHead);
    hitmarker(true);
    // the winning kill goes straight to the victory screen: no elimination
    // card and no jackpot card coming up over the top of it
    const lastOpponent = state.teamMode
      ? !bots.some((x) => x.team !== player.team && !x.out && !x.boss && !x.hench)
      : !bots.some((x) => x.alive && !x.boss && !x.hench);
    if (!lastOpponent) showResultCard('kill', b.name.toUpperCase());
    killPulse();
    sfx('elim');
    awardBpXp(100);
    awardTourPoints(3, 'ELIMINATION', b.name);
    if (hasSpritePower('siphon')) player.shield = Math.min(player.maxShield, player.shield + 30);
    if (hasSpritePower('grim')) player.shield = Math.min(player.maxShield, player.shield + 50);
    awardRankPoints(isRankedReload() ? 10 : 12, 'ELIMINATION', b.name);
    blitzAddXp(1);
    if (siphonActive()) applySiphon();
    advanceGunGame();
    // an Infinite is down: their Run ends, and the Infinite Royale track
    // takes a point — only an Infinite counts, never an ordinary body
    infiniteCountElim(b);
  }

  if (isGunGame() && killerName !== 'You' && killerName !== 'Storm') {
    const killer = bots.find((o) => o.name === killerName);
    if (killer) {
      killer.gunLevel = (killer.gunLevel || 0) + 1;
      if (killer.gunLevel >= GUN_ORDER.length) { endMatch(false, killer.name); return; }
      const gt = GUN_ORDER[killer.gunLevel];
      killer.weapon = makeWeapon(gt, 0);
      killer.mag = WEAPONS[gt].mag;
      if (killer.rig && !state.remoteJoin) setRigWeapon(killer.rig, gt);
    }
  }

  if (state.teamMode) addTeamScore(1 - b.team);
  dropBotLoot(b, killerName === 'You');

  if (isRumble()) {
    b.out = false;
    b.respawnAt = state.time + 3;
    checkMatchEnd();
    return;
  }
  if (isGunGame()) {
    b.out = false;
    b.respawnAt = state.time + 3;
    b.gunLevel = Math.max(0, (b.gunLevel || 0) - 1);
    b.weapon = makeWeapon(GUN_ORDER[Math.min(GUN_ORDER.length - 1, b.gunLevel)], 0);
    b.mag = WEAPONS[b.weapon.type].mag;
    checkMatchEnd();
    return;
  }
  if (isReloadDuos()) {
    // The player counts as a mate for the bot on their team — that partner has
    // no bot team-mate, so without this it would never be brought back.
    let mateOk;
    if (b.team === player.team) {
      mateOk = player.alive && !player.out;
    } else {
      const bm = bots.filter((o) => o.team === b.team && o !== b)[0];
      mateOk = !!(bm && bm.alive && !bm.out);
    }
    if (b.respawnsLeft > 0 && mateOk) {
      b.respawnsLeft--;
      b.respawnAt = state.time + SURVIVE_TIME;
    } else {
      b.out = true;
      if (killerName === 'You') wipeBanner(b.name);
    }
  } else if (isReload()) {
    if (b.respawnsLeft > 0) {
      b.respawnAt = state.time + 5;
    } else {
      b.out = true;
      if (killerName === 'You') wipeBanner(b.name);
    }
    b.respawnsLeft = Math.max(0, b.respawnsLeft - 1);
  } else {
    b.out = true;
  }
  checkMatchEnd();
}

function checkMatchEnd() {
  if (state.ended) return;
  if (isRumble() || isSandbox() || isGunGame()) return;
  if (isReload()) {
    const anyLeft = bots.some((x) => !x.out && !x.boss && !x.hench);
    if (!anyLeft && (player.alive || player.respawnAt > 0)) endMatch(true);
    return;
  }
  if (isReloadDuos()) {
    const foes = bots.filter((b) => b.team !== player.team && !b.boss && !b.hench);
    if (foes.length && foes.every((b) => b.out)) { endMatch(true); return; }
    if (!player.alive && player.respawnAt <= 0 && !mateAlive()) endMatch(false, player.lastHitBy || 'The Storm');
    return;
  }
  if (isDuos()) {
    const foes = bots.filter((b) => b.team !== player.team && !b.boss && !b.hench);
    if (foes.length && foes.every((b) => b.out)) { endMatch(true); return; }
    if (!player.alive && player.out && mateGone()) endMatch(false, player.lastHitBy || 'The Storm');
    return;
  }
  if (state.partyDuo && !state.partyTeam) {
    // A free-for-all party: this screen wins once every bot AND the other player
    // are out. Before this the block returned before the win, so a party in a
    // solo mode could never end — the last one left got no card at all.
    const others = bots.filter((x) => x.alive && !x.boss && !x.hench);
    if (others.length === 0 && (net.isHost || !net.hostAlive)) {
      endMatch(player.alive);
      return;
    }
    return;
  }
  if (state.partyDuo) {
    // whoever is out keeps watching until the last of them is out: their own
    // match only ends then, not when the one they are watching falls
    const others = bots.filter((x) => x.alive && !x.boss && !x.hench);
    if (others.length === 0 && (net.isHost || !net.hostAlive)) {
      endMatch(player.alive);
      return;
    }
    return;
  }
  if (player.alive && bots.filter((x) => x.alive && !x.boss && !x.hench).length === 0) endMatch(true);
}

function addTeamScore(team) {
  if (!state.teamMode) return;
  const t = team === 0 ? 0 : 1;
  state.score[t] = (state.score[t] || 0) + 1;
  updateScoreHUD();
  if (state.score[t] >= RUMBLE_TARGET && !state.ended) endMatch(t === player.team);
}

function updateScoreHUD() {
  const blue = document.getElementById('scoreBlue');
  const red = document.getElementById('scoreRed');
  const goal = document.getElementById('scoreGoal');
  if (blue) blue.textContent = String(state.score[0] || 0);
  if (red) red.textContent = String(state.score[1] || 0);
  if (goal) goal.textContent = String(RUMBLE_TARGET);
}

function advanceGunGame() {
  if (!isGunGame()) return;
  player.gunLevel++;
  if (player.gunLevel >= GUN_ORDER.length) {
    endMatch(true);
    return;
  }
  const type = GUN_ORDER[player.gunLevel];
  const w = makeWeapon(type, 0);
  player.inv[player.slot] = w;
  player.reloading = false;
  player.ammo = ammoKit(type);
  player.ammo[WEAPONS[type].ammo] = 240;
  setRigWeapon(player.rig, type);
  refreshHotbar();
  const badge = document.getElementById('modeBadge');
  if (badge) badge.innerHTML = 'GUN GAME · <b>' + (player.gunLevel + 1) + '/' + GUN_ORDER.length + '</b>';
  toast('UPGRADED · ' + WEAPONS[type].name.toUpperCase(), 'sub');
  sfx('unlock');
}

/* ---------------- respawns (Reload · Rumble · Duos) ---------------- */
/* Reload respawns land inside the safe zone, around the middle of the new circle. */
function safeSpawnPoint() {
  let cx = storm.center.x, cz = storm.center.z;
  let R = storm.radius;
  if (storm.state === 'closing') {
    cx = storm.targetCenter.x;
    cz = storm.targetCenter.z;
    R = Math.min(storm.radius, storm.targetRadius);
  }
  R = Math.max(4, R * 0.55);
  let best = null;
  for (let i = 0; i < 16; i++) {
    const ang = Math.random() * TAU;
    const rad = Math.sqrt(Math.random()) * R;
    const x = cx + Math.cos(ang) * rad;
    const z = cz + Math.sin(ang) * rad;
    // never inside the caldera: a respawn in the lava is a death sentence
    if (activeMap === 'volcanic' && Math.hypot(x, z) < 92) continue;
    const h = terrainHeight(x, z);
    if (!best) best = { x, z };
    if (h > 2.5) return { x, z };
  }
  return best;
}

function respawnPlayer() {
  let x = 0, z = 0;
  if (isRumble()) {
    const p = teamSpawnPoint(player.team);
    x = p.x; z = p.z;
  } else if (storm.active) {
    const p = safeSpawnPoint();
    x = p.x; z = p.z;
  } else {
    const ang = Math.random() * TAU;
    const rad = Math.sqrt(Math.random()) * 170;
    x = Math.cos(ang) * rad; z = Math.sin(ang) * rad;
  }
  player.pos.set(x, Math.max(terrainHeight(x, z), TERRAIN_FLOOR) + 38, z);
  player.vel.set(0, -10, 0);
  if (groundStart()) {
    player.pos.y = Math.max(terrainHeight(x, z), TERRAIN_FLOOR) + 0.12;
    player.vel.set(0, 0, 0);
  }
  player.hp = player.maxHp;
  player.shield = 0;
  player.overshield = player.maxOvershield;
  player.lastDamage = -99;
  player.pocketCd = 0;
  player.grappleTo = null;
  player.grappleUntil = 0;
  player.nextGrapple = 0;
  player.alive = true;
  player.dropping = true;
  player.glider = false;
  // Reload drops you back in from the sky: the glider is already open, so a
  // respawn is not a fall to your death
  if (isReload()) player.glider = true;
  player.onGround = false;
  player.respawnAt = 0;
  player.rebooting = false;
  player.heat = 0;
  player.overheated = false;
  player.ventEnd = 0;
  player.lastShotAt = -99;
  for (const gi of player.inv) {
    if (gi && gi.kind === 'weapon') { gi.heat = 0; gi.overheated = false; gi.lastShotAt = -99; }
  }
  player.using = null;
  player.reloading = false;
  player.lastHitBy = '';
  player.nextFire = 0;
  player.knocked = false;
  player.bleed = 0;
  player.reviveT = 0;
  player.out = false;
  player.rebooting = false;
  if (player.rig) {
    player.rig.group.rotation.x = 0;
    player.rig.group.visible = true;
    dynGroup.add(player.rig.group);
    player.rig.group.position.copy(player.pos);
  }
  camRig.ready = false;
  aimDown = false;
  document.getElementById('respawn').classList.add('hide');
  hideDownOverlay();
  toast('BACK IN THE FIGHT', 'sub');
  announce({
    kind: 'good', kicker: 'RESPAWNED', title: 'BACK IN THE FIGHT',
    sub: isReloadDuos() ? 'LIVES LEFT ' + Math.max(0, player.respawnsLeft + 1) : 'GO GET THEM',
    icon: ANN_ICONS.up, dur: 1800,
  });
  sfx('respawn');
}

function respawnBot(b) {
  let x = 0, z = 0;
  if (isRumble()) {
    const p = teamSpawnPoint(b.team);
    x = p.x; z = p.z;
  } else if (storm.active) {
    const p = safeSpawnPoint();
    x = p.x; z = p.z;
  } else {
    const ang = Math.random() * TAU;
    const rad = Math.sqrt(Math.random()) * 185;
    x = Math.cos(ang) * rad; z = Math.sin(ang) * rad;
  }
  b.pos.set(x, Math.max(terrainHeight(x, z), TERRAIN_FLOOR) + 45, z);
  b.vel.set(0, -8, 0);
  b.hp = mod('glass') ? 55 : 100;
  b.shield = 0;
  b.overshield = 50;
  b.pocketCd = 0;
  b.alive = true;
  b.knocked = false;
  b.bleed = 0;
  b.reviveT = 0;
  b.dropping = true;
  b.respawnAt = 0;
  b.target = null;
  b.goal = null;
  b.rebootT = 0;
  b.activeSlot = 0;
  b.swapUntil = 0;
  b.swapCd = 0;
  b.comboUntil = 0;
  b.flinchUntil = 0;
  b.flinchYaw = 0;
  b.weapon = b.loadout && b.loadout.length ? b.loadout[0] : b.weapon;
  // the magazine it fills to at the rarity it holds (a Fortnite gun's own row)
  b.mag = typeof fnGunMag === 'function' ? fnGunMag(b.weapon) : WEAPONS[b.weapon.type].mag;
  b.nextFire = 0;
  b.reloadEnd = 0;
  b.knock = null;
  b.hop = 0;
  b.stuckT = 0;
  b.avoidT = 0;
  if (b.rig) {
    b.rig.group.rotation.x = 0;
    b.rig.group.visible = true;
    dynGroup.add(b.rig.group);
    b.rig.group.position.copy(b.pos);
    if (!state.remoteJoin) setRigWeapon(b.rig, b.weapon.type);
  }
}

const respawnEl = document.getElementById('respawn');
const respCountEl = document.getElementById('respCount');
const respLivesEl = document.getElementById('respLives');
const respRingEl = document.getElementById('respRing');

function showRespawnOverlay(title, sub) {
  if (!respawnEl) return;
  respawnEl.classList.remove('hide');
  // A solo reboot dims the screen behind the ring; with a friend to watch the
  // match stays in view, and the ring alone carries the clock.
  respawnEl.classList.toggle('watching', !!spectateTarget());
  const t = document.getElementById('respTitle');
  if (t) t.textContent = title || 'ELIMINATED';
  const s = respawnEl.querySelector('.respSub');
  if (s) s.textContent = sub || 'GET READY';
  respLivesEl.innerHTML = '';
  // in a party the one waiting to reboot is watching the other player: say so,
  // so the countdown is not mistaken for a dead body standing still
  const watch = document.getElementById('respWatch');
  if (watch) {
    const shown = state.partyDuo && (isReload() || isReloadDuos());
    watch.classList.toggle('hide', !shown);
    if (shown) watch.textContent = state.netGuest
      ? 'SPECTATING THE HOST · YOU REBOOT AFTER'
      : 'SPECTATING YOUR FRIEND · YOU REBOOT AFTER';
  }
  if (!isReload()) {
    respLivesEl.classList.add('hide');
    if (respCountEl) respCountEl.textContent = isRumble() ? '3' : '';
    return;
  }
  respLivesEl.classList.remove('hide');
  const livesLeft = 1 + Math.max(0, player.respawnsLeft);
  for (let i = 0; i < RELOAD_LIVES; i++) {
    const pip = document.createElement('i');
    if (i >= livesLeft) pip.className = 'off';
    respLivesEl.appendChild(pip);
  }
}

function updateRespawns() {
  if (!respawnMode()) return;
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (b.alive || b.respawnAt <= 0) continue;
    if (isReloadDuos()) {
      // Same rule everywhere: the downed one only comes back if their partner
      // is still standing. For the player's team that partner is the player.
      let mateOk;
      if (b.team === player.team) {
        mateOk = player.alive && !player.out;
      } else {
        const mateB = bots.find((o) => o !== b && o.team === b.team);
        mateOk = !!(mateB && mateB.alive && !mateB.out);
      }
      if (!mateOk) { b.out = true; b.respawnAt = 0; continue; }
    }
    if (state.time >= b.respawnAt) respawnBot(b);
  }
  if (!player.alive && player.respawnAt > 0) {
    // whenever a reboot is counting down the clock shows itself: one path that
    // forgot the overlay left no clock at all, so it is raised here as well
    if (respawnEl && respawnEl.classList.contains('hide')) {
      showRespawnOverlay('ELIMINATED', 'RESPAWNING IN THE SAFE ZONE');
    }
    const left = Math.max(0, player.respawnAt - state.time);
    const secs = String(Math.ceil(left));
    // the number beats once a second, so the countdown reads at a glance
    if (respCountEl && respCountEl.textContent !== secs) {
      respCountEl.textContent = secs;
      respCountEl.classList.remove('beat');
      void respCountEl.offsetWidth;
      respCountEl.classList.add('beat');
    }
    if (respRingEl) {
      const total = isRumble() ? 3 : 5;
      respRingEl.style.setProperty('--p', clamp(left / total, 0, 1).toFixed(3));
    }
    if (isReloadDuos() && !mateAlive()) {
      player.respawnAt = 0;
      player.out = true;
    } else if (left <= 0) {
      respawnPlayer();
    }
  }
}

