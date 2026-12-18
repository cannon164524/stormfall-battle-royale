/* =========================================================================
   PLAYER / DROP UPDATE
   ========================================================================= */
const GLIDE_FALL = 14;      // the descent an open glider holds, in m/s

/* The canopy that opens over the player: a bowed plane, visible only while the
   glider is out. It is never opened for you — SPACE does that. */
let gliderCanopy = null;
function gliderCanopyMesh() {
  if (gliderCanopy) return gliderCanopy;
  const geo = new THREE.PlaneGeometry(3.8, 1.7, 8, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, -Math.abs(x) * 0.16);
    pos.setY(i, y - Math.abs(x) * 0.06);
  }
  geo.computeVertexNormals();
  gliderCanopy = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({ color: 0xc2ff3d, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
  );
  gliderCanopy.visible = false;
  dynGroup.add(gliderCanopy);
  return gliderCanopy;
}
function drawGliderCanopy(p) {
  const m = gliderCanopyMesh();
  m.visible = !!player.glider;
  if (!m.visible) return;
  m.position.set(p.x, p.y + 2.9, p.z);
  m.rotation.set(-0.18, player.yaw, 0, 'YXZ');
}
function hideGliderCanopy() {
  if (gliderCanopy) gliderCanopy.visible = false;
}

function updateDrop(dt) {
  const p = player.pos;
  const fx2 = Math.sin(player.yaw), fz2 = Math.cos(player.yaw);
  const rx = -Math.cos(player.yaw), rz = Math.sin(player.yaw);
  let mx = fx2 * input.fwd + rx * input.right;
  let mz = fz2 * input.fwd + rz * input.right;
  const len = Math.hypot(mx, mz);
  if (len > 1) { mx /= len; mz /= len; }

  // the spot picked on the bus map steers the dive: the stick still steers on top
  if (player.diveMark) {
    const mdx = player.diveMark.x - p.x, mdz = player.diveMark.z - p.z;
    const md = Math.hypot(mdx, mdz);
    if (md < 5) player.diveMark = null;
    else {
      mx = mx * 0.3 + mdx / md;
      mz = mz * 0.3 + mdz / md;
      const ml = Math.hypot(mx, mz);
      if (ml > 1) { mx /= ml; mz /= ml; }
    }
  }

  // The glider is never pulled for you: SPACE opens it, SPACE again cuts it,
  // and a body that reaches the ground without one pays for it in health.
  if (input.jump) {
    input.jump = false;
    player.glider = !player.glider;
    if (player.glider) {
      player.vel.y = Math.max(player.vel.y, -GLIDE_FALL);
      toast('GLIDER OUT', 'sub');
      sfx('switch');
    } else {
      toast('GLIDER CUT', 'sub');
      sfx('reload');
    }
  }
  const glide = !!player.glider;
  const hSpeed = glide ? 17 : 32;
  const k = 1 - Math.exp(-2.6 * dt);
  player.vel.x = lerp(player.vel.x, mx * hSpeed, k);
  player.vel.z = lerp(player.vel.z, mz * hSpeed, k);
  player.vel.y = glide
    ? Math.max(-GLIDE_FALL, player.vel.y - 26 * dt)
    : Math.max(-58, player.vel.y - 42 * (gravityNow() / GRAVITY) * dt);

  p.x += player.vel.x * dt;
  p.z += player.vel.z * dt;
  p.y += player.vel.y * dt;

  const r = Math.hypot(p.x, p.z);
  if (r > 305) { p.x *= 305 / r; p.z *= 305 / r; }

  drawGliderCanopy(p);

  /* The canopy opens by itself a few metres over the ground or the water. A
     drop that ended the match before it began was a body arriving at 58 m/s with
     no glider out — SPACE still cuts it, or opens it early. */
  if (!player.glider && player.vel.y < -6) {
    const surface = Math.min(waterSurfaceAt(p.x, p.z), groundHeightAt(p.x, p.z, p.y, 2.5));
    if (p.y - surface < 18) {
      player.glider = true;
      player.vel.y = Math.max(player.vel.y, -GLIDE_FALL);
      toast('GLIDER OUT · AUTO', 'sub');
      sfx('switch');
    }
  }

  // water breaks the fall: you splash and swim, you do not stand on the floor —
  // but it is hard water: arrive without a glider and it hurts just the same
  if (p.y <= waterSurfaceAt(p.x, p.z) - 0.45 && waterDepthAt(p.x, p.z) > 1.2) {
    const impact = Math.max(0, -player.vel.y);
    p.y = waterSurfaceAt(p.x, p.z) - 0.35;
    player.vel.set(0, 0, 0);
    player.dropping = false;
    player.glider = false;
    player.diveMark = null;
    hideGliderCanopy();
    player.onGround = false;
    player.swimming = true;
    if (impact > GLIDE_FALL + 4 && state.time >= (player.noFallUntil || 0)) {
      const fall = Math.min(40, (impact - (GLIDE_FALL + 4)) * 2.4);
      shake(clamp(impact / 110, 0.12, 0.45));
      toast('NO GLIDER · HARD SPLASH', 'sub');
      sfx('crash');
      hurtPlayer(fall, 'The Fall', false, p.clone());
      return;
    }
    toast('SPLASH', 'sub');
    sfx('land');
    return;
  }

  const g = groundHeightAt(p.x, p.z, p.y, Math.max(STEP_UP, -player.vel.y * dt + 0.05));
  if (p.y <= g) {
    // The impact is read before the velocity is cleared: an open glider touches
    // down at 14, a body with no glider arrives at up to 58.
    const impact = Math.max(0, -player.vel.y);
    p.y = g;
    player.vel.set(0, 0, 0);
    player.dropping = false;
    player.glider = false;
    player.diveMark = null;
    hideGliderCanopy();
    player.onGround = true;
    if (impact > GLIDE_FALL + 4 && state.time >= (player.noFallUntil || 0)) {
      // a drop landing costs health, never the match: the first one is capped
      const fall = Math.min(100, (impact - (GLIDE_FALL + 4)) * 2.4);
      camRig.landDip = clamp(impact * 0.05, 0, 0.8);
      shake(clamp(impact / 110, 0.12, 0.45));
      impactFX(new THREE.Vector3(p.x, p.y + 0.2, p.z));
      toast('NO GLIDER · HARD LANDING', 'sub');
      sfx('crash');
      hurtPlayer(fall, 'The Fall', false, p.clone());
      if (!player.alive) return;
    } else {
      toast('LANDED', 'sub');
      sfx('land');
    }
    // one long gun waiting near the landing spot, once per match
    if (!state.landGunSeeded && !isGunGame()) {
      state.landGunSeeded = true;
      seedLongGunNear(p);
      if (!isOG()) seedLandingFitting(p);
    }
  }

  if (player.rig) {
    player.rig.group.position.copy(p);
    rigYaw = player.yaw;
    player.rig.group.rotation.y = rigYaw;
    player.rig.legL.rotation.x = 0.5;
    player.rig.legR.rotation.x = 0.5;
    player.rig.armGun.rotation.x = -1.9;
    player.rig.elbowGun.rotation.x = -0.2;
    player.rig.armOff.rotation.x = -1.9;
    player.rig.elbowOff.rotation.x = -0.2;
  }
}

/* ===================== SLICE 2 · MOVEMENT TECH =====================
   Dash (L-ALT): a sharp burst in the direction you are already moving — or
   forward if you are standing still — with a short cooldown and a clear HUD
   chip. Works on the ground and in the air, so you can dash out of a fight or
   across a gap. Slide (L-CTRL, sprinting): you drop low and keep your momentum,
   trading steering for speed. Mantle (L-CTRL / JUMP at a low wall): you climb a
   chest-high wall, crate or build piece instead of being stopped by it. Opt-in
   for modes only where building is allowed — Zero Build still gets dash and
   slide (movement is the whole point there); the movement itself is never
   gated by a mod. Reset on respawn with everything else. */
const DASH_CD = 3.2;
const DASH_POWER = 17;
const DASH_UP = 1.2;
const SLIDE_SPEED = 11;
const MANTLE_MAX_HEIGHT = 2.0;

player.stamina = 100;
player.dashCd = 0;
player.dashingUntil = 0;
player.slidingUntil = 0;
player.mantlingUntil = 0;

function tryDash() {
  if (!player.alive || player.knocked || player.dropping || player.inBus || player.driving) return;
  if (player.swimming) return;
  if (state.time < player.dashCd) return;
  if (player.channel) return;   // never break a channel open
  let dx = input.fwd * Math.sin(player.yaw) + input.right * -Math.cos(player.yaw);
  let dz = input.fwd * Math.cos(player.yaw) + input.right * Math.sin(player.yaw);
  const len = Math.hypot(dx, dz);
  if (len < 0.01) { dx = Math.sin(player.yaw); dz = Math.cos(player.yaw); }
  else { dx /= len; dz /= len; }
  player.vel.x = dx * DASH_POWER;
  player.vel.z = dz * DASH_POWER;
  player.vel.y = player.onGround ? DASH_UP : Math.max(player.vel.y, 0) + DASH_UP * 0.6;
  player.dashCd = state.time + DASH_CD;
  player.dashingUntil = state.time + 0.22;
  player.onGround = false;
  input.dashJust = false;
  shake(0.10);
  sfx('dash');
  toast('DASH', 'sub');
}

function trySlide() {
  if (!player.alive || player.knocked || player.onGround === false || player.swimming) return;
  if (player.slidingUntil > state.time) return;
  const sp = Math.hypot(player.vel.x, player.vel.z);
  if (sp < 4) return;   // not moving: slide is a momentum move, not a crouch toggle
  player.slidingUntil = state.time + 0.85;
  const boost = Math.min(sp * 1.25, SLIDE_SPEED) / Math.max(sp, 0.01);
  player.vel.x *= boost;
  player.vel.z *= boost;
  sfx('slide');
}

function tryMantle() {
  if (!player.alive || player.knocked || player.dropping || player.inBus || player.swimming) return;
  if (state.time < (player.mantlingUntil || 0)) return;
  const ox = player.pos.x, oz = player.pos.z;
  const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
  // a wall within a short step in front that tops out chest-high or less
  const probeX = ox + fx * 1.1, probeZ = oz + fz * 1.1;
  const list = typeof queryNear === 'function' ? queryNear(probeX, probeZ, 2.6) : [];
  let top = -Infinity;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (!c.stand || c.dead) continue;
    if (probeX < c.x0 - 0.15 || probeX > c.x1 + 0.15 || probeZ < c.z0 - 0.15 || probeZ > c.z1 + 0.15) continue;
    const h = c.y1 - player.pos.y;
    if (h < 0.15 || h > MANTLE_MAX_HEIGHT) continue;
    top = Math.max(top, c.y1);
  }
  if (top === -Infinity) return;
  player.mantlingUntil = state.time + 0.45;
  player.pos.x = probeX;
  player.pos.z = probeZ;
  player.vel.y = 9.5;
  player.pos.y = Math.max(player.pos.y, top) + 0.1;
  player.onGround = false;
  input.jump = false;
  sfx('mantle');
  toast('MANTLED', 'sub');
}


function updatePlayer(dt) {
  if (spaceWorld.active) return;
  // the Infinite Royale transition holds the body while its beats have it (48-…)
  if (typeof irHoldsBody === 'function' && irHoldsBody()) return;
  if (!player.alive) return;

  /* The head turns even when the body will not. Coming round in the GULAG you
     can look around the room before you can stand up in it, which is the one
     thing that makes waking up feel like waking up. */
  if (input.lookDX || input.lookDY) {
    player.yaw -= input.lookDX * LOOK_SENS * lookScale();
    player.pitch = clamp(player.pitch - input.lookDY * LOOK_SENS * lookScale(), -1.15, 0.95);
    input.lookDX = 0;
    input.lookDY = 0;
  }

  // the room holds the body still until it is awake and the fight has begun
  if (gulag.active && gulag.phase !== 'fight') return;

  /* A stagger taken in the GULAG: the legs stop answering for a beat, so the
     ground you were crossing stays where it was. Looking around still works —
     a dazed man can turn his head, and that is what makes it read as dazed
     rather than as a control being taken away. */
  if (state.time < (player.stunUntil || 0)) {
    input.fwd = 0;
    input.right = 0;
    input.sprint = false;
    input.slideHeld = false;
    input.jump = false;
  }

  if (player.inBus) return;                // the bus carries the player until they jump
  if (player.driving) return;   // updateVehicles moves the car, and the player with it

  if (player.dropping) { updateDrop(dt); return; }

  if (player.knocked) { updateCrawl(dt); return; }

  // utilities are passives, so they tick before anything else this frame
  if (hasBoon('med_tide') && player.swimming && player.hp < player.maxHp) {
    player.hp = Math.min(player.maxHp, player.hp + 2 * dt);
  }
  if (hasBoon('regen') && player.shield < player.maxShield && state.time >= (player.lastDamage || 0) + 4) {
    player.shield = Math.min(player.maxShield, player.shield + 3 * dt);
  }
  if (hasBoon('synth')) {
    player.synthAcc = (player.synthAcc || 0) + dt;
    if (player.synthAcc >= 1) {
      const gain = Math.floor(player.synthAcc) * 2;
      player.synthAcc -= Math.floor(player.synthAcc);
      for (const k in player.ammo) player.ammo[k] = Math.min(300, player.ammo[k] + gain);
    }
  }

  if (player.channel) {
    const c = player.channel;
    // a deep chest is opened where it lies: stepping away further than its
    // own reach loses it
    const range = c.type === 'deep' ? 1.7 : 4.5;
    const away = c.van ? Math.hypot(player.pos.x - c.van.x, player.pos.z - c.van.z) : 0;
    if (input.fwd || input.right || input.jump || away > range) {
      player.channel = null;
      toast(c.type === 'deep' ? 'DEEP CHEST LOST'
        : c.type === 'vault' ? 'VAULT CLOSED'
        : c.type === 'bench' ? 'BENCH CANCELLED' : 'REBOOT CANCELLED', 'sub');
    } else if (state.time >= c.end) {
      finishChannel();
    }
  }

  player.pocketCd = Math.max(0, (player.pocketCd || 0) - dt);

  // Emitter heat is per weapon: only the held gun cools, every other one keeps
  // the charge it was put away with. A cells bank that overheated stays locked
  // until its own vent ends, and the minigun's spin winds down when it is holstered.
  const heldIt = currentItem();
  const heldW = (heldIt && heldIt.kind === 'weapon') ? gunStats(heldIt) : null;
  if (!heldW || weaponUsesAmmo(heldIt)) {
    player.heat = 0;
    if (heldW && heldW.overheat) {
      const lockEnd = player.ventEnd || 0;
      if (state.time >= lockEnd) {
        player.overheated = false;
        heldIt.overheated = false;
      }
      // the cone closes again a beat after the trigger comes off
      if (state.time - (player.lastShotAt || -99) > 0.55) heldIt.rampShots = 0;
    } else {
      player.overheated = false;
    }
    if (heldW && heldW.spin && state.time - (player.lastShotAt || -99) > SPIN_COOL_HOLD) {
      // the spin holds for a couple of seconds, then comes down: a laser that
      // was let go of is a gun again about two and a half seconds later
      heldIt.spin = spinCool(heldIt.spin || 0, dt);
      if (heldIt.spin <= 0) {
        heldIt.spin = 0;
        heldIt.laserAt = null;
        heldIt.laserHumAt = null;
      }
    }
  } else {
    player.heat = itemHeat(heldIt);
    player.overheated = !!heldIt.overheated;
    const venting = !!(player.ventEnd && state.time < player.ventEnd);
    const idleDelay = heatDelayFor(heldW);
    const heatIdle = state.time - (player.lastShotAt || -99) > idleDelay;
    player.heat = clamp(player.heat - (venting ? 0.95 : heatIdle ? 0.30 : 0.04) * dt, 0, 1);
    if (player.overheated && player.heat <= 0.25) player.overheated = false;
    heldIt.heat = player.heat;
    heldIt.overheated = player.overheated;
  }

  if (player.reloading && state.time >= player.reloadEnd) finishReload();
  if (player.using && state.time >= player.useEnd) finishUse();

  const fx2 = Math.sin(player.yaw), fz2 = Math.cos(player.yaw);
  const rx = -Math.cos(player.yaw), rz = Math.sin(player.yaw);
  let mx = fx2 * input.fwd + rx * input.right;
  let mz = fz2 * input.fwd + rz * input.right;
  const len = Math.hypot(mx, mz);
  if (len > 1) { mx /= len; mz /= len; }

  let speed = 6.3;
  const autoSprint = !!(profile.settings && profile.settings.autoSprint);
  if ((input.sprint || autoSprint) && !aimDown && input.fwd > 0) speed = 8.8;
  if (aimDown) speed = 3.6;
  if (player.using) speed = 2.2;
  // Feeling Unstoppable: the whole lobby moves faster.
  if (anomalyUnstoppable()) speed *= 1.25;
  if (adminOn('speed')) speed *= 2.4;
  if (hasBoon('boots')) speed *= 1.12;
  // in water you swim: slow, low, and no sprint
  player.swimming = player.pos.y < waterSurfaceAt(player.pos.x, player.pos.z) + 0.15 && waterDepthAt(player.pos.x, player.pos.z) > 1.15;
  if (player.swimming) speed = 5.2 * (hasSet('tide') ? 1.3 : 1);
  // wading through a lava flow: the crust holds your legs (47-caldera.js)
  if (state.time < (player.slowUntil || 0)) speed *= player.slowMul || 1;

  const moving = (mx !== 0 || mz !== 0);
  const accel = player.onGround ? (moving ? 22 : 17) : 6.5;
  const k = 1 - Math.exp(-accel * dt);
  if (player.grappleTo && state.time < (player.grappleUntil || 0) && player.alive && !player.knocked) {
    // fly to the hook: steer the velocity straight at the anchor every frame
    const tx = player.grappleTo.x, ty = player.grappleTo.y + 1.0, tz = player.grappleTo.z;
    const dx = tx - player.pos.x;
    const dy = ty - (player.pos.y + 1.0);
    const dz = tz - player.pos.z;
    const dist3 = Math.hypot(dx, dy, dz);
    if (dist3 < 2.0) {
      player.grappleTo = null;
      player.grappleUntil = 0;
      player.vel.x *= 0.35;
      player.vel.z *= 0.35;
    } else {
      const sp = Math.min(46, 16 + dist3 * 2.0);
      player.vel.x = (dx / dist3) * sp;
      player.vel.y = (dy / dist3) * sp;
      player.vel.z = (dz / dist3) * sp;
      player.onGround = false;
    }
  } else {
    // no grapple: always let normal movement damping act, so blast momentum
    // can never leave us sliding across the island
    player.grappleTo = null;
    player.grappleUntil = 0;
    const slidingNow = player.slidingUntil > state.time;
    const dashingNow = player.dashingUntil > state.time;
    // Slice 2: a slide or a burst lets the momentum ride with much less damping
    // than the walk/run blend, so the move actually goes somewhere instead of
    // being smoothed straight back to walking speed on the same frame.
    const effK = slidingNow ? k * 0.08 : dashingNow ? k * 0.18 : k;
    player.vel.x += (mx * speed - player.vel.x) * effK;
    player.vel.z += (mz * speed - player.vel.z) * effK;
  }

  player.pos.x += player.vel.x * dt;
  player.pos.z += player.vel.z * dt;
  resolveCollisions(player.pos, player.pos.y, PLAYER_R, 1.7);

  player.coyote = player.onGround ? 0.12 : Math.max(0, (player.coyote || 0) - dt);
  if (input.jump && player.coyote > 0 && !player.swimming) {
    player.vel.y = 9.0;
    player.coyote = 0;
    player.onGround = false;
    input.jump = false;
  }
  player.vel.y -= gravityNow() * dt;
  player.vel.y = Math.max(player.vel.y, -32);
  player.pos.y += player.vel.y * dt;

  const g = groundHeightAt(player.pos.x, player.pos.z, player.pos.y, Math.max(STEP_UP, -player.vel.y * dt + 0.05));
  if (player.pos.y <= g + 0.02) {
    if (!player.onGround && player.vel.y < -7) {
      camRig.landDip = clamp(-player.vel.y * 0.035, 0, 0.6);
    }
    // fall damage: anything past a jump's own landing speed is a bill, and a
    // long one is most of a health bar. A shockwave or the grappler carries the
    // drop for a few seconds; an impulse does not.
    if (!player.onGround && player.vel.y < -14 && !player.gulagDrop &&
        state.time >= (player.noFallUntil || 0)) {
      const fall = Math.min(80, (-player.vel.y - 14) * 3.4);
      if (fall > 1) {
        camRig.landDip = clamp(-player.vel.y * 0.05, 0, 0.8);
        shake(clamp(-player.vel.y / 90, 0.08, 0.4));
        sfx('hurt');
        hurtPlayer(fall, 'The Fall', false, player.pos.clone());
      }
    }
    player.pos.y = g;
    player.vel.y = 0;
    player.onGround = true;
  } else {
    player.onGround = false;
  }

  // Slice 2 movement: while a slide is live the ground carries you with far
  // less friction, so a sprint slide keeps its speed instead of being damped
  // out; a dash or a wall stops it. The slide's low height also lets you get
  // under things you would otherwise hit standing.
  if (player.slidingUntil > state.time) {
    if (!input.slideHeld || !player.onGround || player.swimming) {
      player.slidingUntil = 0;
    } else {
      const fr = Math.exp(-0.9 * dt);   // low friction: keeps the burst
      player.vel.x *= fr;
      player.vel.z *= fr;
      if (Math.hypot(player.vel.x, player.vel.z) < 2) player.slidingUntil = 0;
    }
  }
  if (player.dashingUntil <= state.time) player.coyote = player.onGround ? 0.12 : player.coyote;

  // deep water floats you at the surface instead of the sea floor: measured
  // against the live surface, or the tide alone would turn swimming off
  const swimDepth = waterDepthAt(player.pos.x, player.pos.z);
  player.swimming = swimDepth > 1.15 && player.pos.y < waterSurfaceAt(player.pos.x, player.pos.z) + 0.1;
  if (player.swimming) {
    const surf = waterSurfaceAt(player.pos.x, player.pos.z) - 0.35;
    if (player.pos.y < surf) {
      player.pos.y = Math.min(surf, player.pos.y + Math.max(1.8, -player.vel.y) * dt * 1.5);
      player.vel.y = 0;
    }
    player.onGround = false;
  }

  // Soft world edge: the shoreline is walkable, only the deep ocean stops you.
  const r = Math.hypot(player.pos.x, player.pos.z);
  if (r > WORLD_EDGE) {
    const k = WORLD_EDGE / r;
    player.pos.x *= k;
    player.pos.z *= k;
  }

  if (player.rig) {
    // first person puts the lens inside the head: the body is still there for
    // the world, it is simply not drawn in front of its own eyes
    if (player.alive) player.rig.group.visible = scopeAmount < 0.5 && !firstPersonActive();
    player.rig.group.position.copy(player.pos);
    player.rig.group.rotation.x = 0;
    rigYaw = angLerp(rigYaw, player.yaw, 1 - Math.exp(-17 * dt));
    player.rig.group.rotation.y = rigYaw;
    animateRig(player.rig, Math.hypot(player.vel.x, player.vel.z), state.time);
    const held = currentItem();
    setRigWeapon(player.rig, player.using ? 'heal' : (held ? (held.kind === 'weapon' ? held.type : held.kind) : null));
  }
}

