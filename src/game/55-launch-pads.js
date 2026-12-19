/* =========================================================================
   LAUNCH PADS
   Every town square gets a spring pad: a lit disc bolted to the ground near the
   square's middle. Step onto it on foot and it throws you up and out, over the
   roofs, toward the next town — a sharp bounce, a trail of sparks, and no fall
   damage at the other end. A bot that wanders over one is thrown the same way.

   A pad works for a body on foot only: a driver, a bus rider, a knocked or
   dropping body never trips it. After it fires it needs a beat to wind itself
   again, so it cannot throw the same body twice off one hop. Both maps draw it.

   The pads are laid once a match, from the town seats the world built
   (`townSeats`), so a party's two screens stand the same springs in the same
   squares.

   The constants and the match's own state (launchPads) live in 01-config.js.
   ========================================================================= */

function launchPadGlowTex() {
  if (launchPads.glowTex) return launchPads.glowTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 32;
  const g = cv.getContext('2d');
  const rg = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  rg.addColorStop(0, 'rgba(255,255,255,1)');
  rg.addColorStop(0.4, 'rgba(255,255,255,0.6)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 32, 32);
  launchPads.glowTex = new THREE.CanvasTexture(cv);
  return launchPads.glowTex;
}

/* The spring pad on the ground: a lit disc with three coils under a cap. */
function launchPadBuild(x, y, z, dir) {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(1.7, 1.85, 0.22, 18),
    mat(0xffc844, true)
  );
  disc.position.y = 0.11;
  g.add(disc);
  const coilMat = mat(0x8a3a1e, true);
  for (let i = 0; i < 3; i++) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(1.15 - i * 0.34, 0.07, 6, 22), coilMat);
    coil.rotation.x = Math.PI / 2;
    coil.position.y = -0.02 - i * 0.04;
    g.add(coil);
  }
  const center = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.65, 0.14, 14),
    mat(0xfff0b0, true)
  );
  center.position.y = 0.2;
  g.add(center);
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(1.5, 20),
    new THREE.MeshBasicMaterial({
      map: launchPadGlowTex(), color: 0xffb03d, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.06;
  g.add(glow);
  g.position.set(x, y, z);
  dynGroup.add(g);
  return { g, dir, x, z, cd: 0 };
}

/* Laid once, after the towns: one pad per square, aiming at the nearest other
   town, on dry ground and clear of the lava. */
function setupLaunchPads() {
  for (let i = 0; i < launchPads.list.length; i++) {
    const p = launchPads.list[i];
    if (p.g && p.g.parent) p.g.parent.remove(p.g);
  }
  launchPads.list.length = 0;
  if (mapTheme() === 'og') return;   // the day-one island keeps its own look
  if (isSandbox() || isAimTest()) return;
  if (!townSeats.length || townSeats.length < 2) return;
  for (let i = 0; i < townSeats.length; i++) {
    const at = townSeats[i];
    let bx = null, bz = null, bd = 1e9;
    for (let j = 0; j < townSeats.length; j++) {
      if (j === i) continue;
      const d = Math.hypot(townSeats[j].x - at.x, townSeats[j].z - at.z);
      if (d < bd) { bd = d; bx = townSeats[j].x; bz = townSeats[j].z; }
    }
    if (bx === null) continue;
    const dx = bx - at.x, dz = bz - at.z;
    const len = Math.max(0.001, Math.hypot(dx, dz));
    const dir = { x: dx / len, z: dz / len };
    // a few metres into the square, off the seed the world left in the middle
    let px = at.x + dir.x * 8, pz = at.z + dir.z * 8;
    for (let t = 0; t < 24; t++) {
      const px2 = at.x + (Math.random() - 0.5) * 26;
      const pz2 = at.z + (Math.random() - 0.5) * 26;
      if (terrainHeight(px2, pz2) <= waterSurfaceAt(px2, pz2) + 0.5) continue;
      px = px2; pz = pz2; break;
    }
    const y = Math.max(terrainHeight(px, pz), TERRAIN_FLOOR);
    launchPads.list.push(launchPadBuild(px, y, pz, dir));
  }
}

/* The throw: up and out along the pad's aim, with the fall damage the launch
   is meant to save you waved off. A pad that fires, fires once; it winds itself
   again after LAUNCH_PAD_CD. */
function launchPadFire(p, body) {
  if (!p || !body) return;
  if (state.time < (p.cd || 0)) return;
  if (body.noFallUntil === undefined) body.noFallUntil = 0;
  body.vel.y = Math.max(body.vel.y, LAUNCH_PAD_UP);
  body.vel.x = p.dir.x * LAUNCH_PAD_OUT;
  body.vel.z = p.dir.z * LAUNCH_PAD_OUT;
  if (body.pos) body.pos.y += 0.06;
  if (body.onGround !== undefined) body.onGround = false;
  if (typeof body.glider === 'boolean') body.glider = false;
  body.noFallUntil = Math.max(body.noFallUntil, state.time + LAUNCH_PAD_NOFALL);
  p.cd = state.time + LAUNCH_PAD_CD;
  // a small suit of sparks shoots out of the spring as it lets go
  launchPadSparks(p.x, p.g ? p.g.position.y : body.pos.y, p.z);
  sfx('bounce');
}

/* A short-lived spray of sparks out of the pad. */
function launchPadSparks(x, y, z) {
  for (let i = 0; i < 9; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: launchPadGlowTex(), color: i % 3 ? 0xffd23f : 0xff8a3d,
      transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    }));
    s.position.set(x + rand(-0.5, 0.5), y + 0.3, z + rand(-0.5, 0.5));
    s.scale.setScalar(0.2 + rand(0.1, 0.3));
    const a = rand(0, TAU);
    const sp = rand(4, 8);
    s.userData.vx = Math.cos(a) * sp;
    s.userData.vy = rand(5, 9);
    s.userData.vz = Math.sin(a) * sp;
    fxGroup.add(s);
    launchPads.sparks.push({ s, t: 0 });
  }
}

function updateLaunchPadSparks(dt) {
  for (let i = launchPads.sparks.length - 1; i >= 0; i--) {
    const p = launchPads.sparks[i];
    p.t += dt;
    const k = clamp(p.t / 0.5, 0, 1);
    p.s.position.x += p.s.userData.vx * dt;
    p.s.position.y += p.s.userData.vy * dt;
    p.s.position.z += p.s.userData.vz * dt;
    p.s.userData.vy -= 16 * dt;
    p.s.material.opacity = 0.9 * (1 - k);
    if (k >= 1) {
      if (p.s.parent) p.s.parent.remove(p.s);
      launchPads.sparks.splice(i, 1);
    }
  }
}

/* Once a frame: anything on foot that walks over a spring is thrown. */
function updateLaunchPads(dt) {
  updateLaunchPadSparks(dt);
  if (!launchPads.list.length) return;
  for (let i = 0; i < launchPads.list.length; i++) {
    const p = launchPads.list[i];
    // the player
    if (player.alive && !player.dropping && !player.driving && !player.inBus &&
        !player.knocked && player.onGround &&
        state.time >= (p.cd || 0) &&
        Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < LAUNCH_PAD_R) {
      launchPadFire(p, player);
    }
    // a bot, thrown the same way and none the wiser
    for (let b = 0; b < bots.length; b++) {
      const bot = bots[b];
      if (!bot.alive || bot.out || bot.dropping || bot.driving || bot.inBus || bot.knocked) continue;
      if (!bot.onGround) continue;
      if (state.time < (p.cd || 0)) continue;
      if (Math.hypot(bot.pos.x - p.x, bot.pos.z - p.z) < LAUNCH_PAD_R) {
        launchPadFire(p, bot);
      }
    }
  }
}

/* A spring on both maps: an amber disc with a little coil through it. */
function drawLaunchPadsOnMap(ctx, toXY, pxPerM, k) {
  if (!launchPads.list.length) return;
  ctx.save();
  for (let i = 0; i < launchPads.list.length; i++) {
    const p = launchPads.list[i];
    const [x, y] = toXY(p.x, p.z);
    const r = Math.max(3.4, LAUNCH_PAD_R * pxPerM * 0.9) * k;
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = 'rgba(255,192,64,.68)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,176,.9)';
    ctx.lineWidth = Math.max(1, 1.3 * k);
    ctx.stroke();
    // the coil: a tight little spring down the middle
    ctx.beginPath();
    ctx.moveTo(x - r * 0.4, y);
    ctx.lineTo(x + r * 0.4, y);
    ctx.strokeStyle = 'rgba(138,58,30,.9)';
    ctx.lineWidth = Math.max(0.8, 0.9 * k);
    ctx.stroke();
  }
  ctx.restore();
}